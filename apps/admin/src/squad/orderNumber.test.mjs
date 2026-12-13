import assert from 'node:assert/strict';
import test from 'node:test';
import { orderLabel, resolveOrderFilter } from './orderNumber.js';
import { headerRows } from './features/orders/orderDetailModel.js';
const order = {id: '100000003', order_number: 'SO-00000001', prior_uniware_code: 'P-100000003'};
test('public order labels retain both references and legacy fallbacks', () => {
  assert.equal(orderLabel(order), order.order_number);
  assert.equal(orderLabel({id:'42'}), '#42');
  assert.equal(orderLabel({}, '42', ''), '42');
  const rows = headerRows(order,'Pending',{date:String, money:String});
  assert.equal(rows[0][1],order.order_number);
  assert.ok(rows.some(([,v]) => v === order.prior_uniware_code));
});
test('SO, short SO and previous Uniware codes resolve to the numeric key within scope', async () => {
  const sdk = {orders: async () => ({data: [order]})};
  for (const value of ['so-0001', order.order_number, order.prior_uniware_code, order.id]) {
    assert.equal(await resolveOrderFilter(sdk,value),order.id);
  }
  await assert.rejects(resolveOrderFilter(sdk,'SO-00000002'),/No accessible/);
  await assert.rejects(resolveOrderFilter({orders:async()=>({data:[]})},order.prior_uniware_code),/No accessible/);
});
