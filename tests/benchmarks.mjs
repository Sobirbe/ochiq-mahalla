import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../web/benchmarks.js',import.meta.url));
const {quartiles}=await import('data:text/javascript;base64,'+source.toString('base64'));
const rows=[1,2,3,4,5,6].map(n=>['code',2026,n]);
assert.equal(quartiles(rows.slice(0,4)),null);
assert.deepEqual(quartiles(rows.slice(0,5)),[2,3,4]);
assert.deepEqual(quartiles(rows),[2.25,3.5,4.75]);
