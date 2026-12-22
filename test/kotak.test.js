import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { bacaSof } from '../src/baca-berkas.js';
import { uraikanKotak } from '../src/baca-sof.js';

const berkas = fileURLToPath(new URL('../contoh/sof-4-format-kotak.pdf', import.meta.url));
const p = (teks, x, y) => ({ halaman: 1, teks, x, y });

test('format kotak terbaca setelah zona dipilih', async () => {
  const h = await bacaSof(berkas, '+08:00');
  assert.equal(h.kapal, 'MT CONTOH EMPAT');
  assert.deepEqual(h.peringatan, []);
  assert.deepEqual(h.sof, {
    tiba: '2026-11-18T04:00:00+08:00', nor: '2026-11-18T04:30:00+08:00', sandar: '2026-11-18T13:10:00+08:00',
    mulaiBongkar: '2026-11-18T14:50:00+08:00', selesai: '2026-11-20T10:30:00+08:00', berangkat: '2026-11-20T13:00:00+08:00',
  });
});
test('format kotak tanpa zona tidak ditebak', async () => {
  const h = await bacaSof(berkas);
  assert.deepEqual(h.sof, {});
  assert.equal(h.kapal, 'MT CONTOH EMPAT');
  assert.match(h.peringatan[0], /Zona waktu/);
});
test('kotak kosong tidak mengambil isi kotak lain', () => {
  const h = uraikanKotak([p('20. Vessel arrived at anchorage', 50, 700), p('21. Pilot on board', 200, 700), p('2026-11-18-0400', 200, 684), p('24. Notice of readiness tendered', 50, 676), p('2026-11-18-0500', 50, 660)], '+08:00');
  assert.equal(h.sof.tiba, undefined);
  assert.equal(h.sof.nor, '2026-11-18T05:00:00+08:00');
});
test('tanggal kotak yang tidak valid diberi peringatan', () => {
  const h = uraikanKotak([p('5. Vessel moored', 50, 700), p('2026-13-40-0400', 50, 684)], '+08:00');
  assert.equal(h.sof.sandar, undefined);
  assert.equal(h.peringatan.length, 1);
});
test('formulir 22 kotak: akhir laytime ditanyakan, tapi barisnya tersedia', async () => {
  const h = await bacaSof(fileURLToPath(new URL('../contoh/sof-5-format-22-kotak.pdf', import.meta.url)), '+08:00');
  assert.equal(h.kapal, 'MV CONTOH SEPULUH');
  assert.equal(h.ambigu, null);
  assert.equal(h.sof.tiba, '2026-11-22T05:00:00+08:00');
  assert.equal(h.sof.nor, '2026-11-22T06:00:00+08:00');
  assert.equal(h.sof.berangkat, '2026-11-25T15:45:00+08:00');
  assert.equal(h.sof.selesai, undefined);
  assert.deepEqual(h.peringatan, ['Jam "selesai" tidak ditemukan, isi manual']);
  assert.equal(h.kejadian.find((k) => k.teks === 'Discharging completed').waktu, '2026-11-25T12:00:00+08:00');
});
