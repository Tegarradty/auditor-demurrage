// npm start -> http://localhost:3000
import express from 'express';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { auditSof } from './audit.js';
import { bacaSofData } from './baca-sof.js';
import { cariKunjungan, muatKunjungan } from './cari-kunjungan.js';

const akar = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const ZONA_SAH = /^[+-](0\d|1[0-4]):(00|30|45)$/;

function periksaKontrak(k) {
  const aturan = { laytimeJam: 'Laytime', tungguJam: 'Masa tunggu', dendaPerHari: 'Denda per hari' };
  for (const [kunci, nama] of Object.entries(aturan)) {
    if (typeof k?.[kunci] !== 'number' || !Number.isFinite(k[kunci]) || k[kunci] < 0) {
      return `${nama} harus berupa angka 0 atau lebih`;
    }
  }
  return null;
}

export function buatApp(folderData = new URL('../data/', import.meta.url)) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.static(akar('public')));
  app.use('/contoh', express.static(akar('contoh')));

  app.post('/api/baca', express.raw({ type: 'application/pdf', limit: '5mb' }), async (req, res) => {
    if (!Buffer.isBuffer(req.body) || req.body.subarray(0, 5).toString() !== '%PDF-') {
      return res.status(400).json({ pesan: 'File harus berupa PDF' });
    }
    const zona = req.query.zona;
    if (zona !== undefined && !ZONA_SAH.test(zona)) return res.status(400).json({ pesan: 'Zona waktu tidak valid' });
    const { urutan } = req.query;
    if (urutan !== undefined && !['dmy', 'mdy'].includes(urutan)) return res.status(400).json({ pesan: 'Urutan tanggal tidak valid' });
    try {
      res.json(await bacaSofData(req.body, zona, urutan));
    } catch (e) {
      const scan = e.message.startsWith('PDF tidak berisi teks');
      res.status(422).json({ pesan: scan ? e.message : 'PDF tidak bisa dibaca, mungkin rusak atau terkunci' });
    }
  });

  app.post('/api/audit', express.json({ limit: '20kb' }), (req, res) => {
    const { kontrak, sof, ais } = req.body ?? {};
    const salah = periksaKontrak(kontrak);
    if (salah) return res.status(400).json({ pesan: salah });
    res.json(auditSof({ kontrak, sof, ais }));
  });

  app.post('/api/cari', express.json({ limit: '20kb' }), async (req, res) => {
    const { kapal, tiba } = req.body ?? {};
    if (typeof kapal !== 'string' || !kapal.trim()) return res.status(400).json({ pesan: 'Isi nama kapal dulu' });
    if (Number.isNaN(Date.parse(tiba))) return res.status(400).json({ pesan: 'Isi jam tiba di SOF dan zona waktu dulu' });
    try {
      const semua = await muatKunjungan(folderData, new URL('../contoh/kunjungan-simulasi.json', import.meta.url));
      res.json(cariKunjungan(semua, kapal.slice(0, 100), tiba));
    } catch (e) {
      console.error(e);
      res.status(500).json({ pesan: 'Data kunjungan di folder data tidak bisa dibaca. Coba ambil ulang dengan npm run kunjungan.' });
    }
  });

  app.use((err, req, res, next) => {
    const besar = err.type === 'entity.too.large';
    res.status(besar ? 413 : 400).json({ pesan: besar ? 'Ukuran file maksimal 5 MB' : 'Permintaan tidak valid' });
  });
  return app;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const port = Number(process.env.PORT ?? 3000);
  // Hanya bisa dibuka dari laptop ini. Untuk deploy, isi HOST=0.0.0.0
  const server = buatApp().listen(port, process.env.HOST ?? '127.0.0.1', () => console.log(`Buka http://localhost:${port} (Ctrl+C untuk berhenti)`));
  server.on('error', (e) => {
    console.error(e.code === 'EADDRINUSE' ? `Port ${port} sedang dipakai program lain` : e.message);
    process.exitCode = 1;
  });
}
