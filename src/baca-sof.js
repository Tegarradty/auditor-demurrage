// Membaca SOF dari PDF berisi teks (bukan hasil scan) menjadi jam-jam penting.
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { getDocumentProxy } from 'unpdf';
import { cariKejadian, urutanTanggal } from './waktu-teks.js';

// Kalimat di SOF berbeda-beda tiap agen. Tambah pola di sini kalau ada yang belum dikenali.
// 'akhir' = kalau muncul beberapa kali, pakai yang terakhir.
const POLA = [
  { kunci: 'nor', nama: 'NOR', pola: /(?!.*\b(accepted|received)\b)(notice of readiness|\bn\.?o\.?r\b.*tendered)/i },
  { kunci: 'tiba', nama: 'tiba', pola: /^((vessel|ship) )?arrived|end of sea passage|\be\.?o\.?s\.?p\b/i },
  { kunci: 'sandar', nama: 'sandar', pola: /all fast/i },
  { kunci: 'mulaiBongkar', nama: 'mulai bongkar', pola: /(commenced|started) (discharging|loading)|(discharging|loading) (commenced|started)/i },
  { kunci: 'selesai', nama: 'selang dilepas', pola: /(hoses?|loading arms?) (disconnected|off)|disconnected (cargo )?(hoses?|arms?)/i, akhir: true },
  { kunci: 'berangkat', nama: 'berangkat', pola: /\b(sailed|departed)\b(?! to)/i, akhir: true },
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
    if (b && b.halaman === p.halaman && b.y === p.y) b.teks += `  ${p.teks}`; // dua spasi = beda kolom
    else baris.push({ ...p });
  }
  return baris.map((b) => b.teks);
}

// Formulir kotak: judul di atas, isi di bawahnya. Istilahnya mengikuti formulir SOF standar.
// Formulir umum tidak punya kotak selang, jadi user yang menentukan akhir laytime sesuai kontraknya.
const KOTAK_LAIN = /(commenced|completed|connected|on board|granted|available)\b/i;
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

// Tanggal di formulir kotak biasanya tahun-bulan-tanggal-jam, misalnya 1975-03-15-0800, tapi gaya lain juga dicoba.
export function uraikanKotak(potongan, zona, urutan) {
  const hasil = { kapal: null, zona, sof: {}, kejadian: [], peringatan: [] };
  const judulKapal = potongan.find((p) => JUDUL_KAPAL.test(p.teks));
  if (judulKapal) hasil.kapal = isiKotak(potongan, judulKapal);
  for (const { kunci, pola } of KOTAK) {
    for (const judul of potongan.filter((p) => pola.test(p.teks))) {
      const isi = isiKotak(potongan, judul);
      if (!isi || /^(n\/?a|nil|-+)$/i.test(isi)) continue; // memang sengaja dikosongkan
      const nama = judul.teks.replace(/^\d{1,2}\.\s*/, '');
      const [k] = cariKejadian([`${isi} ${nama}`], urutan).kejadian;
      if (!k) { hasil.peringatan.push(`Isi kotak "${nama}" tidak dikenali: "${isi}"`); continue; }
      const waktu = `${k.waktu}:00${zona}`;
      hasil.kejadian.push({ waktu, teks: nama, kunci });
      // Kapal yang memuat lalu membongkar punya dua kotak selang. Yang terakhir dipakai.
      if (!hasil.sof[kunci] || (kunci === 'selesai' && waktu > hasil.sof[kunci])) hasil.sof[kunci] = waktu;
    }
  }
  // Kotak lain yang berisi waktu tetap ditampilkan supaya bisa dipilih user.
  for (const judul of potongan.filter((p) => KOTAK_LAIN.test(p.teks) && !KOTAK.some((k) => k.pola.test(p.teks)))) {
    const isi = isiKotak(potongan, judul);
    const nama = judul.teks.replace(/^\d{1,2}\.\s*/, '');
    const [k] = isi ? cariKejadian([`${isi} ${nama}`], urutan).kejadian : [];
    if (k) hasil.kejadian.push({ waktu: `${k.waktu}:00${zona}`, teks: nama, kunci: null });
  }
  hasil.kejadian.sort((a, b) => a.waktu.localeCompare(b.waktu));
  return hasil;
}

const JUDUL_KAPAL = /^(\d{1,2}\.\s*)?vessel.?s name$/i;
const PESAN_ZONA = 'Zona waktu tidak tertulis di SOF. Pilih zona waktu pelabuhan supaya jamnya terbaca';
const WAJIB = ['tiba', 'nor', 'selesai', 'berangkat'];
const tandaiKosong = (h) => { for (const k of WAJIB) if (!h.sof[k]) h.peringatan.push(`Jam "${k}" tidak ditemukan, isi manual`); return h; };

function cariZona(teks) {
  const z = teks.match(/\b(?:UTC|GMT)\s*([+-])\s*(\d{1,2})(?::?(\d{2}))?/i);
  return z ? `${z[1]}${z[2].padStart(2, '0')}:${z[3] ?? '00'}` : null;
}

function cariKapal(baris) {
  for (const b of baris) {
    const c = b.match(/^(?:(?:name of )?(?:vessel|ship)(?:.?s)?(?: name)?|m\/t)\s*[:.-]?\s+(m[./]?\s?[tv]\b\.?\s*\S.*)$/i) ?? b.match(/^(m[./]?[tv]\b\.?\s+[A-Z0-9].*)$/i);
    if (c) return c[1].split(/ {2,}|\(|\s+(?:voy|port|imo|flag)\b/i)[0].trim();
  }
  return null;
}

// zonaManual (contoh '+08:00') dan urutanManual ('dmy' atau 'mdy') berasal dari pilihan user.
// Keduanya hanya dipakai kalau dokumennya sendiri tidak menjelaskan.
export function uraikanSof(baris, zonaManual = null, urutanManual = null) {
  const hasil = { kapal: cariKapal(baris), zona: null, ambigu: null, sof: {}, kejadian: [], peringatan: [] };
  // Zona waktu tidak boleh ditebak, karena meleset 1 jam sudah mengubah tagihan.
  const zona = cariZona(baris.join('\n')) ?? zonaManual;
  if (!zona) { hasil.peringatan.push(PESAN_ZONA); return hasil; }
  hasil.zona = zona;
  const arah = urutanTanggal(baris);
  if (arah.ambigu && !urutanManual) {
    hasil.ambigu = arah.ambigu;
    hasil.peringatan.push(`Tanggal ${arah.ambigu} bisa dibaca dua cara. Pilih artinya`);
    return hasil;
  }
  const { kejadian, peringatan } = cariKejadian(baris, arah.urutan ?? urutanManual ?? 'dmy');
  hasil.peringatan.push(...peringatan);
  const jumlah = {};
  for (const k of kejadian) {
    const cocok = k.ragu ? null : POLA.find((p) => p.pola.test(k.teks));
    const waktu = `${k.waktu}:00${zona}`;
    hasil.kejadian.push({ waktu, teks: k.teks, kunci: cocok?.kunci ?? null });
    if (!cocok) continue;
    jumlah[cocok.nama] = (jumlah[cocok.nama] ?? 0) + 1;
    if (cocok.akhir || !hasil.sof[cocok.kunci]) hasil.sof[cocok.kunci] = waktu;
  }
  for (const [nama, n] of Object.entries(jumlah)) {
    if (n > 1) hasil.peringatan.push(`Ada ${n} baris untuk "${nama}", cek apakah yang dipakai sudah benar`);
  }
  return tandaiKosong(hasil);
}

export async function bacaSof(berkas, zonaManual, urutanManual) {
  return bacaSofData(await readFile(berkas), zonaManual, urutanManual);
}

export async function bacaSofData(data, zonaManual, urutanManual) {
  const potongan = await potonganPdf(data);
  if (!potongan.length) {
    throw new Error('PDF tidak berisi teks karena hasil scan atau foto. Versi ini belum bisa membacanya, jadi isi jamnya manual.');
  }
  const baris = keBarisTeks(potongan);
  if (!potongan.some((p) => JUDUL_KAPAL.test(p.teks))) return uraikanSof(baris, zonaManual, urutanManual);

  const zona = cariZona(baris.join('\n')) ?? zonaManual;
  const arah = urutanTanggal(baris);
  const h = uraikanKotak(potongan, zona ?? '', arah.urutan ?? urutanManual ?? 'dmy');
  const kosong = { ...h, zona: zona ?? null, ambigu: null, sof: {}, kejadian: [] };
  // Tanpa zona atau arti tanggal yang jelas, jamnya belum boleh dipakai untuk menghitung.
  if (!zona) return { ...kosong, peringatan: [PESAN_ZONA] };
  if (arah.ambigu && !urutanManual) return { ...kosong, ambigu: arah.ambigu, peringatan: [`Tanggal ${arah.ambigu} bisa dibaca dua cara. Pilih artinya`] };
  return tandaiKosong({ ...h, ambigu: null });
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
