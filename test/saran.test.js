import test from 'node:test';
import assert from 'node:assert/strict';
import { uraikanKotak } from '../src/baca-sof.js';
import { buatSaran } from '../src/saran.js';

const k = (teks, waktu) => ({ teks, waktu, kunci: null });
const p = (teks, x, y) => ({ halaman: 1, teks, x, y });

test('akhir laytime disarankan dari bongkar selesai yang terakhir', () => {
  const s = buatSaran([k('Loading completed', '1'), k('Discharging completed', '2'), k('Cargo documents on board', '3')], {});
  assert.equal(s.selesai.waktu, '2');
});
test('jam yang sudah terisi tidak diberi saran, NOR accepted tidak disarankan', () => {
  assert.deepEqual(buatSaran([k('Discharging completed', '2'), k('NOR accepted', '1')], { selesai: '9' }), {});
});
test('kotak dengan judul apa pun tetap muncul di daftar', () => {
  const h = uraikanKotak([p('20.', 40, 700), p('Shore gauging finalised', 60, 700), p('2026-11-25-1240', 60, 685), p('22/11/2026', 60, 500)], '+08:00');
  assert.deepEqual(h.kejadian, [{ waktu: '2026-11-25T12:40:00+08:00', teks: 'Shore gauging finalised', kunci: null }]);
});
