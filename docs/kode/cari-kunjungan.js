// Mencari kunjungan kapal di data yang sudah diambil dengan "npm run kunjungan".
// Berjalan di browser maupun Node.js, jadi tidak boleh memakai modul node:*.

const HARI = 86_400_000;
export const JARAK_HARI = 3;

// "M.T. Contoh-Tiga" dan "MT CONTOH TIGA" dianggap sama.
export const rapikanNama = (n) => String(n ?? '').toUpperCase().replace(/^\s*M\.?\s?[TV]\b\.?/, '').replace(/[^A-Z0-9]/g, '');

function jarakHuruf(a, b) {
  let baris = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const baru = [i];
    for (let j = 1; j <= b.length; j++) {
      baru[j] = Math.min(baru[j - 1] + 1, baris[j] + 1, baris[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    baris = baru;
  }
  return baris[b.length];
}

export function cariKunjungan(semua, kapal, tibaSof) {
  const dicari = rapikanNama(kapal);
  const acuan = Date.parse(tibaSof);
  if (!dicari || Number.isNaN(acuan)) return [];
  const jarak = (k) => Math.abs(Date.parse(k.tiba) - acuan);
  return semua
    .filter((k) => jarak(k) <= JARAK_HARI * HARI)
    .map((k) => {
      const nama = rapikanNama(k.kapal);
      const sama = nama === dicari;
      return { ...k, sama, mirip: sama || (Math.min(nama.length, dicari.length) >= 5 && jarakHuruf(nama, dicari) <= 2) };
    })
    .filter((k) => k.mirip)
    .sort((a, b) => b.sama - a.sama || jarak(a) - jarak(b))
    .slice(0, 8)
    .map(({ mirip, ...k }) => k);
}
