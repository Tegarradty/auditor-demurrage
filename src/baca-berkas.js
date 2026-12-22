// Membaca SOF dari file di komputer (untuk terminal dan tes).
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { bacaSofData } from './baca-sof.js';

export async function bacaSof(berkas, zonaManual, urutanManual) {
  return bacaSofData(await readFile(berkas), zonaManual, urutanManual);
}

// npm run baca -- contoh/sof-3-tidak-cocok.pdf
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    if (!process.argv[2]) throw new Error('Contoh: npm run baca -- contoh/sof-3-tidak-cocok.pdf');
    const h = await bacaSof(process.argv[2]);
    console.log(`Kapal: ${h.kapal ?? '(tidak ditemukan)'}`);
    console.table(h.kejadian.map((k) => ({ waktu: k.waktu, kejadian: k.teks, 'dipakai sebagai': k.kunci ?? '-' })));
    for (const p of h.peringatan) console.log(`Peringatan: ${p}`);
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
