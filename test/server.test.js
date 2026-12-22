import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buatApp } from '../src/server.js';

const server = buatApp().listen(0, '127.0.0.1');
await new Promise((ok) => server.once('listening', ok));
after(() => server.close());
const alamat = `http://127.0.0.1:${server.address().port}`;
const baca = (p) => readFile(new URL(`../contoh/${p}`, import.meta.url));
const kasus = JSON.parse(await baca('kasus.json'));
const kirim = (jalur, tipe, body) => fetch(alamat + jalur, { method: 'POST', headers: { 'Content-Type': tipe }, body });

test('alur web: baca PDF lalu audit', async () => {
  const dok = await (await kirim('/api/baca', 'application/pdf', await baca('sof-3-tidak-cocok.pdf'))).json();
  assert.equal(dok.zona, '+08:00');
  const { kontrak, ais } = kasus[2];
  const h = await (await kirim('/api/audit', 'application/json', JSON.stringify({ kontrak, ais, sof: dok.sof }))).json();
  assert.equal(h.selisihDenda, 5000);
});
test('file bukan PDF ditolak', async () => {
  assert.equal((await kirim('/api/baca', 'application/pdf', 'halo')).status, 400);
});
test('PDF rusak ditolak dengan pesan', async () => {
  const r = await kirim('/api/baca', 'application/pdf', '%PDF-1.4 rusak');
  assert.equal(r.status, 422);
  assert.ok((await r.json()).pesan);
});
test('file terlalu besar ditolak', async () => {
  assert.equal((await kirim('/api/baca', 'application/pdf', Buffer.alloc(6 * 1024 * 1024))).status, 413);
});
test('kontrak kosong atau minus ditolak', async () => {
  for (const laytimeJam of [null, -1]) {
    const r = await kirim('/api/audit', 'application/json', JSON.stringify({ ...kasus[0], kontrak: { ...kasus[0].kontrak, laytimeJam } }));
    assert.equal(r.status, 400);
  }
});
test('file .env tidak bisa diambil lewat web', async () => {
  for (const p of ['/.env', '/contoh/..%2f.env', '/package.json']) assert.notEqual((await fetch(alamat + p)).status, 200);
});
