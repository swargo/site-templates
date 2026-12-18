/**
 * A list page's address with its search, filter and page: empty values are left out, so
 * callers pass undefined for defaults (page 1, the default filter).
 *   listHref('/shop/orders', { q, filter, page: 2 }) → "/shop/orders?q=ann&page=2"
 */
export function listHref(path: string, params: Record<string, string | number | undefined>) {
  const entries = Object.entries(params).flatMap(([key, value]) => (value === undefined || value === '' ? [] : [[key, String(value)]]));
  const search = new URLSearchParams(entries);
  return search.size ? `${path}?${search}` : path;
}
