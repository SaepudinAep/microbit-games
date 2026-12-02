# Game: Menara Seimbang (Tower Balance)

| Atribut | Nilai |
|---|---|
| **`id`** | `towerbalance` |
| **Nama** | Menara Seimbang (Tower Balance) |
| **Ikon** | 🏗️ |
| **Kategori / Tag** | `Retro` |
| **File** | `games/towerbalance.js` |
| **Registry** | `games/index.js` (`export const games`) |
| **Dokumen induk** | [06-games-catalog.md](../06-games-catalog.md) |

Permainan arkade menyusun menara berorientasi vertikal per jalur pemain di kanvas standar `1280 × 720 px` (`16:9 Landscape`). Pemain menjatuhkan balok dari ayunan crane bandul, menyeimbangkan tumpukan menara, mengejar pendaratan **PAS** emas, memanfaatkan balok baja (*Steel Block*), dan menahan hembusan angin pada ketinggian tinggi selama maksimal 60 detik.

---

## Mode Permainan

| `id` | Label | Sub | `players` | Aturan Penilaian Akhir |
|---|---|---|---|---|
| `1p` | 1 Player | Solo | 1 | Evaluasi **1–3 Bintang** berdasarkan skor & tinggi lantai saat waktu habis |
| `2p` | 2 Player | Duel Menara | 2 | Pemenang adalah pemain dengan skor tertinggi saat batas 60 detik berakhir |
| `4p` | 4 Player | Pesta Berempat | 4 | Pemenang adalah pemain dengan skor tertinggi saat batas 60 detik berakhir |

---

## Tata Letak Jalur & Skema Warna Slot (P1–P4)

Kanvas `1280 × 720` dibagi menjadi jalur vertikal adaptif sesuai jumlah pemain aktif (`laneW = 1280 / players.length`) dengan garis pemisah vertikal tegas di antara jalur:
- **1P:** 1 jalur lebar penuh (`1280 px`).
- **2P:** 2 jalur berdampingan (`640 px` per pemain), separator di `x = 640`.
- **4P:** 4 jalur berdampingan (`320 px` per pemain), separator di `x = 320, 640, 960`.

Warna identitas tiap slot pemain:
- **Player 1 (P1):** Merah (`#EF4444`)
- **Player 2 (P2):** Biru (`#3B82F6`)
- **Player 3 (P3):** Hijau (`#22C55E`)
- **Player 4 (P4):** Kuning (`#EAB308`)

---

## Spesifikasi Teknis, Fisika & Skor

| Aspek | Nilai | Keterangan |
|---|---|---|
| **Canvas** | `1280 × 720 px` | Standar 16:9 Landscape; HUD jalur ditempatkan di `y = 54 px` (aman dari tombol `#quit` & kontrol kanan atas) |
| **Durasi Permainan** | Maksimal `60 detik` | Dimulai saat permainan aktif setelah fase siap (`waiting`) dan hitung mundur `3-2-1`; permainan boleh selesai lebih awal bila kondisi selesai tercapai |
| **Ukuran Balok Standar** | `96 × 38 px` | Balok gedung retro sesuai warna slot pemain |
| **Ukuran Steel Block** | `114 × 38 px` | Muncul setiap kelipatan 5 lantai (`L5, L10, L15, ...`); lebih lebar untuk membantu stabilitas |
| **Gravitasi Jatuh** | `980 px/dtk²` | Kecepatan awal turun `-130 px/dtk` dengan batas `dt <= 0.05 dtk` |
| **Koreksi Udara (`3#`/`4#`)** | `175 px/dtk` | Menggeser balok kiri/kanan saat status `falling` hingga mendarat |
| **Pendaratan PAS** | Beda tengah `< 10 px` | *Snap* tepat ke posisi blok di bawahnya, cincin & percikan emas, **+50 poin**, dan memulihkan kemiringan (`tiltDeg *= 0.45`) |
| **Pendaratan Off-Center** | Overlap `>= 35%`, beda `>= 10 px` | **+20 poin**, menambah akumulasi bias/kemiringan (`0.18°/px`) dan amplitudo goyangan (*wobble*) |
| **Pendaratan Steel Block** | Overlap `>= 35%` | **+100 poin**, meredam *wobble* dan kemiringan secara signifikan (`tiltDeg *= 0.35`, `wobbleAmpDeg *= 0.25`) |
| **Meter Stabilitas** | Hijau / Kuning / Merah | Hijau (`< 45%` dari 25°), Kuning (`45%–75%`), Merah (`> 75%` mendekati batas roboh 25°) |
| **Kondisi Roboh** | Overlap `< 35%` atau miring `> 25°` | Merobohkan **3 lantai teratas** sebagai puing jatuh, **-30 poin** (minimum 0), menegakkan sisa menara (`tilt = 0`), dan **lanjut tanpa game over** |
| **Angin Ringan** | Mulai **Lantai 10+** | Menerapkan dorongan horizontal acak ter-seed (`±28..50 px/dtk`) pada balok jatuh dengan indikator arah angin & partikel visual |
| **Kamera & Latar** | Scroll independen setelah **5 lantai** | Latar bertransisi mulus mengikuti ketinggian masing-masing pemain: **Rumput** → **Kota** → **Awan** → **Bintang** |

### Ambang Bintang Mode Solo (1P)

Pada mode `1p`, saat batas waktu 60 detik habis pemain memperoleh peringkat bintang:
- **⭐⭐⭐ (3 Bintang):** `skor >= 800` atau tinggi akhir `>= 20` lantai.
- **⭐⭐ (2 Bintang):** `skor >= 400` atau tinggi akhir `>= 12` lantai.
- **⭐ (1 Bintang):** `skor < 400` dan tinggi akhir `< 12` lantai.

---

## Kontrol (Kernel `input` tanpa Listener Ganda)

Seluruh masukan pemain dibaca langsung melalui `kernel.on('input', ({ player, cmd }) => ...)` menggunakan pemetaan keyboard bawaan `core/kernel.js` serta koneksi **micro:bit BLE** (wajib untuk mode 4P atau kombinasi slot):

| Perintah (`cmd`) | Aksi di Game | Keterangan |
|---|---|---|
| `99#` | **Mulai permainan** | Dari P1 pada layar siap (alternatif: `5#` P1 atau klik kanvas) |
| `2#` atau `5#` | **Drop / Jatuhkan balok** | Melepas balok dari ayunan crane bandul |
| `3#` | **Koreksi kiri** | Menggeser balok ke kiri selama balok sedang jatuh |
| `4#` | **Koreksi kanan** | Menggeser balok ke kanan selama balok sedang jatuh |
| `0#` | **Netral** | Menghentikan koreksi horizontal udara |

### Pemetaan Keyboard Bawaan Shell / Kernel (`core/kernel.js`)
- **1P (1 slot keyboard):** Bebas memakai WASD atau Panah (`S` / `Spasi` / `ArrowDown` / `Enter` = drop, `A` / `ArrowLeft` = koreksi kiri, `D` / `ArrowRight` = koreksi kanan).
- **2P (2 slot keyboard di `core/kernel.js`):**
  - Slot keyboard pertama (`arrows`): `ArrowDown` / `Enter` = drop, `ArrowLeft` / `ArrowRight` = koreksi.
  - Slot keyboard kedua (`wasd`): `S` / `Spasi` = drop, `A` / `D` = koreksi.
- **4P:** Menggunakan 4 perangkat **micro:bit BLE** (atau kombinasi keyboard + micro:bit via lobi kernel).

---

## Efek Suara Chiptune 8-Bit (`core/audio.js`)

Game memanfaatkan Web Audio API melalui `Sound` (`core/audio.js`) dengan resep *square-wave* tanpa aset eksternal dan dukungan *stereo panning* sesuai posisi jalur pemain:
- **Ayunan / Lepas Balok (`swing`):** *Square-wave* naik cepat (`240 Hz → 360 Hz`, `0.06 dtk`) saat balok dilepas atau berbalik ayun pada mode solo.
- **Pendaratan Normal (`hit`):** *Square-wave* pendek (`520 Hz`, `0.08 dtk`).
- **Pendaratan PAS / Steel (`perfect`):** Arpeggio *square-wave* 3 nada (`659 → 880 → 1175 Hz`, `0.065 dtk`/nada).
- **Menara Roboh (`collapse`):** *Square-wave* turun (`320 Hz → 85 Hz`, `0.28 dtk`).
- **Countdown, Start & Finish:** Memakai resep `click`, `start`, `win`, dan `lose`.

---

## Siklus Hidup & Pembersihan

`create()` mengembalikan `{ stop() }` yang menghentikan loop `requestAnimationFrame`, membatalkan timer `finish` tertunda, melepas langganan `kernel.on('input')`, dan menghapus listener klik kanvas. Fungsi `finish(resultText)` dipanggil maksimal satu kali dengan guard `finished` dan `stopped`, dan tombol `#quit` shell tetap dapat menghentikan game kapan saja.
