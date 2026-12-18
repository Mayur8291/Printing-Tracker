// Run before Supabase and BrowserRouter initialize. A ticket is never a session
// fragment, a query parameter, a redirect URL or persistent router state.
export const linkRoutes = {
  "/account/sign-in-link": "login",
  "/account/reset-link": "reset",
};

function capture() {
  if (typeof window === "undefined" || !Object.hasOwn(linkRoutes, window.location.pathname)) return null;
  const { pathname, hash } = window.location;
  window.history.replaceState(window.history.state, "", pathname);
  const match = /^#ticket=([0-9a-f]{64})$/.exec(hash);
  return match ? { pathname, ticket: match[1] } : null;
}

let initial = capture();
export function currentTicket(pathname) {
  return initial?.pathname === pathname ? initial.ticket : "";
}
export function forgetTicket() {
  initial = null;
}
let revision = 0;
export function ticketVersion() { return revision; }
export function subscribeToTickets(listener) {
  window.addEventListener("popstate", listener);
  return () => window.removeEventListener("popstate", listener);
}
if (typeof window !== "undefined") {
  window.addEventListener("pagehide", forgetTicket);
  // A second link opened in this same tab may change only the fragment.
  // Capture it before the router reads location, then remount the form.
  window.addEventListener("popstate", () => {
    if (!Object.hasOwn(linkRoutes, window.location.pathname) || !window.location.hash) return;
    initial = capture();
    revision++;
  });
}
