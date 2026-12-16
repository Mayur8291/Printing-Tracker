// Scan published copy without changing /squad routes, SDK names, or storage keys.
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const types = new Set(['.ts','.tsx','.js','.jsx','.mjs','.cjs','.json','.html','.webmanifest','.svg','.kt','.swift','.xml']);
const wrongName = /\bsquad(?:[\s._-]*(?:one|1)\b|\s+(?:workspace|app|dashboard|document|session provider)\b)/i;
const download = /(?:download['"]\s*,\s*|name:\s*)['"`]squad-/i;
const failures = [];
let scanned = 0;
function scan(dir) {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir, {withFileTypes:true})) {
    const path = join(dir,entry.name);
    if (entry.isDirectory()) {
      if (!['node_modules','build','dist','.expo','.git'].includes(entry.name)) scan(path);
    } else if (entry.isFile() && types.has(extname(path)) && !/(?:[._]test|\.opt-in)\./.test(entry.name)) {
      scanned++;
      readFileSync(path,'utf8').split(/\r?\n/).forEach((text,index)=>{
        if (wrongName.test(text) || download.test(text)) failures.push(relative(root,path)+':'+(index+1));
      });
    }
  }
}
for (const folder of ['apps/admin/src','apps/admin/public','apps/mobile/src','apps/mobile/modules','apps/mobile/assets','packages/shared','supabase/functions','netlify/functions']) scan(join(root,folder));
if (failures.length) throw new Error('Check Scott One wording in '+failures.join(', '));
console.log('Checked Scott One branding in '+scanned+' source files');
