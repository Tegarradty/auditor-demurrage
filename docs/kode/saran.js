// Menyarankan baris untuk jam yang belum dikenali. Hanya saran: user tetap harus menekan tombolnya.
const POLA = {
  tiba: { pola: /roads|anchor|hook|pilot station|arriv/i },
  nor: { pola: /readiness|\bn\.?o\.?r\b/i, kecuali: /accepted|received/i },
  selesai: { pola: /(discharging|loading|cargo operations?) completed|completed (discharging|loading)|(arms?|hoses?) (away|removed|released)/i, akhir: true },
  berangkat: { pola: /sail|depart|outbound|unberth|cast off|pilot (off|away)/i, akhir: true },
};

export function buatSaran(kejadian, sof) {
  const terpakai = new Set(Object.values(sof));
  const saran = {};
  for (const [kunci, { pola, kecuali, akhir }] of Object.entries(POLA)) {
    if (sof[kunci]) continue;
    const cocok = kejadian.filter((k) => !k.kunci && pola.test(k.teks) && !kecuali?.test(k.teks) && !terpakai.has(k.waktu));
    if (cocok.length) saran[kunci] = akhir ? cocok.at(-1) : cocok[0];
  }
  return saran;
}
