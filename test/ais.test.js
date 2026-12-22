import test from 'node:test';
import assert from 'node:assert/strict';
import { ambil, isTanker, ringkas } from '../src/cek-cakupan.js';
import { ambilSemua, dugaanTanker, keBaris, poligon, saring } from '../src/kunjungan-pelabuhan.js';

test('kode 80-89 adalah tanker', () => {
  assert.ok(isTanker(80) && isTanker('89'));
  assert.ok(!isTanker(70) && !isTanker(undefined));
});
test('posisi basi tidak dihitung', () => {
  const now = Date.parse('2026-12-23T10:00:00Z');
  const f = (type, seen) => ({ properties: { type, seen } });
  const h = ringkas([f(80, '2026-12-23T09:55:00Z'), f(80, '2026-12-22T09:55:00Z'), f(70, '2026-12-23T09:50:00Z'), f(80)], now);
  assert.deepEqual([h.total, h.tanker], [2, 1]);
});
test('permintaan memakai urutan lat,lon dan User-Agent', async () => {
  let url, opsi;
  await ambil([-6, 106, -5, 107], 'a@b.id', async (u, o) => { url = u; opsi = o; return Response.json({ features: [] }); });
  assert.match(url, /bbox=-6,106,-5,107$/);
  assert.match(opsi.headers['User-Agent'], /a@b\.id/);
});
test('poligon memakai lon,lat dan tertutup', () => {
  const p = poligon([-6, 106, -5, 107]).coordinates[0];
  assert.deepEqual(p[0], [106, -6]);
  assert.deepEqual(p[0], p.at(-1));
});
const kunjungan = (start, durationHrs, name = 'MT X') => ({ start, end: start, vessel: { name, ssvid: '1' }, port_visit: { durationHrs } });

test('baris kunjungan memakai WIB', () => {
  const b = keBaris(kunjungan('2026-11-01T20:00:00.000Z', 12.34));
  assert.equal(b.jam, '12.3');
  assert.equal(b['tiba (WIB)'], '2026-11-02 03:00');
});
test('Balikpapan memakai WITA', () => {
  const b = keBaris(kunjungan('2026-11-01T20:00:00.000Z', 1), new Set(), { nama: 'WITA', jam: 8 });
  assert.equal(b['tiba (WITA)'], '2026-11-02 04:00');
});
test('kunjungan bertahun-tahun, terlalu singkat, dan di luar periode dibuang', () => {
  const h = saring([
    kunjungan('2018-09-30T12:24:38Z', 71809.9), kunjungan('2026-11-05T00:00:00Z', 1),
    kunjungan('2026-12-01T00:00:00Z', 20), kunjungan('2026-11-05T00:00:00Z', 20),
  ], '2026-11-01', '2026-12-01');
  assert.equal(h.length, 1);
});
test('dugaan tanker dari AIS atau nama', () => {
  assert.equal(dugaanTanker({ ssvid: 7, name: 'ABC' }, new Set(['7'])), 'AIS');
  assert.equal(dugaanTanker({ ssvid: 8, name: 'MT KUSUMA 2' }, new Set()), 'nama');
  assert.equal(dugaanTanker({ ssvid: 9, name: 'KM NAILI' }, new Set()), '');
});
test('semua halaman diambil', async () => {
  const data = Array.from({ length: 1200 }, (_, i) => i);
  const h = await ambilSemua({}, 't', async (u) => {
    const o = Number(new URL(u).searchParams.get('offset'));
    return Response.json({ total: 1200, entries: data.slice(o, o + 500) });
  });
  assert.deepEqual(h, data);
});
