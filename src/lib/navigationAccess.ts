/** Keep modal-like navigation behavior confined to the layout's mobile breakpoint. */
export const MOBILE_NAVIGATION_QUERY = '(max-width: 960px)'

export function navigationAccess(narrow: boolean, requestedOpen: boolean) {
  const drawerOpen = narrow && requestedOpen
  return {
    drawerOpen,
    sidebarInert: narrow && !drawerOpen,
    backgroundInert: drawerOpen,
  }
}
