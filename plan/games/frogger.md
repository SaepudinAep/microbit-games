# Game: Katak Menyeberang (Frogger)

| Atribut | Nilai |
|---|---|
| **`id`** | `frogger` |
| **Nama** | Katak Menyeberang (Frogger) |
| **Ikon** | 🐸 |
| **Kategori / Tag** | `Retro` |
| **File** | `games/frogger.js` |
| **Registry** | `games/index.js` (`export const games`) |
| **Dokumen induk** | [06-games-catalog.md](../06-games-catalog.md) |

Game menyeberang arcade kooperatif/kompetitif pada arena bersama berukuran `1280 × 720 px`. Pemain menuntun katak melewati lalu lintas dan sungai, lalu meraih salah satu dari lima kolam teratai. Durasi maksimal 60 detik mengikuti aturan global platform.

## Mode dan pemain

| Mode | Pemain | Catatan |
|---|---:|---|
| `1p` | 1 | Skor dan jumlah penyeberangan dinilai menjadi 1–3 bintang |
| `2p` | 2 | Pemain berbagi arena; skor tertinggi menang |
| `4p` | 4 | Pemain berbagi arena; cocok dengan koneksi micro:bit |

Arena menggunakan 20 kolom dan 12 baris, masing-masing setinggi 60 px. Baris 1 berisi kolam tujuan, baris 2–6 sungai, baris 7 pulau aman, baris 8–11 jalan, dan baris 12 trotoar awal. Warna katak mengikuti slot: P1 merah, P2 biru, P3 hijau, P4 kuning.

## Kontrol

| `cmd` | Aksi |
|---|---|
| `99#` | Mulai dari P1 |
| `5#` | Mulai alternatif; slot keyboard dapat memulai dari tombol aksinya |
| `1#` | Lompat satu petak ke atas |
| `2#` | Lompat satu petak ke bawah |
| `3#` | Lompat satu petak ke kiri |
| `4#` | Lompat satu petak ke kanan |
| `0#` | Netral; berhenti atau ikut terbawa pijakan |

Cooldown hop adalah 0,22 detik. Untuk dua slot keyboard, mapping khusus game menempatkan WASD pada P1 dan panah pada P2; modul menukar identitas keyboard pada event input tanpa membuat listener keyboard kedua. Untuk 4P, pemain tambahan menggunakan slot micro:bit.

## Mekanika

- Jalan memiliki empat jalur mobil/truk dengan kecepatan dan arah berbeda. Tabrakan mengurangi satu dari tiga nyawa, mengembalikan katak ke trotoar, lalu memberi kebal 2 detik.
- Sungai memiliki lima jalur batang kayu atau kura-kura. Katak harus mendarat pada pijakan; kura-kura sesekali menyelam. Katak terbawa kecepatan arus dan kehilangan nyawa jika jatuh ke air atau terseret keluar arena.
- Kehilangan nyawa di sungai mengembalikan katak ke pulau tengah. Baris maju yang baru dicapai pada percobaan tersebut memberi `+10 poin`.
- Lalat emas muncul di pulau tengah, memberi `+50 poin` saat disentuh, lalu muncul kembali setelah jeda singkat.
- Mendarat di kolam teratai memberi `+100 poin` dan mengembalikan katak ke trotoar awal. Setiap kolam menyimpan warna pemain yang mengisinya; ketika semua lima kolam terisi, kolam di-reset, pemain terakhir mendapat `+200`, dan rintangan sedikit lebih cepat.
- Mendarat di luar kolam pada baris tujuan dihitung jatuh ke air dan mengurangi satu nyawa.
- Permainan berakhir setelah 60 detik atau ketika semua pemain kehabisan nyawa. Multiplayer menentukan pemenang berdasarkan skor, lalu jumlah penyeberangan sebagai pemecah seri.
- Solo memberikan 3 bintang pada minimal 10 penyeberangan atau 1000 poin, 2 bintang pada minimal 5 penyeberangan atau 400 poin, dan 1 bintang selain itu.

## Audio dan lifecycle

Audio Web Audio memakai resep `hop`, `hit`, `splash`, `goal`, `score`, `start`, `win`, dan `lose`. Semua jalur input, klik mulai, loop `requestAnimationFrame`, listener, dan timer finish dibersihkan melalui `stop()`.
