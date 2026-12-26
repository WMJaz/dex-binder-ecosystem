// Where to find: do new lists look complete? Used by tools/where-update.mjs and by the update page (update.html)
// before they save docs/where/index.json, so a broken read never replaces good lists. Returns the problem, or null.
// before: the lists being replaced (or null for the first ones).
export function checkLists(lists, before) {
  const products = Array.isArray(lists?.products) ? lists.products : [];
  const cards = lists?.refs && typeof lists.refs === "object" ? Object.keys(lists.refs).length : 0;
  if (lists?.v !== 1) return "unknown lists version";
  if (products.length < 1000 || cards < 3000) return `too few: ${products.length} products, ${cards} cards`;
  if (!products.every((p) => Array.isArray(p) && typeof p[0] === "string" && p[0].length <= 200 && Number.isInteger(p[1]) && p[1] >= 0 && p[1] <= 3)) return "a product row isn't right";
  if (before?.products && products.length < before.products.length * 0.7) return `only ${products.length} products (last time ${before.products.length})`;
  return null;
}
// The file's text, exactly as the app reads it
export const listsText = (lists) => JSON.stringify({ v: 1, built: lists.built, products: lists.products, refs: lists.refs });
