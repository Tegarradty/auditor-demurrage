import test from 'node:test';
import assert from 'node:assert/strict';
import { gabungKunjungan } from '../src/gabung-kunjungan.js';

const v = (ssvid, start, end) => ({
  start, end, vessel: { ssvid },
  port_visit: { durationHrs: (Date.parse(end) - Date.parse(start)) / 3_600_000 },
});

test('jeda 44 menit digabung, durasi dihitung ulang', () => {
  const h = gabungKunjungan([
    v('1', '2026-11-03T09:56:00Z', '2026-11-09T10:27:00Z'),
    v('1', '2026-11-03T03:17:00Z', '2026-11-03T09:12:00Z'),
  ]);
  assert.equal(h.length, 1);
  assert.equal(h[0].start, '2026-11-03T03:17:00Z');
  assert.equal(h[0].end, '2026-11-09T10:27:00Z');
  assert.equal(h[0].jumlahPotongan, 2);
  assert.ok(Math.abs(h[0].port_visit.durationHrs - 151.1667) < 0.001);
});
test('jeda tepat 6 jam tidak digabung', () => {
  assert.equal(gabungKunjungan([
    v('1', '2026-11-01T00:00:00Z', '2026-11-01T10:00:00Z'),
    v('1', '2026-11-01T16:00:00Z', '2026-11-02T10:00:00Z'),
  ]).length, 2);
});
test('kapal berbeda tidak digabung', () => {
  assert.equal(gabungKunjungan([
    v('1', '2026-11-01T00:00:00Z', '2026-11-01T10:00:00Z'),
    v('2', '2026-11-01T11:00:00Z', '2026-11-02T10:00:00Z'),
  ]).length, 2);
});
test('potongan di dalam kunjungan lain tidak memendekkan durasi', () => {
  const h = gabungKunjungan([
    v('1', '2026-11-01T00:00:00Z', '2026-11-03T00:00:00Z'),
    v('1', '2026-11-01T05:00:00Z', '2026-11-01T06:00:00Z'),
  ]);
  assert.equal(h[0].port_visit.durationHrs, 48);
});
test('data asal tidak diubah', () => {
  const asal = [v('1', '2026-11-01T00:00:00Z', '2026-11-01T10:00:00Z'), v('1', '2026-11-01T11:00:00Z', '2026-11-01T20:00:00Z')];
  gabungKunjungan(asal);
  assert.equal(asal[0].end, '2026-11-01T10:00:00Z');
  assert.equal(asal[0].port_visit.durationHrs, 10);
});
