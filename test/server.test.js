import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { periksaKontrak } from '../src/audit.js';
import { bangun, MODUL_BROWSER } from '../src/bangun.js';
import { buatApp } from '../src/server.js';

const server = buatApp().listen(0, '127.0.0.1');
await new Promise((ok) => server.once('listening', ok));
after(() => server.close());
const alamat = `http://127.0.0.1:${server.address().port}`;

test('server tidak punya tempat untuk menerima dokumen', async () => {
  for (const p of ['/', '/api/baca', '/api/audit']) {
    const r = await fetch(alamat + p, { method: 'POST', headers: { 'Content-Type': 'application/pdf' }, body: '%PDF-1.4' });
    assert.equal(r.status, 404, p);
  }
});
test('file rahasia dan kode server tidak bisa diambil lewat web', async () => {
  for (const p of ['/.env', '/contoh/..%2f.env', '/package.json', '/kode/server.js', '/kode/..%2f.env']) assert.notEqual((await fetch(alamat + p)).status, 200, p);
});
test('modul browser tidak memakai modul Node.js', async () => {
  for (const m of MODUL_BROWSER) {
    assert.doesNotMatch(await (await fetch(`${alamat}/kode/${m}`)).text(), /from 'node:|process\./, m);
  }
});
test('kontrak kosong atau minus ditolak', () => {
  const k = { laytimeJam: 36, tungguJam: 6, dendaPerHari: 12000 };
  assert.equal(periksaKontrak(k), null);
  for (const laytimeJam of [null, -1, NaN]) assert.match(periksaKontrak({ ...k, laytimeJam }), /Laytime/);
});
test('versi online hanya berisi data simulasi', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'docs-'));
  try {
    const url = pathToFileURL(`${folder}/situs/`);
    await bangun(url);
    const data = JSON.parse(await readFile(new URL('data-kunjungan.json', url), 'utf8'));
    assert.ok(data.length && data.every((k) => k.simulasi));
    const semua = await readdir(url, { recursive: true });
    assert.ok(!semua.some((f) => /\.env|jsonl|kunjungan-(balik|tanjung|merak)/.test(f)));
    for (const f of ['index.html', 'app.js', '.nojekyll']) assert.ok(semua.includes(f), f);
  } finally { await rm(folder, { recursive: true, force: true }); }
});
