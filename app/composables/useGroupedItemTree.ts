export type TreeSortBy = 'custom' | 'name-asc'
export type TreeGroupBy = 'none' | 'category' | 'category_subcategory' | 'tag'

type Classified = {
  item: {
    item_categories: {
      categories: { name: string; parent_id: string | null } | null
      is_primary: boolean
      is_primary_subcategory: boolean
    }[]
    item_tags: { tags: { name: string } | null; is_primary: boolean }[]
  } | null
}

export function useGroupedItemTree<
  TChild extends { id: string; name: string; is_done: boolean; is_cancelled: boolean },
  TNode extends TChild & Classified & { children: TChild[] },
>(itemTree: Ref<TNode[]>, sortBy: Ref<TreeSortBy>, groupBy: Ref<TreeGroupBy>, moveDoneToBottom: Ref<boolean>) {
  const { primaryCategoryKeys, categoryAndSubcategoryKeys, primaryTagKeys } = useItemCategorization()

  function sortOnly<T extends { name: string }>(nodes: T[]): T[] {
    return sortBy.value === 'name-asc' ? [...nodes].sort((a, b) => a.name.localeCompare(b.name)) : nodes
  }

  // children still move done/cancelled rows to the bottom of their own
  // parent's list, in place - that's a much smaller scope than top-level
  // grouping and isn't what "one shared section, not one per group" refers to
  function orderNodes<T extends { name: string; is_done: boolean; is_cancelled: boolean }>(nodes: T[]): T[] {
    const ordered = sortOnly(nodes)
    if (!moveDoneToBottom.value) return ordered
    return [
      ...ordered.filter((n) => !n.is_done && !n.is_cancelled),
      ...ordered.filter((n) => n.is_done && !n.is_cancelled),
      ...ordered.filter((n) => n.is_cancelled),
    ]
  }

  function groupKeys(node: TNode): string[] {
    if (groupBy.value === 'category') return primaryCategoryKeys(node.item?.item_categories ?? [])
    if (groupBy.value === 'category_subcategory') return categoryAndSubcategoryKeys(node.item?.item_categories ?? [])
    if (groupBy.value === 'tag') return primaryTagKeys(node.item?.item_tags ?? [])
    return []
  }

  const displayNodes = computed<TNode[]>(() =>
    sortOnly(itemTree.value).map((node) => ({ ...node, children: orderNodes(node.children) })),
  )

  // done/cancelled top-level nodes are pulled out of the normal flow
  // entirely when moveDoneToBottom is on, into one shared Done and one
  // shared Cancelled section instead of a heading inside every group
  const pendingDisplayNodes = computed(() =>
    moveDoneToBottom.value ? displayNodes.value.filter((n) => !n.is_done && !n.is_cancelled) : displayNodes.value,
  )
  const doneNodes = computed(() => (moveDoneToBottom.value ? displayNodes.value.filter((n) => n.is_done && !n.is_cancelled) : []))
  const cancelledNodes = computed(() => (moveDoneToBottom.value ? displayNodes.value.filter((n) => n.is_cancelled) : []))

  // shared by groupedTree below and the done/cancelled sections - the done
  // and cancelled sections are pulled out of the normal grouped flow (see
  // doneNodes/cancelledNodes above), but when a grouping is active they
  // should still be broken into the same category/subcategory/tag groups
  // rather than dumped into one flat list
  function groupNodes(nodes: TNode[]): [string, TNode[]][] | null {
    if (groupBy.value === 'none') return null
    const buckets = new Map<string, TNode[]>()
    for (const node of nodes) {
      for (const key of groupKeys(node)) {
        if (!buckets.has(key)) buckets.set(key, [])
        buckets.get(key)!.push(node)
      }
    }
    return [...buckets.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  }

  const groupedTree = computed(() => groupNodes(pendingDisplayNodes.value))
  const groupedDoneNodes = computed(() => groupNodes(doneNodes.value))
  const groupedCancelledNodes = computed(() => groupNodes(cancelledNodes.value))

  const flatSortedTree = computed(() => (groupBy.value === 'none' ? pendingDisplayNodes.value : null))

  return {
    displayNodes,
    groupedTree,
    flatSortedTree,
    doneNodes,
    cancelledNodes,
    groupedDoneNodes,
    groupedCancelledNodes,
  }
}
