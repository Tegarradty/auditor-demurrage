// Mengumpulkan data kunjungan dari folder data (asli) dan contoh (simulasi) menjadi satu daftar ringkas.
import { readdir, readFile } from 'node:fs/promises';

export async function muatKunjungan(folderData, berkasSimulasi) {
  const semua = [];
  const tambah = async (url, pelabuhan, simulasi) => {
    for (const e of JSON.parse(await readFile(url, 'utf8'))) {
      if (e.vessel?.name) semua.push({ kapal: e.vessel.name, pelabuhan, simulasi, tiba: e.start, berangkat: e.end });
    }
  };
  if (folderData) {
    const nama = await readdir(folderData).catch((e) => { if (e.code === 'ENOENT') return []; throw e; });
    for (const n of nama.filter((x) => /^kunjungan-.+\.json$/.test(x))) {
      await tambah(new URL(n, folderData), n.slice(10, -5).replace(/-/g, ' ').replace(/\b[a-z]/g, (h) => h.toUpperCase()), false);
    }
  }
  await tambah(berkasSimulasi, 'Balikpapan', true);
  return semua;
}
