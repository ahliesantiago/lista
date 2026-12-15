/**
 * Shared open state for the create speed-dial menu, so the trigger button
 * (in the mobile bottom nav on small screens, or CreateFab's own floating
 * button on larger ones) and the popup itself (always owned by CreateFab)
 * can live in different places in the tree.
 */
export function useCreateMenuOpen() {
  return useState('create-menu-open', () => false)
}
