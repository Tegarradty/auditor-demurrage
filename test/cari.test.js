import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { auditSof } from '../src/audit.js';
import { cariKunjungan, rapikanNama } from '../src/cari-kunjungan.js';
import { muatKunjungan } from '../src/muat-kunjungan.js';

const simulasi = new URL('../contoh/kunjungan-simulasi.json', import.meta.url);
const kasus = JSON.parse(await readFile(new URL('../contoh/kasus.json', import.meta.url), 'utf8'));
const semua = await muatKunjungan(new URL('../tidak-ada/', import.meta.url), simulasi);
const v = (name, start) => ({ kapal: name, tiba: start, berangkat: start, pelabuhan: 'X', simulasi: false });

test('penulisan nama kapal disamakan', () => {
  for (const n of ['MT CONTOH TIGA', 'M.T. Contoh-Tiga', 'MT.CONTOH TIGA', 'CONTOH TIGA']) assert.equal(rapikanNama(n), 'CONTOHTIGA');
  assert.equal(rapikanNama('MTAMAN'), 'MTAMAN');
});
test('ketiga SOF menemukan tepat satu kunjungan, hasil audit sesuai kunci', () => {
  for (const k of kasus) {
    const h = cariKunjungan(semua, k.kapal, k.sof.tiba).filter((x) => x.sama);
    assert.equal(h.length, 1);
    assert.equal(auditSof({ ...k, ais: h[0] }).selisihDenda, k.kunci.selisihDenda);
  }
});
test('kunjungan di luar 3 hari tidak dipakai', () => {
  assert.equal(cariKunjungan([v('MT A SATU', '2026-11-20T00:00:00Z')], 'MT A SATU', '2026-11-10T00:00:00Z').length, 0);
});
test('nama mirip ditandai bukan sama', () => {
  const h = cariKunjungan([v('MT PETRO OCEAN XIX', '2026-11-10T00:00:00Z')], 'MT PETRO OCEAN XXI', '2026-11-10T00:00:00Z');
  assert.equal(h.length, 1);
  assert.equal(h[0].sama, false);
});
test('tanggal dan bulan tertukar tidak menghasilkan angka denda pembanding', () => {
  const h = auditSof({ ...kasus[2], ais: { tiba: '2026-10-11T11:00:00+08:00', berangkat: '2026-12-11T16:50:00+08:00' } });
  assert.equal(h.status, 'Perlu dicek');
  assert.equal(h.selisihDenda, null);
  assert.match(h.alasan[0], /tertukar/);
});
