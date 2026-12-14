import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rowsFrom, parseList, toCsv, kindOf } from '../../client/src/certificates/data.js';

test('certificate list: knockout winner/runner up aur CSV', () => {
  const t = { name: 'Cup', sport: 'football', category: 'Boys', format: 'knockout', teams: ['CSE', 'IT'], players: [['A', 'B'], ['C']],
    matches: [{ round: 1, winner: 1, a: { team: 0 }, b: { team: 1 }, result: { status: 'final' } }] };
  const { rows } = rowsFrom([t]);
  assert.deepEqual(rows.map((r) => [r.name, r.department, r.position]), [['A', 'CSE', 'Runner Up'], ['B', 'CSE', 'Runner Up'], ['C', 'IT', 'Winner']]);
  assert.deepEqual(parseList(toCsv([{ ...rows[0], name: 'Rao, "AJ"' }]))[0].name, 'Rao, "AJ"');
  assert.deepEqual(['Winner', '2nd', ''].map(kindOf), ['winner', 'runner', 'participation']);
});
