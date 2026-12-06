# Game: Ping Pong

| Atribut | Nilai |
|---|---|
| **`id`** | `pingpong` |
| **Nama** | Ping Pong |
| **Ikon** | 🏓 |
| **File** | `games/pingpong.js` |
| **Dokumen induk** | [06-games-catalog.md](../06-games-catalog.md) |

Tenis meja klasik berorientasi vertikal (aspek 3:4, 600×800). Player 1 di bawah, Player 2 / komputer di atas.

## Mode

| `id` | Label | Sub | `players` |
|---|---|---|---|
| `1p` | 1 Player | Lawan komputer | 1 |
| `2p` | 2 Player | Dua pemain berhadapan | 2 |

## Opsi Level / Kecepatan Bola (In-Game)

Opsi level ditempatkan **langsung di dalam layar permainan (*in-game overlay*)** pada fase standby sebelum mulai, sehingga tampilan kartu game di lobi tetap bersih dan rapi:

| Opsi | Pilihan Nilai | Perintah micro:bit | Default | Efek |
|---|---|---|---|---|
| `speed` | `slow` (**Mudah**), `normal` (**Normal**), `fast` (**Hard**) | `3#` = Mudah, `5#` = Normal, `4#` = Hard | `normal` | Mengatur kecepatan awal bola (280 / 380 / 480 px/dtk), batas pantulan maksimal, dan kecepatan bot AI |

- **Pemilihan In-Game**: Dapat dipilih langsung dengan menyentuh/mengklik tombol `[ Mudah (3) ]`, `[ Normal (5) ]`, atau `[ Hard (4) ]` pada kanvas, atau mengirim perintah `3#` (Mudah), `5#` (Normal), dan `4#` (Hard) pada micro:bit/keyboard saat di layar tunggu.
- **Penyimpanan**: Pilihan tersimpan otomatis di `localStorage` (`opt_pingpong_speed`) sehingga preferensi pemain tetap terjaga antar sesi.

## Spesifikasi Teknis

| Aspek | Nilai |
|---|---|
| **Canva** | 600 × 800 |
| **Paddle** | Panjang 110 px, tebal 16 px, kecepatan gerak 420 px/dtk |
| **Bola** | Radius 9 px, kecepatan awal 280 / 380 / 480 px/dtk (sesuai opsi) |
| **Poin kemenangan** | `WIN = 5` |
| **Posisi Awal** | P1 (bawah): `y = H - EDGE - PH`; P2/AI (atas): `y = EDGE` |
| **Reset Setelah Skor** | Seluruh paddle otomatis kembali ke posisi tengah (`x = W/2 - PW/2`) setiap kali skor bertambah |

## Kontrol

| Perintah | Aksi |
|---|---|
| `99#` | Mulai permainan (Player 1 saja — atau sentuh/klik layar di luar tombol level) |
| `3#` | Layar tunggu: pilih level **Mudah** • Saat bermain: paddle ke kiri |
| `5#` | Layar tunggu: pilih level **Normal** • Saat bermain: diabaikan |
| `4#` | Layar tunggu: pilih level **Hard** • Saat bermain: paddle ke kanan |
| `1#` | Saat bermain: paddle ke kiri |
| `2#` | Saat bermain: paddle ke kanan |
| `0#` | Paddle berhenti |

## Fisika & Audio

- Pantulan paddle: `vy` dibalik dan dipercepat `* 1.06` (maks 760 px/dtk); `vx` dibelokkan sesuai titik tumbuk (maks 520 px/dtk).
- Mode 1P: paddle atas dikendalikan AI sederhana (mengejar posisi bola saat bola menuju ke atas).
- Efek suara: `start`, `bounce` (panning kiri/kanan), `hit` (dengan `pan`), `score`, `win`/`lose`.

## Lifecycle

- `create({canvas, kernel, players, mode, finish, audio})` → `{stop}`.
- Ready-state: menunggu aba-aba `99#` dari Player 1 (atau sentuh layar di luar tombol level). Perintah `3#`, `5#`, dan `4#` memilih level **Mudah**, **Normal**, dan **Hard**.
- `finish()` dipanggil dengan **string** hasil saat salah satu pemain mencapai `WIN = 5`.