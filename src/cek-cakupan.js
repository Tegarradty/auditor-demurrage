// Tes cakupan AIS lewat Open Waters.
//   npm run cek     -> cek sekali
//   npm run rekam   -> cek tiap 5 menit selama 24 jam (laptop harus menyala)
import { appendFile, mkdir } from 'node:fs/promises';
import { setTimeout as tunggu } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { PELABUHAN } from './pelabuhan.js';

const URL_API = 'https://ais.openwaters.io/v1/vessels';
const MENIT = 60_000;

// Kode AIS 80-89 = tanker. Teks juga diterima untuk berjaga-jaga.
export function isTanker(type) {
  const n = Number(type);
  return (n >= 80 && n <= 89) || /tanker/i.test(String(type ?? ''));
}

// Buang posisi basi supaya kapal yang sudah lama hilang tidak ikut terhitung.
export function ringkas(fitur, sekarang = Date.now(), batasMenit = 30) {
  const segar = fitur.filter((f) => {
    const umur = sekarang - Date.parse(f.properties?.seen);
    return umur <= batasMenit * MENIT;
  });
  const tanker = segar.filter((f) => isTanker(f.properties.type));
  return { total: segar.length, tanker: tanker.length, daftar: segar };
}

export async function ambil(kotak, email, fetchFn = fetch) {
  const res = await fetchFn(`${URL_API}?bbox=${kotak.join(',')}`, {
    headers: { 'User-Agent': `auditor-demurrage/0.1 (${email})` },
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return (await res.json()).features ?? [];
}

async function main() {
  const email = process.env.KONTAK_EMAIL;
  if (!email) throw new Error('Isi KONTAK_EMAIL di file .env dulu.');
  const i = process.argv.indexOf('--jam');
  const jam = i > -1 ? Number(process.argv[i + 1]) : 0;
  if (!Number.isFinite(jam)) throw new Error('Contoh pemakaian: --jam 24');

  await mkdir('data', { recursive: true });
  const selesai = Date.now() + jam * 60 * MENIT;
  const rekap = {};
  for (const nama in PELABUHAN) rekap[nama] = { berhasil: 0, gagal: 0, kapal: new Set(), tanker: new Set() };

  while (true) {
    for (const [nama, kotak] of Object.entries(PELABUHAN)) {
      const r = rekap[nama];
      try {
        const h = ringkas(await ambil(kotak, email));
        r.berhasil++;
        const waktu = new Date().toISOString();
        const baris = h.daftar.map((f) => {
          const p = f.properties;
          r.kapal.add(p.mmsi);
          if (isTanker(p.type)) r.tanker.add(p.mmsi);
          const [lon, lat] = f.geometry.coordinates;
          return JSON.stringify({ waktu, pelabuhan: nama, lat, lon, ...p });
        });
        if (baris.length) await appendFile('data/ais.jsonl', baris.join('\n') + '\n');
        console.log(`${waktu} ${nama}: ${h.total} kapal, ${h.tanker} tanker`);
      } catch (e) {
        r.gagal++;
        console.error(`${nama}: gagal, ${e.message}`);
      }
      await tunggu(4000); // batas tanpa token: 20 permintaan per menit
    }
    console.table(Object.fromEntries(Object.entries(rekap).map(([n, r]) => [n, {
      'cek berhasil': r.berhasil, 'cek gagal': r.gagal, 'kapal unik': r.kapal.size, 'tanker unik': r.tanker.size,
    }])));
    if (Date.now() + 5 * MENIT > selesai) break;
    await tunggu(5 * MENIT);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((e) => { console.error(e.message); process.exitCode = 1; });
}
