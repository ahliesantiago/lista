<script setup lang="ts">
import type { TreeGroupBy, TreeSortBy } from '~/composables/useGroupedItemTree'

// vuedraggable's UMD bundle touches browser globals at module-eval time and
// crashes outright in the Cloudflare Workers SSR runtime (no such globals
// there) - deferring the import to the client, behind ClientOnly below, is
// the only way to keep the module out of the server bundle's eval path
const draggable = defineAsyncComponent(() => import('vuedraggable'))

type Option = { id: string; name: string; plural_name?: string | null; aka?: string | null }
type ItemOption = Option & {
  notes: string | null
  item_categories: {
    is_primary: boolean
    is_primary_subcategory: boolean
    categories: { id: string; name: string; parent_id: string | null } | null
  }[]
  item_tags: { is_primary: boolean; tags: { id: string; name: string } | null }[]
}
type CategoryOption = { id: string; name: string; parent_id: string | null }
type UnitOption = {
  id: string
  name_singular: string
  name_plural: string
  abbrev_singular: string | null
  abbrev_plural: string | null
}
const UNIT_FILTER_FIELDS = ['name_singular', 'name_plural', 'abbrev_singular', 'abbrev_plural']

const route = useRoute()
const listId = route.params.id as string

const supabase = useSupabaseClient()
const { data: space } = await useCurrentSpace()

const { data: list } = await useAsyncData(`list-${listId}`, async () => {
  const { data, error } = await supabase
    .from('lists')
    .select(`
      id, name, description, notes, status, move_done_to_bottom, list_type, scheduled_date, sort_by, group_by,
      list_category_links(list_categories(id, name, parent_id)),
      list_tags(tags(id, name))
    `)
    .eq('id', listId)
    .is('deleted_at', null)
    .single()
  if (error) throw error
  return data
})

const pageEntityName = usePageEntityName()
watchEffect(() => {
  pageEntityName.value = list.value?.name ?? null
})
onUnmounted(() => {
  pageEntityName.value = null
})

const { data: listItems } = await useAsyncData(`list-items-${listId}`, async () => {
  const { data, error } = await supabase
    .from('list_items')
    .select(`
      id, name, amount, size, notes, is_done, is_cancelled, item_id, parent_id, sort_order,
      unit:units!list_items_unit_id_fkey(id, name_singular, name_plural),
      list_item_sources(quantity, unit:units(name_singular, name_plural), recipe:recipes(id, name)),
      item:items(name, deleted_at, notes, aka, item_categories(is_primary, is_primary_subcategory, categories(id, name, parent_id)), item_tags(is_primary, tags(id, name)))
    `)
    .eq('list_id', listId)
    .is('deleted_at', null)
    .order('created_at')
  if (error) throw error
  return data
})

type ListItemRow = NonNullable<typeof listItems.value>[number]
type ListItemNode = ListItemRow & { children: ListItemRow[] }

function buildItemTree(all: ListItemRow[]) {
  const byId = new Map(all.map((i) => [i.id, i]))
  const hasValidParent = (item: ListItemRow) => {
    if (!item.parent_id) return false
    const parent = byId.get(item.parent_id)
    return !!parent && !parent.parent_id
  }
  const hadInvalidChain = all.some((i) => i.parent_id && !hasValidParent(i))
  const topLevel = all.filter((i) => !hasValidParent(i)).sort((a, b) => a.sort_order - b.sort_order)
  const tree: ListItemNode[] = topLevel.map((parent) => ({
    ...parent,
    children: all
      .filter((c) => hasValidParent(c) && c.parent_id === parent.id)
      .sort((a, b) => a.sort_order - b.sort_order),
  }))
  return { tree, hadInvalidChain }
}

const itemTree = ref<ListItemNode[]>([])

let itemOrderPersistQueue: Promise<unknown> = Promise.resolve()
function persistItemOrder() {
  itemOrderPersistQueue = itemOrderPersistQueue.then(async () => {
    const updates: Promise<unknown>[] = []
    itemTree.value.forEach((parent, i) => {
      updates.push(supabase.from('list_items').update({ sort_order: i, parent_id: null }).eq('id', parent.id))
      parent.children.forEach((child, j) => {
        updates.push(supabase.from('list_items').update({ sort_order: j, parent_id: parent.id }).eq('id', child.id))
      })
    })
    await Promise.all(updates)
  })
}

{
  const { tree, hadInvalidChain } = buildItemTree(listItems.value ?? [])
  itemTree.value = tree
  if (hadInvalidChain) persistItemOrder()
}

function findItem(id: string): { item: ListItemNode | ListItemRow; parent: ListItemNode | null } | null {
  const topIndex = itemTree.value.findIndex((p) => p.id === id)
  if (topIndex !== -1) return { item: itemTree.value[topIndex]!, parent: null }
  for (const parent of itemTree.value) {
    const child = parent.children.find((c) => c.id === id)
    if (child) return { item: child, parent }
  }
  return null
}

function onItemTreeChange() {
  persistItemOrder()
}

// findItem is keyed by a list_item's own id and returns one node - not
// reusable here, since the same master item_id can appear on multiple
// list_item rows (added twice, or as both a parent and elsewhere)
function forEachNodeWithItem(itemId: string, fn: (node: ListItemNode | ListItemRow) => void) {
  for (const parent of itemTree.value) {
    if (parent.item_id === itemId) fn(parent)
    for (const child of parent.children) {
      if (child.item_id === itemId) fn(child)
    }
  }
}

const {
  setPrimaryCategory: setPrimaryCategoryLink,
  setPrimarySubcategory: setPrimarySubcategoryLink,
  setPrimaryTag: setPrimaryTagLink,
  parentCategoryNameFor,
} = useItemCategorization()

function setPrimaryCategory(itemId: string | null, categoryId: string) {
  if (!itemId) return
  setPrimaryCategoryLink(itemId, categoryId)
  forEachNodeWithItem(itemId, (node) => {
    if (!node.item) return
    node.item.item_categories = node.item.item_categories.map((ic) => ({
      ...ic,
      is_primary: ic.categories?.id === categoryId,
    }))
  })
}

function setPrimarySubcategory(itemId: string | null, categoryId: string) {
  if (!itemId) return
  setPrimarySubcategoryLink(itemId, categoryId)
  forEachNodeWithItem(itemId, (node) => {
    if (!node.item) return
    node.item.item_categories = node.item.item_categories.map((ic) => ({
      ...ic,
      is_primary_subcategory: ic.categories?.id === categoryId,
    }))
  })
}

function setPrimaryTag(itemId: string | null, tagId: string) {
  if (!itemId) return
  setPrimaryTagLink(itemId, tagId)
  forEachNodeWithItem(itemId, (node) => {
    if (!node.item) return
    node.item.item_tags = node.item.item_tags.map((it) => ({ ...it, is_primary: it.tags?.id === tagId }))
  })
}

function indentItem(id: string) {
  const index = itemTree.value.findIndex((p) => p.id === id)
  if (index <= 0) return // nothing to nest under
  const item = itemTree.value[index]!
  if (item.children.length > 0) return // would push its own children to depth 3
  const [removed] = itemTree.value.splice(index, 1)
  itemTree.value[index - 1]!.children.push(removed as ListItemRow)
  persistItemOrder()
}

function outdentItem(id: string, parentId: string) {
  const parentIndex = itemTree.value.findIndex((p) => p.id === parentId)
  if (parentIndex === -1) return
  const parent = itemTree.value[parentIndex]!
  const childIndex = parent.children.findIndex((c) => c.id === id)
  if (childIndex === -1) return
  const [child] = parent.children.splice(childIndex, 1)
  itemTree.value.splice(parentIndex + 1, 0, { ...child!, children: [] })
  persistItemOrder()
}

// --- display: sort / group / done-to-bottom ---

const sortByOptions = [
  { value: 'custom', label: 'Custom order' },
  { value: 'name-asc', label: 'Name (A–Z)' },
]
const groupByOptions = [
  { value: 'none', label: 'None' },
  { value: 'category', label: 'Category' },
  { value: 'category_subcategory', label: 'Category & Subcategory' },
  { value: 'tag', label: 'Tag' },
]
const VALID_SORT_BY: TreeSortBy[] = ['custom', 'name-asc']
const VALID_GROUP_BY: TreeGroupBy[] = ['none', 'category', 'category_subcategory', 'tag']
const sortBy = ref<TreeSortBy>(
  VALID_SORT_BY.includes(list.value?.sort_by as TreeSortBy) ? (list.value!.sort_by as TreeSortBy) : 'custom',
)
const groupBy = ref<TreeGroupBy>(
  VALID_GROUP_BY.includes(list.value?.group_by as TreeGroupBy) ? (list.value!.group_by as TreeGroupBy) : 'none',
)
const moveDoneToBottom = ref(list.value?.move_done_to_bottom ?? false)
watch(sortBy, (v) => saveListField({ sort_by: v }))
watch(groupBy, (v) => saveListField({ group_by: v }))
watch(moveDoneToBottom, (v) => saveListField({ move_done_to_bottom: v }))

const { groupedTree, flatSortedTree, doneNodes, cancelledNodes, groupedDoneNodes, groupedCancelledNodes } =
  useGroupedItemTree(itemTree, sortBy, groupBy, moveDoneToBottom)

const doneSectionOpen = ref(true)
const cancelledSectionOpen = ref(true)

function groupParentName(groupName: string): string | null {
  if (groupBy.value !== 'category_subcategory') return null
  return parentCategoryNameFor(itemCategoryOptions.value ?? [], groupName)
}

// top-level done/cancelled nodes are pulled into one shared section each
// (see doneNodes/cancelledNodes in useGroupedItemTree) rather than getting a
// heading inside every group - a parent's own children still move done/
// cancelled rows to the bottom of just that children list, in place, so
// these two helpers just find the transition point to drop a heading in
// front of there
function isDoneSectionStart<T extends { is_done: boolean }>(nodes: T[] | null | undefined, index: number): boolean {
  if (!nodes) return false
  return moveDoneToBottom.value && !!nodes[index]?.is_done && (index === 0 || !nodes[index - 1]!.is_done)
}

function isCancelledSectionStart<T extends { is_cancelled: boolean }>(
  nodes: T[] | null | undefined,
  index: number,
): boolean {
  if (!nodes) return false
  return moveDoneToBottom.value && !!nodes[index]?.is_cancelled && (index === 0 || !nodes[index - 1]!.is_cancelled)
}

// bullet/numbered lists have no sort/group/done-to-bottom UI at all (see
// addPlainItem below) - they're always in live drag order, so this only
// ever falls through to the grouped/flat read-only branches for checklist
const isLiveCustomOrder = computed(
  () =>
    list.value?.list_type !== 'checklist' ||
    (sortBy.value === 'custom' && groupBy.value === 'none' && !moveDoneToBottom.value),
)

// markers for bullet/numbered rows - top-level numbers, lettered children
// (a classic outline convention), computed from the item's own position
function markerFor(index: number, depth: 0 | 1): string | null {
  if (list.value?.list_type === 'bullet') return depth === 0 ? '•' : '◦'
  if (list.value?.list_type === 'numbered') {
    return depth === 0 ? `${index + 1}.` : `${String.fromCharCode(97 + index)}.`
  }
  return null
}

const { data: itemOptionsInitial } = await useAsyncData('item-options', async () => {
  const { data, error } = await supabase
    .from('items')
    .select(
      'id, name, plural_name, aka, notes, item_categories(is_primary, is_primary_subcategory, categories(id, name, parent_id)), item_tags(is_primary, tags(id, name))',
    )
    .is('deleted_at', null)
    .order('name')
  if (error) throw error
  return data
})
const itemOptions = ref<ItemOption[]>(itemOptionsInitial.value ?? [])

const { data: unitOptions } = await useAsyncData('unit-options', async () => {
  const { data, error } = await supabase
    .from('units')
    .select('id, name_singular, name_plural, abbrev_singular, abbrev_plural')
    .is('deleted_at', null)
    .order('name_singular')
  if (error) throw error
  return data as UnitOption[]
})

// the shared items taxonomy - only used to resolve a "Category & Subcategory"
// grouped item's parent name (groupParentName above); the list's own
// category/subcategory assignment below uses its own dedicated taxonomy
const { data: itemCategoryOptions } = await useAsyncData('category-options', async () => {
  const { data, error } = await supabase
    .from('categories')
    .select('id, name, parent_id')
    .is('deleted_at', null)
    .order('name')
  if (error) throw error
  return data as CategoryOption[]
})

const { data: categoryOptions } = await useAsyncData('list-category-options', async () => {
  const { data, error } = await supabase
    .from('list_categories')
    .select('id, name, parent_id')
    .is('deleted_at', null)
    .order('name')
  if (error) throw error
  return data as CategoryOption[]
})
const topLevelCategoryOptions = computed(() => categoryOptions.value?.filter((c) => !c.parent_id) ?? [])

const tagOptions = ref<Option[]>([])
const { data: tagOptionsInitial } = await useAsyncData('tag-options', async () => {
  const { data, error } = await supabase.from('tags').select('id, name').is('deleted_at', null).order('name')
  if (error) throw error
  return data
})
tagOptions.value = tagOptionsInitial.value ?? []

// --- editable header: name/description/notes/category/tags ---

const name = ref(list.value?.name ?? '')
const description = ref(list.value?.description ?? '')
const notes = ref(list.value?.notes ?? '')
const scheduledDate = ref(list.value?.scheduled_date ?? '')

function formatScheduledDate(dateKey: string) {
  // "T00:00:00" forces local-time parsing - new Date("YYYY-MM-DD") alone is
  // parsed as UTC midnight, which renders as the wrong calendar day in any
  // timezone behind UTC
  return new Date(`${dateKey}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

function clearScheduledDate() {
  scheduledDate.value = ''
  saveListField({ scheduled_date: null })
}

const viewMode = ref<'view' | 'edit'>(route.query.new === '1' ? 'edit' : 'view')

const linkedCategories = list.value?.list_category_links.map((lc) => lc.list_categories!) ?? []
const MAX_CATEGORIES = 2
const MAX_SUBCATEGORIES = 2
const selectedCategories = ref<CategoryOption[]>(linkedCategories.filter((c) => !c.parent_id))
const selectedSubcategories = ref<CategoryOption[]>(linkedCategories.filter((c) => c.parent_id))
const listTags = ref<Option[]>(list.value?.list_tags.map((lt) => lt.tags!) ?? [])

const subcategoryOptions = computed(() => {
  const parentIds = new Set(selectedCategories.value.map((c) => c.id))
  return categoryOptions.value?.filter((c) => c.parent_id && parentIds.has(c.parent_id)) ?? []
})

async function saveListField(patch: Record<string, unknown>) {
  await supabase.from('lists').update(patch).eq('id', listId)
  if (list.value) Object.assign(list.value, patch)
}

// clicking "Done editing" toggles viewMode synchronously, which unmounts
// the name/description/notes inputs - their own @blur handlers can't be
// relied on to fire first (removing a focused element doesn't reliably
// dispatch blur before Vue's patch), so save explicitly on the way out
async function toggleViewMode() {
  if (viewMode.value === 'edit') {
    await saveListField({
      name: name.value,
      description: description.value || null,
      notes: notes.value || null,
      scheduled_date: scheduledDate.value || null,
    })
  }
  viewMode.value = viewMode.value === 'view' ? 'edit' : 'view'
}

watch(selectedCategories, async (newVal, oldVal) => {
  if (newVal.length > MAX_CATEGORIES) {
    selectedCategories.value = newVal.slice(0, MAX_CATEGORIES)
    return
  }
  const parentIds = new Set(newVal.map((c) => c.id))
  selectedSubcategories.value = selectedSubcategories.value.filter(
    (s) => s.parent_id && parentIds.has(s.parent_id),
  )
  const added = newVal.filter((c) => !oldVal.some((o) => o.id === c.id))
  const removed = oldVal.filter((o) => !newVal.some((c) => c.id === o.id))
  if (added.length > 0) {
    await supabase.from('list_category_links').insert(added.map((c) => ({ list_id: listId, category_id: c.id })))
  }
  for (const r of removed) {
    await supabase.from('list_category_links').delete().eq('list_id', listId).eq('category_id', r.id)
  }
})

watch(selectedSubcategories, async (newVal, oldVal) => {
  if (newVal.length > MAX_SUBCATEGORIES) {
    selectedSubcategories.value = newVal.slice(0, MAX_SUBCATEGORIES)
    return
  }
  const added = newVal.filter((c) => !oldVal.some((o) => o.id === c.id))
  const removed = oldVal.filter((o) => !newVal.some((c) => c.id === o.id))
  if (added.length > 0) {
    await supabase.from('list_category_links').insert(added.map((c) => ({ list_id: listId, category_id: c.id })))
  }
  for (const r of removed) {
    await supabase.from('list_category_links').delete().eq('list_id', listId).eq('category_id', r.id)
  }
})

watch(listTags, async (newVal, oldVal) => {
  const added = newVal.filter((t) => !oldVal.some((o) => o.id === t.id))
  const removed = oldVal.filter((o) => !newVal.some((t) => t.id === o.id))
  if (added.length > 0) {
    await supabase.from('list_tags').insert(added.map((t) => ({ list_id: listId, tag_id: t.id })))
  }
  for (const r of removed) {
    await supabase.from('list_tags').delete().eq('list_id', listId).eq('tag_id', r.id)
  }
})

const { onCreateCategoryOption, onCreateSubcategoryOption } = useCategoryCreation(
  'list_categories',
  space,
  categoryOptions,
  selectedCategories,
  selectedSubcategories,
)

async function onCreateListTag(searchTerm: string) {
  if (!space.value) return
  const { data, error: insertError } = await supabase
    .from('tags')
    .insert({ space_id: space.value.id, name: searchTerm })
    .select('id, name')
    .single()
  if (insertError || !data) return
  tagOptions.value.push(data)
  listTags.value.push(data)
}

// --- add item ---

const selectedItem = ref<Option | null>(null)
const itemPickerKey = ref(0)
const addToMasterList = ref(true)
const amount = ref<number | null>(null)
const unitId = ref<string | null>(null)
// single-select dropdowns normally close on their own after a pick, but
// this one doesn't reliably (its :items recomputes on every amount change,
// which seems to confuse the combobox's own open-state tracking) - force it
const unitOpen = ref(false)
const { createUnit } = useUnitCreation(space, unitOptions)
async function onCreateUnit(searchTerm: string) {
  const unit = await createUnit(searchTerm)
  if (unit) unitId.value = unit.id
  // picking "Create" only emits `create`, never `update:model-value`, so
  // this never auto-closes on its own otherwise
  unitOpen.value = false
}
const size = ref('')
const itemNotes = ref('')
// both start hidden; revealed via the "+ Size" link / notes icon button so
// the add form stays one line in the common case, same affordance as edit
const showAddSize = ref(false)
const showAddNotes = ref(false)
const error = ref('')
const adding = ref(false)

const unitOptionsForAmount = computed(
  () =>
    unitOptions.value?.map((u) => ({
      ...u,
      label: amount.value != null && amount.value !== 1 ? u.name_plural : u.name_singular,
    })) ?? [],
)
// the list item can stay linked to a trashed unit (soft delete never
// touches the link); without this, re-opening it for edit would have no
// live option to resolve a label from and fall back to showing the raw id.
const extraEditUnitOption = ref<{ id: string; name_singular: string; name_plural: string } | null>(null)

const { resolveItem } = useResolveMasterItem()

function resetAddForm() {
  selectedItem.value = null
  amount.value = null
  unitId.value = null
  size.value = ''
  itemNotes.value = ''
  showAddSize.value = false
  showAddNotes.value = false
  // force the item picker to remount: its internal search text doesn't
  // reliably clear just from setting the external v-model to null,
  // especially after the create-new-item path.
  itemPickerKey.value++
}

// the same master item can only make sense once per list - find an
// existing (non-nested-duplicate) row linked to it, top-level or child
function findNodeByItemId(itemId: string): ListItemNode | ListItemRow | null {
  for (const parent of itemTree.value) {
    if (parent.item_id === itemId) return parent
    for (const child of parent.children) {
      if (child.item_id === itemId) return child
    }
  }
  return null
}

type PendingAdd = {
  itemId: string | null
  resolvedName: string
  amountValue: number | null
  unitIdValue: string | null
  sizeValue: string | null
  notesValue: string | null
}

const duplicateConfirmOpen = ref(false)
const duplicateExistingNode = ref<ListItemNode | ListItemRow | null>(null)
const duplicatePendingAdd = ref<PendingAdd | null>(null)

async function insertListItem(pending: PendingAdd) {
  const { itemId, resolvedName, amountValue, unitIdValue, sizeValue, notesValue } = pending
  const { data: newRow, error: insertError } = await supabase
    .from('list_items')
    .insert({
      list_id: listId,
      item_id: itemId,
      name: resolvedName,
      amount: amountValue,
      unit_id: unitIdValue,
      size: sizeValue,
      notes: notesValue,
      parent_id: null,
      sort_order: itemTree.value.length,
    })
    .select('id')
    .single()

  if (insertError || !newRow) {
    error.value = insertError?.message ?? 'Failed to add item'
    return
  }

  const unitMatch = unitIdValue ? unitOptions.value?.find((u) => u.id === unitIdValue) ?? null : null
  // a brand-new item (just created via "add to master list") has no
  // category/tag links yet - the option resolveItem() pushes only has
  // {id, name}, so these default to [] rather than crashing on undefined
  const optionMatch = itemId ? itemOptions.value.find((o) => o.id === itemId) : null
  itemTree.value.push({
    id: newRow.id,
    name: resolvedName,
    amount: amountValue,
    size: sizeValue,
    notes: notesValue,
    is_done: false,
    is_cancelled: false,
    item_id: itemId,
    parent_id: null,
    sort_order: itemTree.value.length,
    unit: unitMatch ? { id: unitMatch.id, name_singular: unitMatch.name_singular, name_plural: unitMatch.name_plural } : null,
    list_item_sources: [],
    item: {
      name: resolvedName,
      deleted_at: null,
      notes: optionMatch?.notes ?? null,
      aka: optionMatch?.aka ?? null,
      item_categories: optionMatch?.item_categories ?? [],
      item_tags: optionMatch?.item_tags ?? [],
    },
    children: [],
  })

  resetAddForm()
}

async function addItem() {
  if (adding.value) return // already in flight - ignore a second click/Enter
  if (!space.value || !selectedItem.value || !selectedItem.value.name.trim()) return

  error.value = ''
  adding.value = true

  const { itemId, name: resolvedName } = await resolveItem(
    space.value.id,
    selectedItem.value,
    addToMasterList.value,
    itemOptions,
  )

  if (itemId && unitId.value) {
    await supabase
      .from('item_units')
      .upsert({ item_id: itemId, unit_id: unitId.value }, { ignoreDuplicates: true })
  }

  const pending: PendingAdd = {
    itemId,
    resolvedName,
    amountValue: amount.value,
    unitIdValue: unitId.value,
    sizeValue: size.value.trim() || null,
    notesValue: itemNotes.value.trim() || null,
  }

  const existing = itemId ? findNodeByItemId(itemId) : null
  if (existing) {
    adding.value = false
    duplicateExistingNode.value = existing
    duplicatePendingAdd.value = pending
    duplicateConfirmOpen.value = true
    return
  }

  await insertListItem(pending)
  adding.value = false
}

async function confirmMergeDuplicate() {
  const existing = duplicateExistingNode.value
  const pending = duplicatePendingAdd.value
  if (!existing || !pending) return

  adding.value = true
  // an unset qty on the add form means "one more of these", not "zero more" -
  // without this, confirming here either showed 0 (nothing existed yet) or
  // silently left the existing quantity unchanged (something already did)
  const newAmount = (existing.amount ?? 0) + (pending.amountValue ?? 1)
  const newUnitId = pending.unitIdValue ?? existing.unit?.id ?? null

  await supabase.from('list_items').update({ amount: newAmount, unit_id: newUnitId }).eq('id', existing.id)

  existing.amount = newAmount
  if (newUnitId !== (existing.unit?.id ?? null)) {
    const unitMatch = newUnitId ? unitOptions.value?.find((u) => u.id === newUnitId) ?? null : null
    existing.unit = unitMatch ? { id: unitMatch.id, name_singular: unitMatch.name_singular, name_plural: unitMatch.name_plural } : null
  }

  duplicateConfirmOpen.value = false
  duplicateExistingNode.value = null
  duplicatePendingAdd.value = null
  resetAddForm()
  adding.value = false
}

function cancelDuplicateAdd() {
  duplicateConfirmOpen.value = false
  duplicateExistingNode.value = null
  duplicatePendingAdd.value = null
}

const plainItemName = ref('')

// bullet/numbered items are never linked to the master item table at all -
// no resolveItem(), no item_units, no amount/unit/size
async function addPlainItem() {
  if (adding.value) return // already in flight - ignore a second click/Enter
  if (!plainItemName.value.trim()) return
  error.value = ''
  adding.value = true

  const nameValue = plainItemName.value.trim()
  const { data: newRow, error: insertError } = await supabase
    .from('list_items')
    .insert({ list_id: listId, item_id: null, name: nameValue, parent_id: null, sort_order: itemTree.value.length })
    .select('id')
    .single()

  adding.value = false
  if (insertError || !newRow) {
    error.value = insertError?.message ?? 'Failed to add item'
    return
  }

  itemTree.value.push({
    id: newRow.id,
    name: nameValue,
    amount: null,
    size: null,
    notes: null,
    is_done: false,
    is_cancelled: false,
    item_id: null,
    parent_id: null,
    sort_order: itemTree.value.length,
    unit: null,
    list_item_sources: [],
    item: null,
    children: [],
  })
  plainItemName.value = ''
}

// --- paste a chunk of text to create multiple items at once ---
// splitPastedLines is shared via app/composables/usePastedLines.ts

async function addPlainItems(lines: string[]) {
  const baseIndex = itemTree.value.length
  const { data: newRows, error: insertError } = await supabase
    .from('list_items')
    .insert(lines.map((itemName, i) => ({ list_id: listId, item_id: null, name: itemName, parent_id: null, sort_order: baseIndex + i })))
    .select('id')

  if (insertError || !newRows) {
    error.value = insertError?.message ?? 'Failed to add items'
    return
  }

  newRows.forEach((newRow, i) => {
    itemTree.value.push({
      id: newRow.id,
      name: lines[i]!,
      amount: null,
      size: null,
      notes: null,
      is_done: false,
      is_cancelled: false,
      item_id: null,
      parent_id: null,
      sort_order: baseIndex + i,
      unit: null,
      list_item_sources: [],
      item: null,
      children: [],
    })
  })
}

function onPlainNamePaste(event: ClipboardEvent) {
  const lines = splitPastedLines(event.clipboardData?.getData('text/plain') ?? '')
  if (lines.length < 2) return // a single-line paste behaves exactly as before
  event.preventDefault()
  addPlainItems(lines)
}

type BulkDraftRow = { name: string; addToMasterList: boolean }
const bulkReviewOpen = ref(false)
const bulkDraftRows = ref<BulkDraftRow[]>([])
const bulkSubmitting = ref(false)
const toast = useToast()

function matchFor(itemName: string) {
  const term = itemName.trim().toLowerCase()
  return itemOptions.value.find((o) => o.name.toLowerCase() === term) ?? null
}

function onChecklistNamePaste(event: ClipboardEvent) {
  const lines = splitPastedLines(event.clipboardData?.getData('text/plain') ?? '')
  if (lines.length < 2) return
  event.preventDefault()
  bulkDraftRows.value = lines.map((itemName) => ({ name: itemName, addToMasterList: true }))
  bulkReviewOpen.value = true
}

// mirrors addItem()'s resolveItem() usage, but resolved live per-row
// against the current itemOptions rather than a single picked-or-typed value
async function submitBulkReview() {
  if (bulkSubmitting.value) return // already in flight - ignore a second click
  const rows = bulkDraftRows.value.filter((r) => r.name.trim())
  if (rows.length === 0) {
    bulkReviewOpen.value = false
    return
  }

  bulkSubmitting.value = true
  let skippedCount = 0
  try {
    const resolved: { name: string; itemId: string | null }[] = []
    // same master item can only make sense once per list (see
    // findNodeByItemId) - the single-item add flow confirms a merge via a
    // modal, which isn't practical per-row here, so a bulk add just skips
    // anything already on the list instead of creating a second row for it
    const seenItemIds = new Set(
      itemTree.value
        .flatMap((p) => [p.item_id, ...p.children.map((c) => c.item_id)])
        .filter((id): id is string => !!id),
    )
    for (const row of rows) {
      const rowName = row.name.trim()
      const match = matchFor(rowName)
      if (match) {
        if (seenItemIds.has(match.id)) {
          skippedCount++
          continue
        }
        seenItemIds.add(match.id)
        resolved.push({ name: match.name, itemId: match.id })
        continue
      }
      if (row.addToMasterList && space.value) {
        const { data } = await supabase
          .from('items')
          .insert({ space_id: space.value.id, name: capitalizeFirst(rowName) })
          .select('id, name')
          .single()
        if (data) {
          itemOptions.value.push({ id: data.id, name: data.name, item_categories: [], item_tags: [] })
          seenItemIds.add(data.id)
          resolved.push({ name: data.name, itemId: data.id })
          continue
        }
      }
      resolved.push({ name: rowName, itemId: null })
    }

    if (resolved.length === 0) {
      bulkReviewOpen.value = false
      bulkDraftRows.value = []
      if (skippedCount > 0) {
        toast.add({
          title: `${skippedCount} item${skippedCount === 1 ? '' : 's'} skipped`,
          description: 'Already on this list.',
          color: 'warning',
        })
      }
      return
    }

    const baseIndex = itemTree.value.length
    const { data: newRows, error: insertError } = await supabase
      .from('list_items')
      .insert(
        resolved.map((r, i) => ({
          list_id: listId,
          item_id: r.itemId,
          name: r.name,
          parent_id: null,
          sort_order: baseIndex + i,
        })),
      )
      .select('id')

    if (insertError || !newRows) {
      error.value = insertError?.message ?? 'Failed to add items'
      return
    }

    newRows.forEach((newRow, i) => {
      const r = resolved[i]!
      const optionMatch = r.itemId ? itemOptions.value.find((o) => o.id === r.itemId) : null
      itemTree.value.push({
        id: newRow.id,
        name: r.name,
        amount: null,
        size: null,
        notes: null,
        is_done: false,
        is_cancelled: false,
        item_id: r.itemId,
        parent_id: null,
        sort_order: baseIndex + i,
        unit: null,
        list_item_sources: [],
        item: {
          name: r.name,
          deleted_at: null,
          notes: optionMatch?.notes ?? null,
          aka: optionMatch?.aka ?? null,
          item_categories: optionMatch?.item_categories ?? [],
          item_tags: optionMatch?.item_tags ?? [],
        },
        children: [],
      })
    })

    toast.add({
      title: `Added ${resolved.length} item${resolved.length === 1 ? '' : 's'}`,
      description: skippedCount > 0 ? `${skippedCount} skipped - already on this list.` : undefined,
      color: skippedCount > 0 ? 'warning' : 'success',
    })
  } finally {
    bulkSubmitting.value = false
  }

  bulkReviewOpen.value = false
  bulkDraftRows.value = []
}

// done and cancelled are mutually exclusive - marking one clears the other
async function toggleDone(id: string, isDone: boolean) {
  const nextDone = !isDone
  const patch: { is_done: boolean; is_cancelled?: boolean } = { is_done: nextDone }
  if (nextDone) patch.is_cancelled = false
  await supabase.from('list_items').update(patch).eq('id', id)
  const found = findItem(id)
  if (found) {
    found.item.is_done = nextDone
    if (nextDone) found.item.is_cancelled = false
  }
}

async function toggleCancelled(id: string, isCancelled: boolean) {
  const nextCancelled = !isCancelled
  const patch: { is_cancelled: boolean; is_done?: boolean } = { is_cancelled: nextCancelled }
  if (nextCancelled) patch.is_done = false
  await supabase.from('list_items').update(patch).eq('id', id)
  const found = findItem(id)
  if (found) {
    found.item.is_cancelled = nextCancelled
    if (nextCancelled) found.item.is_done = false
  }
}

// only touches completion state - cancelled items are a separate bucket
// this shouldn't reach into at all, in either direction
async function checkAll(done: boolean) {
  await supabase.from('list_items').update({ is_done: done }).eq('list_id', listId).eq('is_cancelled', false)
  for (const parent of itemTree.value) {
    if (!parent.is_cancelled) parent.is_done = done
    for (const child of parent.children) {
      if (!child.is_cancelled) child.is_done = done
    }
  }
}

async function removeItem(id: string) {
  const deletedAt = new Date().toISOString()
  await supabase.from('list_items').update({ deleted_at: deletedAt }).eq('id', id)
  // mirrors deleteList()'s cascade to list_items - a removed parent's
  // children would otherwise be left dangling, invisible under a hidden row
  await supabase.from('list_items').update({ deleted_at: deletedAt }).eq('parent_id', id).is('deleted_at', null)

  const topIndex = itemTree.value.findIndex((p) => p.id === id)
  if (topIndex !== -1) {
    // removing the whole parent node removes its children array with it,
    // matching the DB cascade above - no separate splice needed for them
    itemTree.value.splice(topIndex, 1)
    return
  }
  for (const parent of itemTree.value) {
    const childIndex = parent.children.findIndex((c) => c.id === id)
    if (childIndex !== -1) {
      parent.children.splice(childIndex, 1)
      break
    }
  }
}

// --- bulk select / delete ---
// bulkEditMode gates the whole feature: while on, the left checkbox/marker
// slot on every ListItemRow is repurposed for selection instead of its
// normal per-variant behavior (is_done toggle, or a bare marker)
const bulkEditMode = ref(false)
function toggleBulkEditMode() {
  bulkEditMode.value = !bulkEditMode.value
  if (!bulkEditMode.value) selectedItemIds.value.clear()
}

const selectedItemIds = ref<Set<string>>(new Set())
function toggleItemSelected(id: string) {
  if (selectedItemIds.value.has(id)) selectedItemIds.value.delete(id)
  else selectedItemIds.value.add(id)
}

const allItemIds = computed(() => {
  const ids: string[] = []
  for (const parent of itemTree.value) {
    ids.push(parent.id)
    for (const child of parent.children) ids.push(child.id)
  }
  return ids
})
const allItemsSelected = computed(
  () => allItemIds.value.length > 0 && allItemIds.value.every((id) => selectedItemIds.value.has(id)),
)
function toggleSelectAll() {
  selectedItemIds.value = allItemsSelected.value ? new Set() : new Set(allItemIds.value)
}

const selectedItemNames = computed(() => {
  const names: string[] = []
  for (const parent of itemTree.value) {
    if (selectedItemIds.value.has(parent.id)) names.push(parent.item?.name ?? parent.name)
    for (const child of parent.children) {
      if (selectedItemIds.value.has(child.id)) names.push(child.item?.name ?? child.name)
    }
  }
  return names
})

const bulkDeleteConfirmOpen = ref(false)
function openBulkDeleteConfirm() {
  if (selectedItemIds.value.size === 0) return
  bulkDeleteConfirmOpen.value = true
}

const bulkDeletingItems = ref(false)
async function bulkDeleteItems() {
  if (bulkDeletingItems.value) return // already in flight - ignore a second click
  const ids = [...selectedItemIds.value]
  if (ids.length === 0) return

  bulkDeletingItems.value = true
  try {
    const deletedAt = new Date().toISOString()
    await supabase.from('list_items').update({ deleted_at: deletedAt }).in('id', ids)
    // same cascade as removeItem() - a selected parent's children (even if
    // not themselves selected) would otherwise be left dangling
    await supabase.from('list_items').update({ deleted_at: deletedAt }).in('parent_id', ids).is('deleted_at', null)
  } finally {
    bulkDeletingItems.value = false
  }

  // splice in place (reverse order so earlier indices stay valid) - never
  // reassign itemTree.value or a parent's children to a new array, same
  // invariant every other mutation on this page already follows
  for (let i = itemTree.value.length - 1; i >= 0; i--) {
    if (selectedItemIds.value.has(itemTree.value[i]!.id)) itemTree.value.splice(i, 1)
  }
  for (const parent of itemTree.value) {
    for (let j = parent.children.length - 1; j >= 0; j--) {
      if (selectedItemIds.value.has(parent.children[j]!.id)) parent.children.splice(j, 1)
    }
  }
  selectedItemIds.value.clear()
  bulkDeleteConfirmOpen.value = false
}

// --- edit item inline ---
type EditDraft = {
  name: string
  isListOnly: boolean
  amount: number | null
  unitId: string | null
  size: string
  notes: string
}

const editingItemId = ref<string | null>(null)
const editDraft = ref<EditDraft | null>(null)

function startEdit(li: NonNullable<typeof listItems.value>[number]) {
  editingItemId.value = li.id
  editDraft.value = {
    name: li.name,
    isListOnly: !li.item_id,
    amount: li.amount,
    unitId: li.unit?.id ?? null,
    size: li.size ?? '',
    notes: li.notes ?? '',
  }
  extraEditUnitOption.value = li.unit ?? null
}

function cancelEdit() {
  editingItemId.value = null
  editDraft.value = null
}

async function onCreateEditDraftUnit(searchTerm: string) {
  const unit = await createUnit(searchTerm)
  if (unit && editDraft.value) editDraft.value.unitId = unit.id
}

async function saveEdit(id: string) {
  const draft = editDraft.value
  if (!draft) return
  const sizeValue = draft.size.trim() || null
  const notesValue = draft.notes.trim() || null
  await supabase
    .from('list_items')
    .update({
      ...(draft.isListOnly ? { name: draft.name.trim() } : {}),
      amount: draft.amount,
      unit_id: draft.unitId,
      size: sizeValue,
      notes: notesValue,
    })
    .eq('id', id)

  const found = findItem(id)
  if (found) {
    if (draft.isListOnly) found.item.name = draft.name.trim()
    found.item.amount = draft.amount
    found.item.size = sizeValue
    found.item.notes = notesValue
    const unitMatch = draft.unitId
      ? (unitOptions.value?.find((u) => u.id === draft.unitId) ?? extraEditUnitOption.value)
      : null
    found.item.unit = unitMatch
      ? { id: unitMatch.id, name_singular: unitMatch.name_singular, name_plural: unitMatch.name_plural }
      : null
  }
  editingItemId.value = null
  editDraft.value = null
}

// --- list-level actions ---

async function setStatus(status: 'active' | 'archived') {
  await saveListField({ status })
  await navigateTo('/lists')
}

async function deleteList() {
  const deletedAt = new Date().toISOString()
  await supabase.from('lists').update({ deleted_at: deletedAt }).eq('id', listId)
  await supabase.from('list_items').update({ deleted_at: deletedAt }).eq('list_id', listId).is('deleted_at', null)
  await navigateTo('/lists')
}
</script>

<template>
  <div v-if="list" class="mx-auto max-w-2xl">
    <div class="mb-4 flex flex-col items-start justify-between gap-4 sm:flex-row">
      <div v-if="viewMode === 'view'" class="flex-1">
        <h1 class="mb-1 text-lg font-semibold">{{ list.name }}</h1>
        <p v-if="list.description" class="text-muted mb-2 text-sm">{{ list.description }}</p>
        <p v-if="list.notes && list.list_type !== 'note'" class="text-muted mb-2 text-sm">{{ list.notes }}</p>
        <p v-if="list.list_type === 'note' && list.notes" class="mb-2 whitespace-pre-wrap">{{ list.notes }}</p>
        <p v-if="list.scheduled_date" class="text-muted mb-2 flex items-center gap-1.5 text-sm">
          <UIcon name="i-lucide-calendar" class="size-4" />
          {{ formatScheduledDate(list.scheduled_date) }}
        </p>
        <div class="flex flex-wrap gap-1">
          <UBadge v-for="c in selectedCategories" :key="c.id" size="sm" variant="solid">{{ c.name }}</UBadge>
          <UBadge v-for="c in selectedSubcategories" :key="c.id" size="sm" variant="subtle">{{ c.name }}</UBadge>
          <UBadge v-for="t in listTags" :key="t.id" size="sm" variant="outline">{{ t.name }}</UBadge>
        </div>
      </div>
      <div v-else class="flex-1">
        <UInput
          v-model="name"
          class="mb-2 w-full text-lg font-semibold"
          @blur="saveListField({ name })"
        />
        <UTextarea
          v-model="description"
          placeholder="Description (optional)"
          class="mb-2 w-full"
          @blur="saveListField({ description: description || null })"
        />
        <UTextarea
          v-if="list.list_type === 'note'"
          v-model="notes"
          placeholder="Write your note..."
          :rows="12"
          class="mb-2 w-full"
          @blur="saveListField({ notes: notes || null })"
        />
        <UInput
          v-else
          v-model="notes"
          placeholder="Notes (optional)"
          class="mb-2 w-full"
          @blur="saveListField({ notes: notes || null })"
        />
        <UFormField label="Schedule" hint="Optional" class="mb-2">
          <div class="flex items-center gap-2">
            <UInput
              v-model="scheduledDate"
              type="date"
              class="w-44"
              @blur="saveListField({ scheduled_date: scheduledDate || null })"
            />
            <UButton v-if="scheduledDate" size="sm" variant="ghost" icon="i-lucide-x" title="Clear" @click="clearScheduledDate" />
          </div>
        </UFormField>
        <div class="mb-2 flex flex-col gap-2 sm:flex-row">
          <UFormField label="Categories" hint="Up to 2 (optional)" class="flex-1">
            <AutoCloseInputMenu
              v-model="selectedCategories"
              :items="topLevelCategoryOptions"
              multiple
              create-item
              label-key="name"
              class="w-full"
              @create="onCreateCategoryOption"
            />
          </UFormField>
          <UFormField label="Subcategories" hint="Up to 2 (optional)" class="flex-1">
            <AutoCloseInputMenu
              v-model="selectedSubcategories"
              :items="subcategoryOptions"
              multiple
              create-item
              label-key="name"
              placeholder="Pick a category first"
              class="w-full"
              @create="onCreateSubcategoryOption"
            />
          </UFormField>
        </div>
        <UFormField label="Tags" hint="Optional">
          <AutoCloseInputMenu
            v-model="listTags"
            :items="tagOptions"
            multiple
            create-item
            label-key="name"
            class="w-full"
            @create="onCreateListTag"
          />
        </UFormField>
      </div>
      <div class="flex shrink-0 flex-wrap items-center gap-2">
        <UButton size="sm" variant="outline" @click="toggleViewMode">
          {{ viewMode === 'view' ? 'Edit' : 'Done editing' }}
        </UButton>
        <UButton v-if="list.status === 'active'" size="sm" variant="outline" @click="setStatus('archived')">
          Archive
        </UButton>
        <UButton v-else size="sm" variant="outline" @click="setStatus('active')">Unarchive</UButton>
        <UButton size="sm" variant="outline" color="error" @click="deleteList">Delete list</UButton>
      </div>
    </div>

    <template v-if="list.list_type !== 'note'">
    <div
      v-if="viewMode === 'edit'"
      class="mb-4 flex flex-wrap items-center gap-2"
      :class="bulkEditMode ? 'sticky top-0 z-10 bg-default py-2' : ''"
    >
      <template v-if="list.list_type === 'checklist'">
        <UButton size="sm" variant="ghost" @click="checkAll(true)">Check all</UButton>
        <UButton size="sm" variant="ghost" @click="checkAll(false)">Uncheck all</UButton>
      </template>

      <div class="ml-auto flex flex-wrap items-center gap-2">
        <UButton size="sm" variant="outline" @click="toggleBulkEditMode">
          {{ bulkEditMode ? 'Done selecting' : 'Select multiple' }}
        </UButton>
        <template v-if="bulkEditMode">
          <UButton size="sm" variant="outline" @click="toggleSelectAll">
            {{ allItemsSelected ? 'Unselect all' : 'Select all' }}
          </UButton>
          <UButton
            size="sm"
            variant="outline"
            color="error"
            :disabled="selectedItemIds.size === 0"
            :loading="bulkDeletingItems"
            @click="openBulkDeleteConfirm"
          >
            Delete{{ selectedItemIds.size > 0 ? ` (${selectedItemIds.size})` : '' }}
          </UButton>
        </template>
      </div>
    </div>

    <template v-if="list.list_type === 'checklist'">
    <div class="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
      <div>
        <label class="text-muted mb-1 block text-xs">Sort by</label>
        <USelect v-model="sortBy" :items="sortByOptions" class="w-full" />
      </div>
      <div>
        <label class="text-muted mb-1 block text-xs">Group by</label>
        <USelect v-model="groupBy" :items="groupByOptions" class="w-full" />
      </div>
      <div class="flex items-end">
        <USwitch v-model="moveDoneToBottom" label="Move crossed-off items to the bottom" />
      </div>
    </div>
    <p v-if="!isLiveCustomOrder && sortBy === 'custom'" class="text-muted mb-4 text-xs">
      Drag-and-drop reordering and nesting are only available with custom order, no grouping, and crossed-off items kept in place.
    </p>
    </template>

    <form
      v-if="list.list_type === 'checklist'"
      class="mb-6 flex flex-col gap-2 rounded border border-default p-3 sm:flex-row sm:flex-wrap sm:items-start"
      @submit.prevent="addItem"
      @paste="onChecklistNamePaste"
    >
      <div class="sm:min-w-48 sm:flex-1">
        <ItemMasterListField
          :key="itemPickerKey"
          v-model:item="selectedItem"
          v-model:add-to-master-list="addToMasterList"
          :item-options="itemOptions"
        />
      </div>
      <div class="flex flex-wrap items-center gap-1">
        <UInputNumber
          v-model="amount"
          placeholder="0"
          :min="0"
          :increment="{ size: 'xs' }"
          :decrement="{ size: 'xs' }"
          class="w-24"
        />
        <USelectMenu
          v-model="unitId"
          v-model:open="unitOpen"
          :items="unitOptionsForAmount"
          create-item
          value-key="id"
          label-key="label"
          :filter-fields="UNIT_FILTER_FIELDS"
          placeholder="Unit"
          class="flex-1 sm:w-28 sm:flex-none"
          @update:model-value="unitOpen = false"
          @create="onCreateUnit"
        />
        <UButton
          v-if="!showAddSize && !size"
          size="sm"
          variant="ghost"
          icon="i-lucide-ruler"
          title="Add size"
          @click="showAddSize = true"
        />
        <UButton
          v-if="!showAddNotes && !itemNotes"
          size="sm"
          variant="ghost"
          icon="i-lucide-notebook-pen"
          title="Add notes"
          @click="showAddNotes = true"
        />
        <UButton type="submit" :loading="adding">Add</UButton>
      </div>

      <div v-if="showAddSize || size || showAddNotes || itemNotes" class="flex w-full items-start gap-2">
        <UInput
          v-if="showAddSize || size"
          v-model="size"
          placeholder="Size"
          :class="showAddNotes || itemNotes ? 'w-28 sm:w-40' : 'flex-1'"
        />
        <UInput v-if="showAddNotes || itemNotes" v-model="itemNotes" placeholder="Notes (optional)" class="flex-1" />
      </div>

      <p v-if="error" class="w-full text-sm text-red-500">{{ error }}</p>
    </form>

    <form
      v-if="list.list_type !== 'checklist'"
      class="mb-6 flex gap-2"
      @submit.prevent="addPlainItem"
      @paste="onPlainNamePaste"
    >
      <UInput v-model="plainItemName" placeholder="New item" class="flex-1" />
      <UButton type="submit" :loading="adding">Add</UButton>
    </form>

    <template v-if="isLiveCustomOrder">
      <ClientOnly>
      <draggable
        v-model="itemTree"
        item-key="id"
        tag="ul"
        class="flex flex-col gap-2"
        handle=".drag-handle"
        :disabled="viewMode !== 'edit'"
        @change="onItemTreeChange"
      >
        <template #item="{ element: li }">
          <li>
            <ListItemRow
              :item="li"
              :variant="list.list_type === 'checklist' ? 'checklist' : 'plain'"
              :marker="markerFor(itemTree.indexOf(li), 0)"
              :nest-button="viewMode === 'edit' && itemTree.indexOf(li) > 0 && li.children.length === 0 ? 'indent' : null"
              :reorderable="viewMode === 'edit'"
              :editing-id="editingItemId"
              :bulk-edit-mode="bulkEditMode"
              :selected="selectedItemIds.has(li.id)"
              v-model:draft="editDraft"
              @create-unit="onCreateEditDraftUnit"
              :unit-options="list.list_type === 'checklist' ? (unitOptions ?? []) : []"
              :extra-edit-unit-option="list.list_type === 'checklist' ? extraEditUnitOption : null"
              @toggle-done="toggleDone(li.id, li.is_done)"
              @toggle-cancelled="toggleCancelled(li.id, li.is_cancelled)"
              @toggle-select="toggleItemSelected(li.id)"
              @start-edit="startEdit(li)"
              @cancel-edit="cancelEdit"
              @save-edit="saveEdit(li.id)"
              @remove="removeItem(li.id)"
              @nest="indentItem(li.id)"
              @switch-category="(categoryId) => setPrimaryCategory(li.item_id, categoryId)"
              @switch-subcategory="(categoryId) => setPrimarySubcategory(li.item_id, categoryId)"
              @switch-tag="(tagId) => setPrimaryTag(li.item_id, tagId)"
            />
            <draggable
              v-if="li.children.length > 0"
              v-model="li.children"
              item-key="id"
              tag="ul"
              class="ml-6 mt-2 flex flex-col gap-2"
              handle=".drag-handle"
              :disabled="viewMode !== 'edit'"
              @change="onItemTreeChange"
            >
              <template #item="{ element: child }">
                <li>
                  <ListItemRow
                    :item="child"
                    :variant="list.list_type === 'checklist' ? 'checklist' : 'plain'"
                    :marker="markerFor(li.children.indexOf(child), 1)"
                    :nest-button="viewMode === 'edit' ? 'outdent' : null"
                    :reorderable="viewMode === 'edit'"
                    :editing-id="editingItemId"
                    :bulk-edit-mode="bulkEditMode"
                    :selected="selectedItemIds.has(child.id)"
                    v-model:draft="editDraft"
                    @create-unit="onCreateEditDraftUnit"
                    :unit-options="list.list_type === 'checklist' ? (unitOptions ?? []) : []"
                    :extra-edit-unit-option="list.list_type === 'checklist' ? extraEditUnitOption : null"
                    @toggle-done="toggleDone(child.id, child.is_done)"
                    @toggle-cancelled="toggleCancelled(child.id, child.is_cancelled)"
                    @toggle-select="toggleItemSelected(child.id)"
                    @start-edit="startEdit(child)"
                    @cancel-edit="cancelEdit"
                    @save-edit="saveEdit(child.id)"
                    @remove="removeItem(child.id)"
                    @nest="outdentItem(child.id, li.id)"
                    @switch-category="(categoryId) => setPrimaryCategory(child.item_id, categoryId)"
                    @switch-subcategory="(categoryId) => setPrimarySubcategory(child.item_id, categoryId)"
                    @switch-tag="(tagId) => setPrimaryTag(child.item_id, tagId)"
                  />
                </li>
              </template>
            </draggable>
          </li>
        </template>
      </draggable>
      <template #fallback>
        <!-- vuedraggable is client-only (see import above) - this static,
             non-reorderable render is what SSR/pre-hydration shows instead;
             it's the same markup as the plain flatSortedTree branch below,
             which is equivalent to itemTree under isLiveCustomOrder's
             conditions (custom sort, no grouping, nothing moved to bottom) -->
        <ul class="flex flex-col gap-2">
          <li v-for="node in flatSortedTree" :key="node.id">
            <ListItemRow
              :item="node"
              :variant="list.list_type === 'checklist' ? 'checklist' : 'plain'"
              :marker="markerFor(itemTree.indexOf(node), 0)"
              :nest-button="null"
              :reorderable="false"
              :editing-id="editingItemId"
              :bulk-edit-mode="bulkEditMode"
              :selected="selectedItemIds.has(node.id)"
              v-model:draft="editDraft"
              @create-unit="onCreateEditDraftUnit"
              :unit-options="list.list_type === 'checklist' ? (unitOptions ?? []) : []"
              :extra-edit-unit-option="list.list_type === 'checklist' ? extraEditUnitOption : null"
              @toggle-done="toggleDone(node.id, node.is_done)"
              @toggle-cancelled="toggleCancelled(node.id, node.is_cancelled)"
              @toggle-select="toggleItemSelected(node.id)"
              @start-edit="startEdit(node)"
              @cancel-edit="cancelEdit"
              @save-edit="saveEdit(node.id)"
              @remove="removeItem(node.id)"
              @switch-category="(categoryId) => setPrimaryCategory(node.item_id, categoryId)"
              @switch-subcategory="(categoryId) => setPrimarySubcategory(node.item_id, categoryId)"
              @switch-tag="(tagId) => setPrimaryTag(node.item_id, tagId)"
            />
            <ul v-if="node.children.length > 0" class="ml-6 mt-2 flex flex-col gap-2">
              <li v-for="child in node.children" :key="child.id">
                <ListItemRow
                  :item="child"
                  :variant="list.list_type === 'checklist' ? 'checklist' : 'plain'"
                  :marker="markerFor(node.children.indexOf(child), 1)"
                  :nest-button="null"
                  :reorderable="false"
                  :editing-id="editingItemId"
                  :bulk-edit-mode="bulkEditMode"
                  :selected="selectedItemIds.has(child.id)"
                  v-model:draft="editDraft"
                  @create-unit="onCreateEditDraftUnit"
                  :unit-options="list.list_type === 'checklist' ? (unitOptions ?? []) : []"
                  :extra-edit-unit-option="list.list_type === 'checklist' ? extraEditUnitOption : null"
                  @toggle-done="toggleDone(child.id, child.is_done)"
                  @toggle-cancelled="toggleCancelled(child.id, child.is_cancelled)"
                  @toggle-select="toggleItemSelected(child.id)"
                  @start-edit="startEdit(child)"
                  @cancel-edit="cancelEdit"
                  @save-edit="saveEdit(child.id)"
                  @remove="removeItem(child.id)"
                  @switch-category="(categoryId) => setPrimaryCategory(child.item_id, categoryId)"
                  @switch-subcategory="(categoryId) => setPrimarySubcategory(child.item_id, categoryId)"
                  @switch-tag="(tagId) => setPrimaryTag(child.item_id, tagId)"
                />
              </li>
            </ul>
          </li>
        </ul>
      </template>
      </ClientOnly>
    </template>
    <template v-else-if="groupedTree">
      <div v-for="[groupName, nodes] in groupedTree" :key="groupName" class="mb-4">
        <p v-if="groupParentName(groupName)" class="text-muted text-xs leading-tight">
          {{ groupParentName(groupName) }}
        </p>
        <h2
          class="mb-2 font-semibold text-muted"
          :class="groupParentName(groupName) ? 'border-default border-l-2 pl-2 text-sm' : 'text-base'"
        >
          {{ groupName }}
        </h2>
        <ul class="flex flex-col gap-2">
          <template v-for="node in nodes" :key="node.id">
            <li>
            <ListItemRow
              :item="node"
              variant="checklist"
              :marker="null"
              :nest-button="null"
              :reorderable="false"
              :editing-id="editingItemId"
              :bulk-edit-mode="bulkEditMode"
              :selected="selectedItemIds.has(node.id)"
              v-model:draft="editDraft"
              @create-unit="onCreateEditDraftUnit"
              :unit-options="unitOptions ?? []"
              :extra-edit-unit-option="extraEditUnitOption"
              @toggle-done="toggleDone(node.id, node.is_done)"
              @toggle-cancelled="toggleCancelled(node.id, node.is_cancelled)"
              @toggle-select="toggleItemSelected(node.id)"
              @start-edit="startEdit(node)"
              @cancel-edit="cancelEdit"
              @save-edit="saveEdit(node.id)"
              @remove="removeItem(node.id)"
              @switch-category="(categoryId) => setPrimaryCategory(node.item_id, categoryId)"
              @switch-subcategory="(categoryId) => setPrimarySubcategory(node.item_id, categoryId)"
              @switch-tag="(tagId) => setPrimaryTag(node.item_id, tagId)"
            />
            <ul v-if="node.children.length > 0" class="ml-6 mt-2 flex flex-col gap-2">
              <template v-for="(child, j) in node.children" :key="child.id">
                <li v-if="isDoneSectionStart(node.children, j)" class="text-muted mt-1 text-sm font-semibold">Done</li>
                <li v-if="isCancelledSectionStart(node.children, j)" class="text-muted mt-1 text-sm font-semibold">
                  Cancelled / Not Needed
                </li>
                <li>
                <ListItemRow
                  :item="child"
                  variant="checklist"
                  :marker="null"
                  :nest-button="null"
                  :reorderable="false"
                  :editing-id="editingItemId"
                  :bulk-edit-mode="bulkEditMode"
                  :selected="selectedItemIds.has(child.id)"
                  v-model:draft="editDraft"
                  @create-unit="onCreateEditDraftUnit"
                  :unit-options="unitOptions ?? []"
                  :extra-edit-unit-option="extraEditUnitOption"
                  @toggle-done="toggleDone(child.id, child.is_done)"
                  @toggle-cancelled="toggleCancelled(child.id, child.is_cancelled)"
                  @toggle-select="toggleItemSelected(child.id)"
                  @start-edit="startEdit(child)"
                  @cancel-edit="cancelEdit"
                  @save-edit="saveEdit(child.id)"
                  @remove="removeItem(child.id)"
                  @switch-category="(categoryId) => setPrimaryCategory(child.item_id, categoryId)"
                  @switch-subcategory="(categoryId) => setPrimarySubcategory(child.item_id, categoryId)"
                  @switch-tag="(tagId) => setPrimaryTag(child.item_id, tagId)"
                />
                </li>
              </template>
            </ul>
            </li>
          </template>
        </ul>
      </div>
    </template>
    <ul v-else class="flex flex-col gap-2">
      <template v-for="node in flatSortedTree" :key="node.id">
        <li>
        <ListItemRow
          :item="node"
          variant="checklist"
          :marker="null"
          :nest-button="null"
          :reorderable="false"
          :editing-id="editingItemId"
          :bulk-edit-mode="bulkEditMode"
          :selected="selectedItemIds.has(node.id)"
          v-model:draft="editDraft"
          @create-unit="onCreateEditDraftUnit"
          :unit-options="unitOptions ?? []"
          :extra-edit-unit-option="extraEditUnitOption"
          @toggle-done="toggleDone(node.id, node.is_done)"
          @toggle-cancelled="toggleCancelled(node.id, node.is_cancelled)"
          @toggle-select="toggleItemSelected(node.id)"
          @start-edit="startEdit(node)"
          @cancel-edit="cancelEdit"
          @save-edit="saveEdit(node.id)"
          @remove="removeItem(node.id)"
          @switch-category="(categoryId) => setPrimaryCategory(node.item_id, categoryId)"
          @switch-subcategory="(categoryId) => setPrimarySubcategory(node.item_id, categoryId)"
          @switch-tag="(tagId) => setPrimaryTag(node.item_id, tagId)"
        />
        <ul v-if="node.children.length > 0" class="ml-6 mt-2 flex flex-col gap-2">
          <template v-for="(child, j) in node.children" :key="child.id">
            <li v-if="isDoneSectionStart(node.children, j)" class="text-muted mt-1 text-sm font-semibold">Done</li>
            <li v-if="isCancelledSectionStart(node.children, j)" class="text-muted mt-1 text-sm font-semibold">
              Cancelled / Not Needed
            </li>
            <li>
            <ListItemRow
              :item="child"
              variant="checklist"
              :marker="null"
              :nest-button="null"
              :reorderable="false"
              :editing-id="editingItemId"
              :bulk-edit-mode="bulkEditMode"
              :selected="selectedItemIds.has(child.id)"
              v-model:draft="editDraft"
              @create-unit="onCreateEditDraftUnit"
              :unit-options="unitOptions ?? []"
              :extra-edit-unit-option="extraEditUnitOption"
              @toggle-done="toggleDone(child.id, child.is_done)"
              @toggle-cancelled="toggleCancelled(child.id, child.is_cancelled)"
              @toggle-select="toggleItemSelected(child.id)"
              @start-edit="startEdit(child)"
              @cancel-edit="cancelEdit"
              @save-edit="saveEdit(child.id)"
              @remove="removeItem(child.id)"
              @switch-category="(categoryId) => setPrimaryCategory(child.item_id, categoryId)"
              @switch-subcategory="(categoryId) => setPrimarySubcategory(child.item_id, categoryId)"
              @switch-tag="(tagId) => setPrimaryTag(child.item_id, tagId)"
            />
            </li>
          </template>
        </ul>
        </li>
      </template>
    </ul>
    <p v-if="itemTree.length === 0" class="text-muted text-sm">No items yet.</p>

    <!-- done/cancelled top-level items are pulled out of every group/list
         above into one shared, collapsible section each - see doneNodes/
         cancelledNodes in useGroupedItemTree -->
    <div v-if="doneNodes.length > 0" class="mb-4">
      <button
        type="button"
        class="text-muted mb-2 flex items-center gap-1 text-base font-semibold"
        @click="doneSectionOpen = !doneSectionOpen"
      >
        <UIcon :name="doneSectionOpen ? 'i-lucide-chevron-down' : 'i-lucide-chevron-right'" class="size-4" />
        Done ({{ doneNodes.length }})
      </button>
      <template v-if="doneSectionOpen">
        <template v-if="groupedDoneNodes">
          <div v-for="[groupName, nodes] in groupedDoneNodes" :key="groupName" class="mb-3">
            <p v-if="groupParentName(groupName)" class="text-muted text-xs leading-tight">
              {{ groupParentName(groupName) }}
            </p>
            <h3
              class="mb-1 font-semibold text-muted"
              :class="groupParentName(groupName) ? 'border-default border-l-2 pl-2 text-xs' : 'text-sm'"
            >
              {{ groupName }}
            </h3>
            <ul class="flex flex-col gap-2">
              <li v-for="node in nodes" :key="node.id">
                <ListItemRow
                  :item="node"
                  variant="checklist"
                  :marker="null"
                  :nest-button="null"
                  :reorderable="false"
                  :editing-id="editingItemId"
                  :bulk-edit-mode="bulkEditMode"
                  :selected="selectedItemIds.has(node.id)"
                  v-model:draft="editDraft"
                  @create-unit="onCreateEditDraftUnit"
                  :unit-options="unitOptions ?? []"
                  :extra-edit-unit-option="extraEditUnitOption"
                  @toggle-done="toggleDone(node.id, node.is_done)"
                  @toggle-cancelled="toggleCancelled(node.id, node.is_cancelled)"
                  @toggle-select="toggleItemSelected(node.id)"
                  @start-edit="startEdit(node)"
                  @cancel-edit="cancelEdit"
                  @save-edit="saveEdit(node.id)"
                  @remove="removeItem(node.id)"
                  @switch-category="(categoryId) => setPrimaryCategory(node.item_id, categoryId)"
                  @switch-subcategory="(categoryId) => setPrimarySubcategory(node.item_id, categoryId)"
                  @switch-tag="(tagId) => setPrimaryTag(node.item_id, tagId)"
                />
                <ul v-if="node.children.length > 0" class="ml-6 mt-2 flex flex-col gap-2">
                  <li v-for="child in node.children" :key="child.id">
                    <ListItemRow
                      :item="child"
                      variant="checklist"
                      :marker="null"
                      :nest-button="null"
                      :reorderable="false"
                      :editing-id="editingItemId"
                      :bulk-edit-mode="bulkEditMode"
                      :selected="selectedItemIds.has(child.id)"
                      v-model:draft="editDraft"
                      @create-unit="onCreateEditDraftUnit"
                      :unit-options="unitOptions ?? []"
                      :extra-edit-unit-option="extraEditUnitOption"
                      @toggle-done="toggleDone(child.id, child.is_done)"
                      @toggle-cancelled="toggleCancelled(child.id, child.is_cancelled)"
                      @toggle-select="toggleItemSelected(child.id)"
                      @start-edit="startEdit(child)"
                      @cancel-edit="cancelEdit"
                      @save-edit="saveEdit(child.id)"
                      @remove="removeItem(child.id)"
                      @switch-category="(categoryId) => setPrimaryCategory(child.item_id, categoryId)"
                      @switch-subcategory="(categoryId) => setPrimarySubcategory(child.item_id, categoryId)"
                      @switch-tag="(tagId) => setPrimaryTag(child.item_id, tagId)"
                    />
                  </li>
                </ul>
              </li>
            </ul>
          </div>
        </template>
        <ul v-else class="flex flex-col gap-2">
          <li v-for="node in doneNodes" :key="node.id">
            <ListItemRow
              :item="node"
              variant="checklist"
              :marker="null"
              :nest-button="null"
              :reorderable="false"
              :editing-id="editingItemId"
              :bulk-edit-mode="bulkEditMode"
              :selected="selectedItemIds.has(node.id)"
              v-model:draft="editDraft"
              @create-unit="onCreateEditDraftUnit"
              :unit-options="unitOptions ?? []"
              :extra-edit-unit-option="extraEditUnitOption"
              @toggle-done="toggleDone(node.id, node.is_done)"
              @toggle-cancelled="toggleCancelled(node.id, node.is_cancelled)"
              @toggle-select="toggleItemSelected(node.id)"
              @start-edit="startEdit(node)"
              @cancel-edit="cancelEdit"
              @save-edit="saveEdit(node.id)"
              @remove="removeItem(node.id)"
              @switch-category="(categoryId) => setPrimaryCategory(node.item_id, categoryId)"
              @switch-subcategory="(categoryId) => setPrimarySubcategory(node.item_id, categoryId)"
              @switch-tag="(tagId) => setPrimaryTag(node.item_id, tagId)"
            />
            <ul v-if="node.children.length > 0" class="ml-6 mt-2 flex flex-col gap-2">
              <li v-for="child in node.children" :key="child.id">
                <ListItemRow
                  :item="child"
                  variant="checklist"
                  :marker="null"
                  :nest-button="null"
                  :reorderable="false"
                  :editing-id="editingItemId"
                  :bulk-edit-mode="bulkEditMode"
                  :selected="selectedItemIds.has(child.id)"
                  v-model:draft="editDraft"
                  @create-unit="onCreateEditDraftUnit"
                  :unit-options="unitOptions ?? []"
                  :extra-edit-unit-option="extraEditUnitOption"
                  @toggle-done="toggleDone(child.id, child.is_done)"
                  @toggle-cancelled="toggleCancelled(child.id, child.is_cancelled)"
                  @toggle-select="toggleItemSelected(child.id)"
                  @start-edit="startEdit(child)"
                  @cancel-edit="cancelEdit"
                  @save-edit="saveEdit(child.id)"
                  @remove="removeItem(child.id)"
                  @switch-category="(categoryId) => setPrimaryCategory(child.item_id, categoryId)"
                  @switch-subcategory="(categoryId) => setPrimarySubcategory(child.item_id, categoryId)"
                  @switch-tag="(tagId) => setPrimaryTag(child.item_id, tagId)"
                />
              </li>
            </ul>
          </li>
        </ul>
      </template>
    </div>

    <div v-if="cancelledNodes.length > 0" class="mb-4">
      <button
        type="button"
        class="text-muted mb-2 flex items-center gap-1 text-base font-semibold"
        @click="cancelledSectionOpen = !cancelledSectionOpen"
      >
        <UIcon :name="cancelledSectionOpen ? 'i-lucide-chevron-down' : 'i-lucide-chevron-right'" class="size-4" />
        Cancelled / Not Needed ({{ cancelledNodes.length }})
      </button>
      <template v-if="cancelledSectionOpen">
        <template v-if="groupedCancelledNodes">
          <div v-for="[groupName, nodes] in groupedCancelledNodes" :key="groupName" class="mb-3">
            <p v-if="groupParentName(groupName)" class="text-muted text-xs leading-tight">
              {{ groupParentName(groupName) }}
            </p>
            <h3
              class="mb-1 font-semibold text-muted"
              :class="groupParentName(groupName) ? 'border-default border-l-2 pl-2 text-xs' : 'text-sm'"
            >
              {{ groupName }}
            </h3>
            <ul class="flex flex-col gap-2">
              <li v-for="node in nodes" :key="node.id">
                <ListItemRow
                  :item="node"
                  variant="checklist"
                  :marker="null"
                  :nest-button="null"
                  :reorderable="false"
                  :editing-id="editingItemId"
                  :bulk-edit-mode="bulkEditMode"
                  :selected="selectedItemIds.has(node.id)"
                  v-model:draft="editDraft"
                  @create-unit="onCreateEditDraftUnit"
                  :unit-options="unitOptions ?? []"
                  :extra-edit-unit-option="extraEditUnitOption"
                  @toggle-done="toggleDone(node.id, node.is_done)"
                  @toggle-cancelled="toggleCancelled(node.id, node.is_cancelled)"
                  @toggle-select="toggleItemSelected(node.id)"
                  @start-edit="startEdit(node)"
                  @cancel-edit="cancelEdit"
                  @save-edit="saveEdit(node.id)"
                  @remove="removeItem(node.id)"
                  @switch-category="(categoryId) => setPrimaryCategory(node.item_id, categoryId)"
                  @switch-subcategory="(categoryId) => setPrimarySubcategory(node.item_id, categoryId)"
                  @switch-tag="(tagId) => setPrimaryTag(node.item_id, tagId)"
                />
                <ul v-if="node.children.length > 0" class="ml-6 mt-2 flex flex-col gap-2">
                  <li v-for="child in node.children" :key="child.id">
                    <ListItemRow
                      :item="child"
                      variant="checklist"
                      :marker="null"
                      :nest-button="null"
                      :reorderable="false"
                      :editing-id="editingItemId"
                      :bulk-edit-mode="bulkEditMode"
                      :selected="selectedItemIds.has(child.id)"
                      v-model:draft="editDraft"
                      @create-unit="onCreateEditDraftUnit"
                      :unit-options="unitOptions ?? []"
                      :extra-edit-unit-option="extraEditUnitOption"
                      @toggle-done="toggleDone(child.id, child.is_done)"
                      @toggle-cancelled="toggleCancelled(child.id, child.is_cancelled)"
                      @toggle-select="toggleItemSelected(child.id)"
                      @start-edit="startEdit(child)"
                      @cancel-edit="cancelEdit"
                      @save-edit="saveEdit(child.id)"
                      @remove="removeItem(child.id)"
                      @switch-category="(categoryId) => setPrimaryCategory(child.item_id, categoryId)"
                      @switch-subcategory="(categoryId) => setPrimarySubcategory(child.item_id, categoryId)"
                      @switch-tag="(tagId) => setPrimaryTag(child.item_id, tagId)"
                    />
                  </li>
                </ul>
              </li>
            </ul>
          </div>
        </template>
        <ul v-else class="flex flex-col gap-2">
          <li v-for="node in cancelledNodes" :key="node.id">
            <ListItemRow
              :item="node"
              variant="checklist"
              :marker="null"
              :nest-button="null"
              :reorderable="false"
              :editing-id="editingItemId"
              :bulk-edit-mode="bulkEditMode"
              :selected="selectedItemIds.has(node.id)"
              v-model:draft="editDraft"
              @create-unit="onCreateEditDraftUnit"
              :unit-options="unitOptions ?? []"
              :extra-edit-unit-option="extraEditUnitOption"
              @toggle-done="toggleDone(node.id, node.is_done)"
              @toggle-cancelled="toggleCancelled(node.id, node.is_cancelled)"
              @toggle-select="toggleItemSelected(node.id)"
              @start-edit="startEdit(node)"
              @cancel-edit="cancelEdit"
              @save-edit="saveEdit(node.id)"
              @remove="removeItem(node.id)"
              @switch-category="(categoryId) => setPrimaryCategory(node.item_id, categoryId)"
              @switch-subcategory="(categoryId) => setPrimarySubcategory(node.item_id, categoryId)"
              @switch-tag="(tagId) => setPrimaryTag(node.item_id, tagId)"
            />
            <ul v-if="node.children.length > 0" class="ml-6 mt-2 flex flex-col gap-2">
              <li v-for="child in node.children" :key="child.id">
                <ListItemRow
                  :item="child"
                  variant="checklist"
                  :marker="null"
                  :nest-button="null"
                  :reorderable="false"
                  :editing-id="editingItemId"
                  :bulk-edit-mode="bulkEditMode"
                  :selected="selectedItemIds.has(child.id)"
                  v-model:draft="editDraft"
                  @create-unit="onCreateEditDraftUnit"
                  :unit-options="unitOptions ?? []"
                  :extra-edit-unit-option="extraEditUnitOption"
                  @toggle-done="toggleDone(child.id, child.is_done)"
                  @toggle-cancelled="toggleCancelled(child.id, child.is_cancelled)"
                  @toggle-select="toggleItemSelected(child.id)"
                  @start-edit="startEdit(child)"
                  @cancel-edit="cancelEdit"
                  @save-edit="saveEdit(child.id)"
                  @remove="removeItem(child.id)"
                  @switch-category="(categoryId) => setPrimaryCategory(child.item_id, categoryId)"
                  @switch-subcategory="(categoryId) => setPrimarySubcategory(child.item_id, categoryId)"
                  @switch-tag="(tagId) => setPrimaryTag(child.item_id, tagId)"
                />
              </li>
            </ul>
          </li>
        </ul>
      </template>
    </div>
    </template>

    <UModal v-model:open="duplicateConfirmOpen" title="Already on this list" :dismissible="!adding">
      <template #body>
        <div v-if="duplicateExistingNode && duplicatePendingAdd" class="flex flex-col gap-3">
          <p class="text-sm">
            <span class="font-medium">{{ duplicatePendingAdd.resolvedName }}</span> is already on this list
            <template v-if="duplicateExistingNode.amount != null">
              ({{ duplicateExistingNode.amount }}<span v-if="duplicateExistingNode.unit">
                {{ ' ' + duplicateExistingNode.unit.name_singular }}</span>).
            </template>
            <template v-else>.</template>
            Add {{ duplicatePendingAdd.amountValue ?? 1 }} to the existing quantity?
          </p>
          <div class="flex gap-2">
            <UButton :loading="adding" @click="confirmMergeDuplicate">Add to existing quantity</UButton>
            <UButton variant="ghost" :disabled="adding" @click="cancelDuplicateAdd">Cancel</UButton>
          </div>
        </div>
      </template>
    </UModal>

    <UModal v-model:open="bulkReviewOpen" title="Review pasted items" :dismissible="!bulkSubmitting">
      <template #body>
        <div class="flex flex-col gap-2">
          <div v-for="(row, i) in bulkDraftRows" :key="i" class="flex items-center gap-2">
            <UInput v-model="row.name" :disabled="bulkSubmitting" class="flex-1" />
            <UBadge v-if="matchFor(row.name)" color="success" variant="subtle">In master list</UBadge>
            <UCheckbox v-else v-model="row.addToMasterList" :disabled="bulkSubmitting" label="Add to master list" />
            <UButton
              size="sm"
              variant="ghost"
              icon="i-lucide-x"
              :disabled="bulkSubmitting"
              @click="bulkDraftRows.splice(i, 1)"
            />
          </div>
          <p v-if="bulkDraftRows.length === 0" class="text-muted text-sm">No items left to add.</p>
          <div class="mt-2 flex gap-2">
            <UButton :disabled="bulkDraftRows.length === 0" :loading="bulkSubmitting" @click="submitBulkReview">
              Add {{ bulkDraftRows.length }} item{{ bulkDraftRows.length === 1 ? '' : 's' }}
            </UButton>
            <UButton variant="ghost" :disabled="bulkSubmitting" @click="bulkReviewOpen = false">Cancel</UButton>
          </div>
        </div>
      </template>
    </UModal>

    <UModal v-model:open="bulkDeleteConfirmOpen" title="Delete selected items?" :dismissible="!bulkDeletingItems">
      <template #body>
        <div class="flex flex-col gap-3">
          <p class="text-sm">
            This will delete {{ selectedItemNames.length }} item{{ selectedItemNames.length === 1 ? '' : 's' }}:
          </p>
          <ul class="max-h-48 list-inside list-disc overflow-y-auto text-sm">
            <li v-for="(name, i) in selectedItemNames" :key="i">{{ name }}</li>
          </ul>
          <div class="flex gap-2">
            <UButton color="error" :loading="bulkDeletingItems" @click="bulkDeleteItems">Delete</UButton>
            <UButton variant="ghost" :disabled="bulkDeletingItems" @click="bulkDeleteConfirmOpen = false">
              Cancel
            </UButton>
          </div>
        </div>
      </template>
    </UModal>

    <ScrollToTopButton />
  </div>
</template>
