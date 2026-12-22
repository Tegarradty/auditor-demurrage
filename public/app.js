const $ = (id) => document.getElementById(id);
const JAM = 3_600_000;
const JAM_SOF = ['tiba', 'nor', 'selesai', 'berangkat'];
const JAM_AIS = ['tiba', 'berangkat'];
const usd = (n) => `US$${n.toLocaleString('id-ID')}`;
let pdfTerakhir = null;
let urutanTanggal = null; // 'dmy' atau 'mdy', dipilih user kalau tanggalnya bermakna ganda
let kunjungan = null; // kunjungan AIS yang sedang dipakai, waktunya tidak terikat zona
let urutan = 0; // supaya jawaban lama tidak menimpa pilihan yang lebih baru

function pesan(teks) { $('pesan').textContent = teks ?? ''; $('pesan').hidden = !teks; }

async function minta(url, opsi) {
  const res = await fetch(url, opsi);
  const isi = await res.json();
  if (!res.ok) throw new Error(isi.pesan);
  return isi;
}

// "2026-11-10T06:00:00+08:00" -> "2026-11-10T06:00", jam setempat apa adanya
const keInput = (w) => w?.slice(0, 16) ?? '';
const dariInput = (id) => ($(id).value ? `${$(id).value}:00${$('zona').value}` : undefined);

async function bacaPdf(data, zona) {
  const q = new URLSearchParams();
  if (zona) q.set('zona', zona);
  if (urutanTanggal) q.set('urutan', urutanTanggal);
  const dok = await minta(`/api/baca?${q}`, {
    method: 'POST', headers: { 'Content-Type': 'application/pdf' }, body: data,
  });
  return dok;
}

function isiSof(dok) {
  $('kapal').value = dok.kapal ?? '';
  $('kandidat').replaceChildren();
  for (const k of JAM_SOF) $(`sof-${k}`).value = keInput(dok.sof[k]);
  if (dok.zona) {
    if (![...$('zona').options].some((o) => o.value === dok.zona)) $('zona').add(new Option(`UTC${dok.zona}`, dok.zona));
    $('zona').value = dok.zona;
  } else $('zona').value = '';
  // Kalau barisnya ada tapi istilahnya asing, arahkan user ke daftar pilihan.
  const kosong = JAM_SOF.filter((k) => !dok.sof[k]);
  const lain = dok.peringatan.filter((p) => !p.endsWith('tidak ditemukan, isi manual'));
  pesan(dok.kejadian.length && kosong.length
    ? [...lain, `${kosong.length} jam belum dikenali. Pilih barisnya di daftar "Semua baris waktu di PDF"`].join('. ')
    : dok.peringatan.join('. '));
  tanyaArti(dok.ambigu);
  isiBaris(dok);
  tulisTanggal();
}

// 10/11/2026 bisa 10 November atau 11 Oktober. User yang menentukan, bukan aplikasi.
function tanyaArti(ambigu) {
  $('arti').hidden = !ambigu;
  $('arti').replaceChildren();
  if (!ambigu) return;
  const [a, b, y] = ambigu.split(/[/.-]/).map(Number);
  for (const [urut, hari, bulan] of [['dmy', a, b], ['mdy', b, a]]) {
    const t = document.createElement('button');
    t.type = 'button';
    t.textContent = `${ambigu} = ${new Date(Date.UTC(y < 100 ? 2000 + y : y, bulan - 1, hari)).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}`;
    t.addEventListener('click', () => { urutanTanggal = urut; bacaUlang(); });
    $('arti').append(t);
  }
}

async function bacaUlang() {
  const nomor = ++urutan;
  try {
    const dok = await bacaPdf(pdfTerakhir, $('zona').value);
    if (nomor !== urutan) return;
    isiSof(dok);
    if (dok.kapal && dok.sof.tiba) await cari();
  } catch (e) { pesan(e.message); }
}

function isiBaris(dok) {
  $('pilih').hidden = !dok.kejadian.length;
  $('pilih').open = JAM_SOF.some((k) => !dok.sof[k]);
  const NAMA = { tiba: 'Tiba', nor: 'NOR dikirim', selesai: 'Akhir laytime', berangkat: 'Berangkat' };
  $('baris').replaceChildren(...dok.kejadian.map((e) => {
    const baris = document.createElement('div'), waktu = document.createElement('span'), teks = document.createElement('span'), pilih = document.createElement('select');
    baris.className = 'pilihan';
    waktu.textContent = tanggalRapi(keInput(e.waktu));
    teks.textContent = e.teks;
    pilih.setAttribute('aria-label', `Pakai "${e.teks}" sebagai`);
    pilih.add(new Option('Tidak dipakai', ''));
    for (const k of JAM_SOF) pilih.add(new Option(NAMA[k], k));
    pilih.value = JAM_SOF.includes(e.kunci) && dok.sof[e.kunci] === e.waktu ? e.kunci : '';
    pilih.dataset.lama = pilih.value;
    pilih.addEventListener('change', () => {
      const k = pilih.value, lama = pilih.dataset.lama;
      for (const s of $('baris').querySelectorAll('select')) if (s !== pilih && k && s.value === k) { s.value = ''; s.dataset.lama = ''; }
      if (lama) $(`sof-${lama}`).value = '';
      if (k) $(`sof-${k}`).value = keInput(e.waktu);
      pilih.dataset.lama = k;
      tulisTanggal();
      const kosong = JAM_SOF.filter((j) => !$(`sof-${j}`).value).map((j) => NAMA[j]);
      pesan(kosong.length ? `Belum dipilih: ${kosong.join(', ')}` : '');
      if (k === 'tiba' && $('kapal').value) cari();
    });
    baris.append(waktu, teks, pilih);
    return baris;
  }));
}

const tanggalRapi = (w) => new Date(`${w}Z`).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });

// Kolom tanggal mengikuti bahasa browser (bulan bisa di depan), jadi ditulis ulang dengan nama bulan.
function tulisTanggal() {
  for (const el of document.querySelectorAll('input[type=datetime-local]')) {
    el.nextElementSibling.textContent = el.value ? tanggalRapi(el.value) : '';
  }
}

// Jam UTC dari data AIS -> jam setempat pelabuhan untuk kolom input
function keSetempat(iso) {
  const [, tanda, j, m] = $('zona').value.match(/([+-])(\d\d):(\d\d)/);
  return new Date(Date.parse(iso) + (tanda === '-' ? -1 : 1) * (Number(j) * 60 + Number(m)) * 60_000).toISOString().slice(0, 16);
}

function pakaiKunjungan(k) {
  kunjungan = k;
  $('ais-tiba').value = keSetempat(k.tiba);
  $('ais-berangkat').value = keSetempat(k.berangkat);
  tulisTanggal();
  tulisKandidat(`Jam AIS dari kunjungan ${k.kapal} di ${k.pelabuhan}${k.simulasi ? ' (simulasi)' : ''}.`);
  $('hasil').classList.add('basi');
  if ($('laytimeJam').value && $('tungguJam').value && $('dendaPerHari').value) { pesan(); return hitung(); }
  if (JAM_SOF.every((j) => $(`sof-${j}`).value)) pesan('Jam AIS sudah terisi. Isi ketentuan kontrak, lalu tekan Hitung selisih.');
}

function tulisKandidat(teks, daftar = []) {
  const p = document.createElement('p');
  p.textContent = teks;
  $('kandidat').replaceChildren(p, ...daftar.map((k) => {
    const b = document.createElement('button');
    b.type = 'button';
    const tgl = (w) => new Date(`${keSetempat(w)}Z`).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });
    b.textContent = `${k.kapal}, ${k.pelabuhan}${k.simulasi ? ' (simulasi)' : ''}: tiba ${tgl(k.tiba)}, berangkat ${tgl(k.berangkat)}`;
    b.addEventListener('click', () => pakaiKunjungan(k));
    return b;
  }));
}

async function cari() {
  const nomor = ++urutan;
  if (!$('zona').value) return tulisKandidat('Pilih zona waktu pelabuhan dulu.');
  try {
    const daftar = await minta('/api/cari', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kapal: $('kapal').value, tiba: dariInput('sof-tiba') }) });
    if (nomor !== urutan) return;
    const sama = daftar.filter((k) => k.sama);
    // Hanya diisi otomatis kalau namanya persis sama dan cuma ada satu.
    if (sama.length === 1) return await pakaiKunjungan(sama[0]);
    if (daftar.length) return tulisKandidat(sama.length ? 'Ada beberapa kunjungan. Pilih yang sesuai:' : 'Nama persis tidak ditemukan. Ini yang mirip, pilih hanya kalau benar kapalnya:', daftar);
    tulisKandidat('Tidak ditemukan kunjungan kapal ini dalam 3 hari dari jam tiba di SOF. Isi jam AIS manual, atau ambil data periode itu dengan npm run kunjungan.');
  } catch (e) { if (nomor === urutan) tulisKandidat(e.message); }
}

async function hitung() {
  const nomor = ++urutan;
  if (!$('zona').value) { $('hasil').hidden = true; return pesan('Pilih zona waktu pelabuhan dulu.'); }
  const angka = (id) => ($(id).value === '' ? null : Number($(id).value));
  const isi = {
    kontrak: { laytimeJam: angka('laytimeJam'), tungguJam: angka('tungguJam'), dendaPerHari: angka('dendaPerHari') },
    sof: Object.fromEntries(JAM_SOF.map((k) => [k, dariInput(`sof-${k}`)])),
    ais: Object.fromEntries(JAM_AIS.map((k) => [k, dariInput(`ais-${k}`)])),
  };
  try {
    const h = await minta('/api/audit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(isi) });
    if (nomor === urutan) tampilkan(h, isi);
  } catch (e) { if (nomor === urutan) { $('hasil').hidden = true; pesan(e.message); } }
}

function tampilkan(h, isi) {
  $('hasil').hidden = false;
  $('hasil').className = { 'Perlu dicek': 'cek', 'Data kurang': 'kurang' }[h.status] ?? '';
  $('status').textContent = h.status;
  $('selisih').textContent = h.selisihDenda === null ? 'Belum bisa dibandingkan' : h.selisihDenda ? `Selisih ${usd(h.selisihDenda)}` : 'Tidak ada selisih denda';
  $('alasan').textContent = h.alasan.join('\n') || 'Jam di SOF dan AIS berselisih paling banyak 60 menit.';
  gambarGaris(h, isi);
}

function gambarGaris(h, { sof, ais, kontrak }) {
  const wadah = $('garis');
  wadah.replaceChildren();
  document.querySelector('.kunci').hidden = !h.sof;
  if (!h.sof) return;
  const t = (w) => Date.parse(w);
  const titik = [sof.tiba, sof.selesai, sof.berangkat, ...(h.ais ? [ais.tiba, ais.berangkat] : [])].filter(Boolean).map(t);
  const awal = Math.min(...titik), akhir = Math.max(...titik);
  const persen = (x) => `${Math.min(100, Math.max(0, (x - awal) / (akhir - awal) * 100))}%`;

  const geser = (Number(sof.tiba.slice(-5, -3)) + Number(sof.tiba.slice(-2)) / 60) * (sof.tiba.at(-6) === '-' ? -JAM : JAM);
  const hariMs = 24 * JAM;
  const langkah = Math.max(1, Math.ceil((akhir - awal) / hariMs / 6));
  for (let d = Math.ceil((awal + geser) / hariMs) * hariMs; d - geser < akhir; d += langkah * hariMs) {
    const el = document.createElement('span');
    el.className = 'hari';
    el.style.left = persen(d - geser);
    el.textContent = new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', timeZone: 'UTC' });
    wadah.append(el);
  }
  const selesai = t(sof.selesai);
  for (const [nama, hasil] of [['SOF', h.sof], ['AIS', h.ais]]) {
    if (!hasil) continue;
    const mulai = selesai - hasil.terpakaiJam * JAM;
    const batas = selesai - hasil.lebihJam * JAM;
    const jalur = document.createElement('div');
    jalur.className = 'jalur';
    const p = document.createElement('p'), kiri = document.createElement('span'), kanan = document.createElement('strong');
    const rapi = (n) => (Math.round(n * 10) / 10).toLocaleString('id-ID');
    kiri.textContent = `${nama}: terpakai ${rapi(hasil.terpakaiJam)} jam, lewat ${rapi(hasil.lebihJam)} jam`;
    kanan.textContent = usd(hasil.denda);
    p.append(kiri, kanan);
    const batang = document.createElement('div');
    batang.className = 'batang';
    for (const [kelas, a, b] of [['tunggu', mulai - kontrak.tungguJam * JAM, mulai], ['laytime', mulai, batas], ['denda', batas, selesai]]) {
      if (b <= a) continue;
      const i = document.createElement('i');
      i.className = kelas;
      i.style.left = persen(a);
      i.style.right = `calc(100% - ${persen(b)})`;
      batang.append(i);
    }
    jalur.append(p, batang);
    wadah.append(jalur);
  }
}

function tandaiContoh(tombol) {
  for (const b of $('daftar-contoh').children) b.setAttribute('aria-pressed', String(b === tombol));
}

async function pakaiContoh(k, tombol) {
  const nomor = ++urutan;
  tandaiContoh(tombol);
  kosongkan();
  try {
    const data = await (await fetch(`/contoh/${k.berkas}`)).arrayBuffer();
    const dok = await bacaPdf(data);
    if (nomor !== urutan) return;
    pdfTerakhir = data;
    isiSof(dok);
    for (const j of JAM_AIS) $(`ais-${j}`).value = keInput(k.ais[j]);
    kunjungan = k.ais;
    for (const j of ['laytimeJam', 'tungguJam', 'dendaPerHari']) $(j).value = k.kontrak[j];
    tulisTanggal();
    await hitung();
  } catch (e) { pesan(e.message); }
}

// Data dari dokumen lama tidak boleh tersisa kalau dokumen baru gagal dibaca.
function kosongkan() {
  pdfTerakhir = null;
  urutanTanggal = null;
  kunjungan = null;
  tanyaArti(null);
  $('pilih').hidden = true;
  $('hasil').hidden = true;
  $('kandidat').replaceChildren();
  for (const id of ['kapal', 'zona', 'laytimeJam', 'dendaPerHari', ...JAM_SOF.map((k) => `sof-${k}`), ...JAM_AIS.map((k) => `ais-${k}`)]) $(id).value = '';
  tulisTanggal();
  pesan();
}

$('berkas').addEventListener('change', async (ev) => {
  const berkas = ev.target.files[0];
  ev.target.value = '';
  if (!berkas) return;
  const nomor = ++urutan;
  tandaiContoh(null);
  kosongkan();
  try {
    const data = await berkas.arrayBuffer();
    const dok = await bacaPdf(data);
    if (nomor !== urutan) return;
    pdfTerakhir = data;
    isiSof(dok);
    for (const j of JAM_AIS) $(`ais-${j}`).value = '';
    // Kontrak tidak tertulis di SOF, jadi angka dari dokumen sebelumnya tidak boleh terbawa.
    for (const j of ['laytimeJam', 'dendaPerHari']) $(j).value = '';
    tulisTanggal();
    if (dok.kapal && dok.sof.tiba) await cari();
  } catch (e) { pesan(e.message); }
});

// Jam SOF adalah waktu setempat, jadi angkanya tetap. Jam AIS dihitung ulang karena asalnya UTC.
$('zona').addEventListener('change', async () => {
  if (!$('zona').value) return;
  if (pdfTerakhir && JAM_SOF.every((k) => !$(`sof-${k}`).value)) return bacaUlang();
  if (kunjungan) {
    for (const k of JAM_AIS) if (kunjungan[k]) $(`ais-${k}`).value = keSetempat(kunjungan[k]);
    tulisTanggal();
  }
});
for (const k of JAM_AIS) $(`ais-${k}`).addEventListener('input', () => { kunjungan = null; });
// Hasil lama diredupkan supaya tidak disangka hasil dari angka yang baru diketik.
$('form').addEventListener('input', () => { $('hasil').classList.add('basi'); tulisTanggal(); });
$('cari').addEventListener('click', cari);
$('form').addEventListener('submit', (ev) => { ev.preventDefault(); pesan(); hitung(); });

const kasus = await minta('/contoh/kasus.json');
const nama = ['Normal', 'Terlambat', 'Tidak cocok'];
kasus.forEach((k, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = nama[i] ?? k.kapal;
  b.addEventListener('click', () => pakaiContoh(k, b));
  $('daftar-contoh').append(b);
});
await pakaiContoh(kasus.at(-1), $('daftar-contoh').lastElementChild);
