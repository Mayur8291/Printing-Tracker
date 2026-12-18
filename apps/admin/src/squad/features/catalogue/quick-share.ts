import type {MediaReference, ReadyMadeShare} from '@canto/shared/squad';
import {combinedInventory, totalInventory} from './inventory-values';
const MAX_SHARE_IMAGES = 20, MAX_SHARE_TEXT = 8000;

export type QuickSharePart = {images: MediaReference[]; message: string};

// Keep catalogue labels readable without creating clickable file or web links.
const label = (value: string | null, fallback: string) =>
  value?.trim().replace(/((?:https?|file|content):)\/\//gi, '$1\u200B//') || fallback;

const dateTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
const shareTime = (date: Date | number) => dateTime.format(date) + ' IST';

function dayCounts(items: NonNullable<ReadyMadeShare['stock']>['items'], now: Date) {
  const sum = (field: 'one_day'|'three_day') => {
    let total = 0;
    if (!items.length) return '—';
    for (const {availability} of items) {
      const value = availability[field], time=Date.parse(availability.as_of || '');
      if (availability.status==='not_loaded'||!Number.isFinite(time)||time>now.getTime()||value==null||!Number.isSafeInteger(value)||value<0) return '—';
      total+=value;
    }
    return Number.isSafeInteger(total)?String(total):'—';
  };
  return `1 day: ${sum('one_day')} · 3 days: ${sum('three_day')}`;
}

export function quickShareParts(rows: readonly ReadyMadeShare[], now = new Date(), splitStock = false): QuickSharePart[] {
  if (!rows.length) throw Error('Select at least one product.');
  const heading = `Products & inventory · ${rows.length} ${rows.length === 1 ? 'product' : 'products'}\n${shareTime(now)}`;
  const images: MediaReference[] = [];
  const messages: string[] = [];
  let message = heading;
  function finishMessage() {
    messages.push(message);
    message = heading;
  }

  rows.forEach((row, index) => {
    if (row.stock?.state !== 'complete') throw Error('Inventory could not be verified.');
    const items = row.stock.items;
    const names = items.map(item => label(item.size_name, `Size ${item.size_id}`));
    const nameCounts = new Map<string, number>();
    for (const name of names) nameCounts.set(name, (nameCounts.get(name) ?? 0) + 1);
    const dates = items.map(item => Date.parse(item.availability.as_of || ''));
    const validDate = (time: number) => Number.isFinite(time) && time <= now.getTime();
    const sameDate = dates.every(time => time === dates[0]);
    const lines = items.map((item, i) => {
      const name = nameCounts.get(names[i])! > 1 ? `${names[i]} (SKU ${item.sku_id})` : names[i];
      const time = dates[i], status = item.availability.status;
      const notes: string[] = [];
      if (status === 'partial') notes.push('partial');
      if (status === 'stale' || (validDate(time) && now.getTime() - time > 300000)) notes.push('stale');
      if (!sameDate) notes.push(validDate(time) ? shareTime(time) : 'time unavailable');
      const value = splitStock ? dayCounts([item], now) : combinedInventory(item, now);
      return `${name} · ${value === '—' ? 'Unavailable' : value}${notes.length ? ' (' + notes.join(', ') + ')' : ''}`;
    });
    if (!lines.length) lines.push('No sizes available');
    const total = splitStock ? dayCounts(items, now) : totalInventory(items, now);
    const summary = [`Total stock · ${total === '—' ? 'Unavailable' : total}`];
    if (sameDate) summary.push(validDate(dates[0]) ? `Stock checked · ${shareTime(dates[0])}` : 'Stock check time unavailable');
    // Keep the final size, total and stock timestamp together across message boundaries.
    lines[lines.length - 1] += '\n' + summary.join('\n');

    const image = row.image?.status === 'ready' ? row.image : null;
    const title = `${index + 1}. ${label(row.class_name, 'Product')}`;
    const details = `Brand · ${label(row.brand_name, 'Unavailable')}\nCategory · ${label(row.category_name, 'Unavailable')}\nColour · ${label(row.color_name, 'Unavailable')}`;
    const stockLength = lines.reduce((length, text) => length + 1 + text.length, 0);
    let photoNumber = 0;
    if (image) {
      const existing = images.findIndex(ref => ref.record_id === image.record_id && ref.field === image.field);
      photoNumber = existing >= 0 ? existing + 1 : images.push(image);
    }
    const photo = !image ? 'Photo unavailable' : rows.length > 1 ? `Photo ${photoNumber}` : '';
    let line = 0;
    while (line < lines.length) {
      const intro = `\n\n${title}${line ? ' (continued)' : ''}\n${details}${photo ? '\n' + photo : ''}\nStock by size`;
      const blockLength = intro.length + stockLength;
      const moveProduct = line === 0 && heading.length + blockLength <= MAX_SHARE_TEXT &&
        message.length + blockLength > MAX_SHARE_TEXT;
      if (moveProduct || message.length + intro.length + 1 + lines[line].length > MAX_SHARE_TEXT) {
        if (message === heading) throw Error('Product details exceed the sharing limit.');
        finishMessage();
        continue;
      }
      message += intro;
      while (line < lines.length && message.length + 1 + lines[line].length <= MAX_SHARE_TEXT) {
        message += '\n' + lines[line++];
      }
      if (line < lines.length) finishMessage();
    }
  });
  finishMessage();
  const parts: QuickSharePart[] = [];
  for (let i = 0; i < images.length; i += MAX_SHARE_IMAGES) {
    parts.push({images: images.slice(i, i + MAX_SHARE_IMAGES), message: ''});
  }
  return parts.concat(messages.map(message => ({images: [], message})));
}
