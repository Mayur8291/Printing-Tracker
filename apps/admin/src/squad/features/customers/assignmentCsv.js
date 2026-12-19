import {csvCell} from '@canto/shared/sales-export';

const HEADER = ['export_ref','customer_id','customer_name','current_sc_id','current_sc_name','new_sc_id'];
export const MAX_FILE = 10 * 1024 * 1024, MAX_ROWS = 20000;
const encoder = new TextEncoder();
const formula = /^(?:[=+@\-\t\r\n]|\s+[=+@\-])/;
export class AssignmentFileError extends Error {}
function fail(message, row) {
  throw new AssignmentFileError(row ? `CSV row ${row} · ${message}` : message);
}

// The leading apostrophe belongs to the file format. Escape a literal apostrophe
// too so decoding a company named "'=Example" never removes its original prefix.
function encode(value) {
  const text = String(value ?? '');
  return csvCell(text.startsWith("'") || text.startsWith('\n') ? "'"+text : text);
}
function decode(text) {
  return text.startsWith("''") || text.startsWith("'") && formula.test(text.slice(1)) ? text.slice(1) : text;
}
export function csv(rows, header) {
  const line = row => row.map(encode).join(',') + '\r\n';
  const parts = ['\uFEFF' + line(header)];
  for (const r of rows) parts.push(line(header.map(k=>r[k])));
  return new Blob(parts, {type:'text/csv;charset=utf-8'});
}
export function assignmentFile({ref, rows}) {
  if (!ref || !rows?.length) fail('No matching customers. Change the filters and try again.');
  if (rows.length > MAX_ROWS) fail('More than 20,000 customers. Narrow your search and try again.');
  const file = csv(rows.map(r => ({...r, export_ref:ref, new_sc_id:''})),HEADER);
  if (file.size > MAX_FILE) fail('This CSV exceeds 10 MiB. Narrow your search and try again.');
  return file;
}
export function saveCsv(blob,filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  try {a.click()} finally {
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 15000);
  }
}

// Strict CSV, since a spreadsheet can wrap any cell in quotes and names may
// include commas, quotes or newlines. Never silently drop a malformed record.
export function parseAssignmentCsv(bytes) {
  if (!bytes.byteLength || bytes.byteLength > MAX_FILE) fail('Choose a non-empty CSV up to 10 MiB.');
  let text;
  try { text = new TextDecoder('utf-8',{fatal:true}).decode(bytes) }
  catch {fail('Save as CSV UTF-8 in Excel, then choose that file.')}
  if (text.includes('\0')) fail('Binary files are unsupported. Save as CSV UTF-8.');
  let i=0, header, ref;
  const rows=[], ids=new Map();
  while (i < text.length) {
    const start = i, cells=[], number = header ? rows.length+2 : 1;
    if (number > MAX_ROWS+1) fail('More than 20,000 rows. Split the file and try again.');
    for (;;) {
      if (cells.length === HEADER.length) fail('Too many columns. Keep the six original headings.',number);
      let cell='';
      if (text[i]==='"') {
        i++;
        for (;;) {
          const end=text.indexOf('"', i);
          if (end < 0) fail('Unclosed quote.',number);
          cell+=text.slice(i,end);
          i=end+1;
          if (text[i] !== '"') break;
          cell+='"';
          i++;
          if (cell.length > 16384) fail('Cell exceeds 16,384 characters.',number);
        }
      } else {
        const pos=i;
        while (i<text.length && ![',','\r','\n'].includes(text[i])) {
          if (text[i]==='"') fail('Unexpected quote. Save as CSV UTF-8.',number);
          i++;
        }
        cell=text.slice(pos,i);
      }
      if (cell.length > 16384) fail('Cell exceeds 16,384 characters.',number);
      cells.push(cell);
      if (i===text.length) break;
      const next=text[i++];
      if (next===',') continue;
      if (next==='\r' && text[i]==='\n') i++;
      if (next==='\r' || next==='\n') break;
      fail('Unexpected text after a closing quote.',number);
    }
    if (encoder.encode(text.slice(start,i)).length > 65536) fail('Record exceeds 64 KiB.',number);
    if (!header) {
      header=cells.map(s=>s.trim());
      if (!HEADER.every(k=>header.includes(k))) fail('Keep all six original column headings. Choose the original Change SC CSV.');
      continue;
    }
    if (cells.length !== HEADER.length) fail('Expected six columns. Remove any blank rows.',number);
    const r=Object.fromEntries(header.map((k,j)=>[k,k.endsWith('_name')?decode(cells[j]):cells[j].trim()]));
    if (!r.export_ref || formula.test(r.export_ref)) fail('Keep the original export reference.',number);
    if (ref && r.export_ref!==ref) fail('Do not mix rows from different downloads.',number);
    ref=r.export_ref;
    delete r.export_ref;
    if (!/^C-[1-9]\d*$/.test(r.customer_id)) fail('Keep the original customer ID.',number);
    if (ids.has(r.customer_id)) fail(`Duplicate customer from row ${ids.get(r.customer_id)}. Keep only one row.`,number);
    ids.set(r.customer_id,number);
    if (r.current_sc_id && !/^SC-[1-9]\d*$/.test(r.current_sc_id)) fail('Keep the original coordinator ID.',number);
    if (r.new_sc_id && !/^SC-[1-9]\d*$/.test(r.new_sc_id)) fail('Enter an ID like SC-202 in new_sc_id or leave it blank.',number);
    rows.push(r);
  }
  if (!rows.length) fail('The CSV has no customer rows. Download customer assignments first.');
  return {ref, rows};
}

export function summarize(rows) {
  const planned=[], applied=[], errors=[], unchanged=[], destinations=new Map();
  for (const row of rows) {
    if (row.status==='unchanged') unchanged.push(row);
    else if (row.status==='applied') applied.push(row);
    else if (row.status==='proposed') {
      planned.push(row);
      const id=row.new_sc_id;
      const d=destinations.get(id)??{id,name:row.new_sc_name,customers:0,pending:0,coverage:0};
      d.customers++;d.pending+=row.pending;d.coverage+=row.coverage;
      destinations.set(id,d);
    } else errors.push(row);
  }
  return {planned,applied,unchanged,errors,destinations:Array.from(destinations.values())};
}
