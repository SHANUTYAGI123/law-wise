/**
 * Updates window.location.hash with path and non-empty query params.
 */
export function updateHashRoute(path, params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value));
    }
  });
  const qs = search.toString();
  const nextHash = qs ? `${path}?${qs}` : path;
  if (window.location.hash !== nextHash) {
    window.location.hash = nextHash;
  }
}
