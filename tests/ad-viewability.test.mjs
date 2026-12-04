import test from 'node:test';
import assert from 'node:assert/strict';
import { createAdViewability } from '../lib/ad-viewability.mjs';

function setup() {
  let now = 0, day = '2026-12-02', nextId = 0;
  const timers = new Map(), events = [];
  const tracker = createAdViewability({ day: () => day, emit: reason => events.push({ day, reason }),
    schedule(fn, ms) { timers.set(++nextId, { fn, at: now + ms }); return nextId; },
    cancel(id) { timers.delete(id); },
  });
  return { tracker, events, day(value) { day = value; tracker.refresh(); },
    tick(ms) { now += ms; for (const [id, timer] of [...timers]) if (timer.at <= now) { timers.delete(id); timer.fn(); } } };
}
test('offscreen ads never create impressions; 50% visibility needs a full uninterrupted second', () => {
  const b = setup(); b.tick(5000); assert.equal(b.events.length, 0);
  b.tracker.intersection(true); b.tick(999); assert.equal(b.events.length, 0);
  b.tracker.intersection(false); b.tick(1000); assert.equal(b.events.length, 0);
  b.tracker.intersection(true); b.tick(1000); assert.equal(b.events.length, 1);
});
test('hidden tabs reset the exposure timer and repeat intersection updates do not duplicate impressions', () => {
  const b = setup(); b.tracker.intersection(true); b.tick(500); b.tracker.visibility(false); b.tick(5000);
  assert.equal(b.events.length, 0);
  b.tracker.visibility(true); b.tick(999); assert.equal(b.events.length, 0);
  b.tick(1); b.tracker.intersection(false); b.tracker.intersection(true); b.tick(2000);
  assert.equal(b.events.length, 1);
});
test('a quick click proves exposure once; later clicks do not duplicate the exposure', () => {
  const b = setup(); b.tracker.intersection(true); b.tick(100); b.tracker.click(); b.tracker.click(); b.tick(1000);
  assert.deepEqual(b.events, [{ day: '2026-12-02', reason: 'click' }]);
});
test('a new reporting day allows a new impression, while disposal cancels pending work', () => {
  const b = setup(); b.tracker.intersection(true); b.tick(1000); b.day('2026-12-03'); b.tick(1000);
  assert.equal(b.events.length, 2); b.day('2026-12-04'); b.tracker.dispose(); b.tick(5000); b.tracker.click();
  assert.equal(b.events.length, 2);
});
