// Cyrillic and 2026 Latin output of web/uzscript.js (run: node tests/uzscript.mjs).
import fs from 'node:fs';
globalThis.window = {};
eval(fs.readFileSync(new URL('../web/uzscript.js', import.meta.url), 'utf8'));
const cases = [['g‘alaba', 'ғалаба'], ['gʻalaba', 'ғалаба'], ["g'alaba", 'ғалаба'], ['ma’muriy', 'маъмурий'], ['maʼmuriy', 'маъмурий'],
  ['o‘g‘il', 'ўғил'], ['Fargʻona', 'Фарғона'], ['qayerda', 'қаерда'], ['poeziya', 'поэзия'], ['yetti', 'етти'],
  ['Tashabbusli budjetda', 'Ташаббусли бюджетда'], ['Open-Meteo', 'Open-Meteo'], ['OpenStreetMap’da ochish', 'OpenStreetMap’да очиш'], ['OpenStreetMap’da belgilangan', 'OpenStreetMap’да белгиланган'], ['shahar', 'шаҳар']];
let bad = 0;
for (const [lat, cyr] of cases) {
  const out = window.UZS.convert(lat, 'uzc');
  if (out !== cyr) { console.error(`${lat} → ${out}, expected ${cyr}`); bad++; }
}
// The page converts a text node again after changing it: a second pass must change nothing.
for (const [lat] of cases) { const once = window.UZS.convert(lat, 'uzc'), twice = window.UZS.convert(once, 'uzc');
  if (once !== twice) { console.error(`second pass: ${once} → ${twice}`); bad++; } }
if (bad) process.exit(1);
console.log('uzscript: ' + cases.length + ' Cyrillic cases passed');
// Cyrillic project titles shown on Latin pages (Open Budget): Uzbek Cyrillic to 1995 Latin.
for (const [cyr, lat] of [['Гултепа МФЙда', 'Gultepa MFYda'], ['ўрнатиш', 'o‘rnatish'], ['Истиқбол', 'Istiqbol'], ['Mixed 123', 'Mixed 123']]) {
  const out = window.UZS.cyrToLat(cyr);
  if (out !== lat) { console.error(`${cyr} → ${out}, expected ${lat}`); process.exitCode = 1; }
}
