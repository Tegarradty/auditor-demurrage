// npm start -> http://localhost:3000
// Server ini hanya membagikan file. SOF dibaca dan dihitung di browser, tidak pernah dikirim ke sini.
import express from 'express';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { MODUL_BROWSER } from './bangun.js';
import { muatKunjungan } from './muat-kunjungan.js';

const akar = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));

export function buatApp(folderData = new URL('../data/', import.meta.url)) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.static(akar('public')));
  app.use('/contoh', express.static(akar('contoh')));
  app.use('/pustaka/unpdf', express.static(akar('node_modules/unpdf/dist')));
  app.get('/kode/:nama', (req, res, next) => {
    if (!MODUL_BROWSER.includes(req.params.nama)) return next();
    res.sendFile(akar(`src/${req.params.nama}`));
  });
  app.get('/data-kunjungan.json', async (req, res) => {
    try {
      res.json(await muatKunjungan(folderData, new URL('../contoh/kunjungan-simulasi.json', import.meta.url)));
    } catch (e) {
      console.error(e);
      res.status(500).json({ pesan: 'Data kunjungan tidak bisa dibaca' });
    }
  });
  return app;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const port = Number(process.env.PORT ?? 3000);
  const server = buatApp().listen(port, '127.0.0.1', () => console.log(`Buka http://localhost:${port} (Ctrl+C untuk berhenti)`));
  server.on('error', (e) => {
    console.error(e.code === 'EADDRINUSE' ? `Port ${port} sedang dipakai program lain` : e.message);
    process.exitCode = 1;
  });
}
