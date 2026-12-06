# Sektor 06: Indeks Katalog Game

Dokumen ini adalah **indeks/registry** game yang terdaftar di platform (`games/index.js`). Setiap game memiliki
**dokumentasi individual** di `plan/games/` (lihat kolom "Dokumentasi"). Semua game memenuhi *Game Contract*
(lihat `03-game-system.md`):
`{ id, name, icon, description, modes, canvas, create({canvas, kernel, players, mode, finish, audio}) -> {stop} }`.

## Daftar Game & Dokumentasi Individual

| # | `id` | Nama | Ikon | Mode | File game | Dokumentasi |
|---|------|------|:---:|------|-----------|-------------|
| 1 | `pingpong` | Ping Pong | 🏓 | 1P, 2P | `games/pingpong.js` | [plan/games/pingpong.md](games/pingpong.md) |
| 2 | `spaceinvaders` | Space Invaders | 👾 | 1P, 2P (Co-op) | `games/spaceinvaders.js` | [plan/games/spaceinvaders.md](games/spaceinvaders.md) |
| 3 | `tankbattle` | Tank Battle | 🪖 | 1P (vs AI), 1v1, 2v2, 4P FFA | `games/tankbattle.js` | [plan/games/tankbattle.md](games/tankbattle.md) |
| 4 | `endlessracer` | Endless Racer | 🚗 | 1P – 4P | `games/endlessracer.js` | [plan/games/endlessracer.md](games/endlessracer.md) |
| 5 | `dinorush` | Dino Jump | 🦖 | 1P – 4P | `games/dinorush.js` | [plan/games/dinorush.md](games/dinorush.md) |
| 6 | `flappybird` | Flappy Bird | 🐦 | 1P – 4P | `games/flappybird.js` | [plan/games/flappybird.md](games/flappybird.md) |
| 7 | `maze` | Maze Race | 🧭 | 1P – 4P | `games/maze.js` | [plan/games/maze.md](games/maze.md) |
| 8 | `catchstar` | Tangkap Bintang | ⭐ | 1P, 2P, 4P | `games/catchstar.js` | [plan/games/catchstar.md](games/catchstar.md) |
| 9 | `sumoarena` | Sumo Arena | 🥋 | 1P (vs AI), 2P, 4P | `games/sumoarena.js` | [plan/games/sumoarena.md](games/sumoarena.md) |
| 10 | `tugofwar` | Tarik Tambang | 🪢 | 1P (vs AI), 2P, 4P | `games/tugofwar.js` | [plan/games/tugofwar.md](games/tugofwar.md) |
| 11 | `hillclimb` | Hill Climbing | ⛰️ | 1P, 2P, 4P | `games/hillclimb.js` | [plan/games/hillclimb.md](games/hillclimb.md) |
| 12 | `cacingrakus` | Cacing Rakus | 🪱 | 1P, 2P, 4P | `games/cacingrakus.js` | [plan/games/cacingrakus.md](games/cacingrakus.md) |
| 13 | `pecahbalok` | Pecah Balok | 🧱 | 1P, 2P, 4P | `games/pecahbalok.js` | [plan/games/pecahbalok.md](games/pecahbalok.md) |
| 14 | `kejarlabirin` | Kejar Labirin | 🟡 | 1P, 2P, 4P | `games/kejarlabirin.js` | [plan/games/kejarlabirin.md](games/kejarlabirin.md) |
| 15 | `bomberman` | Bomberman | 💣 | 1P (vs AI), 2P, 4P | `games/bomberman.js` | [plan/games/bomberman.md](games/bomberman.md) |
| 16 | `petualangkoin` | Petualang Koin | 🪙 | 1P, 2P, 4P | `games/petualangkoin.js` | [plan/games/petualangkoin.md](games/petualangkoin.md) |
| 17 | `towerbalance` | Menara Seimbang (Tower Balance) | 🏗️ | 1P, 2P, 4P | `games/towerbalance.js` | [plan/games/towerbalance.md](games/towerbalance.md) |
| 18 | `frogger` | Katak Menyeberang (Frogger) | 🐸 | 1P, 2P, 4P | `games/frogger.js` | [plan/games/frogger.md](games/frogger.md) |

> **Konvensi umum** (lihat `01-core-kernel.md`): kernel meneruskan angka standar `0#`–`9#` + `99#` berlabel pemain;
> **arti angka bersifat milik tiap game** (*deterministic commands*). Semua game memakai ready-state: permainan
> dimulai saat Player 1 mengirim `99#` (atau `5#`), tombol Enter/Spasi, atau klik kanvas. Dino Jump memakai alur siap per-pemain tanpa `99#`.

> **Ringkasan gabungan** tiap game dijelaskan lebih lanjut pada bagian di bawah ini sebagai referensi cepat;
> sumber utama & terperinci ada di masing-masing file `plan/games/*.md`.

## 1. Ping Pong (`games/pingpong.js`)

Tenis meja klasik berorientasi vertikal (aspek 3:4, 600×800). Player 1 di bawah, Player 2 / komputer di atas.

| Aspek | Spesifikasi |
|---|---|
| **Mode** | `1p` = *Lawan komputer* (players 1); `2p` = *Dua pemain berhadapan* (players 2) |
| **Canva** | 600 × 800 |
| **Paddle** | Panjang 110 px, tebal 16 px, kecepatan gerak 420 px/dtk |
| **Bola** | Radius 9 px, kecepatan awal 280 / 380 / 480 px/dtk (level: Mudah, Normal, Hard) |
| **Poin kemenangan** | `WIN = 5` |
| **Posisi** | P1 (bawah): `y = H - EDGE - PH`; P2/AI (atas): `y = EDGE` |

**Kontrol:**

| Perintah | Aksi |
|---|---|
| `99#` | Mulai permainan (Player 1 saja, atau klik layar di luar tombol level) |
| `3#` | Layar siap: pilih **Mudah** • Saat main: paddle ke kiri |
| `5#` | Layar siap: pilih **Normal** • Saat main: diabaikan |
| `4#` | Layar siap: pilih **Hard** • Saat main: paddle ke kanan |
| `1#` | Saat main: paddle ke kiri |
| `2#` | Saat main: paddle ke kanan |
| `0#` | Paddle berhenti |

**Fisika & audio:**
- Pantulan paddle: `vy` dibalik dan dipercepat `* 1.06` (maks 760 px/dtk); `vx` dibelokkan sesuai titik tumbuk (maks 520 px/dtk).
- Mode 1P: paddle atas dikendalikan AI sederhana (mengejar posisi bola saat bola menuju ke atas).
- Efek suara: `start`, `bounce` (panning kiri/kanan), `hit` (dengan `pan`), `score`, `win`/`lose`.

---

## 2. Space Invaders (`games/spaceinvaders.js`)

Pemain di bawah menembak pasukan alien yang bergerak turun. Mendukung 1P (Solo) dan 2P (Co-op).

| Aspek | Spesifikasi |
|---|---|
| **Mode** | `1p` = *Misi Tempur Solo*; `2p` = *Co-op Tempur Berdua* (players 2) |
| **Canva** | 600 × 800 |
| **Pesawat** | 38 × 22 px, nyawa 3, warna per pemain (P1 biru, P2 oranye) |
| **Grid alien** | 6 kolom × 4 baris (36×24 px), harga poin rekor `[30, 20, 10, 10]` per baris |
| **Bunker** | 4 blok pelindung (54×34 px, HP 12) di atas pemain |
| **Latar** | Starfield 45 bintang bergerak |
| **Ekstra** | Proyektil pemain & alien, partikel ledakan, efek kedip saat invulnerable |

**Kontrol:**

| Perintah | Aksi |
|---|---|
| `99#` | Mulai permainan (Player 1 saja) |
| `5#` | Alternatif mulai (juga menembak saat bermain) |
| `1#` / `3#` | Pesawat ke kiri |
| `2#` / `4#` | Pesawat ke kanan |
| `0#` | Pesawat berhenti |

**Kemenangan:** Seluruh alien tersingkir; kekalahan jika satu (solo) atau semua (ko-op) pemain kehabisan nyawa.
**Efek suara:** `start`, `shoot`, `explode`, `hurt`, `win`, `lose`.

---

## 3. Tank Battle (`games/tankbattle.js`)

Pertempuran tank *top-down* dalam arena berpagar 600×800, dengan 11 dinding penghalang dan 4 sudut spawn.

| Aspek | Spesifikasi |
|---|---|
| **Mode** | `1v1` = *Duel Satu Lawan Satu* (players 2); `ffa` = *Semua Lawan Semua* (players 4) |
| **Canva** | 600 × 800 |
| **Tank** | 30×30 px, nyawa `LIVES = 3`, kecepatan `175 px/dtk` |
| **Peluru** | Radius 7 px, kecepatan `440 px/dtk`, cooldown `SHOOT_CD = 0.4 dtk` |
| **Invulnerability** | `INVULN = 2.2 dtk` setelah respawn (dengan efek kedip) |
| **Respawn** | Melalui `RESPAWN_DELAY = 1000 ms` di posisi awal masing-masing |
| **Arena** | Border 10 px + 11 dinding simetris (kotak tengah, lengan, penutup, penghalang) |
| **Warna** | P1 biru, P2 oranye, P3 hijau, P4 ungu |

**Kontrol** (skema 4 arah, konsisten dengan mapping keyboard kernel):

| Perintah | Aksi |
|---|---|
| `99#` | Mulai permainan (Player 1 saja) |
| `5#` / `6#` | Tembak peluru (saat bermain) |
| `1#` | Maju (atas) |
| `2#` | Mundur (bawah) |
| `3#` | Belok ke kiri |
| `4#` | Belok ke kanan |
| `0#` | Berhenti |

> Catatan: Berbeda dari Ping Pong/Space Invaders yang "menggeser" pemain, di sini `1`=maju & `2`=mundur
> karena tank adalah objek 4 arah. Arah laras tank mengikuti arah gerak terakhir.

**Mekanik:**
- *Sliding collision*: tank tidak dapat menembus dinding/tank lain, dengan pemisahan sumbu X/Y.
- Peluru mengenai dinding → ledakan kecil & hilang; mengenai tank lawan → kurangi nyawa + invulnerable.
- Kemenangan: tank dengan nyawa tersisa terakhir; seri jika semua habis.
- Pergerakan dihentikan saat `st.over`, dan `finish()` dipanggil dengan string hasil.

**Efek suara:** `start`, `shoot`, `hit`, `bounce`, `lose`, `explode` (ledakan partikel).

---

## 4. Endless Racer (`games/endlessracer.js`)

Balap *endless scroller* *top-down*: pemain menyusuri jalan 4 jalur dan menghindari kendaraan yang datang dari atas.

| Aspek | Spesifikasi |
|---|---|
| **Mode** | `1p`, `2p`, `3p`, `4p` (1 sampai 4 pemain) |
| **Canva** | 600 × 800 |
| **Jalan** | Kiri `80`, kanan `520` (lebar 440), 4 jalur, marka putus-putus |
| **Mobil pemain** | 36×60 px, kecepatan geser `320 px/dtk` |
| **Halangan** | 36×60 px, 6 warna, kecepatan relatif acak (0.6–1.1×) |
| **Scroll** | Mulai `220 px/dtk`, naik `14 px/dtk` tiap detik, maks `600 px/dtk` |
| **Spawn** | Interval mulai 1.4 dtk, memendek ke min 0.6 dtk seiring waktu |
| **Posisi mulai** | Tersebar merata di jalan (1P di tengah, 4P tepat di tiap 4 lajur) |

**Kontrol:**

| Perintah | Aksi |
|---|---|
| `99#` | Mulai permainan (Player 1 saja) |
| `1#` / `3#` | Geser ke kiri |
| `2#` / `4#` | Geser ke kanan |
| `0#` | Berhenti geser (diam) |

**Mekanik:**
- Tabrakan dengan halangan → mobil hancur, catat waktu `survived`.
- 1P: berakhir saat mobil hancur → tampil durasi bertahan. Multipemain (2P, 3P, 4P): berakhir saat **semua** mobil hancur
  → tampil pemenang dengan durasi bertahan terlama (atau seri bila selisih < 50 ms).
- Mobil hanya bisa berpindah antar lajur dalam batas jalan (diclamp ke `ROAD_LEFT..ROAD_RIGHT-CAR_W`).

**Efek suara:** `start`, `lose` (saat tabrakan).

---

## 5. Dino Jump (`games/dinorush.js`)

Endless *runner* horizontal dalam orientasi **Landscape 16:9 (1280x720)**, dioptimalkan untuk layar PID sekolah, laptop, dan tablet. **Tiap pemain punya lintasan horizontal sendiri** (1-4, tersusun atas ke bawah); skor = jarak tempuh (meter); aturan paten 3 nyawa, game sampai semua pemain gugur; pemenang = jarak terjauh, seri bila selisih < 5 m. Satu aksi: **lompat** (tombol apa pun selain `0`). Mulai wajib dengan `99#` atau klik layar. Rincian: [plan/games/dinorush.md](games/dinorush.md).

---



---

## 6. Flappy Bird (games/flappybird.js)

Permainan arkade terbang bersama (*multiplayer shared arena*). Seluruh burung pemain terbang bersama di satu arena yang sama melewati celah pipa ber-seed RNG. Mendukung 1 hingga 4 pemain, aturan paten 5 nyawa, bermain penuh sampai semua gugur, serta kepakan flap pada perintah `5#`, `3#`, atau `4#`. Rincian: [plan/games/flappybird.md](games/flappybird.md).

---



---

## 7. Maze Race (games/maze.js)

Permainan adu cepat eksplorasi labirin multi-pemain (1–4 pemain) dengan labirin simetris 4-kuadran (*4-Way Quadrant Symmetry*) dan sistem 3 babak bertingkat (*Best of 3 Rounds*). Jarak langkah, jumlah belokan, dan rintangan dari setiap sudut menuju portal pusat dijamin 100% adil dan setara. Rincian: [plan/games/maze.md](games/maze.md).



---

## 8. Tangkap Bintang (games/catchstar.js)

Permainan aksi reaksi menangkap bintang jatuh multi-pemain (1, 2, atau 4 pemain) di kanvas 1280x720. Berjalan otomatis melewati 3 level bertingkat (*Hujan Bintang*, *Hujan Deras*, dan *Badai Bintang*) dengan bintang emas berpoin tinggi dan bintang bergoyang. Rincian: [plan/games/catchstar.md](games/catchstar.md).



---

## 9. Sumo Arena (games/sumoarena.js)

Permainan aksi adu dorong multi-pemain (1P vs AI, 2P, atau 4P) di atas panggung bundar mengecil. Dilengkapi dorongan arah, dash kejut berkecepatan 700 px/dtk, tabrakan elastis impuls massa, dan sistem 3 ronde (dengan ronde penentu bila seri). Rincian: [plan/games/sumoarena.md](games/sumoarena.md).

---

## 10. Tarik Tambang (games/tugofwar.js)

Permainan pesta adu kekuatan dan koordinasi multi-pemain (1P vs AI, 2P, atau 4P) menarik tali tambang horizontal. Menghadirkan format turnamen Best of 3 Ronde, bonus kekompakan 1.5× saat rekan setim menarik bersamaan (200 ms), penentuan sudden death bila seri saat batas waktu 45 detik habis, serta visual bilah ketegangan di bawah layar. Rincian: [plan/games/tugofwar.md](games/tugofwar.md).

---

## 11. Hill Climbing (games/hillclimb.js)

Permainan balapan daki bukit fisika 2D multi-pemain (1, 2, atau 4 pemain) sepanjang 500 meter di kontur lereng bergelombang. Menampilkan tata letak split viewport adaptif (1P solo, 2P atas-bawah, 4P grid 2x2), bilah progres balapan bersama di atas layar, mekanika manajemen bensin & momentum turunan, serta simulasi keseimbangan sasis (torsi angkat gas/rem) di mana pengemudi ceroboh yang membejek gas di puncak bukit dapat terjungkal (*flip/crash*). Rincian: [plan/games/hillclimb.md](games/hillclimb.md).

---

## 12. Cacing Rakus (games/cacingrakus.js)

Permainan ular arkade multi-pemain (1, 2, atau 4 pemain) di arena grid 40x40 ($1280 \times 720\text{ px}$, $32 \times 18\text{ sel}$). Menampilkan sistem tembus dinding (Pac-Man style wrap-around), buffer input 2 antrian anti-latensi Bluetooth, sistem 3 nyawa dengan respawn dan makanan bangkai, serta kemunculan makanan emas berkala. Rincian: [plan/games/cacingrakus.md](games/cacingrakus.md).

---

## 13. Pecah Balok (games/pecahbalok.js)

Permainan arkade aksi retro multi-pemain (1, 2, atau 4 pemain) di kanvas 1280x720. Seluruh pemain mengendalikan paddle di garis bawah bersama dengan sistem *ghost overlap* (tanpa saling tabrak), bola bebas memantul dengan pergantian warna kepemilikan, formasi gelombang balok bertingkat (klasik pelangi, benteng pilar, piramida baja/emas), serta kapsul *power-up* ramah anak (Expand, Multi-Ball, Fireball). Rincian: [plan/games/pecahbalok.md](games/pecahbalok.md).

---

## 14. Kejar Labirin (games/kejarlabirin.js)

Permainan arkade labirin aksi retro multi-pemain (1, 2, atau 4 pemain) di kanvas 1280x720. Seluruh pemain mengendalikan karakter pemakan titik (*Chomper*) di labirin simetris 4-sudut (31 kolom × 17 baris) dengan terowongan tembus (*wrap-around*), pre-turn buffer anti-macet di tikungan, 4 hantu NPC AI berpatroli (Blinky, Pinky, Inky, Clyde), pil kekuatan (*Power Pellet*) yang memicu status hantu biru ketakutan selama 8 detik, serta buah bonus berkala. Rincian: [plan/games/kejarlabirin.md](games/kejarlabirin.md).

---

## 15. Bomberman (games/bomberman.js)

Permainan arkade arena ledak retro multi-pemain (1, 2, atau 4 pemain) di kanvas 1280x720 berbasis grid 17x11 dengan pilar baja permanen dan balok bata hancur. Menampilkan peletakan bom dengan hitung mundur 2.5 detik, pola ledakan tanda tambah (`+`), reaksi berantai antar bom, corner sliding assist anti-tersangkut di sudut pilar, power-up item (Extra Bomb 💣, Fire Up 🔥, Speed Up 👟), sistem 3 nyawa dengan respawn berkedip 3 detik di sudut awal, serta 3 bot AI pada mode solo 1P. Rincian: [plan/games/bomberman.md](games/bomberman.md).

---

## 16. Petualang Koin (games/petualangkoin.js)

Permainan petualangan platformer aksi retro multi-pemain (1, 2, atau 4 pemain) di kanvas 1280x720 bergulir horizontal side-scrolling (panjang 5200 px). Menampilkan karakter petualang bertopi, optimasi lompatan ramah anak dengan *Air Momentum Lock*, *Coyote Time*, dan *Jump Buffer*, balok interaktif ('?' koin/item dan bata), musuh klasik Goomba & Koopa yang dapat diinjak atau ditabrak bintang kebal, power-up Jamur Super dan Bintang Pelangi, tiang bendera finis bertingkat, serta sistem Gelembung Penyelamat (*Catch-Up Bubble*) anti-tertinggal saat pemain jatuh atau tertinggal kamera. Rincian: [plan/games/petualangkoin.md](games/petualangkoin.md).

---

## 17. Menara Seimbang (Tower Balance) (games/towerbalance.js)

Permainan menyusun menara arkade retro multi-pemain (1, 2, atau 4 pemain) di kanvas 1280x720 dengan tata letak jalur vertikal adaptif per pemain aktif dan garis pemisah jelas. Menampilkan crane bandul pembawa balok, gravitasi dan koreksi udara (`3#`/`4#`), pendaratan **PAS** (`<10 px`, snap + efek emas + `+50` + pulihkan kemiringan), pendaratan off-center (`>=35%` overlap, `+20` + akumulasi bias/wobble pada meter stabilitas hijau/kuning/merah), mekanika roboh 3 lantai teratas (`<35%` overlap atau kemiringan `>25°`, `-30`, tegakkan sisa menara tanpa game over), balok **Steel** lebih lebar tiap kelipatan 5 lantai (`+100` & meredam wobble), hembusan angin ringan mulai lantai 10, kamera scroll independen setelah 5 lantai dengan latar berjenjang (rumput, kota, awan, bintang), batas waktu maksimal 60 detik, evaluasi 1–3 bintang pada mode Solo, serta efek suara chiptune 8-bit square-wave. Rincian: [plan/games/towerbalance.md](games/towerbalance.md).

## 18. Katak Menyeberang (Frogger) (`games/frogger.js`)

Permainan menyeberang jalan dan sungai bersama untuk 1, 2, atau 4 pemain di kanvas 1280×720. Katak bergerak satu petak dengan jeda 0,22 detik, menghindari empat jalur kendaraan, menumpangi batang kayu dan kura-kura yang kadang menyelam, mengumpulkan lalat bonus +50 di pulau tengah, serta mengisi lima kolam teratai. Setiap pemain memiliki 3 nyawa, kebal 2 detik setelah kehilangan nyawa, dan batas permainan maksimal 60 detik; langkah maju memberi +10, kolam +100, dan gelombang penuh memberi bonus +200 serta sedikit menaikkan kecepatan. P1 menggunakan WASD dan P2 panah saat dua slot keyboard dipakai; P3–P4 memakai micro:bit. Rincian: [plan/games/frogger.md](games/frogger.md).

---

## Panduan Menjaga Dokumentasi

- Setiap kali game baru ditambahkan ke `games/index.js`, tambahkan barisnya di **tabel daftar game**
  dan satu subseksi lengkap di dokumen ini.
- Perbarui **tabel perintah** pada `../README.md` utama agar daftar arti angka selalu sinkron dengan semua game.
- Jaga kontrak stabil: `finish()` harus menerima **string** (pemenang / hasil akhir), bukan objek.