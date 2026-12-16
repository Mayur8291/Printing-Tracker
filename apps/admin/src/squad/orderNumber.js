// Keep the database key for routes, mutations and older orders.
export function orderLabel(row, id = row?.id, prefix = '#') {
  return /^(?:SO-[0-9]{4,}|S-[1-9][0-9]{0,7})$/.test(row?.order_number) ? row.order_number : prefix + id;
}

// The report and deliveries APIs take numeric keys. Resolve a typed public
// number through the current user's scoped search before calling either API.
export async function resolveOrderFilter(sdk, input) {
  const key = String(input ?? '').trim().toUpperCase();
  if (!key || /^[1-9][0-9]*$/.test(key)) return key;
  if (!/^(S-[1-9][0-9]{0,7}|SO-[0-9]{1,8}|P-[0-9]+)$/.test(key)) throw new Error('Enter a sales number, Uniware reference or numeric order ID.');
  const page = await sdk.orders({search: key}, {limit: 25});
  const expected = key.startsWith('SO-') ? 'SO-' + key.slice(3).padStart(8, '0') : key;
  const match = page.data.find(row => row.order_number === expected ||
    row.prior_uniware_code === expected || (expected.startsWith('P-') && 'P-' + row.id === expected));
  if (!match) throw new Error('No accessible order matches that number.');
  return String(match.id);
}
