// Membaca SOF dari PDF berisi teks (bukan hasil scan) menjadi jam-jam penting.
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { getDocumentProxy } from 'unpdf';

const BULAN = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

// Kalimat di SOF berbeda-beda tiap agen. Tambah pola di sini kalau ada yang belum dikenali.
// 'akhir' = kalau muncul beberapa kali, pakai yang terakhir.
const POLA = [
  { kunci: 'nor', pola: /notice of readiness|\bNOR\b.*tendered/i },
  { kunci: 'tiba', pola: /^(vessel )?arrived|end of sea passage/i },
  { kunci: 'sandar', pola: /all fast/i },
  { kunci: 'mulaiBongkar', pola: /(commenced|started) (discharging|loading)/i },
  { kunci: 'selesai', pola: /hoses? (disconnected|off)/i, akhir: true },
  { kunci: 'berangkat', pola: /(vessel )?(sailed|departed)/i, akhir: true },
];

// Potongan teks pada ketinggian yang sama di halaman dijadikan satu baris.
export async function barisPdf(data) {
  const pdf = await getDocumentProxy(new Uint8Array(data));
  const baris = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const { items } = await (await pdf.getPage(n)).getTextContent();
    const grup = [];
    for (const it of items) {
      if (!it.str?.trim()) continue;
      const [, , , , x, y] = it.transform;
      let g = grup.find((b) => Math.abs(b.y - y) < 3);
      if (!g) grup.push(g = { y, isi: [] });
      g.isi.push({ x, teks: it.str.trim() });
    }
    grup.sort((a, b) => b.y - a.y);
    for (const g of grup) baris.push(g.isi.sort((a, b) => a.x - b.x).map((i) => i.teks).join(' '));
  }
  return baris;
}

// zonaManual (contoh '+08:00') hanya dipakai kalau SOF tidak menuliskan zona waktunya.
export function uraikanSof(baris, zonaManual = null) {
  const teks = baris.join('\n');
  const hasil = { kapal: null, zona: null, sof: {}, kejadian: [], peringatan: [] };
  hasil.kapal = teks.match(/^Vessel\s+((?:M\.?T\.?|M\.?V\.?)[ .][^\n(]+)/im)?.[1].trim() ?? null;

  // Zona waktu tidak boleh ditebak, karena meleset 1 jam sudah mengubah tagihan.
  const z = teks.match(/\b(?:UTC|GMT)\s*([+-])\s*(\d{1,2})(?::?(\d{2}))?/i);
  if (!z && !zonaManual) {
    hasil.peringatan.push('Zona waktu tidak ditemukan di SOF, isi manual sebelum menghitung');
    return hasil;
  }
  const zona = z ? `${z[1]}${z[2].padStart(2, '0')}:${z[3] ?? '00'}` : zonaManual;
  hasil.zona = zona;

  for (const b of baris) {
    const m = b.match(/^(\d{1,2})[ -]([A-Za-z]{3})[a-z]*[ -](\d{4})\s+(\d{2})[:.]?(\d{2})\s+(.+)$/);
    if (!m) continue;
    const bulan = BULAN.indexOf(m[2].toLowerCase()) + 1;
    const [hari, jam, menit] = [Number(m[1]), Number(m[4]), Number(m[5])];
    const adaTanggal = bulan && hari >= 1 && hari <= new Date(Date.UTC(m[3], bulan, 0)).getUTCDate();
    if (!adaTanggal || jam > 23 || menit > 59) {
      hasil.peringatan.push(`Tanggal atau jam tidak valid: "${b}"`);
      continue;
    }
    const waktu = `${m[3]}-${String(bulan).padStart(2, '0')}-${m[1].padStart(2, '0')}T${m[4]}:${m[5]}:00${zona}`;
    const cocok = POLA.find((p) => p.pola.test(m[6]));
    hasil.kejadian.push({ waktu, teks: m[6], kunci: cocok?.kunci ?? null });
    if (cocok && (cocok.akhir || !hasil.sof[cocok.kunci])) hasil.sof[cocok.kunci] = waktu;
  }

  for (const k of ['tiba', 'nor', 'selesai', 'berangkat']) {
    if (!hasil.sof[k]) hasil.peringatan.push(`Jam "${k}" tidak ditemukan, isi manual`);
  }
  return hasil;
}

export async function bacaSof(berkas, zonaManual) {
  return bacaSofData(await readFile(berkas), zonaManual);
}

export async function bacaSofData(data, zonaManual) {
  const baris = await barisPdf(data);
  if (!baris.length) throw new Error('PDF tidak berisi teks, kemungkinan hasil scan. Versi ini belum mendukung scan.');
  return uraikanSof(baris, zonaManual);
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
