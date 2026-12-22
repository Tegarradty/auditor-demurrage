# Auditor Demurrage

Membandingkan waktu di Statement of Facts (SOF) dengan data AIS, lalu menghitung selisih biaya demurrage yang perlu dicek.

Proyek portofolio independen, tidak berafiliasi dengan perusahaan mana pun. Semua contoh SOF adalah data simulasi.

**Demo:** https://tegarradty.github.io/auditor-demurrage/ (data simulasi)

## Privasi
SOF adalah dokumen komersial, jadi PDF dibaca dan dihitung di browser pengguna. Tidak ada server yang menerima dokumen.
Halaman ini memakai Content Security Policy yang melarang browser mengirim data ke situs lain, dan tetap bekerja tanpa internet setelah terbuka.

## Contoh hasil
```
MT CONTOH TIGA (dibaca dari sof-3-tidak-cocok.pdf)
  Status           : Perlu dicek
  Denda menurut SOF: US$14.000
  Denda menurut AIS: US$9.000
  Selisih          : US$5.000
  Catatan          : Jam tiba di SOF 5 jam lebih awal daripada AIS
```

## Menjalankan
Butuh Node.js 22.9 atau lebih baru.

```
npm install
npm test
npm start
npm run audit
npm run baca -- contoh/sof-3-tidak-cocok.pdf
```

Setelah `npm start`, buka http://localhost:3000.

Untuk mengambil data kapal, salin `.env.example` menjadi `.env`, isi, lalu jalankan:

```
npm run kunjungan -- "Balikpapan" 2026-11-01 2026-12-01
```

## Kenapa Balikpapan
Balikpapan punya kunjungan tanker terbanyak pada November 2026:

| Pelabuhan | Kunjungan tanker* | Tanker berbeda | Durasi tengah |
|---|---|---|---|
| Balikpapan | 56 | 29 | 85 jam |
| Tanjung Priok | 48 | 28 | 78 jam |
| Merak | 43 | 31 | 58 jam |

*Dugaan dari nama kapal atau kode AIS. Kunjungan berjeda di bawah 6 jam digabung, lalu disaring 3 jam sampai 14 hari. Sumber: Global Fishing Watch.

## Status
- [x] Ambil dan saring riwayat kunjungan
- [x] Gabungkan kunjungan yang terpecah
- [x] Hitung demurrage dasar
- [x] Cocokkan SOF dengan AIS (simulasi)
- [x] Baca PDF SOF berisi teks
- [x] Cari jam AIS otomatis dari riwayat kunjungan
- [ ] Uji dengan SOF asli
- [x] Baca SOF format kotak berisi teks
- [x] Pilih baris secara manual untuk format yang tidak dikenal
- [ ] Baca SOF hasil scan
- [x] Tampilan web
- [x] PDF diproses di browser
- [ ] Potongan waktu hujan dan penghentian lain

## Uji format
`npm run ukur` membaca 5 format SOF simulasi (20 jam penting): 16 terbaca otomatis, 4 ditanyakan ke user, 0 salah.
Contohnya buatan sendiri, jadi angka ini belum mewakili SOF asli.

## Batasan
- AIS tidak menunjukkan jam NOR maupun bongkar muat, dan sinyalnya bisa hilang.
- Hasil audit adalah penanda "perlu dicek", bukan bukti kesalahan.
- Aturan laytime masih sederhana. Pengecualian seperti cuaca dan hari libur belum dihitung.

## Sumber data
- [Global Fishing Watch](https://globalfishingwatch.org), untuk pemakaian non-komersial
- [Open Waters AIS](https://openwaters.io/ais/)

## Memperbarui demo
```
npm run bangun
```
Perintah ini menyiapkan folder `docs` untuk GitHub Pages. Isinya hanya data simulasi.
