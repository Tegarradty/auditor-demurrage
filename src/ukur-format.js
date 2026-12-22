// npm run ukur -> menghitung berapa jam penting yang terbaca benar di tiap contoh format
import { readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { bacaSof } from './baca-berkas.js';

export async function ukurFormat(folder = new URL('../contoh/format/', import.meta.url)) {
  const hasil = [];
  for (const k of JSON.parse(await readFile(new URL('kunci.json', folder), 'utf8'))) {
    const berkas = fileURLToPath(new URL(k.berkas, folder));
    const awal = await bacaSof(berkas);
    const h = awal.ambigu ? await bacaSof(berkas, null, k.urutan) : awal;
    const nilai = { benar: 0, ditanyakan: 0, salah: 0 };
    for (const [kunci, waktu] of Object.entries(k.sof)) {
      nilai[!h.sof[kunci] ? 'ditanyakan' : h.sof[kunci] === waktu ? 'benar' : 'salah']++;
    }
    // Baris yang tidak dikenali tetap harus muncul supaya bisa dipilih user.
    const bisaDipilih = Object.values(k.sof).every((w) => h.kejadian.some((e) => e.waktu === w));
    hasil.push({ berkas: k.berkas, ...nilai, 'perlu pilih arti tanggal': Boolean(awal.ambigu), 'bisa dipilih manual': bisaDipilih, 'nama kapal': h.kapal === k.kapal });
  }
  return hasil;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const h = await ukurFormat();
  console.table(h);
  const jumlah = (n) => h.reduce((a, b) => a + b[n], 0);
  const total = jumlah('benar') + jumlah('ditanyakan') + jumlah('salah');
  console.log(`Dari ${total} jam penting: ${jumlah('benar')} terbaca otomatis, ${jumlah('ditanyakan')} ditanyakan ke user, ${jumlah('salah')} salah.`);
  console.log('Diukur dengan contoh simulasi buatan sendiri, bukan SOF asli.');
}
