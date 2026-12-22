// npm run bangun -> menyiapkan folder docs untuk GitHub Pages.
// Isinya hanya data simulasi. Folder data (asli) dan .env tidak pernah ikut.
import { cp, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { muatKunjungan } from './muat-kunjungan.js';

export const MODUL_BROWSER = ['audit.js', 'laytime.js', 'baca-sof.js', 'waktu-teks.js', 'cari-kunjungan.js', 'saran.js'];

export async function bangun(tujuan = new URL('../docs/', import.meta.url)) {
  const dari = (p) => new URL(`../${p}`, import.meta.url);
  await rm(tujuan, { recursive: true, force: true });
  await mkdir(tujuan, { recursive: true });
  await cp(dari('public/'), tujuan, { recursive: true });
  for (const m of MODUL_BROWSER) await cp(dari(`src/${m}`), new URL(`kode/${m}`, tujuan));
  for (const f of await readdir(dari('contoh/'))) {
    if (f.endsWith('.pdf') || f === 'kasus.json') await cp(dari(`contoh/${f}`), new URL(`contoh/${f}`, tujuan));
  }
  for (const f of await readdir(dari('node_modules/unpdf/dist/'), { withFileTypes: true })) {
    if (f.isDirectory() || f.name.endsWith('.mjs')) await cp(dari(`node_modules/unpdf/dist/${f.name}`), new URL(`pustaka/unpdf/${f.name}`, tujuan), { recursive: true });
  }
  await cp(dari('node_modules/unpdf/LICENSE'), new URL('pustaka/unpdf/LICENSE', tujuan));
  await writeFile(new URL('data-kunjungan.json', tujuan), JSON.stringify(await muatKunjungan(null, dari('contoh/kunjungan-simulasi.json')), null, 2));
  await writeFile(new URL('.nojekyll', tujuan), ''); // supaya GitHub Pages menyajikan file apa adanya
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  await bangun();
  console.log('Folder docs siap. Commit dan push, lalu aktifkan GitHub Pages dari folder /docs.');
}
