// Mencari kunjungan kapal di data yang sudah diambil dengan "npm run kunjungan".
import { readdir, readFile } from 'node:fs/promises';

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

export async function muatKunjungan(folderData, berkasSimulasi) {
  const semua = [];
  const tambah = async (url, pelabuhan, simulasi) => {
    for (const e of JSON.parse(await readFile(url, 'utf8'))) semua.push({ e, pelabuhan, simulasi });
  };
  const nama = await readdir(folderData).catch((e) => { if (e.code === 'ENOENT') return []; throw e; });
  for (const n of nama.filter((x) => /^kunjungan-.+\.json$/.test(x))) {
    await tambah(new URL(n, folderData), n.slice(10, -5).replace(/-/g, ' ').replace(/\b[a-z]/g, (h) => h.toUpperCase()), false);
  }
  await tambah(berkasSimulasi, 'Balikpapan', true);
  return semua;
}

export function cariKunjungan(semua, kapal, tibaSof) {
  const dicari = rapikanNama(kapal);
  const acuan = Date.parse(tibaSof);
  if (!dicari || Number.isNaN(acuan)) return [];
  return semua
    .filter(({ e }) => Math.abs(Date.parse(e.start) - acuan) <= JARAK_HARI * HARI)
    .map(({ e, pelabuhan, simulasi }) => {
      const nama = rapikanNama(e.vessel?.name);
      const sama = nama === dicari;
      const mirip = sama || (Math.min(nama.length, dicari.length) >= 5 && jarakHuruf(nama, dicari) <= 2);
      return { mirip, sama, kapal: e.vessel?.name, mmsi: e.vessel?.ssvid, pelabuhan, simulasi, tiba: e.start, berangkat: e.end };
    })
    .filter((k) => k.mirip)
    .sort((a, b) => b.sama - a.sama || Math.abs(Date.parse(a.tiba) - acuan) - Math.abs(Date.parse(b.tiba) - acuan))
    .slice(0, 8)
    .map(({ mirip, ...k }) => k);
}
