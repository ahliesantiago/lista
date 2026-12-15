/**
 * The layout's shared scrollable area, so pages can read scroll position
 * without owning the element themselves - provide/inject doesn't reach from
 * a layout into the page rendered in its slot (slot content keeps the
 * provide context of where it was authored, in app.vue, not the layout's),
 * so this uses the same shared-state pattern as useCreateFormOpen instead.
 */
export function useScrollContainer() {
  return useState<HTMLElement | null>('scroll-container', () => null)
}
