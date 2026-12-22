# Auditor Demurrage

Mencocokkan waktu di Statement of Facts (SOF) dengan data AIS, lalu menghitung selisih demurrage.
Proyek portofolio independen, tidak berafiliasi dengan perusahaan mana pun. Contoh SOF adalah data simulasi.

## Mulai
Butuh Node.js 22.9 atau lebih baru. Tidak ada paket yang perlu di-install.

1. Salin `.env.example` menjadi `.env`, isi `KONTAK_EMAIL`.
2. `npm test` untuk memastikan mesin hitung benar.
3. `npm run cek` untuk melihat kapal di empat area sekarang.
4. `npm run rekam` untuk merekam 24 jam ke `data/ais.jsonl`. Laptop harus menyala dan tidak sleep.
5. Isi `GFW_TOKEN`, lalu `npm run kunjungan -- "Tanjung Priok" 2026-11-01 2026-12-01`.

## Sumber data
- Open Waters AIS: posisi terkini. Gratis untuk pemakaian pribadi.
- Global Fishing Watch: riwayat kunjungan pelabuhan, tertinggal sekitar 3 hari. Gratis untuk non-komersial.
  Cantumkan "Powered by Global Fishing Watch" di aplikasi, dan cek syarat pemakaiannya.

## Batasan
AIS tidak menunjukkan jam NOR maupun bongkar muat, dan sinyal bisa hilang. Hasilnya penanda "perlu dicek", bukan bukti kecurangan.
