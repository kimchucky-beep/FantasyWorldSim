import assert from 'node:assert/strict';
import { checkpointDelay, largeHistory, monthBudget, shouldPaint } from '../src/performancePolicy.js';
import { MapView } from '../src/render.js';

assert.equal(checkpointDelay(150), 90_000);
assert.equal(checkpointDelay(25_000), 200_000);
assert.equal(checkpointDelay(100_000), 600_000);
assert.equal(largeHistory(null), false);
assert.equal(largeHistory({ chron: { length: 249_999 } }), false);
assert.equal(largeHistory({ chron: { length: 1_467_533 } }), true);
assert.equal(monthBudget(true, false), 8);
assert.equal(monthBudget(false, false), 40);
assert.equal(monthBudget(true, true), 150);
assert.equal(shouldPaint(16, 0, true, false), false);
assert.equal(shouldPaint(32, 0, true, false), true);
assert.equal(shouldPaint(16, 0, true, true), true);
assert.equal(shouldPaint(16, 0, false, false), true);

const map = Object.create(MapView.prototype);
map.view = { ox: 0, scale: 1 };
map.cv = { width: 1000 };
const first = map.copies();
assert.equal(map.copies(), first, 'stable viewport avoids new arrays');
map.view.ox += 10;
assert.notEqual(map.copies(), first, 'panning refreshes offsets');
const panned = map.copies();
map.cv.width += 1;
assert.notEqual(map.copies(), panned, 'resizing refreshes offsets');
console.log('PERFORMANCE_POLICY_PASS');
