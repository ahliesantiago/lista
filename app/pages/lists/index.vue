<script setup lang="ts">
// vuedraggable's UMD bundle touches browser globals at module-eval time and
// crashes outright in the Cloudflare Workers SSR runtime (no such globals
// there) - deferring the import to the client, behind ClientOnly below, is
// the only way to keep the module out of the server bundle's eval path
const draggable = defineAsyncComponent(() => import('vuedraggable'))

type Option = { id: string; name: string }
type CategoryOption = { id: string; name: string; parent_id: string | null }

const supabase = useSupabaseClient()
const user = useSupabaseUser()
const { data: space } = await useCurrentSpace()

// follows the account across devices, same as primary_color already does -
// there's no single list to hang this page's sort/group choice off of
const { data: viewPrefs } = await useAsyncData('lists-view-prefs', async () => {
  if (!user.value) return null
  const { data } = await supabase
    .from('users')
    .select('lists_sort_by, lists_group_by')
    .eq('id', user.value.sub)
    .single()
  return data
})

const { data: lists, refresh } = await useAsyncData('lists', async () => {
  const { data, error } = await supabase
    .from('lists')
    .select(`
      id, name, status, created_at, sort_order, list_type, is_pinned, notes,
      list_category_links(list_categories(id, name, parent_id)),
      list_tags(tags(id, name)),
      list_items(id, name, is_done, sort_order, deleted_at)
    `)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
})
type ListRow = NonNullable<typeof lists.value>[number]

const { data: categoryOptions } = await useAsyncData('list-category-options', async () => {
  const { data, error } = await supabase
    .from('list_categories')
    .select('id, name, parent_id')
    .is('deleted_at', null)
    .order('name')
  if (error) throw error
  return data as CategoryOption[]
})

const { data: tagOptions } = await useAsyncData('tag-options', async () => {
  const { data, error } = await supabase.from('tags').select('id, name').is('deleted_at', null).order('name')
  if (error) throw error
  return data as Option[]
})

const statusFilter = ref<'active' | 'archived'>('active')
const filterCategories = ref<CategoryOption[]>([])
const filterTags = ref<Option[]>([])

// "List" groups bullet/unordered + numbered lists together
type TypeTab = 'all' | 'list' | 'checklist' | 'note'
const typeTabs: { value: TypeTab; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'checklist', label: 'Checklist' },
  { value: 'list', label: 'List' },
  { value: 'note', label: 'Note' },
]
const typeTab = ref<TypeTab>('all')
function matchesTypeTab(listType: string) {
  if (typeTab.value === 'all') return true
  if (typeTab.value === 'list') return listType === 'bullet' || listType === 'numbered'
  return listType === typeTab.value
}

const LIST_TYPE_LABELS: Record<string, string> = {
  checklist: 'Checklist',
  bullet: 'Bullet list',
  numbered: 'Numbered list',
  note: 'Note',
}

// success/info are the same green/blue as primary/secondary by default in
// this app's theme, so pick 4 visually distinct tokens instead
const LIST_TYPE_COLORS: Record<string, 'primary' | 'secondary' | 'warning' | 'neutral'> = {
  checklist: 'primary',
  bullet: 'secondary',
  numbered: 'warning',
  note: 'neutral',
}

const filteredLists = computed(() => {
  let list = (lists.value ?? []).filter((l) => l.status === statusFilter.value && matchesTypeTab(l.list_type))
  if (filterCategories.value.length > 0) {
    const ids = new Set(filterCategories.value.map((c) => c.id))
    list = list.filter((l) => l.list_category_links.some((lc) => ids.has(lc.list_categories!.id)))
  }
  if (filterTags.value.length > 0) {
    const ids = new Set(filterTags.value.map((t) => t.id))
    list = list.filter((l) => l.list_tags.some((lt) => ids.has(lt.tags!.id)))
  }
  return list
})

// pinned lists get their own section above everything else, regardless of
// sort/group - the rest of the controls below only ever see the remainder
const pinnedLists = computed(() => filteredLists.value.filter((l) => l.is_pinned))
const unpinnedLists = computed(() => filteredLists.value.filter((l) => !l.is_pinned))

const { sortBy, groupBy, sortOptions, groupOptions, sortedItems: visibleLists, groupedItems: groupedLists } =
  useListControls<ListRow>(
    unpinnedLists,
    {
      custom: { label: 'Custom order', compare: (a, b) => a.sort_order - b.sort_order },
      'name-asc': { label: 'Name (A–Z)', compare: (a, b) => a.name.localeCompare(b.name) },
      'name-desc': { label: 'Name (Z–A)', compare: (a, b) => b.name.localeCompare(a.name) },
      'created-desc': { label: 'Newest first', compare: (a, b) => b.created_at.localeCompare(a.created_at) },
      'created-asc': { label: 'Oldest first', compare: (a, b) => a.created_at.localeCompare(b.created_at) },
    },
    {
      category: {
        label: 'Category',
        getKeys: (l) =>
          l.list_category_links.length > 0 ? l.list_category_links.map((lc) => lc.list_categories!.name) : ['Uncategorized'],
      },
      tag: {
        label: 'Tag',
        getKeys: (l) => (l.list_tags.length > 0 ? l.list_tags.map((lt) => lt.tags!.name) : ['Untagged']),
      },
    },
    { sortBy: viewPrefs.value?.lists_sort_by, groupBy: viewPrefs.value?.lists_group_by },
  )

watch(sortBy, (v) => {
  if (user.value) supabase.from('users').update({ lists_sort_by: v }).eq('id', user.value.sub)
})
watch(groupBy, (v) => {
  if (user.value) supabase.from('users').update({ lists_group_by: v }).eq('id', user.value.sub)
})

// custom order needs its own mutable local array - visibleLists is a
// computed from useListControls and can't be a drag v-model target
const customOrderList = ref<ListRow[]>([])
watchEffect(() => {
  if (sortBy.value === 'custom') {
    customOrderList.value = [...visibleLists.value]
  }
})

let listPersistQueue: Promise<unknown> = Promise.resolve()
function persistListOrder() {
  listPersistQueue = listPersistQueue.then(async () => {
    await Promise.all(
      customOrderList.value.map((l) => supabase.from('lists').update({ sort_order: l.sort_order }).eq('id', l.id)),
    )
  })
}

function onListReorder() {
  customOrderList.value.forEach((l, i) => {
    l.sort_order = i
  })
  persistListOrder()
}

const newName = ref('')
const newListType = ref<'checklist' | 'bullet' | 'numbered' | 'note'>('checklist')
const listTypeOptions = [
  { label: 'Checklist', value: 'checklist' },
  { label: 'Bullet list', value: 'bullet' },
  { label: 'Numbered list', value: 'numbered' },
  { label: 'Note', value: 'note' },
]
const error = ref('')
const creating = ref(false)

async function createList() {
  if (creating.value) return // already in flight - ignore a second click/Enter
  if (!space.value) return
  error.value = ''
  creating.value = true
  const { data, error: insertError } = await supabase
    .from('lists')
    .insert({ space_id: space.value.id, name: newName.value.trim(), list_type: newListType.value })
    .select('id')
    .single()
  if (insertError || !data) {
    creating.value = false
    error.value = insertError?.message ?? 'Failed to create list'
    return
  }
  // leave `creating` true until navigation completes, so the button stays
  // disabled for the whole transition instead of re-enabling momentarily
  await navigateTo(`/lists/${data.id}?new=1`)
}

async function setStatus(id: string, status: 'active' | 'archived') {
  await supabase.from('lists').update({ status }).eq('id', id)
  await refresh()
}

async function togglePinned(id: string, isPinned: boolean) {
  await supabase.from('lists').update({ is_pinned: !isPinned }).eq('id', id)
  await refresh()
}

const displayMode = ref<'row' | 'tile'>('row')

async function deleteList(id: string) {
  const deletedAt = new Date().toISOString()
  await supabase.from('lists').update({ deleted_at: deletedAt }).eq('id', id)
  await supabase.from('list_items').update({ deleted_at: deletedAt }).eq('list_id', id).is('deleted_at', null)
  await refresh()
}
</script>

<template>
  <div class="mx-auto max-w-4xl">
    <div class="mb-4 flex justify-end">
      <UButton to="/list-categories" variant="outline" size="sm">Manage list categories</UButton>
    </div>

    <form class="mb-1 flex gap-2" @submit.prevent="createList">
      <UInput v-model="newName" placeholder="New list name" required class="flex-1" />
      <USelect v-model="newListType" :items="listTypeOptions" value-key="value" class="w-40" />
      <UButton type="submit" :loading="creating">Add</UButton>
    </form>
    <p class="text-muted mb-6 text-xs">List type can't be changed after creation.</p>

    <p v-if="error" class="mb-4 text-sm text-red-500">{{ error }}</p>

    <div class="mb-4 flex flex-col gap-2 border-b border-default pb-2 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex flex-wrap gap-2">
        <button
          v-for="tab in typeTabs"
          :key="tab.value"
          type="button"
          class="border-b-2 px-3 py-2 text-sm font-medium"
          :class="
            typeTab === tab.value
              ? 'border-primary text-primary'
              : 'border-transparent text-muted hover:text-default'
          "
          @click="typeTab = tab.value"
        >
          {{ tab.label }}
        </button>
      </div>

      <div class="flex flex-wrap gap-2">
        <UButton size="sm" :variant="statusFilter === 'active' ? 'solid' : 'ghost'" @click="statusFilter = 'active'">
          <UIcon name="i-lucide-list" class="sm:hidden" />
          <span class="hidden sm:inline">Active</span>
        </UButton>
        <UButton
          size="sm"
          :variant="statusFilter === 'archived' ? 'solid' : 'ghost'"
          @click="statusFilter = 'archived'"
        >
          <UIcon name="i-lucide-archive" class="sm:hidden" />
          <span class="hidden sm:inline">Archived</span>
        </UButton>
        <UButton
          size="sm"
          :variant="displayMode === 'row' ? 'solid' : 'ghost'"
          icon="i-lucide-rows-3"
          title="List view"
          @click="displayMode = 'row'"
        />
        <UButton
          size="sm"
          :variant="displayMode === 'tile' ? 'solid' : 'ghost'"
          icon="i-lucide-layout-grid"
          title="Tile view"
          @click="displayMode = 'tile'"
        />
      </div>
    </div>

    <div class="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
      <div>
        <label class="text-muted mb-1 block text-xs">Sort by</label>
        <USelect v-model="sortBy" :items="sortOptions" class="w-full" />
      </div>
      <div>
        <label class="text-muted mb-1 block text-xs">Group by</label>
        <USelect v-model="groupBy" :items="groupOptions" class="w-full" />
      </div>
      <div>
        <label class="text-muted mb-1 block text-xs">Filter by category</label>
        <AutoCloseInputMenu
          v-model="filterCategories"
          :items="categoryOptions ?? []"
          multiple
          label-key="name"
          placeholder="Any category"
          class="w-full"
        />
      </div>
      <div>
        <label class="text-muted mb-1 block text-xs">Filter by tag</label>
        <AutoCloseInputMenu
          v-model="filterTags"
          :items="tagOptions ?? []"
          multiple
          label-key="name"
          placeholder="Any tag"
          class="w-full"
        />
      </div>
    </div>

    <div v-if="pinnedLists.length > 0" class="mb-4">
      <h2 class="mb-2 flex items-center gap-1 text-sm font-semibold text-muted">
        <UIcon name="i-lucide-pin" class="size-3.5" /> Pinned
      </h2>
      <div :class="displayMode === 'tile' ? 'grid grid-cols-2 gap-3 lg:grid-cols-3' : 'flex flex-col gap-2'">
        <ListCard
          v-for="list in pinnedLists"
          :key="list.id"
          :list="list"
          :display-mode="displayMode"
          :show-type-badge="typeTab === 'all'"
          :type-label="LIST_TYPE_LABELS[list.list_type]!"
          :type-color="LIST_TYPE_COLORS[list.list_type]!"
          :draggable-handle="false"
          @toggle-pin="togglePinned(list.id, list.is_pinned)"
          @set-status="(status) => setStatus(list.id, status)"
          @delete="deleteList(list.id)"
        />
      </div>
    </div>

    <ClientOnly v-if="sortBy === 'custom'">
    <draggable
      v-model="customOrderList"
      item-key="id"
      :tag="displayMode === 'tile' ? 'div' : 'ul'"
      :class="displayMode === 'tile' ? 'grid grid-cols-2 gap-3 lg:grid-cols-3' : 'flex flex-col gap-2'"
      handle=".drag-handle"
      @change="onListReorder"
    >
      <template #item="{ element: list }">
        <ListCard
          :list="list"
          :display-mode="displayMode"
          :show-type-badge="typeTab === 'all'"
          :type-label="LIST_TYPE_LABELS[list.list_type]!"
          :type-color="LIST_TYPE_COLORS[list.list_type]!"
          :draggable-handle="displayMode === 'row'"
          @toggle-pin="togglePinned(list.id, list.is_pinned)"
          @set-status="(status) => setStatus(list.id, status)"
          @delete="deleteList(list.id)"
        />
      </template>
      <template #footer>
        <p v-if="customOrderList.length === 0" class="text-muted text-sm">No {{ statusFilter }} lists match.</p>
      </template>
    </draggable>
    <template #fallback>
      <!-- vuedraggable is client-only (see import above) - this static,
           non-reorderable render is what SSR/pre-hydration shows instead,
           same markup as the plain visibleLists branch further down -->
      <div :class="displayMode === 'tile' ? 'grid grid-cols-2 gap-3 lg:grid-cols-3' : 'flex flex-col gap-2'">
        <ListCard
          v-for="list in visibleLists"
          :key="list.id"
          :list="list"
          :display-mode="displayMode"
          :show-type-badge="typeTab === 'all'"
          :type-label="LIST_TYPE_LABELS[list.list_type]!"
          :type-color="LIST_TYPE_COLORS[list.list_type]!"
          :draggable-handle="false"
          @toggle-pin="togglePinned(list.id, list.is_pinned)"
          @set-status="(status) => setStatus(list.id, status)"
          @delete="deleteList(list.id)"
        />
        <p v-if="visibleLists.length === 0" class="text-muted text-sm">No {{ statusFilter }} lists match.</p>
      </div>
    </template>
    </ClientOnly>

    <template v-else-if="groupedLists">
      <div v-for="[groupName, groupLists] in groupedLists" :key="groupName" class="mb-4">
        <h2 class="mb-2 text-sm font-semibold text-muted">{{ groupName }}</h2>
        <div :class="displayMode === 'tile' ? 'grid grid-cols-2 gap-3 lg:grid-cols-3' : 'flex flex-col gap-2'">
          <ListCard
            v-for="list in groupLists"
            :key="list.id"
            :list="list"
            :display-mode="displayMode"
            :show-type-badge="typeTab === 'all'"
            :type-label="LIST_TYPE_LABELS[list.list_type]!"
            :type-color="LIST_TYPE_COLORS[list.list_type]!"
            :draggable-handle="false"
            @toggle-pin="togglePinned(list.id, list.is_pinned)"
            @set-status="(status) => setStatus(list.id, status)"
            @delete="deleteList(list.id)"
          />
        </div>
      </div>
      <p v-if="groupedLists.length === 0" class="text-muted text-sm">No {{ statusFilter }} lists match.</p>
    </template>

    <div v-else :class="displayMode === 'tile' ? 'grid grid-cols-2 gap-3 lg:grid-cols-3' : 'flex flex-col gap-2'">
      <ListCard
        v-for="list in visibleLists"
        :key="list.id"
        :list="list"
        :display-mode="displayMode"
        :show-type-badge="typeTab === 'all'"
        :type-label="LIST_TYPE_LABELS[list.list_type]!"
        :type-color="LIST_TYPE_COLORS[list.list_type]!"
        :draggable-handle="false"
        @toggle-pin="togglePinned(list.id, list.is_pinned)"
        @set-status="(status) => setStatus(list.id, status)"
        @delete="deleteList(list.id)"
      />
      <p v-if="visibleLists.length === 0" class="text-muted text-sm">No {{ statusFilter }} lists match.</p>
    </div>
  </div>
</template>
