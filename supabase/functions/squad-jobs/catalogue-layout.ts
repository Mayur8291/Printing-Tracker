import { type PDFFont, type PDFImage, type PDFPage, type RGB, rgb } from 'npm:pdf-lib@1.17.1';
import { type Data, DocumentError, type Snapshot } from './documents-render.ts';
import {
  catalogueSellingPrice,
  combinedStock,
  combinedStockTotal,
  discountPercent,
  stockQuantity,
  stockTotal,
} from './catalogue-stock.ts';

const ink = rgb(.09, .13, .16), slate = rgb(.32, .37, .4);
const pale = rgb(.953, .959, .963);
const clean = (v: unknown) => String(v ?? '').trim().replace(/\s+/g, ' ');
export const catalogueMargin = 11.5;

export function cataloguePageNumber(page: PDFPage, font: PDFFont, index: number, count: number) {
  const label = index + '  /  ' + count;
  page.drawText(label, {
    x: page.getWidth() - catalogueMargin - font.widthOfTextAtSize(label, 8),
    y: 9,
    font,
    size: 8,
    color: ink,
  });
}

interface Canvas {
  left: number;
  width: number;
  bottom: number;
  currency: string;
  cursor(): { page: PDFPage; y: number };
  newPage(): void;
  image(asset: unknown): Promise<PDFImage | null>;
  warnings: Set<string>;
  measure(text: string, size: number, strong?: boolean): number;
  lines(text: string, width: number, size: number, strong?: boolean): string[];
  textAt(text: string, x: number, y: number, size: number, color: RGB, strong?: boolean): void;
}

// Always pair an adjusted selling price with the MRP of that same SKU.
function pricing(row: Data, variants: Data[], markup: Data, currency: string) {
  const priced = variants.filter((v) => v.unit_price != null);
  const prices = priced.map((v) => catalogueSellingPrice(v.unit_price, markup));
  function range(values: unknown[]) {
    if (!values.length || values.some((v) => !/^\d+(?:\.\d{1,2})?$/.test(String(v)))) return 'Unavailable';
    const amounts = values.map(Number), low = Math.min(...amounts), high = Math.max(...amounts);
    if (!Number.isFinite(high)) return 'Unavailable';
    return currency + ' ' + (low === high ? low : low + '–' + high);
  }
  const discounts = priced.map((v, i) => discountPercent(prices[i], v.mrp));
  const n = discounts.map((s) => parseInt(s, 10));
  const low = Math.min(...n), high = Math.max(...n);
  return {
    selling: range(priced.length ? prices : [row.display_price]),
    mrp: 'MRP  ' + range(priced.length ? priced.map((v) => v.mrp) : [row.mrp]),
    saving: n.length && Number.isFinite(low) ? (low === high ? low : low + '–' + high) + '% OFF' : '',
  };
}

// The two-column layout is the approved six-poster sheet. A part boundary must
// never promote a trailing one-product batch into a full-page feature.
const grids = {
  1: { rows: 1, gap: 10, inset: 9, info: 156, body: 13 },
  2: { rows: 3, gap: 7, inset: 3.6, info: 72, body: 6.6 },
  3: { rows: 4, gap: 6, inset: 2.8, info: 55, body: 5.25 },
  4: { rows: 5, gap: 5, inset: 2, info: 44, body: 4.2 },
};
const green = rgb(.16, .42, .37), totalFill = rgb(.91, .963, .95), hairline = rgb(.86, .87, .865);

export async function drawProducts(snapshot: Snapshot, p: Data, canvas: Canvas) {
  const { left, width, bottom, lines, measure, textAt, warnings } = canvas;
  const requested = p.grid_columns === 3 || p.grid_columns === 4 ? p.grid_columns : 2;
  const capacity = p.display_stock ? 8 : 24;
  const count = Number(snapshot.total_rows ?? snapshot.rows.length);
  const first = snapshot.rows[0]?.variants;
  const cols = count === 1 && (!Array.isArray(first) || first.length <= capacity)
    ? 1
    : count === 2
    ? 2
    : count === 3 && requested === 4
    ? 3
    : requested;
  const { gap, inset, info, body, rows } = grids[cols];
  const cardWidth = (width - gap * (cols - 1)) / cols;
  const photoWidth = cardWidth - info - inset * 2;
  const captured = snapshot.captured_at;
  const markup = (p.markup ?? {}) as Data;
  const value = (v: number | null) => v === null ? '–' : String(v);
  const fit = (t: string, w: number, size: number, bold = false) =>
    Math.min(size, w * size / Math.max(1, measure(t, size, bold)));
  const pad = body * .17, cell = info / 4, rowHeight = body * 1.8;
  const cards = snapshot.rows.flatMap((row) => {
    const variants: Data[] = Array.isArray(row.variants) ? row.variants : [];
    const amounts = pricing(row, variants, markup, canvas.currency);
    const totals = [
      stockTotal(variants, 'one_day', captured),
      stockTotal(variants, 'three_day', captured),
      combinedStockTotal(variants, captured),
    ];
    if (p.display_stock && totals.includes(null)) warnings.add('stock_unavailable');
    const parts = Math.max(1, Math.ceil(variants.length / capacity));
    return Array.from({ length: parts }, (_, index) => {
      const part = variants.slice(index * capacity, (index + 1) * capacity);
      const product = (clean(row.name) || 'Product') +
        (parts > 1 ? '  (' + (index + 1) + '/' + parts + ')' : '');
      const fields = [
        { label: product, size: body * 1.34, color: ink },
        { label: clean(row.color).toUpperCase(), size: body * 1.07, color: green },
        { label: clean(row.brand), size: body * .94, color: slate },
        { label: clean(row.category), size: body * .94, color: slate },
      ].filter((f) => f.label).flatMap((f) => {
        const fitted = fit(f.label, info, f.size), size = fitted >= f.size * .91 ? fitted : f.size;
        return lines(f.label, info, size).map((t) => ({ t, size, color: f.color }));
      });
      const names = part.map((v) => clean(v.size) || '–');
      const sizes = !p.display_stock && names.length ? lines(names.join('  /  '), info, body) : [];
      const stock = p.display_stock
        ? part.map((v, i) => {
          const size = names[i].length <= 5 ? [names[i]] : lines(names[i], cell - 2 * pad, body * .9);
          const numbers = [
            stockQuantity(v, 'one_day', captured),
            stockQuantity(v, 'three_day', captured),
            combinedStock(v, captured),
          ].map(value);
          return { size, numbers, h: rowHeight + (size.length - 1) * body * 1.1 };
        })
        : [];
      const fieldHeight = fields.reduce((h, f) => h + f.size * 1.23, 0);
      const more = amounts.saving &&
        measure(amounts.mrp, body * .85) + measure(amounts.saving, body * .85) > info - body * .55;
      const priceHeight = body * (more ? 4.55 : 3.4);
      const lastHeight = p.display_stock
        ? 2 * rowHeight + (parts > 1 ? body * 1.1 : 0) + stock.reduce((h, s) => h + s.h, 0)
        : sizes.length
        ? (sizes.length + 1) * body * 1.35
        : 0;
      const groups = lastHeight ? 2 : 1;
      const content = fieldHeight + priceHeight + lastHeight;
      return {
        row,
        fields,
        amounts,
        more,
        priceHeight,
        stock,
        sizes,
        totals: totals.map(value),
        parts,
        content,
        groups,
        height: content + body * (2 + groups),
      };
    });
  });
  type Card = typeof cards[number];
  async function drawCard(page: PDFPage, c: Card, x: number, top: number, h: number) {
    const img = await canvas.image(c.row.image);
    if (img) {
      const photo = img.scaleToFit(photoWidth, h - 2 * inset);
      page.drawImage(img, {
        x: x + (photoWidth - photo.width) / 2,
        y: top - (h + photo.height) / 2,
        ...photo,
      });
    } else {
      warnings.add('missing_product_image');
      const label = 'Image unavailable', size = body * 1.1;
      textAt(label, x + (photoWidth - measure(label, size)) / 2, top - h / 2, size, slate);
    }
    page.drawRectangle({
      x,
      y: top - h,
      width: cardWidth,
      height: h,
      borderColor: hairline,
      borderWidth: .6,
    });
    const ix = x + photoWidth + inset;
    const space = Math.min(body * 2.85, (h - c.content) / (c.groups + 2));
    let y = top - (h - c.content - space * c.groups) / 2;
    for (const f of c.fields) {
      textAt(f.t, ix, y - f.size, f.size, f.color);
      y -= f.size * 1.23;
    }
    y -= space;
    const { selling, mrp, saving } = c.amounts;
    textAt(selling, ix, y - body * 1.95, fit(selling, info, body * 1.95), ink);
    const savingSize = fit(saving, info, body * .95);
    const savingWidth = measure(saving, savingSize);
    const mrpRoom = c.more || !saving ? info : info - savingWidth - body * .45;
    textAt(mrp, ix, y - body * 3.3, fit(mrp, mrpRoom, body * .95), slate);
    if (saving) textAt(saving, ix + info - savingWidth, y - body * (c.more ? 4.45 : 3.3), savingSize, green);
    y -= c.priceHeight + space;
    if (!p.display_stock) {
      if (c.sizes.length) {
        for (const label of ['SIZES', ...c.sizes]) {
          textAt(label, ix, y - body, body, label === 'SIZES' ? slate : ink);
          y -= body * 1.35;
        }
      }
      return;
    }
    function tableRow(names: string[], numbers: string[], height: number, kind: 'header' | 'size' | 'total') {
      const color = kind === 'header' ? slate : kind === 'total' ? green : ink;
      if (kind !== 'size') {
        page.drawRectangle({
          x: ix,
          y: y - height,
          width: info,
          height,
          color: kind === 'total' ? totalFill : pale,
        });
      } else {page.drawLine({
          start: { x: ix, y: y - height },
          end: { x: ix + info, y: y - height },
          color: hairline,
          thickness: .32,
        });}
      const nominal = kind === 'header' ? body * .92 : body;
      const baseline = y - height / 2 + body * .55 * (names.length - 1) - nominal * .35;
      for (const [i, name] of names.entries()) {
        textAt(name, ix + pad, baseline - i * body * 1.1, fit(name, cell - 2 * pad, nominal), color);
      }
      for (const [j, n] of numbers.entries()) {
        const size = fit(n, cell - 2 * pad, nominal);
        textAt(n, ix + (j + 2) * cell - pad - measure(n, size), y - height / 2 - nominal * .35, size, color);
      }
      y -= height;
    }
    tableRow(['Size'], ['1-day', '3-day', 'Total'], rowHeight, 'header');
    for (const s of c.stock) tableRow(s.size, s.numbers, s.h, 'size');
    tableRow(
      c.parts > 1 ? ['All', 'sizes'] : ['Total'],
      c.totals,
      c.parts > 1 ? rowHeight + body * 1.1 : rowHeight,
      'total',
    );
  }
  // Measure first so wrapped titles or unusual sizes never collide with the next row.
  const bands = [];
  for (let i = 0; i < cards.length; i += cols) {
    const items = cards.slice(i, i + cols);
    bands.push({ items, min: Math.max(...items.map((c) => c.height)) });
  }
  // Keep short closing notes with the products when there is room.
  const notes = [p.remarks, p.terms].filter(Boolean);
  const reserve =
    notes.reduce<number>((height, n) => height + 33 + 15 * lines(String(n), width, 10).length, 0) + gap;
  let { page, y } = canvas.cursor();
  for (let i = 0; i < bands.length;) {
    const standard = (page.getHeight() - 72 - bottom - gap * (rows - 1)) / rows;
    if (y - bottom < Math.max(bands[i].min, standard * .78)) {
      canvas.newPage();
      ({ page, y } = canvas.cursor());
    }
    let used = 0, end = i;
    while (end < bands.length && end - i < rows) {
      const need = Math.max(standard * .78, bands[end].min) + (end === i ? 0 : gap);
      if (used + need > y - bottom) break;
      used += need;
      end++;
    }
    if (end === i) throw new DocumentError('RENDER_LIMIT');
    const available = y - bottom - used;
    const leave =
      end === bands.length && notes.length && !p.bank_details && !p.display_address && reserve <= available
        ? reserve
        : 0;
    const uniform = (y - bottom - leave - (end - i - 1) * gap) / (end - i);
    const even = bands.slice(i, end).every((b) => b.min <= uniform);
    const extra = Math.min(standard * .34, (available - leave) / (end - i));
    for (; i < end; i++) {
      const band = bands[i],
        height = even
          ? Math.max(band.min, Math.min(standard, uniform))
          : Math.max(standard * .78, band.min) + extra;
      for (const [col, c] of band.items.entries()) {
        await drawCard(page, c, left + col * (cardWidth + gap), y, height);
      }
      y -= height + gap;
    }
    if (i < bands.length) {
      canvas.newPage();
      ({ page, y } = canvas.cursor());
    }
  }
  return y;
}
