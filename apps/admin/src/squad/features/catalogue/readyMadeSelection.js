export const choiceKey = row => JSON.stringify([row.id, row.categoryId || '', row.brandId || '']);
export const internalStock = role => ![3, 10].includes(Number(role));

export function stockLabel(stock, role) {
  const known = value => Number.isSafeInteger(value) && value >= 0;
  const present = value => stock?.status !== 'not_loaded' && known(value) ? value : '—';
  const status = {partial:' · Partial', stale:' · Updating'}[stock?.status] || '';
  if (internalStock(role)) return `1 day: ${present(stock?.one_day)} · 3 days: ${present(stock?.three_day)}${status}`;
  if (stock?.status === 'ready' && known(stock.one_day) && known(stock.three_day)) return `Stock ${stock.one_day + stock.three_day}`;
  return status ? 'Stock updating' : 'Stock unavailable';
}

export function cardPrices(product) {
  const price = String(product.min_price ?? '').match(/^(\d+)(?:\.\d+)?$/);
  const mrp = String(product.min_mrp ?? '').match(/^\d+(?:\.\d+)?$/)?.[0];
  return {
    dn: price && /^\d+$/.test(product.id) ? 'DN-' + product.id[0] + price[1] : 'DN-XXXX',
    mrp: 'MRP Rs.' + (mrp ? mrp.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '') : 'N/A')
  };
}

export async function allPages(fetchPage, signal) {
  const rows = new Map(), cursors = new Set();
  let cursor = null;
  do {
    signal?.throwIfAborted();
    const page = await fetchPage({cursor, limit:100});
    signal?.throwIfAborted();
    for (const item of page.data) rows.set(item.id,item);
    cursor = page.next_cursor;
    if (cursor && cursors.has(cursor)) throw Error('Catalogue paging stopped. Please retry.');
    cursors.add(cursor);
  } while (cursor);
  return [...rows.values()];
}

export function scopeFilters(row) {
  return {...(row.categoryId && {category_id:row.categoryId}), ...(row.brandId && {brand_id:row.brandId})};
}

export function updateChoices(current, items, toggleGroup) {
  const keys = new Set(items.map(choiceKey));
  const map = new Map(current.map(row => [choiceKey(row),row]));
  if (toggleGroup && items.length && items.every(row => map.has(choiceKey(row)))) return current.filter(row => !keys.has(choiceKey(row)));
  for (const row of items) map.set(choiceKey(row),row);
  return [...map.values()];
}
