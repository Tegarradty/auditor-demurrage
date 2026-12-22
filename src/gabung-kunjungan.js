// Satu kunjungan kadang tercatat sebagai beberapa potongan karena kapal bergeser
// atau sinyal AIS putus. Potongan dengan jeda pendek digabung menjadi satu.
const JAM = 3_600_000;
export const JEDA_GABUNG_JAM = 6; // asumsi awal, perlu diuji dengan data nyata

export function gabungKunjungan(entries, jedaJam = JEDA_GABUNG_JAM) {
  const perKapal = new Map();
  for (const e of entries) {
    const id = String(e.vessel?.ssvid ?? e.vessel?.id ?? e.id);
    if (!perKapal.has(id)) perKapal.set(id, []);
    perKapal.get(id).push(e);
  }

  const hasil = [];
  for (const daftar of perKapal.values()) {
    daftar.sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
    let kini = null;
    for (const e of daftar) {
      if (kini && Date.parse(e.start) - Date.parse(kini.end) < jedaJam * JAM) {
        if (Date.parse(e.end) > Date.parse(kini.end)) kini.end = e.end;
        kini.jumlahPotongan++;
      } else {
        kini = { ...e, port_visit: { ...e.port_visit }, jumlahPotongan: 1 };
        hasil.push(kini);
      }
    }
  }
  // Durasi dihitung ulang dari tiba pertama sampai berangkat terakhir, termasuk jedanya.
  for (const k of hasil) {
    if (k.jumlahPotongan > 1) k.port_visit.durationHrs = (Date.parse(k.end) - Date.parse(k.start)) / JAM;
  }
  return hasil.sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
}
