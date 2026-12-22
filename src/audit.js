// Membandingkan waktu di SOF dengan AIS, lalu menghitung selisih demurrage.
import { hitungDemurrage } from './laytime.js';

const MENIT = 60_000;
export const TOLERANSI_MENIT = 60; // asumsi awal, perlu dibahas dengan praktisi

// Lebih dari ini hampir pasti kunjungan lain atau salah tanggal, jadi dendanya tidak dibandingkan.
export const BATAS_HARI = 3;

const waktu = (w) => { const t = Date.parse(w); return Number.isNaN(t) ? null : t; };

function jelaskanSelisih(kejadian, menit) {
  const jam = Math.floor(Math.abs(menit) / 60);
  const sisa = Math.round(Math.abs(menit) % 60);
  const lama = [jam && `${jam} jam`, sisa && `${sisa} menit`].filter(Boolean).join(' ');
  return `Jam ${kejadian} di SOF ${lama} lebih ${menit > 0 ? 'awal' : 'lambat'} daripada AIS`;
}

export function auditSof({ kontrak, sof, ais }, toleransiMenit = TOLERANSI_MENIT) {
  const hasil = { status: 'Data kurang', alasan: [], sof: null, ais: null, selisihDenda: null };

  const kurang = ['tiba', 'nor', 'selesai'].filter((k) => waktu(sof?.[k]) === null);
  if (kurang.length) {
    hasil.alasan.push(`SOF tidak memuat: ${kurang.join(', ')}`);
    return hasil;
  }
  if (waktu(sof.nor) < waktu(sof.tiba) || waktu(sof.selesai) < waktu(sof.nor)) {
    return { ...hasil, status: 'Perlu dicek', alasan: ['Urutan waktu di SOF tidak masuk akal'] };
  }
  hasil.sof = hitungDemurrage({ ...kontrak, nor: sof.nor, selesai: sof.selesai });

  if (waktu(ais?.tiba) === null) {
    hasil.alasan.push('Tidak ada jam tiba dari AIS untuk pembanding');
    return hasil;
  }

  for (const kejadian of ['tiba', 'berangkat']) {
    const [a, b] = [waktu(ais[kejadian]), waktu(sof[kejadian])];
    if (a === null || b === null) continue;
    const menit = (a - b) / MENIT;
    if (Math.abs(menit) > toleransiMenit) hasil.alasan.push(jelaskanSelisih(kejadian, menit));
  }

  const jauh = ['tiba', 'berangkat'].some((k) => {
    const [a, b] = [waktu(ais[k]), waktu(sof[k])];
    return a !== null && b !== null && Math.abs(a - b) > BATAS_HARI * 24 * 60 * MENIT;
  });
  if (jauh) {
    hasil.status = 'Perlu dicek';
    hasil.alasan = [`Tanggal di SOF dan AIS terpaut lebih dari ${BATAS_HARI} hari. Cek apakah tanggal dan bulannya tertukar, atau ini kunjungan yang berbeda.`];
    return hasil;
  }

  // Selisih kecil dianggap wajar, jadi NOR hanya digeser kalau jam tiba melewati toleransi.
  const tibaTelat = (waktu(ais.tiba) - waktu(sof.tiba)) / MENIT > toleransiMenit;
  const norAis = tibaTelat && waktu(ais.tiba) > waktu(sof.nor) ? ais.tiba : sof.nor;
  if (waktu(norAis) > waktu(sof.selesai)) {
    hasil.alasan.push('Menurut AIS kapal tiba setelah bongkar muat selesai, kemungkinan data kapal tertukar');
  } else {
    hasil.ais = hitungDemurrage({ ...kontrak, nor: norAis, selesai: sof.selesai });
    hasil.selisihDenda = Math.round((hasil.sof.denda - hasil.ais.denda) * 100) / 100;
  }
  hasil.status = hasil.alasan.length ? 'Perlu dicek' : 'Cocok';
  return hasil;
}

// Mengembalikan pesan kesalahan, atau null kalau ketentuannya bisa dihitung.
export function periksaKontrak(k) {
  const aturan = { laytimeJam: 'Laytime', tungguJam: 'Masa tunggu', dendaPerHari: 'Denda per hari' };
  for (const [kunci, nama] of Object.entries(aturan)) {
    if (typeof k?.[kunci] !== 'number' || !Number.isFinite(k[kunci]) || k[kunci] < 0) {
      return `${nama} harus berupa angka 0 atau lebih`;
    }
  }
  return null;
}
