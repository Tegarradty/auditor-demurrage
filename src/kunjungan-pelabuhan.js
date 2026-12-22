// Riwayat kunjungan pelabuhan dari Global Fishing Watch (gratis, non-komersial).
//   npm run kunjungan -- "Tanjung Priok" 2026-11-01 2026-12-01
// Data tertinggal sekitar 3 hari. Tanggal akhir tidak ikut dihitung (UTC).
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { PELABUHAN, ZONA } from './pelabuhan.js';
import { isTanker } from './cek-cakupan.js';
import { gabungKunjungan } from './gabung-kunjungan.js';

const URL_API = 'https://gateway.api.globalfishingwatch.org/v3/events';
const PER_HALAMAN = 500;
// Kunjungan wajar untuk bongkar muat. Di luar ini biasanya cuma lewat atau kapal yang menetap.
export const MIN_JAM = 3;
export const MAKS_JAM = 14 * 24;

export function poligon([latMin, lonMin, latMax, lonMax]) {
  return { type: 'Polygon', coordinates: [[
    [lonMin, latMin], [lonMax, latMin], [lonMax, latMax], [lonMin, latMax], [lonMin, latMin],
  ]] };
}

// Buang kunjungan yang mulai di luar periode, terlalu singkat, atau terlalu lama.
export function saring(entries, startDate, endDate) {
  const awal = Date.parse(startDate);
  const akhir = Date.parse(endDate);
  return entries.filter((e) => {
    const tiba = Date.parse(e.start);
    const jam = Number(e.port_visit?.durationHrs);
    return tiba >= awal && tiba < akhir && jam >= MIN_JAM && jam <= MAKS_JAM;
  });
}

// GFW tidak memberi label tanker di hasil ini, jadi statusnya dugaan:
// 'AIS' = MMSI pernah terekam dengan kode 80-89, 'nama' = nama diawali MT.
export function dugaanTanker(vessel, mmsiTanker) {
  if (mmsiTanker.has(String(vessel?.ssvid))) return 'AIS';
  return /^M\.?T[. ]/i.test(vessel?.name ?? '') ? 'nama' : '';
}

const lokal = (iso, jam) => new Date(Date.parse(iso) + jam * 3_600_000).toISOString().slice(0, 16).replace('T', ' ');

export function keBaris(e, mmsiTanker = new Set(), zona = { nama: 'WIB', jam: 7 }) {
  const pv = e.port_visit ?? {};
  return {
    kapal: e.vessel?.name ?? '(tanpa nama)', mmsi: e.vessel?.ssvid,
    [`tiba (${zona.nama})`]: lokal(e.start, zona.jam), [`berangkat (${zona.nama})`]: lokal(e.end, zona.jam),
    jam: Number(pv.durationHrs ?? 0).toFixed(1), potongan: e.jumlahPotongan ?? 1,
    sandar: pv.intermediateAnchorage?.atDock ?? null, tanker: dugaanTanker(e.vessel, mmsiTanker),
  };
}

export async function ambilSemua(body, token, fetchFn = fetch) {
  const semua = [];
  let offset = 0;
  while (true) {
    const res = await fetchFn(`${URL_API}?offset=${offset}&limit=${PER_HALAMAN}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(120_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 500)}`);
    const { entries = [], total } = await res.json();
    semua.push(...entries);
    offset += entries.length;
    console.log(`Mengambil ${semua.length} dari ${total}`);
    if (!entries.length || semua.length >= total) return semua;
  }
}

async function bacaMmsiTanker() {
  try {
    const baris = (await readFile('data/ais.jsonl', 'utf8')).trim().split('\n').map((b) => JSON.parse(b));
    return new Set(baris.filter((b) => isTanker(b.type)).map((b) => String(b.mmsi)));
  } catch (e) {
    if (e.code === 'ENOENT') return new Set();
    throw e;
  }
}

async function main() {
  const [nama, startDate, endDate] = process.argv.slice(2);
  if (!PELABUHAN[nama] || !Date.parse(startDate) || !Date.parse(endDate)) {
    throw new Error(`Contoh: npm run kunjungan -- "Tanjung Priok" 2026-11-01 2026-12-01\nPilihan: ${Object.keys(PELABUHAN).join(', ')}`);
  }
  if (!process.env.GFW_TOKEN) throw new Error('Isi GFW_TOKEN di file .env dulu.');

  const semua = await ambilSemua({
    datasets: ['public-global-port-visits-events:latest'],
    startDate, endDate, confidences: ['4'], geometry: poligon(PELABUHAN[nama]),
  }, process.env.GFW_TOKEN);
  const mmsiTanker = await bacaMmsiTanker();
  const gabungan = gabungKunjungan(semua);
  const wajar = saring(gabungan, startDate, endDate);
  const tanker = wajar.filter((e) => dugaanTanker(e.vessel, mmsiTanker));

  await mkdir('data', { recursive: true });
  const berkas = `data/kunjungan-${nama.toLowerCase().replace(/[^a-z]+/g, '-').replace(/-$/, '')}.json`;
  await writeFile(berkas, JSON.stringify(wajar, null, 2));
  console.table(tanker.slice(0, 25).map((e) => keBaris(e, mmsiTanker, ZONA[nama])));
  console.log(`${nama}: ${semua.length} kunjungan mentah, ${gabungan.length} setelah digabung, ${wajar.length} wajar (${MIN_JAM}-${MAKS_JAM} jam), ${tanker.length} diduga tanker (${new Set(tanker.map((e) => e.vessel?.ssvid)).size} kapal).`);
  console.log(`Disimpan di ${berkas}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((e) => { console.error(e.message); process.exitCode = 1; });
}
