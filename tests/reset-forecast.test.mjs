import test from 'node:test';
import assert from 'node:assert/strict';
import { estimateReset } from '../lib/reset-forecast.mjs';
const history = ['2026-10-01T08:00:00Z', '2026-11-10T08:00:00Z', '2026-11-12T08:00:00Z', '2026-11-14T08:00:00Z', '2026-11-16T08:00:00Z']
  .map((announcedAt, id) => ({ id: String(id), announcedAt }));
const now = new Date('2026-11-20T08:00:00Z');

test('forecast uses only the three latest positive intervals and ignores older long gaps', () => {
  const result = estimateReset(history, now);
  assert.deepEqual(result.recentIntervals, [2, 2, 2]);
  assert.equal(result.averageIntervalDays, 2);
  assert.equal(result.percentage, 80);
  assert.equal(result.percentage, estimateReset(history.slice(1), now).percentage);
  assert.equal(result.sampleSize, 5);
  assert.deepEqual(estimateReset([...history, history[0], { id: 'future', announcedAt: '2030-01-01' }], now), result);
});

test('limited or unusable history does not invent intervals', () => {
  assert.equal(estimateReset([], now).percentage, null);
  assert.equal(estimateReset(history.slice(0, 1), now).percentage, null);
  assert.equal(estimateReset([{ id: 'bad', announcedAt: 'invalid' }], now).percentage, null);
  const two = estimateReset(history.slice(-2), now);
  assert.deepEqual(two.recentIntervals, [2]);
  const sameTime = [...history, { id: 'duplicate-time', announcedAt: history.at(-1).announcedAt }];
  assert.deepEqual(estimateReset(sameTime, now).recentIntervals, [2, 2, 2]);
});

test('week-end display has a five percent floor and rolls over at Pacific Monday', () => {
  const sunday = estimateReset(history, new Date('2026-11-23T07:59:59.999Z'));
  const monday = estimateReset(history, new Date('2026-11-23T08:00:00Z'));
  assert.equal(sunday.percentage, 5);
  assert.equal(monday.percentage, 95);
  assert.ok(estimateReset(history, now).percentage >= estimateReset(history, new Date('2026-11-21T08:00:00Z')).percentage);
});

test('new reset changes the sample and calculations report their actual time', () => {
  const next = [...history, { id: 'next', announcedAt: '2026-11-19T08:00:00Z' }];
  const result = estimateReset(next, now);
  assert.deepEqual(result.recentIntervals, [2, 2, 3]);
  assert.equal(result.checkedAt, now.toISOString());
  assert.deepEqual(result.sources, []);
  assert.equal(result.confirmed, false);
});
