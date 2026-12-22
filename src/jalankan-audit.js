// npm run audit -> membaca SOF dari PDF di folder contoh, lalu membandingkannya dengan AIS simulasi
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { auditSof } from './audit.js';
import { bacaSof } from './baca-berkas.js';

const folder = new URL('../contoh/', import.meta.url);
const kasus = JSON.parse(await readFile(new URL('kasus.json', folder), 'utf8'));
const usd = (n) => (n === null || n === undefined ? '-' : `US$${n.toLocaleString('id-ID')}`);

console.log('Data simulasi. Hasil adalah penanda untuk diperiksa, bukan bukti kesalahan.\n');
for (const { berkas, kontrak, ais } of kasus) {
  const dok = await bacaSof(fileURLToPath(new URL(berkas, folder)));
  const h = auditSof({ kontrak, ais, sof: dok.sof });
  console.log(`${dok.kapal} (dibaca dari ${berkas})`);
  console.log(`  Status           : ${h.status}`);
  console.log(`  Denda menurut SOF: ${usd(h.sof?.denda)}`);
  console.log(`  Denda menurut AIS: ${usd(h.ais?.denda)}`);
  console.log(`  Selisih          : ${usd(h.selisihDenda)}`);
  for (const a of [...h.alasan, ...dok.peringatan]) console.log(`  Catatan          : ${a}`);
  console.log('');
}
