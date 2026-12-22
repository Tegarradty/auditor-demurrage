import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { auditSof } from '../src/audit.js';

const kasus = JSON.parse(await readFile(new URL('../contoh/kasus.json', import.meta.url), 'utf8'));
const salin = (i) => structuredClone(kasus[i]);

test('ketiga SOF simulasi sesuai kunci', () => {
  for (const k of kasus) {
    const h = auditSof(k);
    assert.equal(h.status, k.kunci.perluDicek ? 'Perlu dicek' : 'Cocok');
    assert.equal(h.selisihDenda, k.kunci.selisihDenda);
  }
});
test('alasan menyebut selisih 5 jam', () => {
  assert.deepEqual(auditSof(kasus[2]).alasan, ['Jam tiba di SOF 5 jam lebih awal daripada AIS']);
});
test('tanpa AIS hasilnya data kurang, bukan tuduhan', () => {
  const k = salin(2); delete k.ais;
  const h = auditSof(k);
  assert.equal(h.status, 'Data kurang');
  assert.equal(h.sof.denda, 14000);
  assert.equal(h.selisihDenda, null);
});
test('SOF tanpa NOR hasilnya data kurang', () => {
  const k = salin(0); delete k.sof.nor;
  assert.equal(auditSof(k).status, 'Data kurang');
});
test('selisih tepat di batas toleransi masih cocok', () => {
  const k = salin(1); k.ais.tiba = '2026-11-05T08:30:00+08:00';
  const h = auditSof(k);
  assert.equal(h.status, 'Cocok');
  assert.equal(h.selisihDenda, 0);
});
test('AIS tiba setelah selesai ditandai tanpa membuat program berhenti', () => {
  const k = salin(0); k.ais = { tiba: '2026-11-09T00:00:00+08:00' };
  const h = auditSof(k);
  assert.equal(h.status, 'Perlu dicek');
  assert.equal(h.ais, null);
});
test('urutan waktu SOF yang terbalik ditandai', () => {
  const k = salin(0); k.sof.selesai = '2026-11-01T00:00:00+08:00';
  assert.equal(auditSof(k).status, 'Perlu dicek');
});
