import test from 'node:test';
import assert from 'node:assert/strict';
import { hitungDemurrage } from '../src/laytime.js';

const kontrak = { laytimeJam: 36, dendaPerHari: 15000, selesai: '2026-01-03T06:00:00+07:00' };

test('menurut SOF: lebih 6 jam', () => {
  const h = hitungDemurrage({ ...kontrak, nor: '2026-01-01T06:00:00+07:00' });
  assert.equal(h.terpakaiJam, 42);
  assert.equal(h.denda, 3750);
});
test('menurut AIS: lebih 2 jam 20 menit', () => {
  const h = hitungDemurrage({ ...kontrak, nor: '2026-01-01T09:40:00+07:00' });
  assert.ok(Math.abs(h.lebihJam - 7 / 3) < 1e-9);
  assert.equal(h.denda, 1458.33);
});
test('selesai sebelum laytime habis: tidak ada denda', () => {
  assert.equal(hitungDemurrage({ ...kontrak, nor: '2026-01-02T00:00:00+07:00' }).denda, 0);
});
test('waktu rusak ditolak', () => {
  assert.throws(() => hitungDemurrage({ ...kontrak, nor: 'besok' }));
});
