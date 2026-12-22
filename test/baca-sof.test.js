import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { bacaSof } from '../src/baca-berkas.js';
import { uraikanSof } from '../src/baca-sof.js';

const folder = new URL('../contoh/', import.meta.url);
const kasus = JSON.parse(await readFile(new URL('kasus.json', folder), 'utf8'));

for (const k of kasus) {
  test(`isi PDF ${k.berkas} terbaca sama persis`, async () => {
    const h = await bacaSof(fileURLToPath(new URL(k.berkas, folder)));
    assert.equal(h.kapal, k.kapal);
    assert.deepEqual(h.sof, k.sof);
    assert.deepEqual(h.peringatan, []);
  });
}
test('zona waktu yang tidak tertulis tidak ditebak', () => {
  const h = uraikanSof(['Vessel MT X', '10 Nov 2026 06:00 Arrived at anchorage']);
  assert.deepEqual(h.sof, {});
  assert.match(h.peringatan[0], /Zona waktu/);
});
test('tanggal yang tidak ada diberi peringatan', () => {
  const h = uraikanSof(['Time zone UTC+8', '31 Nov 2026 06:00 Arrived at anchorage']);
  assert.equal(h.sof.tiba, undefined);
  assert.match(h.peringatan[0], /Tanggal tidak valid/);
});
test('selang dilepas dua kali memakai yang terakhir', () => {
  const h = uraikanSof(['Time zone UTC+8', '10 Nov 2026 06:00 Hoses off', '10 Nov 2026 09:00 Hoses off']);
  assert.equal(h.sof.selesai, '2026-11-10T09:00:00+08:00');
});
test('jam yang hilang disebutkan', () => {
  const h = uraikanSof(['Time zone UTC+8', '10 Nov 2026 06:00 Arrived at anchorage']);
  assert.equal(h.peringatan.length, 3);
});
