// Menemukan tanggal dan jam di dalam satu baris teks, dalam berbagai gaya penulisan.
const BULAN = {
  jan: 1, january: 1, januari: 1, feb: 2, february: 2, februari: 2, mar: 3, march: 3, maret: 3, apr: 4, april: 4,
  may: 5, mei: 5, jun: 6, june: 6, juni: 6, jul: 7, july: 7, juli: 7, aug: 8, august: 8, agu: 8, agustus: 8,
  sep: 9, sept: 9, september: 9, oct: 10, october: 10, okt: 10, oktober: 10, nov: 11, november: 11,
  dec: 12, december: 12, des: 12, desember: 12,
};
const NAMA = Object.keys(BULAN).sort((a, b) => b.length - a.length).join('|');
const TAHUN = '(20\\d{2}|\\d{2})';
const ISO = /(?<!\d)(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/;
const HARI_BULAN = new RegExp(`(?<!\\d)(\\d{1,2})(?:st|nd|rd|th)?[ ./-]*(${NAMA})\\.?,?[ ./-]*${TAHUN}(?!\\d)`, 'i');
const BULAN_HARI = new RegExp(`\\b(${NAMA})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(20\\d{2})(?!\\d)`, 'i');
const ANGKA = new RegExp(`(?<![\\d.])(\\d{1,2})[/.-](\\d{1,2})[/.-]${TAHUN}(?![\\d])`);
const HARI = /\b(mon|tues?|wed(nes)?|thu(rs)?|fri|sat(ur)?|sun)(day)?\b|\b(senin|selasa|rabu|kamis|jumat|sabtu|minggu)\b|\b(date|day|tanggal|hari)\b/gi;

const penuh = (y) => (y.length === 2 ? 2000 + Number(y) : Number(y));
const adaDiKalender = ({ y, m, d }) => m >= 1 && m <= 12 && d >= 1 && d <= new Date(Date.UTC(y, m, 0)).getUTCDate();

export function cariTanggal(teks, urutan = 'dmy') {
  let c = teks.match(ISO);
  if (c) return potong(teks, c, { y: +c[1], m: +c[2], d: +c[3] });
  c = teks.match(HARI_BULAN);
  if (c) return potong(teks, c, { y: penuh(c[3]), m: BULAN[c[2].toLowerCase()], d: +c[1] });
  c = teks.match(BULAN_HARI);
  if (c) return potong(teks, c, { y: +c[3], m: BULAN[c[1].toLowerCase()], d: +c[2] });
  c = teks.match(ANGKA);
  if (c) return potong(teks, c, urutan === 'mdy' ? { y: penuh(c[3]), m: +c[1], d: +c[2] } : { y: penuh(c[3]), m: +c[2], d: +c[1] });
  return null;
}

function potong(teks, c, tanggal) {
  return { ...tanggal, sah: adaDiKalender(tanggal), sebelum: teks.slice(0, c.index), sesudah: teks.slice(c.index + c[0].length) };
}

// 10/11/2026 bisa berarti 10 November atau 11 Oktober. Urutannya dicari dari tanggal lain di dokumen yang sama.
export function urutanTanggal(baris) {
  let dmy = false, mdy = false, contoh = null;
  for (const b of baris) {
    if (ISO.test(b) || HARI_BULAN.test(b) || BULAN_HARI.test(b)) continue;
    const c = b.match(ANGKA);
    if (!c || +c[1] === +c[2]) continue;
    if (+c[1] > 12) dmy = true;
    else if (+c[2] > 12) mdy = true;
    else contoh ??= c[0];
  }
  if (dmy !== mdy) return { urutan: dmy ? 'dmy' : 'mdy', ambigu: null };
  return { urutan: null, ambigu: contoh };
}

// Angka 4 digit seperti 0600 hanya dianggap jam di awal baris, tepat setelah tanggal, atau kalau diikuti hrs/LT.
function cariJam(teks, setelahTanggal) {
  const pola = [
    /(?<!\d)(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm)?(?![\d])/i,
    /(?<!\d)(\d{1,2})\.(\d{2})\s*(am|pm|hrs?|hours|lt|lmt|wib|wita|wit)\b/i,
    /(?<!\d)(\d{2})(\d{2})\s*(?:hrs?|hours|h|lt|lmt|wib|wita|wit)\b/i,
    ...(setelahTanggal ? [/^[\s,/@-]*(?:at\s+)?(\d{2})(\d{2})(?!\d)/i] : [/^\s*(\d{2})(\d{2})(?=\s|$)/]),
  ];
  for (const p of pola) {
    const c = teks.match(p);
    if (!c) continue;
    let jam = +c[1];
    const paruh = c[3]?.toLowerCase();
    if (paruh === 'am' || paruh === 'pm') {
      if (jam < 1 || jam > 12) return { sah: false };
      jam = (jam % 12) + (paruh === 'pm' ? 12 : 0);
    }
    const sah = +c[2] <= 59 && (jam <= 23 || (jam === 24 && +c[2] === 0));
    return { jam, menit: +c[2], sah, sisa: `${teks.slice(0, c.index)} ${teks.slice(c.index + c[0].length)}` };
  }
  return null;
}

const rapikan = (t) => t.replace(/\b(hrs?|hours|lt|lmt)\b\.?/gi, ' ').replace(/\s+/g, ' ').replace(/^[\s:;,.|/@-]+|[\s:;,.|/@-]+$/g, '');

// Mengembalikan daftar kejadian: waktu setempat, teksnya, dan catatan kalau ada yang meragukan.
export function cariKejadian(baris, urutan = 'dmy') {
  const kejadian = [], peringatan = [];
  let terakhir = null; // tanggal untuk baris yang hanya menuliskan jam
  for (const b of baris) {
    const t = cariTanggal(b, urutan);
    if (t && !t.sah) { peringatan.push(`Tanggal tidak valid: "${b.trim()}"`); continue; }
    let j = null, sisa;
    if (t) {
      j = cariJam(t.sesudah, true);
      if (j) sisa = `${t.sebelum} ${j.sisa}`;
      else if ((j = cariJam(t.sebelum, false))) sisa = `${j.sisa} ${t.sesudah}`;
      if (!j) {
        // Tanggal yang berdiri sendiri adalah judul untuk baris-baris di bawahnya.
        if (!rapikan(`${t.sebelum} ${t.sesudah}`.replace(HARI, ' '))) terakhir = { ...t, menit: -1 };
        continue;
      }
    } else {
      if (!terakhir) continue;
      j = cariJam(b, false);
      if (!j) continue;
      sisa = j.sisa;
    }
    if (!j.sah) { peringatan.push(`Jam tidak valid: "${b.trim()}"`); continue; }
    const teks = rapikan(sisa.replace(/  +/g, ' '));
    if (!teks) continue;
    const dasar = t ?? terakhir;
    const total = j.jam * 60 + j.menit;
    // Jam mundur tanpa tanggal baru biasanya berarti hari sudah berganti.
    const mundur = !t && total < terakhir.menit;
    if (mundur) peringatan.push(`Jam di baris "${b.trim()}" lebih awal dari baris sebelumnya, mungkin harinya sudah berganti`);
    terakhir = { y: dasar.y, m: dasar.m, d: dasar.d, menit: total };
    const waktu = new Date(Date.UTC(dasar.y, dasar.m - 1, dasar.d, j.jam, j.menit)).toISOString().slice(0, 16);
    kejadian.push({ waktu, teks, ragu: mundur });
  }
  return { kejadian, peringatan };
}
