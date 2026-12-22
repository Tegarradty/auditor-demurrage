# Contoh SOF simulasi

Semua kapal, jam, dan muatan di folder ini karangan.

| Berkas | Skenario | Denda menurut SOF | Denda menurut AIS | Hasil |
|---|---|---|---|---|
| `sof-1-normal.pdf` | Selesai sebelum laytime habis | US$0 | US$0 | Cocok |
| `sof-2-terlambat.pdf` | Lewat 12 jam | US$6.000 | US$6.000 | Cocok |
| `sof-3-tidak-cocok.pdf` | Jam tiba di SOF 5 jam lebih awal | US$14.000 | US$9.000 | Perlu dicek |
| `sof-4-format-kotak.pdf` | Format kotak tanpa zona waktu, jam tiba 2 jam lebih awal | Tergantung kontrak | Tergantung kontrak | Perlu dicek |

`kasus.json` berisi isi SOF, data AIS simulasi, ketentuan kontrak, dan kunci jawabannya.
Aturan: laytime 36 jam, mulai 6 jam setelah NOR, berhenti saat selang muatan dilepas.
Untuk hitungan AIS, NOR tidak boleh lebih awal daripada jam tiba menurut AIS.

`sof-5-format-22-kotak.pdf` memakai urutan kotak yang umum di formulir SOF standar, dengan desain buatan sendiri.
Formulir itu tidak punya kotak "selang dilepas", jadi user memilih sendiri akhir laytime, biasanya "Discharging completed".
Hujan 4 jam di dokumen itu belum dikurangkan, karena aturannya tergantung kontrak.
