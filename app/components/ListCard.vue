<script setup lang="ts">
type ListRow = {
  id: string
  name: string
  status: 'active' | 'archived'
  list_type: string
  is_pinned: boolean
  notes: string | null
  list_category_links: { list_categories: { id: string; name: string; parent_id: string | null } | null }[]
  list_tags: { tags: { id: string; name: string } | null }[]
  list_items: { id: string; name: string; is_done: boolean; sort_order: number; deleted_at: string | null }[]
}

const props = defineProps<{
  list: ListRow
  // 'row': the compact horizontal list used by every sort/group mode.
  // 'tile': a bigger card with a preview of what's actually in the list.
  displayMode: 'row' | 'tile'
  showTypeBadge: boolean
  typeLabel: string
  typeColor: 'primary' | 'secondary' | 'warning' | 'neutral'
  // show the drag handle - only meaningful for row mode under custom order
  draggableHandle: boolean
}>()

const emit = defineEmits<{
  'set-status': [status: 'active' | 'archived']
  delete: []
  'toggle-pin': []
}>()

const previewItems = computed(() =>
  props.list.list_items
    .filter((li) => !li.deleted_at)
    .sort((a, b) => a.sort_order - b.sort_order),
)
const PREVIEW_LIMIT = 5
</script>

<template>
  <div
    v-if="displayMode === 'row'"
    class="flex items-center justify-between rounded border border-default px-3 py-2"
  >
    <UIcon
      v-if="draggableHandle"
      name="i-lucide-grip-vertical"
      class="drag-handle mr-2 shrink-0 cursor-grab text-muted"
    />
    <NuxtLink :to="`/lists/${list.id}`" class="flex-1">
      <span class="font-medium">{{ list.name }}</span>
      <UBadge v-if="showTypeBadge" size="sm" variant="subtle" :color="typeColor" class="ml-2">
        {{ typeLabel }}
      </UBadge>
      <UBadge
        v-for="lc in list.list_category_links"
        :key="lc.list_categories!.id"
        size="sm"
        :variant="lc.list_categories!.parent_id ? 'subtle' : 'solid'"
        class="ml-2"
      >
        {{ lc.list_categories!.name }}
      </UBadge>
      <UBadge v-for="t in list.list_tags" :key="t.tags!.id" size="sm" variant="outline" class="ml-2">
        {{ t.tags!.name }}
      </UBadge>
    </NuxtLink>
    <div class="flex items-center gap-2">
      <UButton
        size="sm"
        variant="ghost"
        :color="list.is_pinned ? 'primary' : 'neutral'"
        :icon="list.is_pinned ? 'i-lucide-pin-off' : 'i-lucide-pin'"
        :title="list.is_pinned ? 'Unpin' : 'Pin to top'"
        @click="emit('toggle-pin')"
      />
      <UButton
        v-if="list.status === 'active'"
        size="sm"
        variant="ghost"
        icon="i-lucide-archive"
        @click="emit('set-status', 'archived')"
      />
      <UButton v-else size="sm" variant="ghost" icon="i-lucide-archive-restore" @click="emit('set-status', 'active')" />
      <UButton size="sm" variant="ghost" color="error" icon="i-lucide-trash-2" @click="emit('delete')" />
    </div>
  </div>

  <div v-else class="flex flex-col rounded border border-default p-4">
    <NuxtLink :to="`/lists/${list.id}`" class="flex flex-1 flex-col gap-2">
      <span class="font-medium">{{ list.name }}</span>
      <div v-if="showTypeBadge || list.list_category_links.length > 0 || list.list_tags.length > 0" class="flex flex-wrap gap-1">
        <UBadge v-if="showTypeBadge" size="sm" variant="subtle" :color="typeColor">{{ typeLabel }}</UBadge>
        <UBadge
          v-for="lc in list.list_category_links"
          :key="lc.list_categories!.id"
          size="sm"
          :variant="lc.list_categories!.parent_id ? 'subtle' : 'solid'"
        >
          {{ lc.list_categories!.name }}
        </UBadge>
        <UBadge v-for="t in list.list_tags" :key="t.tags!.id" size="sm" variant="outline">{{ t.tags!.name }}</UBadge>
      </div>

      <p v-if="list.list_type === 'note'" class="text-muted line-clamp-3 text-sm whitespace-pre-wrap">
        {{ list.notes || 'Empty note.' }}
      </p>
      <template v-else>
        <ul v-if="previewItems.length > 0" class="text-muted flex flex-col gap-0.5 text-sm">
          <li
            v-for="pi in previewItems.slice(0, PREVIEW_LIMIT)"
            :key="pi.id"
            class="truncate"
            :class="{ 'line-through': pi.is_done }"
          >
            {{ pi.name }}
          </li>
        </ul>
        <p v-else class="text-muted text-sm italic">No items yet.</p>
        <p v-if="previewItems.length > PREVIEW_LIMIT" class="text-muted text-xs">
          +{{ previewItems.length - PREVIEW_LIMIT }} more
        </p>
      </template>
    </NuxtLink>
    <div class="mt-3 flex items-center gap-1 border-t border-default pt-2">
      <UButton
        size="sm"
        variant="ghost"
        :color="list.is_pinned ? 'primary' : 'neutral'"
        :icon="list.is_pinned ? 'i-lucide-pin-off' : 'i-lucide-pin'"
        :title="list.is_pinned ? 'Unpin' : 'Pin to top'"
        @click="emit('toggle-pin')"
      />
      <UButton
        v-if="list.status === 'active'"
        size="sm"
        variant="ghost"
        icon="i-lucide-archive"
        @click="emit('set-status', 'archived')"
      />
      <UButton v-else size="sm" variant="ghost" icon="i-lucide-archive-restore" @click="emit('set-status', 'active')" />
      <UButton size="sm" variant="ghost" color="error" icon="i-lucide-trash-2" class="ml-auto" @click="emit('delete')" />
    </div>
  </div>
</template>
