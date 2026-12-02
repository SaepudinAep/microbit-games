// GAME: Menara Seimbang (Tower Balance)
// games/towerbalance.js
// Fixed Canvas 1280x720 (16:9 Landscape), 1P (Solo), 2P (Duel Menara), dan 4P (Pesta Berempat).
// Koleksi Retro: Bangun menara setinggi mungkin dari ayunan crane bandul!
// Fitur: PAS emas (<10px), meter stabilitas hijau/kuning/merah, roboh 3 lantai teratas (>25° atau <35% overlap) tanpa game over,
// Steel block tiap kelipatan 5 lantai, angin ringan mulai lantai 10, kamera scroll independen, latar dinamis (rumput -> kota -> awan -> bintang).

'use strict';

// ═══════════════════════════════════════════════════════════════════
//  KONSTANTA PERMAINAN
// ═══════════════════════════════════════════════════════════════════

const CANVAS_WIDTH        = 1280;
const CANVAS_HEIGHT       = 720;
const GAME_DURATION_SEC   = 90;
const COUNTDOWN_SEC       = 3;
const FINISH_DELAY_MS     = 650;
const MAX_DT              = 0.05;

// Tata Letak & Dimensi Menara
const GROUND_SCREEN_Y     = 642;  // Posisi garis tanah di layar saat camY = 0
const FOUNDATION_W        = 132;  // Lebar fondasi dasar
const FOUNDATION_H        = 24;
const BLOCK_W             = 96;   // Lebar balok standar
const STEEL_BLOCK_W       = 114;  // Lebar balok baja (kelipatan 5 lantai)
const BLOCK_H             = 38;   // Tinggi tiap lantai

// Fisika Crane, Jatuh & Keseimbangan
const CRANE_ANCHOR_Y      = 112;  // Rel gantry crane (aman di bawah HUD jalur)
const ROPE_LEN            = 58;   // Panjang tali bandul
const GRAVITY             = 980;  // Gravitasi jatuh balok (px/dtk²)
const DROP_INIT_VY        = -130; // Kecepatan awal saat dilepas (arah ke bawah = negatif worldY)
const CORRECTION_SPEED    = 175;  // Kecepatan koreksi udara kiri/kanan (px/dtk)
const PERFECT_TOLERANCE   = 10;   // Beda titik tengah < 10 px = PAS
const MIN_OVERLAP_RATIO   = 0.35; // Overlap minimal 35% agar balok bertahan
const MAX_TILT_DEG        = 25;   // Kemiringan maksimal 25° sebelum roboh 3 lantai teratas
const TILT_PER_PX         = 0.18; // Akumulasi kemiringan per piksel off-center
const COLLAPSE_FLOORS     = 3;    // Jumlah lantai teratas yang roboh saat gagal
const DROP_COOLDOWN_SEC   = 0.22; // Jeda singkat sebelum balok berikutnya muncul di crane

// Skor & Ambang Bintang Solo (1P)
const SCORE_PERFECT       = 50;
const SCORE_OFFCENTER     = 20;
const SCORE_STEEL         = 100;
const PENALTY_COLLAPSE    = 30;
const STAR_3_SCORE        = 800;
const STAR_3_FLOORS       = 20;
const STAR_2_SCORE        = 400;
const STAR_2_FLOORS       = 12;

// Angin (Aktif Mulai Lantai 10)
const WIND_START_FLOOR    = 10;
const WIND_MIN_SPEED      = 28;
const WIND_MAX_SPEED      = 50;

// Kamera Scroll Independen (Mulai Setelah 5 Lantai)
const CAMERA_START_FLOORS = 5;

// Warna Slot Resmi Platform
const SLOT_COLORS = {
  1: { name: 'Merah',  hex: '#EF4444', light: '#FCA5A5', dark: '#991B1B', trim: '#FEE2E2' },
  2: { name: 'Biru',   hex: '#3B82F6', light: '#93C5FD', dark: '#1E40AF', trim: '#DBEAFE' },
  3: { name: 'Hijau',  hex: '#22C55E', light: '#86EFAC', dark: '#166534', trim: '#DCFCE7' },
  4: { name: 'Kuning', hex: '#EAB308', light: '#FDE047', dark: '#854D0E', trim: '#FEF9C3' }
};

// ═══════════════════════════════════════════════════════════════════
//  FUNGSI BANTU
// ═══════════════════════════════════════════════════════════════════

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function createMulberry32(seed) {
  let t = seed | 0;
  return function () {
    t = (t + 0x6D2B79F5) | 0;
    let r = Math.imul(t ^ (t >>> 15), t | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function lerpColor(hexA, hexB, t) {
  const k = clamp(t, 0, 1);
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  const r = Math.round(r1 + (r2 - r1) * k);
  const g = Math.round(g1 + (g2 - g1) * k);
  const b = Math.round(b1 + (b2 - b1) * k);
  return `rgb(${r}, ${g}, ${b})`;
}

// ═══════════════════════════════════════════════════════════════════
//  MODUL EKSPOR GAME
// ═══════════════════════════════════════════════════════════════════

export default {
  id: 'towerbalance',
  name: 'Menara Seimbang (Tower Balance)',
  icon: '🏗️',
  tag: 'Retro',
  description: 'Jatuhkan balok dari ayunan crane untuk membangun menara tertinggi! Raih PAS emas, jaga keseimbangan, hadapi angin dalam 90 detik.',
  modes: [
    { id: '1p', label: '1 Player', sub: 'Solo', players: 1 },
    { id: '2p', label: '2 Player', sub: 'Duel Menara', players: 2 },
    { id: '4p', label: '4 Player', sub: 'Pesta Berempat', players: 4 }
  ],
  canvas: { width: CANVAS_WIDTH, height: CANVAS_HEIGHT },

  create({ canvas, kernel, players, mode, finish, audio }) {
    canvas.width = CANVAS_WIDTH;
    canvas.height = CANVAS_HEIGHT;
    const ctx = canvas.getContext('2d');

    const numP = Math.max(1, players.length);
    const laneW = CANVAS_WIDTH / numP;
    const starterSlot = players[0];
    const baseSeed = (Date.now() & 0x7fffffff) ^ (numP * 7919);

    // State Siklus Hidup
    let stopped = false;
    let finished = false;
    let rafId = 0;
    let finishTimeoutId = null;
    let lastTime = null;

    // State Permainan: 'waiting' | 'countdown' | 'playing' | 'over'
    let state = 'waiting';
    let countdownTimer = COUNTDOWN_SEC;
    let timeLeft = GAME_DURATION_SEC;

    function playAudio(name, opts) {
      if (!audio || typeof audio.play !== 'function') return;
      try {
        audio.play(name, opts);
      } catch (_) {}
    }

    // Data Bintang Latar Deterministik (untuk ketinggian bintang)
    const bgRng = createMulberry32(baseSeed + 101);
    const bgStars = Array.from({ length: 42 }, () => ({
      rx: bgRng(),
      ry: bgRng() * 0.78,
      size: bgRng() < 0.3 ? 3 : 2,
      phase: bgRng() * Math.PI * 2
    }));

    // Inisialisasi State Per Pemain (Jalur Vertikal Independen)
    const towerPlayers = players.map((slot, idx) => {
      const laneX = idx * laneW;
      const centerX = laneX + laneW / 2;
      const pan = numP <= 1 ? 0 : clamp((centerX / CANVAS_WIDTH) * 2 - 1, -1, 1);
      const color = SLOT_COLORS[slot] || SLOT_COLORS[1];

      const p = {
        slot,
        idx,
        laneX,
        laneW,
        centerX,
        pan,
        color,
        score: 0,
        maxFloor: 0,
        perfectCount: 0,
        blocks: [],        // { relX, w, h, floor, isSteel, isPerfect, squash }
        tiltDeg: 0,        // akumulasi kemiringan statis (-25..25)
        wobblePhase: idx * 1.4,
        wobbleAmpDeg: 0,   // amplitudo goyangan dinamis
        impactWobble: 0,   // getaran ekstra sesaat setelah mendarat miring
        topSwayX: 0,       // offset visual X di puncak menara saat ini
        camY: 0,           // scroll kamera vertikal independen (world px)
        targetCamY: 0,
        shakeTimer: 0,
        shakePower: 0,
        moveDir: 0,        // -1 kiri, 0 netral, +1 kanan (saat balok jatuh)
        swingPhase: idx * 0.65,
        prevCosSign: 1,
        cooldown: 0,
        activeBlock: null, // balok di crane atau sedang jatuh
        windRng: createMulberry32(baseSeed + 997), // seed identik agar adil antar pemain
        windActive: false,
        windTarget: 0,
        windVel: 0,
        windTimer: 2.5,
        windParticles: [],
        debris: [],        // balok jatuh saat roboh
        particles: [],     // percikan emas / debu / baja
        rings: [],         // efek cincin PAS emas
        popups: []         // teks skor melayang
      };

      spawnCraneBlock(p);
      return p;
    });

    const playerMap = {};
    towerPlayers.forEach(p => {
      playerMap[p.slot] = p;
    });

    function getSwingAmp(p) {
      return Math.min(p.laneW * 0.29, 128);
    }

    function spawnCraneBlock(p) {
      const nextFloor = p.blocks.length + 1;
      const isSteel = nextFloor % 5 === 0;
      const w = isSteel ? STEEL_BLOCK_W : BLOCK_W;
      p.activeBlock = {
        state: 'swinging',
        floor: nextFloor,
        isSteel,
        w,
        h: BLOCK_H,
        relX: Math.sin(p.swingPhase) * getSwingAmp(p),
        worldBottom: 0,
        vx: 0,
        vy: 0,
        angle: 0
      };
    }

    function getSwingScreenPos(p) {
      const amp = getSwingAmp(p);
      const s = Math.sin(p.swingPhase);
      const relX = s * amp;
      const arcDrop = Math.cos(s * 0.42) * 14;
      const centerY = CRANE_ANCHOR_Y + ROPE_LEN + arcDrop;
      return { relX, centerY, angle: s * 0.11 };
    }

    function addPopup(p, text, relX, worldY, color) {
      p.popups.push({
        text,
        relX,
        worldY,
        vy: 48,
        life: 1.05,
        maxLife: 1.05,
        color
      });
    }

    function spawnSparks(p, relX, worldY, color, count = 14) {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const spd = 65 + Math.random() * 145;
        p.particles.push({
          relX,
          worldY,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd + 45,
          size: 3 + Math.random() * 4,
          life: 0.45 + Math.random() * 0.3,
          maxLife: 0.75,
          color
        });
      }
    }

    function updateCameraTarget(p) {
      p.targetCamY = p.blocks.length > CAMERA_START_FLOORS
        ? (p.blocks.length - CAMERA_START_FLOORS) * BLOCK_H
        : 0;
    }

    function triggerCollapse(p, includeActiveAsDebris, label) {
      const removed = [];
      for (let i = 0; i < COLLAPSE_FLOORS && p.blocks.length > 0; i++) {
        removed.push(p.blocks.pop());
      }

      const dropDir = p.tiltDeg >= 0 ? 1 : -1;
      removed.forEach((blk, idx) => {
        const worldBottom = (blk.floor - 1) * BLOCK_H;
        p.debris.push({
          relX: blk.relX + p.topSwayX,
          worldBottom,
          w: blk.w,
          h: blk.h,
          isSteel: blk.isSteel,
          vx: dropDir * (55 + idx * 35) + (Math.random() - 0.5) * 40,
          vy: 40 + idx * 30,
          angle: (p.tiltDeg * Math.PI) / 180,
          vAngle: dropDir * (2.2 + Math.random() * 2.5),
          life: 1.4
        });
        spawnSparks(p, blk.relX + p.topSwayX, worldBottom + BLOCK_H / 2, '#F87171', 8);
      });

      if (includeActiveAsDebris && p.activeBlock) {
        const ab = p.activeBlock;
        const missDir = ab.relX >= 0 ? 1 : -1;
        p.debris.push({
          relX: ab.relX,
          worldBottom: ab.worldBottom,
          w: ab.w,
          h: ab.h,
          isSteel: ab.isSteel,
          vx: missDir * 85,
          vy: 20,
          angle: 0,
          vAngle: missDir * 3.2,
          life: 1.3
        });
        spawnSparks(p, ab.relX, ab.worldBottom + ab.h / 2, '#FCA5A5', 10);
      }

      // Penalti skor -30, tegakkan sisa menara, dan lanjut tanpa game over
      p.score = Math.max(0, p.score - PENALTY_COLLAPSE);
      p.tiltDeg = 0;
      p.wobbleAmpDeg = 0;
      p.impactWobble = 0;
      p.topSwayX = 0;
      p.shakeTimer = 0.35;
      p.shakePower = 7;

      updateCameraTarget(p);
      const msgWorldY = Math.max(40, p.blocks.length * BLOCK_H + 35);
      addPopup(p, label, 0, msgWorldY, '#F87171');
      playAudio('collapse', { pan: p.pan, volume: 0.45 });
    }

    function evaluateLanding(p, ab) {
      const topIdx = p.blocks.length - 1;
      const support = topIdx >= 0 ? p.blocks[topIdx] : null;
      const supportRelX = support ? (support.relX + p.topSwayX) : 0;
      const supportBaseRelX = support ? support.relX : 0;
      const supportW = support ? support.w : FOUNDATION_W;

      const dx = ab.relX - supportRelX;
      const absDx = Math.abs(dx);

      const leftA = ab.relX - ab.w / 2;
      const rightA = ab.relX + ab.w / 2;
      const leftB = supportRelX - supportW / 2;
      const rightB = supportRelX + supportW / 2;
      const overlapPx = Math.max(0, Math.min(rightA, rightB) - Math.max(leftA, leftB));
      const overlapRatio = overlapPx / Math.min(ab.w, supportW);

      const targetWorldY = p.blocks.length * BLOCK_H;

      // 1. Overlap < 35% -> Roboh 3 lantai teratas, -30, tegakkan sisa tower
      if (overlapRatio < MIN_OVERLAP_RATIO) {
        triggerCollapse(p, true, 'MELESET! -30');
        p.activeBlock = null;
        p.cooldown = DROP_COOLDOWN_SEC;
        return;
      }

      // 2. Cek PAS (< 10 px) atau off-center
      const isPerfect = absDx < PERFECT_TOLERANCE;
      const maxRelOffset = p.laneW * 0.34;
      const landedRelX = isPerfect
        ? supportBaseRelX
        : clamp(supportBaseRelX + dx, -maxRelOffset, maxRelOffset);

      p.blocks.push({
        relX: landedRelX,
        w: ab.w,
        h: ab.h,
        floor: ab.floor,
        isSteel: ab.isSteel,
        isPerfect,
        squash: 0.18
      });
      p.maxFloor = Math.max(p.maxFloor, p.blocks.length);

      if (ab.isSteel) {
        // Steel block kelipatan 5 lantai: +100 dan meredam wobble/tilt
        p.score += SCORE_STEEL;
        p.tiltDeg *= 0.35;
        if (isPerfect) {
          p.perfectCount++;
          p.tiltDeg *= 0.5;
        }
        if (Math.abs(p.tiltDeg) < 1.0) p.tiltDeg = 0;
        p.wobbleAmpDeg *= 0.25;
        p.impactWobble = 0.5;

        spawnSparks(p, landedRelX + p.topSwayX, targetWorldY + BLOCK_H / 2, '#E2E8F0', 16);
        if (isPerfect) {
          p.rings.push({ relX: landedRelX + p.topSwayX, worldY: targetWorldY + BLOCK_H / 2, r: 16, maxR: 84, life: 0.48, color: '#FACC15' });
          addPopup(p, '🛡️ BAJA PAS! +100', landedRelX + p.topSwayX, targetWorldY + BLOCK_H + 14, '#FDE047');
        } else {
          addPopup(p, '🛡️ BAJA! +100', landedRelX + p.topSwayX, targetWorldY + BLOCK_H + 14, '#E2E8F0');
        }
        playAudio('perfect', { pan: p.pan, volume: 0.45 });
      } else if (isPerfect) {
        // PAS: snap, efek emas, +50, pulihkan tilt
        p.score += SCORE_PERFECT;
        p.perfectCount++;
        p.tiltDeg *= 0.45;
        if (Math.abs(p.tiltDeg) < 1.2) p.tiltDeg = 0;
        p.wobbleAmpDeg *= 0.35;
        p.impactWobble = 0.3;

        p.rings.push({ relX: landedRelX + p.topSwayX, worldY: targetWorldY + BLOCK_H / 2, r: 14, maxR: 76, life: 0.45, color: '#FACC15' });
        spawnSparks(p, landedRelX + p.topSwayX, targetWorldY + BLOCK_H / 2, '#FACC15', 16);
        addPopup(p, '✨ PAS! +50', landedRelX + p.topSwayX, targetWorldY + BLOCK_H + 14, '#FDE047');
        playAudio('perfect', { pan: p.pan, volume: 0.42 });
      } else {
        // Off-center tapi overlap >= 35%: +20, akumulasi bias/wobble
        p.score += SCORE_OFFCENTER;
        p.tiltDeg += dx * TILT_PER_PX;
        p.impactWobble = Math.min(4.5, absDx * 0.08);

        spawnSparks(p, landedRelX + p.topSwayX, targetWorldY + 4, '#CBD5E1', 7);
        addPopup(p, '+20', landedRelX + p.topSwayX, targetWorldY + BLOCK_H + 12, '#FFFFFF');
        playAudio('hit', { pan: p.pan, volume: 0.35 });
      }

      // 3. Cek kemiringan > 25° setelah pendaratan
      if (Math.abs(p.tiltDeg) > MAX_TILT_DEG) {
        triggerCollapse(p, false, 'MIRING >25°! -30');
      } else {
        updateCameraTarget(p);
      }

      p.activeBlock = null;
      p.cooldown = DROP_COOLDOWN_SEC;
    }

    function startCountdown() {
      if (state !== 'waiting') return;
      state = 'countdown';
      countdownTimer = COUNTDOWN_SEC;
      playAudio('click', { pan: 0, volume: 0.35 });
    }

    function dropBlock(p) {
      if (!p.activeBlock || p.activeBlock.state !== 'swinging') return;
      const pos = getSwingScreenPos(p);
      p.activeBlock.state = 'falling';
      p.activeBlock.relX = pos.relX;
      p.activeBlock.worldBottom = p.camY + (GROUND_SCREEN_Y - pos.centerY) - p.activeBlock.h / 2;
      p.activeBlock.vy = DROP_INIT_VY;
      p.activeBlock.vx = 0;
      p.activeBlock.angle = pos.angle;
      playAudio('swing', { pan: p.pan, volume: 0.3 });
    }

    function handleInput({ player, cmd }) {
      if (stopped) return;

      if (state === 'waiting') {
        if (player === starterSlot && (cmd === '99' || cmd === '5')) {
          startCountdown();
        }
        return;
      }

      if (state !== 'playing') return;

      const p = playerMap[player];
      if (!p) return;

      if (cmd === '2' || cmd === '5') {
        dropBlock(p);
      } else if (cmd === '3') {
        p.moveDir = -1;
      } else if (cmd === '4') {
        p.moveDir = 1;
      } else if (cmd === '0') {
        p.moveDir = 0;
      }
    }

    function buildFinishText() {
      if (numP === 1) {
        const p1 = towerPlayers[0];
        const floors = p1.blocks.length;
        let stars = '⭐';
        if (p1.score >= STAR_3_SCORE || floors >= STAR_3_FLOORS) stars = '⭐⭐⭐';
        else if (p1.score >= STAR_2_SCORE || floors >= STAR_2_FLOORS) stars = '⭐⭐';
        return `Waktu Habis! Skor P${p1.slot}: ${p1.score} • Tinggi: ${floors} Lantai (${stars})`;
      }

      const sorted = towerPlayers.slice().sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        if (b.blocks.length !== a.blocks.length) return b.blocks.length - a.blocks.length;
        return b.perfectCount - a.perfectCount;
      });

      const details = towerPlayers
        .map(p => `P${p.slot} ${p.score} pts (${p.blocks.length} Lt)`)
        .join(', ');

      const top = sorted[0];
      const second = sorted[1];
      if (top.score === second.score && top.blocks.length === second.blocks.length) {
        return `Seri! ${details}`;
      }
      return `${top.color.name} (P${top.slot}) menang! ${details}`;
    }

    function endGame() {
      if (state === 'over' || finished) return;
      state = 'over';
      const resultText = buildFinishText();
      const anyScore = towerPlayers.some(p => p.score > 0);
      playAudio(numP === 1 ? (anyScore ? 'win' : 'lose') : 'win');

      finishTimeoutId = setTimeout(() => {
        if (stopped || finished) return;
        finished = true;
        finish(resultText);
      }, FINISH_DELAY_MS);
    }

    // ═════════════════════════════════════════════════════════════════
    //  UPDATE SIMULASI
    // ═════════════════════════════════════════════════════════════════

    function updatePlayer(p, dt) {
      // Kamera scroll halus
      p.camY += (p.targetCamY - p.camY) * Math.min(1, 5.5 * dt);

      // Shake layar saat roboh
      if (p.shakeTimer > 0) {
        p.shakeTimer = Math.max(0, p.shakeTimer - dt);
      }

      // Goyangan menara berdasarkan akumulasi bias
      const targetWobble = Math.abs(p.tiltDeg) * 0.24;
      p.wobbleAmpDeg += (targetWobble - p.wobbleAmpDeg) * Math.min(1, 6 * dt);
      p.impactWobble = Math.max(0, p.impactWobble - dt * 5.5);
      p.wobblePhase += dt * (2.6 + Math.abs(p.tiltDeg) * 0.08);

      const effTilt = p.tiltDeg + Math.sin(p.wobblePhase) * (p.wobbleAmpDeg + p.impactWobble);
      const maxSwayPx = Math.min(p.laneW * 0.15, 46);
      const normTilt = Math.sin((clamp(effTilt, -MAX_TILT_DEG, MAX_TILT_DEG) * Math.PI) / 180)
        / Math.sin((MAX_TILT_DEG * Math.PI) / 180);
      p.topSwayX = normTilt * maxSwayPx;

      // Animasi squash balok yang baru mendarat
      for (const b of p.blocks) {
        if (b.squash > 0) b.squash = Math.max(0, b.squash - dt);
      }

      // Angin ringan mulai lantai 10
      const workingFloor = p.blocks.length + 1;
      if (workingFloor >= WIND_START_FLOOR) {
        if (!p.windActive) {
          p.windActive = true;
          p.windTimer = 0;
        }
        p.windTimer -= dt;
        if (p.windTimer <= 0) {
          const dir = p.windRng() < 0.5 ? -1 : 1;
          const mag = WIND_MIN_SPEED + p.windRng() * (WIND_MAX_SPEED - WIND_MIN_SPEED);
          p.windTarget = dir * mag;
          p.windTimer = 3.8 + p.windRng() * 2.2;
        }
        p.windVel += (p.windTarget - p.windVel) * Math.min(1, 2.2 * dt);

        // Partikel garis angin visual
        if (Math.random() < dt * 8) {
          p.windParticles.push({
            x: p.windVel >= 0 ? -15 : p.laneW + 15,
            y: 125 + Math.random() * (CANVAS_HEIGHT - 220),
            len: 22 + Math.random() * 26,
            life: 1.1
          });
        }
      } else {
        p.windActive = false;
        p.windTarget = 0;
        p.windVel += (0 - p.windVel) * Math.min(1, 3 * dt);
      }

      for (let i = p.windParticles.length - 1; i >= 0; i--) {
        const wp = p.windParticles[i];
        wp.x += p.windVel * 3.8 * dt;
        wp.life -= dt;
        if (wp.life <= 0 || wp.x < -60 || wp.x > p.laneW + 60) {
          p.windParticles.splice(i, 1);
        }
      }

      // Ayunan crane
      const swingSpeed = Math.min(3.15, 1.95 + p.blocks.length * 0.045);
      p.swingPhase += swingSpeed * dt;
      const cosSign = Math.cos(p.swingPhase) >= 0 ? 1 : -1;
      if (cosSign !== p.prevCosSign) {
        p.prevCosSign = cosSign;
        if (state === 'playing' && numP === 1) {
          playAudio('swing', { pan: p.pan, volume: 0.1 });
        }
      }

      // Cooldown spawn balok berikutnya
      if (!p.activeBlock) {
        p.cooldown -= dt;
        if (p.cooldown <= 0) {
          spawnCraneBlock(p);
        }
      } else if (p.activeBlock.state === 'swinging') {
        const pos = getSwingScreenPos(p);
        p.activeBlock.relX = pos.relX;
        p.activeBlock.angle = pos.angle;
      } else if (p.activeBlock.state === 'falling') {
        const ab = p.activeBlock;
        ab.vy -= GRAVITY * dt;
        ab.worldBottom += ab.vy * dt;

        // Koreksi udara kiri/kanan (3/4) + hembusan angin mulai lantai 10
        const windShift = p.windActive ? p.windVel : 0;
        ab.relX += (p.moveDir * CORRECTION_SPEED + windShift) * dt;

        const maxHalf = p.laneW / 2 - ab.w / 2 - 4;
        ab.relX = clamp(ab.relX, -maxHalf, maxHalf);
        ab.angle += (0 - ab.angle) * Math.min(1, 8 * dt);

        const targetWorldY = p.blocks.length * BLOCK_H;
        if (ab.worldBottom <= targetWorldY) {
          evaluateLanding(p, ab);
        }
      }

      // Update Debris (puing roboh)
      for (let i = p.debris.length - 1; i >= 0; i--) {
        const d = p.debris[i];
        d.vy -= GRAVITY * 0.85 * dt;
        d.relX += d.vx * dt;
        d.worldBottom += d.vy * dt;
        d.angle += d.vAngle * dt;
        d.life -= dt;
        if (d.life <= 0 || (GROUND_SCREEN_Y - (d.worldBottom - p.camY)) > CANVAS_HEIGHT + 120) {
          p.debris.splice(i, 1);
        }
      }

      // Update Partikel
      for (let i = p.particles.length - 1; i >= 0; i--) {
        const pt = p.particles[i];
        pt.vy -= 260 * dt;
        pt.relX += pt.vx * dt;
        pt.worldY += pt.vy * dt;
        pt.life -= dt;
        if (pt.life <= 0) p.particles.splice(i, 1);
      }

      // Update Cincin PAS Emas
      for (let i = p.rings.length - 1; i >= 0; i--) {
        const rg = p.rings[i];
        rg.life -= dt;
        rg.r += ((rg.maxR - rg.r) * Math.min(1, 7 * dt));
        if (rg.life <= 0) p.rings.splice(i, 1);
      }

      // Update Popup Teks
      for (let i = p.popups.length - 1; i >= 0; i--) {
        const pop = p.popups[i];
        pop.worldY += pop.vy * dt;
        pop.life -= dt;
        if (pop.life <= 0) p.popups.splice(i, 1);
      }
    }

    function update(dt) {
      if (state === 'waiting') {
        // Ayunkan crane secara halus di background agar layar siap terasa hidup
        for (const p of towerPlayers) {
          p.swingPhase += 1.6 * dt;
        }
        return;
      }

      if (state === 'countdown') {
        const prevDigit = Math.ceil(countdownTimer);
        countdownTimer -= dt;
        const curDigit = Math.ceil(countdownTimer);
        if (curDigit > 0 && curDigit !== prevDigit) {
          playAudio('click', { pan: 0, volume: 0.35 });
        }
        for (const p of towerPlayers) {
          p.swingPhase += 1.8 * dt;
        }
        if (countdownTimer <= 0) {
          state = 'playing';
          playAudio('start');
        }
        return;
      }

      if (state !== 'playing') return;

      timeLeft = Math.max(0, timeLeft - dt);
      if (timeLeft <= 0) {
        endGame();
        return;
      }

      for (const p of towerPlayers) {
        updatePlayer(p, dt);
      }
    }

    // ═════════════════════════════════════════════════════════════════
    //  RENDER VISUAL (RETRO TOWER & DYNAMIC ALTITUDE BIOMES)
    // ═════════════════════════════════════════════════════════════════

    function drawLaneBackground(p) {
      const camY = p.camY;
      // Zona ketinggian (world px):
      // 0..220   : Rumput (Siang cerah)
      // 220..540 : Kota (Sore biru-keemasan)
      // 540..920 : Awan (Langit tinggi biru tua)
      // 920+     : Bintang (Antariksa malam)
      let topCol, botCol;
      if (camY < 220) {
        const t = camY / 220;
        topCol = lerpColor('#38BDF8', '#2563EB', t);
        botCol = lerpColor('#BAE6FD', '#93C5FD', t);
      } else if (camY < 540) {
        const t = (camY - 220) / 320;
        topCol = lerpColor('#2563EB', '#1E3A8A', t);
        botCol = lerpColor('#93C5FD', '#60A5FA', t);
      } else if (camY < 920) {
        const t = (camY - 540) / 380;
        topCol = lerpColor('#1E3A8A', '#090D16', t);
        botCol = lerpColor('#60A5FA', '#1E1B4B', t);
      } else {
        topCol = '#090D16';
        botCol = '#1E1B4B';
      }

      const skyGrad = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
      skyGrad.addColorStop(0, topCol);
      skyGrad.addColorStop(1, botCol);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(p.laneX, 0, p.laneW, CANVAS_HEIGHT);

      // 1. Lapisan Bintang & Bulan (muncul bertahap > 580 camY)
      if (camY > 560) {
        const starAlpha = clamp((camY - 560) / 300, 0, 1);
        ctx.save();
        const tNow = performance.now() * 0.003;
        for (const st of bgStars) {
          const twinkle = 0.55 + 0.45 * Math.sin(tNow + st.phase);
          ctx.globalAlpha = starAlpha * twinkle;
          ctx.fillStyle = '#FEF08A';
          const sx = p.laneX + st.rx * p.laneW;
          const sy = 105 + st.ry * (CANVAS_HEIGHT - 140);
          ctx.fillRect(sx, sy, st.size, st.size);
        }
        // Bulan sabit retro
        ctx.globalAlpha = starAlpha * 0.85;
        const mx = p.laneX + p.laneW * 0.8;
        const my = 165;
        ctx.fillStyle = '#FDE68A';
        ctx.beginPath();
        ctx.arc(mx, my, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = topCol;
        ctx.beginPath();
        ctx.arc(mx + 7, my - 4, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 2. Lapisan Awan (muncul jelas pada zona langit & awan, camY < 980)
      if (camY < 980) {
        const cloudAlpha = camY < 540 ? 0.55 : clamp(1 - (camY - 540) / 420, 0, 0.75);
        ctx.save();
        ctx.globalAlpha = cloudAlpha;
        ctx.fillStyle = '#FFFFFF';
        const drift = (performance.now() * 0.012) % (p.laneW + 120);
        const clouds = [
          { base: 0.2, worldY: 320, w: 68 },
          { base: 0.75, worldY: 500, w: 84 },
          { base: 0.45, worldY: 720, w: 92 },
          { base: 0.15, worldY: 880, w: 76 }
        ];
        for (const cl of clouds) {
          const cy = GROUND_SCREEN_Y - (cl.worldY - camY * 0.65);
          if (cy < -60 || cy > CANVAS_HEIGHT + 60) continue;
          const cx = p.laneX + ((cl.base * p.laneW + drift) % (p.laneW + 80)) - 40;
          ctx.beginPath();
          ctx.roundRect(cx - cl.w / 2, cy, cl.w, 20, 10);
          ctx.arc(cx - cl.w * 0.18, cy, cl.w * 0.22, 0, Math.PI * 2);
          ctx.arc(cx + cl.w * 0.16, cy - 2, cl.w * 0.26, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 3. Lapisan Kota (Siluet Gedung Retro, terlihat di camY ~ 0..640)
      if (camY < 660) {
        const cityParallaxY = camY * 0.45;
        const cityBaseY = GROUND_SCREEN_Y + cityParallaxY;
        const cityAlpha = camY < 100 ? 0.55 : clamp(1 - (camY - 400) / 260, 0.15, 0.85);
        ctx.save();
        ctx.globalAlpha = cityAlpha;
        const buildings = [
          { rx: 0.04, rw: 0.14, h: 150, col: '#334155' },
          { rx: 0.20, rw: 0.13, h: 210, col: '#1E293B' },
          { rx: 0.36, rw: 0.15, h: 130, col: '#475569' },
          { rx: 0.55, rw: 0.14, h: 230, col: '#1E293B' },
          { rx: 0.72, rw: 0.13, h: 175, col: '#334155' },
          { rx: 0.86, rw: 0.12, h: 140, col: '#475569' }
        ];
        for (const b of buildings) {
          const bx = p.laneX + b.rx * p.laneW;
          const bw = b.rw * p.laneW;
          const by = cityBaseY - b.h;
          if (by > CANVAS_HEIGHT) continue;
          ctx.fillStyle = b.col;
          ctx.fillRect(bx, by, bw, b.h + 40);
          // Jendela kota retro menyala
          ctx.fillStyle = camY > 180 ? '#FDE047' : '#94A3B8';
          const cols = Math.max(2, Math.floor(bw / 14));
          for (let r = 12; r < b.h - 14; r += 18) {
            for (let c = 0; c < cols; c++) {
              if ((c + r) % 3 !== 0) {
                ctx.fillRect(bx + 6 + c * 12, by + r, 5, 7);
              }
            }
          }
        }
        ctx.restore();
      }

      // 4. Lapisan Rumput & Fondasi Dasar (terlihat di bawah saat camY rendah)
      const groundY = GROUND_SCREEN_Y + camY;
      if (groundY < CANVAS_HEIGHT + 80) {
        // Bukit hijau belakang
        ctx.fillStyle = '#15803D';
        ctx.beginPath();
        ctx.ellipse(p.laneX + p.laneW * 0.25, groundY, p.laneW * 0.38, 42, 0, Math.PI, 0);
        ctx.ellipse(p.laneX + p.laneW * 0.78, groundY, p.laneW * 0.35, 34, 0, Math.PI, 0);
        ctx.fill();

        // Rumput cerah & tanah
        ctx.fillStyle = '#22C55E';
        ctx.fillRect(p.laneX, groundY, p.laneW, 16);
        ctx.fillStyle = '#16A34A';
        ctx.fillRect(p.laneX, groundY + 12, p.laneW, 5);
        ctx.fillStyle = '#78350F';
        ctx.fillRect(p.laneX, groundY + 17, p.laneW, CANVAS_HEIGHT - groundY + 80);

        // Pedestal Fondasi Menara
        const fx = p.centerX - FOUNDATION_W / 2;
        ctx.fillStyle = '#475569';
        ctx.fillRect(fx, groundY - 4, FOUNDATION_W, FOUNDATION_H + 14);
        ctx.fillStyle = p.color.hex;
        ctx.fillRect(fx - 4, groundY - 4, FOUNDATION_W + 8, 7);
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2;
        ctx.strokeRect(fx, groundY - 4, FOUNDATION_W, FOUNDATION_H + 14);
      }

      // 5. Efek Garis Angin (mulai Lantai 10)
      if (p.windActive && p.windParticles.length > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.lineWidth = 2;
        for (const wp of p.windParticles) {
          ctx.beginPath();
          ctx.moveTo(p.laneX + wp.x, wp.y);
          ctx.lineTo(p.laneX + wp.x + wp.len, wp.y);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    function drawBlockRect(x, y, w, h, colorObj, isSteel, isPerfect, floorNum, angle = 0) {
      ctx.save();
      ctx.translate(x, y);
      if (angle !== 0) ctx.rotate(angle);

      const hw = w / 2;
      const hh = h / 2;

      if (isSteel) {
        const grad = ctx.createLinearGradient(-hw, -hh, -hw, hh);
        grad.addColorStop(0, '#E2E8F0');
        grad.addColorStop(0.5, '#94A3B8');
        grad.addColorStop(1, '#475569');
        ctx.fillStyle = grad;
        ctx.fillRect(-hw, -hh, w, h);

        // Lis pinggir dan paku keling baja
        ctx.strokeStyle = isPerfect ? '#FACC15' : '#1E293B';
        ctx.lineWidth = isPerfect ? 3 : 2;
        ctx.strokeRect(-hw, -hh, w, h);

        ctx.fillStyle = '#334155';
        const rivetOffsets = [[-hw + 7, -hh + 7], [hw - 7, -hh + 7], [-hw + 7, hh - 7], [hw - 7, hh - 7]];
        for (const [rx, ry] of rivetOffsets) {
          ctx.beginPath();
          ctx.arc(rx, ry, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Garis silang rangka baja
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-hw + 12, -hh + 5);
        ctx.lineTo(hw - 12, hh - 5);
        ctx.moveTo(hw - 12, -hh + 5);
        ctx.lineTo(-hw + 12, hh - 5);
        ctx.stroke();
      } else {
        // Balok bangunan retro berwarna slot pemain
        ctx.fillStyle = colorObj.hex;
        ctx.fillRect(-hw, -hh, w, h);

        // Bevel atas terang & bawah gelap
        ctx.fillStyle = colorObj.light;
        ctx.fillRect(-hw + 2, -hh + 2, w - 4, 5);
        ctx.fillStyle = colorObj.dark;
        ctx.fillRect(-hw + 2, hh - 6, w - 4, 4);

        // Jendela gedung retro
        ctx.fillStyle = isPerfect ? '#FEF08A' : colorObj.trim;
        const winCount = 3;
        const winW = 14;
        const winH = 12;
        const spacing = (w - 22) / winCount;
        for (let i = 0; i < winCount; i++) {
          const wx = -hw + 11 + i * spacing + (spacing - winW) / 2;
          ctx.fillRect(wx, -winH / 2, winW, winH);
        }

        ctx.strokeStyle = isPerfect ? '#FACC15' : '#0F172A';
        ctx.lineWidth = isPerfect ? 2.5 : 2;
        ctx.strokeRect(-hw, -hh, w, h);
      }

      // Label nomor lantai kecil pada kelipatan 5 atau balok aktif
      if (floorNum && floorNum % 5 === 0) {
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(-15, -8, 30, 16);
        ctx.fillStyle = '#FACC15';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`L${floorNum}`, 0, 0);
      }

      ctx.restore();
    }

    function drawPlayerTowerAndCrane(p) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(p.laneX, 0, p.laneW, CANVAS_HEIGHT);
      ctx.clip();

      // Shake ringan saat roboh
      if (p.shakeTimer > 0) {
        const mag = p.shakePower * (p.shakeTimer / 0.35);
        ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag);
      }

      drawLaneBackground(p);

      // 1. Gambar tumpukan menara
      const total = p.blocks.length;
      const effTilt = p.tiltDeg + Math.sin(p.wobblePhase) * (p.wobbleAmpDeg + p.impactWobble);
      const effTiltRad = (clamp(effTilt, -MAX_TILT_DEG, MAX_TILT_DEG) * Math.PI) / 180;

      for (let i = 0; i < total; i++) {
        const b = p.blocks[i];
        const worldBottom = i * BLOCK_H;
        const screenCenterY = GROUND_SCREEN_Y - (worldBottom + BLOCK_H / 2 - p.camY);
        if (screenCenterY < -BLOCK_H || screenCenterY > CANVAS_HEIGHT + BLOCK_H) continue;

        const ratio = (i + 1) / Math.max(1, total);
        const swayX = p.topSwayX * Math.pow(ratio, 1.3);
        const rot = effTiltRad * ratio * 0.55;
        const sq = b.squash > 0 ? Math.sin((b.squash / 0.18) * Math.PI) * 3.5 : 0;

        drawBlockRect(
          p.centerX + b.relX + swayX,
          screenCenterY + sq * 0.5,
          b.w + sq * 1.4,
          b.h - sq,
          p.color,
          b.isSteel,
          b.isPerfect,
          b.floor,
          rot
        );
      }

      // 2. Gambar puing roboh
      for (const d of p.debris) {
        const sy = GROUND_SCREEN_Y - (d.worldBottom + d.h / 2 - p.camY);
        ctx.save();
        ctx.globalAlpha = clamp(d.life / 1.2, 0, 1);
        drawBlockRect(p.centerX + d.relX, sy, d.w, d.h, p.color, d.isSteel, false, null, d.angle);
        ctx.restore();
      }

      // 3. Gambar Rel Gantry & Crane Bandul
      ctx.fillStyle = '#334155';
      ctx.fillRect(p.laneX + 8, CRANE_ANCHOR_Y - 6, p.laneW - 16, 6);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(p.centerX - 18, CRANE_ANCHOR_Y - 8, 36, 10);

      if (p.activeBlock) {
        const ab = p.activeBlock;
        if (ab.state === 'swinging') {
          const pos = getSwingScreenPos(p);
          const bx = p.centerX + pos.relX;
          const by = pos.centerY;

          // Kabel crane
          ctx.strokeStyle = '#E2E8F0';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(p.centerX, CRANE_ANCHOR_Y);
          ctx.lineTo(bx, by - ab.h / 2);
          ctx.stroke();

          // Kait pengait
          ctx.fillStyle = '#F59E0B';
          ctx.beginPath();
          ctx.arc(bx, by - ab.h / 2 - 3, 5, 0, Math.PI * 2);
          ctx.fill();

          drawBlockRect(bx, by, ab.w, ab.h, p.color, ab.isSteel, false, ab.floor, pos.angle);
        } else if (ab.state === 'falling') {
          const bx = p.centerX + ab.relX;
          const by = GROUND_SCREEN_Y - (ab.worldBottom + ab.h / 2 - p.camY);

          // Garis panduan tipis ke bawah
          ctx.save();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
          ctx.setLineDash([5, 5]);
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(bx, by + ab.h / 2);
          ctx.lineTo(bx, GROUND_SCREEN_Y - (p.blocks.length * BLOCK_H - p.camY));
          ctx.stroke();
          ctx.restore();

          // Indikator koreksi udara kiri/kanan (3/4)
          if (p.moveDir !== 0) {
            ctx.fillStyle = '#38BDF8';
            ctx.font = 'bold 16px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const arrowX = p.moveDir < 0 ? bx - ab.w / 2 - 14 : bx + ab.w / 2 + 14;
            ctx.fillText(p.moveDir < 0 ? '◀' : '▶', arrowX, by);
          }

          drawBlockRect(bx, by, ab.w, ab.h, p.color, ab.isSteel, false, ab.floor, ab.angle);
        }
      }

      // 4. Efek Cincin PAS Emas & Partikel
      for (const rg of p.rings) {
        const sy = GROUND_SCREEN_Y - (rg.worldY - p.camY);
        ctx.save();
        ctx.globalAlpha = clamp(rg.life / 0.45, 0, 1);
        ctx.strokeStyle = rg.color;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(p.centerX + rg.relX, sy, rg.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      for (const pt of p.particles) {
        const sy = GROUND_SCREEN_Y - (pt.worldY - p.camY);
        ctx.save();
        ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
        ctx.fillStyle = pt.color;
        ctx.fillRect(p.centerX + pt.relX - pt.size / 2, sy - pt.size / 2, pt.size, pt.size);
        ctx.restore();
      }

      // 5. Teks Skor Melayang
      for (const pop of p.popups) {
        const sy = GROUND_SCREEN_Y - (pop.worldY - p.camY);
        ctx.save();
        ctx.globalAlpha = clamp(pop.life / pop.maxLife, 0, 1);
        ctx.font = numP === 4 ? 'bold 15px sans-serif' : 'bold 18px sans-serif';
        ctx.fillStyle = pop.color;
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 4;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeText(pop.text, p.centerX + pop.relX, sy);
        ctx.fillText(pop.text, p.centerX + pop.relX, sy);
        ctx.restore();
      }

      // 6. Badge Indikator Angin (Lantai 10+)
      if (p.windActive) {
        ctx.save();
        const badgeW = Math.min(138, p.laneW - 24);
        const bx = p.centerX - badgeW / 2;
        const by = 122;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(bx, by, badgeW, 24, 8);
        ctx.fill();
        ctx.stroke();

        const arrow = p.windVel >= 0 ? '→' : '←';
        const windLvl = Math.abs(p.windVel) >= 40 ? '💨💨' : '💨';
        ctx.fillStyle = '#E0F2FE';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${windLvl} ANGIN ${arrow}`, p.centerX, by + 12);
        ctx.restore();
      }

      // 7. HUD Jalur Pemain (Aman di bawah tombol shell y = 54)
      drawLaneHUD(p);

      ctx.restore();
    }

    function drawLaneHUD(p) {
      const padX = numP === 4 ? 10 : 18;
      const hudW = Math.min(360, p.laneW - padX * 2);
      const hudX = p.centerX - hudW / 2;
      const hudY = 54;
      const hudH = 44;

      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = p.color.hex;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(hudX, hudY, hudW, hudH, 10);
      ctx.fill();
      ctx.stroke();

      // Chip slot warna pemain
      ctx.fillStyle = p.color.hex;
      ctx.beginPath();
      ctx.roundRect(hudX + 6, hudY + 6, 30, 32, 6);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`P${p.slot}`, hudX + 21, hudY + 22);

      // Skor & Tinggi Lantai
      ctx.textAlign = 'left';
      ctx.fillStyle = '#FDE047';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(`⭐ ${p.score}`, hudX + 44, hudY + 15);

      ctx.fillStyle = '#E2E8F0';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText(`🏢 ${p.blocks.length} Lt`, hudX + 44, hudY + 32);

      // Meter Stabilitas / Kemiringan (Hijau / Kuning / Merah)
      const meterW = clamp(hudW * 0.36, 68, 128);
      const meterH = 10;
      const meterX = hudX + hudW - meterW - 10;
      const meterY = hudY + 23;

      const effTilt = p.tiltDeg + Math.sin(p.wobblePhase) * (p.wobbleAmpDeg + p.impactWobble);
      const ratio = clamp(Math.abs(effTilt) / MAX_TILT_DEG, 0, 1);

      let meterColor = '#22C55E';
      let meterLabel = 'STABIL';
      if (ratio > 0.75) {
        meterColor = '#EF4444';
        meterLabel = 'BAHAYA!';
      } else if (ratio >= 0.45) {
        meterColor = '#EAB308';
        meterLabel = 'GOYANG';
      }

      ctx.fillStyle = meterColor;
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`${meterLabel} ${Math.round(Math.abs(effTilt))}°`, hudX + hudW - 10, hudY + 13);

      // Track meter + bar
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.beginPath();
      ctx.roundRect(meterX, meterY, meterW, meterH, 5);
      ctx.fill();

      // Zona warna tipis latar belakang
      ctx.fillStyle = 'rgba(34, 197, 94, 0.35)';
      ctx.fillRect(meterX, meterY + 7, meterW * 0.45, 3);
      ctx.fillStyle = 'rgba(234, 179, 8, 0.45)';
      ctx.fillRect(meterX + meterW * 0.45, meterY + 7, meterW * 0.30, 3);
      ctx.fillStyle = 'rgba(239, 68, 68, 0.55)';
      ctx.fillRect(meterX + meterW * 0.75, meterY + 7, meterW * 0.25, 3);

      // Bar isi aktif
      ctx.fillStyle = meterColor;
      ctx.beginPath();
      ctx.roundRect(meterX, meterY, Math.max(4, meterW * ratio), meterH, 5);
      ctx.fill();

      ctx.restore();
    }

    function drawSeparators() {
      if (numP <= 1) return;
      ctx.save();
      for (let i = 1; i < numP; i++) {
        const sx = i * laneW;
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(sx - 2, 0, 4, CANVAS_HEIGHT);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, CANVAS_HEIGHT);
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawGlobalTimer() {
      const timerW = 152;
      const timerH = 36;
      const timerX = (CANVAS_WIDTH - timerW) / 2;
      const timerY = 10;

      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.strokeStyle = timeLeft <= 15 ? '#EF4444' : 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(timerX, timerY, timerW, timerH, 10);
      ctx.fill();
      ctx.stroke();

      const sec = Math.max(0, Math.ceil(timeLeft));
      ctx.fillStyle = timeLeft <= 15 ? '#EF4444' : '#38BDF8';
      ctx.font = 'bold 17px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`⏱️ ${sec}s`, CANVAS_WIDTH / 2, timerY + timerH / 2);
      ctx.restore();
    }

    function drawOverlays() {
      if (state === 'waiting') {
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
        ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

        const bw = 820;
        const bh = 350;
        const bx = (CANVAS_WIDTH - bw) / 2;
        const by = (CANVAS_HEIGHT - bh) / 2;

        ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 22);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 40px sans-serif';
        ctx.fillText('🏗️ Menara Seimbang', CANVAS_WIDTH / 2, by + 56);

        ctx.fillStyle = '#38BDF8';
        ctx.font = 'bold 19px sans-serif';
        ctx.fillText(`Kirim 99# dari micro:bit P${starterSlot} (atau klik layar / Spasi) untuk mulai`, CANVAS_WIDTH / 2, by + 110);

        ctx.fillStyle = '#E2E8F0';
        ctx.font = '15px sans-serif';
        ctx.fillText('micro:bit: 2# / 5# = Jatuhkan Balok  |  3# / 4# = Koreksi Kiri/Kanan  |  0# = Netral', CANVAS_WIDTH / 2, by + 165);

        ctx.fillStyle = '#94A3B8';
        ctx.font = '14px sans-serif';
        ctx.fillText('Keyboard Shell: 1P bebas Panah/WASD • 2P slot 1 Panah & slot 2 WASD (↓/S/Enter/Spasi = Drop, ←/→/A/D = Koreksi)', CANVAS_WIDTH / 2, by + 198);

        ctx.fillStyle = '#FDE047';
        ctx.font = 'bold 14px sans-serif';
        ctx.fillText('✨ PAS (<10px): +50 & Pulihkan Miring  |  🛡️ Baja (Tiap 5 Lt): +100 & Redam Goyang  |  💨 Angin mulai Lantai 10!', CANVAS_WIDTH / 2, by + 252);

        ctx.fillStyle = '#FCA5A5';
        ctx.font = '13px sans-serif';
        ctx.fillText('Overlap <35% atau miring >25° merobohkan 3 lantai teratas (-30 poin), lalu lanjut tanpa game over!', CANVAS_WIDTH / 2, by + 288);
        ctx.restore();
      } else if (state === 'countdown') {
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
        const digit = Math.max(1, Math.ceil(countdownTimer));
        ctx.font = 'bold 130px sans-serif';
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 10;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeText(String(digit), CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
        ctx.fillText(String(digit), CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
        ctx.restore();
      } else if (state === 'over') {
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
        ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
        ctx.font = 'bold 54px sans-serif';
        ctx.fillStyle = '#FDE047';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 6;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeText('WAKTU HABIS!', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
        ctx.fillText('WAKTU HABIS!', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
        ctx.restore();
      }
    }

    function render() {
      ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      for (const p of towerPlayers) {
        drawPlayerTowerAndCrane(p);
      }
      drawSeparators();
      drawGlobalTimer();
      drawOverlays();
    }

    // ═════════════════════════════════════════════════════════════════
    //  GAME LOOP & EVENT LISTENERS
    // ═════════════════════════════════════════════════════════════════

    function loop(ts) {
      if (stopped) return;
      if (lastTime === null) lastTime = ts;
      const dt = Math.min((ts - lastTime) / 1000, MAX_DT);
      lastTime = ts;

      update(dt);
      render();

      rafId = requestAnimationFrame(loop);
    }

    function onCanvasClick() {
      if (stopped) return;
      if (state === 'waiting') startCountdown();
    }

    const offInput = kernel.on('input', handleInput);
    canvas.addEventListener('click', onCanvasClick);
    rafId = requestAnimationFrame(loop);

    return {
      stop() {
        stopped = true;
        if (rafId) cancelAnimationFrame(rafId);
        if (finishTimeoutId !== null) clearTimeout(finishTimeoutId);
        offInput();
        canvas.removeEventListener('click', onCanvasClick);
      }
    };
  }
};
