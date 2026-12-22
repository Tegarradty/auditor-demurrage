import test from 'node:test';
import assert from 'node:assert/strict';
import { uraikanSof } from '../src/baca-sof.js';
import { ukurFormat } from '../src/ukur-format.js';
import { cariKejadian, urutanTanggal } from '../src/waktu-teks.js';

const satu = (b, u) => cariKejadian([b], u).kejadian[0];

test('tidak ada jam yang salah, dan semua baris bisa dipilih manual', async () => {
  for (const h of await ukurFormat()) {
    assert.equal(h.salah, 0, h.berkas);
    assert.ok(h['bisa dipilih manual'], h.berkas);
    assert.ok(h['nama kapal'], h.berkas);
  }
});
test('berbagai gaya tanggal menghasilkan waktu yang sama', () => {
  for (const b of ['10 Nov 2026 06:00 Tiba', '10-Nov-26 0600 LT Tiba', 'Tiba : 10/11/2026 0600 hrs', 'November 10, 2026 6:00 AM Tiba', '2026-11-10-0600 Tiba', '10th November 2026 at 0600 Tiba', '0600 10 Nov 2026 Tiba', '10.11.2026 06:00 Tiba']) {
    assert.deepEqual(satu(b), { waktu: '2026-11-10T06:00', teks: 'Tiba', ragu: false }, b);
  }
});
test('2400 menjadi tengah malam hari berikutnya, 12 AM menjadi 00', () => {
  assert.equal(satu('30 Nov 2026 2400 Selesai').waktu, '2026-12-01T00:00');
  assert.equal(satu('Nov 27, 2026 12:30 AM Selesai').waktu, '2026-11-27T00:30');
});
test('jumlah muatan tidak disangka jam', () => {
  assert.deepEqual(cariKejadian(['10 Nov 2026', 'Cargo 1200 MT', '0600 Arrived']).kejadian.map((k) => k.teks), ['Arrived']);
});
test('tanggal kontrak tidak menjadi judul tanggal', () => {
  assert.deepEqual(cariKejadian(['Charter party dated 01 Oct 2026', '0600 Arrived']).kejadian, []);
});
test('urutan tanggal dibuktikan dari tanggal lain, kalau tidak bisa maka ditanyakan', () => {
  assert.equal(urutanTanggal(['10/11/2026 0600', '14/11/2026 0700']).urutan, 'dmy');
  assert.equal(urutanTanggal(['11/10/2026 0600', '11/14/2026 0700']).urutan, 'mdy');
  const h = uraikanSof(['UTC+8', '10/11/2026 0600 Arrived']);
  assert.equal(h.ambigu, '10/11/2026');
  assert.deepEqual(h.sof, {});
  assert.equal(uraikanSof(['UTC+8', '10/11/2026 0600 Arrived'], null, 'mdy').sof.tiba, '2026-10-11T06:00:00+08:00');
});
test('jam yang mundur tanpa tanggal baru tidak dipakai otomatis', () => {
  const h = uraikanSof(['UTC+8', '10 Nov 2026', '2300 Arrived', '0100 NOR tendered']);
  assert.equal(h.sof.nor, undefined);
  assert.match(h.peringatan[0], /berganti/);
});
test('NOR accepted tidak dipakai sebagai NOR tendered', () => {
  const h = uraikanSof(['UTC+8', '10 Nov 2026 0600 Notice of Readiness accepted']);
  assert.equal(h.sof.nor, undefined);
});
