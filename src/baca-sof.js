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

// Teks yang berdekatan dalam satu baris dijadikan satu potongan, lengkap dengan posisinya di halaman.
export async function potonganPdf(data) {
  const pdf = await getDocumentProxy(new Uint8Array(data));
  const semua = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const { items } = await (await pdf.getPage(n)).getTextContent();
    const grup = [];
    for (const it of items) {
      if (!it.str?.trim()) continue;
      const [, , , , x, y] = it.transform;
      let g = grup.find((b) => Math.abs(b.y - y) < 3);
      if (!g) grup.push(g = { y, isi: [] });
      g.isi.push({ x, akhir: x + it.width, teks: it.str.trim() });
    }
    grup.sort((a, b) => b.y - a.y);
    for (const g of grup) {
      g.isi.sort((a, b) => a.x - b.x);
      let kini = null;
      for (const i of g.isi) {
        if (kini && i.x - kini.akhir < 12) { kini.teks += ` ${i.teks}`; kini.akhir = i.akhir; }
        else semua.push(kini = { halaman: n, y: g.y, ...i });
      }
    }
  }
  return semua;
}

export function keBarisTeks(potongan) {
  const baris = [];
  for (const p of potongan) {
    const b = baris.at(-1);
    if (b && b.halaman === p.halaman && b.y === p.y) b.teks += ` ${p.teks}`;
    else baris.push({ ...p });
  }
  return baris.map((b) => b.teks);
}

// Formulir kotak: judul di atas, isi di bawahnya. Istilahnya mengikuti formulir SOF standar.
const KOTAK = [
  { kunci: 'tiba', pola: /vessel arrived (at anchorage|on roads)/i },
  { kunci: 'nor', pola: /notice of readiness tendered/i },
  { kunci: 'sandar', pola: /vessel (moored|berthed)/i },
  { kunci: 'mulaiBongkar', pola: /(discharging|loading) commenced/i },
  { kunci: 'selesai', pola: /hoses disconnected/i },
  { kunci: 'berangkat', pola: /vessel sailed(?! to)/i },
];

function isiKotak(potongan, judul) {
  return potongan
    .filter((p) => p !== judul && p.halaman === judul.halaman && judul.y - p.y > 3 && judul.y - p.y < 30
      && p.x > judul.x - 12 && p.x < judul.x + 90 && !/^\d{1,2}\.\s/.test(p.teks))
    .sort((a, b) => b.y - a.y || Math.abs(a.x - judul.x) - Math.abs(b.x - judul.x))[0]?.teks ?? null;
}

// Tanggal di formulir kotak ditulis tahun-bulan-tanggal-jam, misalnya 1975-03-15-0800.
export function uraikanKotak(potongan, zona) {
  const hasil = { kapal: null, zona, sof: {}, kejadian: [], peringatan: [] };
  const judulKapal = potongan.find((p) => /vessel.?s name/i.test(p.teks));
  if (judulKapal) hasil.kapal = isiKotak(potongan, judulKapal);
  for (const { kunci, pola } of KOTAK) {
    for (const judul of potongan.filter((p) => pola.test(p.teks))) {
      const isi = isiKotak(potongan, judul);
      if (!isi) continue;
      const m = isi.match(/^(\d{4})-(\d{2})-(\d{2})[- ](\d{2}):?(\d{2})\b/);
      const sah = m && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= new Date(Date.UTC(m[1], m[2], 0)).getUTCDate() && +m[4] <= 23 && +m[5] <= 59;
      if (!sah) { hasil.peringatan.push(`Isi kotak "${judul.teks}" tidak dikenali: "${isi}"`); continue; }
      const waktu = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00${zona}`;
      hasil.kejadian.push({ waktu, teks: judul.teks.replace(/^\d{1,2}\.\s*/, ''), kunci });
      // Kapal yang memuat lalu membongkar punya dua kotak selang. Yang terakhir dipakai.
      if (!hasil.sof[kunci] || (kunci === 'selesai' && waktu > hasil.sof[kunci])) hasil.sof[kunci] = waktu;
    }
  }
  return hasil;
}

const PESAN_ZONA = 'Zona waktu tidak tertulis di SOF. Pilih zona waktu pelabuhan supaya jamnya terbaca';
const WAJIB = ['tiba', 'nor', 'selesai', 'berangkat'];
const tandaiKosong = (h) => { for (const k of WAJIB) if (!h.sof[k]) h.peringatan.push(`Jam "${k}" tidak ditemukan, isi manual`); return h; };

function cariZona(teks) {
  const z = teks.match(/\b(?:UTC|GMT)\s*([+-])\s*(\d{1,2})(?::?(\d{2}))?/i);
  return z ? `${z[1]}${z[2].padStart(2, '0')}:${z[3] ?? '00'}` : null;
}

// zonaManual (contoh '+08:00') hanya dipakai kalau SOF tidak menuliskan zona waktunya.
export function uraikanSof(baris, zonaManual = null) {
  const teks = baris.join('\n');
  const hasil = { kapal: null, zona: null, sof: {}, kejadian: [], peringatan: [] };
  hasil.kapal = teks.match(/^Vessel\s+((?:M\.?T\.?|M\.?V\.?)[ .][^\n(]+)/im)?.[1].trim() ?? null;

  // Zona waktu tidak boleh ditebak, karena meleset 1 jam sudah mengubah tagihan.
  const zona = cariZona(teks) ?? zonaManual;
  if (!zona) {
    hasil.peringatan.push(PESAN_ZONA);
    return hasil;
  }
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

  return tandaiKosong(hasil);
}

export async function bacaSof(berkas, zonaManual) {
  return bacaSofData(await readFile(berkas), zonaManual);
}

export async function bacaSofData(data, zonaManual) {
  const potongan = await potonganPdf(data);
  if (!potongan.length) {
    throw new Error('PDF tidak berisi teks karena hasil scan atau foto. Versi ini belum bisa membacanya, jadi isi jamnya manual.');
  }
  const baris = keBarisTeks(potongan);
  if (potongan.some((p) => /vessel.?s name/i.test(p.teks))) {
    const zona = cariZona(baris.join('\n')) ?? zonaManual;
    const h = uraikanKotak(potongan, zona ?? '');
    // Tanpa zona, jamnya belum boleh dipakai untuk menghitung.
    if (!zona) return { ...h, zona: null, sof: {}, kejadian: [], peringatan: [PESAN_ZONA] };
    return tandaiKosong(h);
  }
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
