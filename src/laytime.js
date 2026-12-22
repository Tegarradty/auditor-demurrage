// Mesin hitung versi paling sederhana: waktu mulai = tiba/NOR + masa tunggu.
// Pengecualian (hujan, hari libur, sandar lebih awal) ditambahkan di minggu 4-5.
const JAM = 3_600_000;

export function hitungDemurrage({ nor, selesai, laytimeJam, dendaPerHari, tungguJam = 6 }) {
  const mulai = Date.parse(nor) + tungguJam * JAM;
  const akhir = Date.parse(selesai);
  if (Number.isNaN(mulai) || Number.isNaN(akhir)) throw new Error('Format waktu tidak valid');
  if (akhir < Date.parse(nor)) throw new Error('Waktu selesai lebih awal daripada NOR');
  const terpakaiJam = Math.max(0, (akhir - mulai) / JAM);
  const lebihJam = Math.max(0, terpakaiJam - laytimeJam);
  return { terpakaiJam, lebihJam, denda: Math.round(lebihJam * dendaPerHari / 24 * 100) / 100 };
}
