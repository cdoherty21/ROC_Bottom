// Browser search (shared_search.js) must rank exactly like world_shared.search (Python) on the shared fixture.
// Prints the word tables as JSON on the last line so the Python test can compare them too.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {search, words, ABBREVIATIONS, SYNONYMS} from '../shared_search.js';

const fx = JSON.parse(fs.readFileSync(new URL('./shared_search_fixture.json', import.meta.url), 'utf8'));
for (const c of fx.cases) assert.deepEqual(search(fx.doc, c.q).map(r => r.id), c.ids, c.q);
assert.deepEqual(words("250 E. Main St"), ['250', 'east', 'main', 'street']);
assert.deepEqual(search(fx.doc, 'hydrant', 1).length, 1);
console.log(`Shared search parity checks passed (${fx.cases.length} queries)`);
console.log(JSON.stringify({abbreviations: ABBREVIATIONS, synonyms: SYNONYMS}));
