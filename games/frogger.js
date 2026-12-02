// GAME: Katak Menyeberang (Frogger)
// Satu arena bersama dengan lalu lintas, arus sungai, pijakan bergerak, dan kolam tujuan.

'use strict';

const WIDTH = 1280;
const HEIGHT = 720;
const ROWS = 12;
const ROW_H = 60;
const COLS = 20;
const CELL_W = WIDTH / COLS;
const FROG_W = 40;
const FROG_H = 40;
const HOP_TIME = 0.15;
const HOP_COOLDOWN = 0.22;
const COUNTDOWN_SEC = 3;
const GAME_TIME_SEC = 60;
const MAX_LIVES = 3;
const INVULN_SEC = 2;
const FINISH_DELAY_MS = 500;
const MAX_DT = 0.05;
const START_ROW = 11;
const ISLAND_ROW = 6;
const GOAL_ROW = 0;
const RIVER_FIRST_ROW = 1;
const RIVER_LAST_ROW = 5;
const ROAD_FIRST_ROW = 7;
const ROAD_LAST_ROW = 10;
const GOAL_CENTERS = [128, 384, 640, 896, 1152];
const GOAL_CATCH_RADIUS = 48;

const SLOT_COLORS = {
  1: { main: '#EF4444', light: '#FCA5A5', dark: '#991B1B' },
  2: { main: '#3B82F6', light: '#93C5FD', dark: '#1E40AF' },
  3: { main: '#22C55E', light: '#86EFAC', dark: '#166534' },
  4: { main: '#EAB308', light: '#FDE047', dark: '#854D0E' }
};

const ROAD_CONFIG = [
  { row: 7, direction: 1, speed: 105, gap: 120, widths: [92, 116, 92], kind: 'car' },
  { row: 8, direction: -1, speed: 138, gap: 145, widths: [150, 112], kind: 'truck' },
  { row: 9, direction: 1, speed: 176, gap: 130, widths: [82, 98, 82], kind: 'racer' },
  { row: 10, direction: -1, speed: 98, gap: 130, widths: [122, 94, 122], kind: 'car' }
];

const RIVER_CONFIG = [
  { row: 1, direction: 1, speed: 54, gap: 128, widths: [206, 182, 206], type: 'log' },
  { row: 2, direction: -1, speed: 68, gap: 112, widths: [132, 132, 132, 132], type: 'turtle' },
  { row: 3, direction: 1, speed: 82, gap: 118, widths: [226, 190, 226], type: 'log' },
  { row: 4, direction: -1, speed: 58, gap: 100, widths: [144, 144, 144, 144], type: 'turtle' },
  { row: 5, direction: 1, speed: 72, gap: 122, widths: [194, 180, 194], type: 'log' }
];

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function createTrafficLanes() {
  return ROAD_CONFIG.map((config, laneIndex) => ({
    ...config,
    objects: config.widths.map((width, index) => ({
      x: index * (WIDTH / config.widths.length),
      y: config.row * ROW_H + (ROW_H - 42) / 2,
      w: width,
      h: 42,
      color: ['#F97316', '#38BDF8', '#A855F7', '#F43F5E'][((index + laneIndex) % 4)],
      kind: config.kind
    }))
  }));
}

function createRiverLanes() {
  return RIVER_CONFIG.map((config, laneIndex) => ({
    ...config,
    phase: 0,
    objects: config.widths.map((width, index) => ({
      x: index * (WIDTH / config.widths.length),
      y: config.row * ROW_H + 8,
      w: width,
      h: ROW_H - 16,
      type: config.type,
      phase: (index * 1.7 + laneIndex * 1.1) % 6
    }))
  }));
}

function intersects(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

export default {
  id: 'frogger',
  name: 'Katak Menyeberang (Frogger)',
  icon: '🐸',
  tag: 'Retro',
  description: 'Bantu para katak menyeberangi jalan dan sungai menuju kolam teratai dalam waktu maksimal 60 detik.',
  modes: [
    { id: '1p', label: '1 Player', sub: 'Petualangan Solo', players: 1 },
    { id: '2p', label: '2 Player', sub: 'Dua Katak', players: 2 },
    { id: '4p', label: '4 Player', sub: 'Empat Katak', players: 4 }
  ],
  canvas: { width: WIDTH, height: HEIGHT },

  create({ canvas, kernel, players, mode, finish, audio }) {
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const ctx = canvas.getContext('2d');
    const starter = players[0];
    const playerMap = new Map();
    const goals = Array(5).fill(null);
    const trafficLanes = createTrafficLanes();
    const riverLanes = createRiverLanes();
    const speedWaveMax = 5;
    const fly = {
      x: (1 + Math.floor(Math.random() * (COLS - 2))) * CELL_W + CELL_W / 2,
      active: true,
      respawnTimer: 0,
      phase: 0
    };

    let phase = 'waiting';
    let countdown = COUNTDOWN_SEC;
    let timeLeft = GAME_TIME_SEC;
    let elapsed = 0;
    let wave = 0;
    let frameId = 0;
    let lastTimestamp = null;
    let finishTimer = null;
    let stopped = false;
    let finished = false;

    function play(name, options) {
      if (audio && typeof audio.play === 'function') audio.play(name, options);
    }

    function makePlayer(slot, index) {
      const spawnColumn = { 1: 7, 2: 12, 3: 3, 4: 16 }[slot] ?? Math.round((index + 1) * COLS / (players.length + 1) - 0.5);
      const player = {
        slot,
        index,
        color: SLOT_COLORS[slot] || SLOT_COLORS[1],
        x: spawnColumn * CELL_W + (CELL_W - FROG_W) / 2,
        row: START_ROW,
        lives: MAX_LIVES,
        score: 0,
        crossings: 0,
        bestRowThisRun: START_ROW,
        cooldown: 0,
        invulnerable: 0,
        dead: false,
        hop: null
      };
      playerMap.set(slot, player);
      return player;
    }

    const frogs = players.map(makePlayer);

    function speedScale() {
      return Math.min(1.3, 1 + Math.min(0.12, elapsed / 500) + wave * 0.035);
    }

    function startCountdown() {
      if (phase !== 'waiting') return;
      phase = 'countdown';
      countdown = COUNTDOWN_SEC;
      play('click');
    }

    function beginGame() {
      if (phase !== 'countdown') return;
      phase = 'playing';
      timeLeft = GAME_TIME_SEC;
      play('start');
    }

    function spawnXFor(slot) {
      const column = { 1: 7, 2: 12, 3: 3, 4: 16 }[slot] ?? 9;
      return column * CELL_W + (CELL_W - FROG_W) / 2;
    }

    function finishGame() {
      if (phase === 'over' || finished) return;
      phase = 'over';
      play(frogs.some(frog => frog.score > 0) ? 'win' : 'lose');
      finishTimer = setTimeout(() => {
        if (stopped || finished) return;
        finished = true;
        finish(buildResult());
      }, FINISH_DELAY_MS);
    }

    function buildResult() {
      if (frogs.length === 1) {
        const frog = frogs[0];
        let stars = 1;
        if (frog.crossings >= 10 || frog.score >= 1000) stars = 3;
        else if (frog.crossings >= 5 || frog.score >= 400) stars = 2;
        return `Poin ${frog.score} • Penyeberangan ${frog.crossings} • ${'⭐'.repeat(stars)}`;
      }

      const ranked = frogs.slice().sort((a, b) => b.score - a.score || b.crossings - a.crossings);
      const details = ranked.map(frog => `P${frog.slot} ${frog.score} poin (${frog.crossings} kali)`).join(' • ');
      if (ranked.length > 1 && ranked[0].score === ranked[1].score && ranked[0].crossings === ranked[1].crossings) {
        return `Seri! ${details}`;
      }
      return `P${ranked[0].slot} menang! ${details}`;
    }

    function respawn(frog, row) {
      frog.row = row;
      frog.x = row === ISLAND_ROW
        ? clamp(frog.x, 0, WIDTH - FROG_W)
        : spawnXFor(frog.slot);
      frog.hop = null;
      frog.cooldown = 0.45;
      frog.bestRowThisRun = START_ROW;
    }

    function loseLife(frog, reason, returnRow) {
      if (frog.dead) return;
      frog.lives = Math.max(0, frog.lives - 1);
      play(reason === 'water' ? 'splash' : 'hit', { pan: frogs.length > 1 ? (frog.index / (frogs.length - 1)) * 2 - 1 : 0 });
      if (frog.lives === 0) {
        frog.dead = true;
        frog.hop = null;
        if (frogs.every(player => player.dead)) finishGame();
        return;
      }
      respawn(frog, returnRow);
      frog.invulnerable = INVULN_SEC;
    }

    function frogRect(frog) {
      return {
        x: frog.x,
        y: frog.row * ROW_H + (ROW_H - FROG_H) / 2,
        w: FROG_W,
        h: FROG_H
      };
    }

    function findSupport(frog) {
      const lane = riverLanes.find(item => item.row === frog.row);
      if (!lane) return null;
      const centerX = frog.x + FROG_W / 2;
      for (const object of lane.objects) {
        if (object.type === 'turtle' && isTurtleSubmerged(object, lane.phase)) continue;
        if (centerX >= object.x && centerX <= object.x + object.w) return object;
      }
      return null;
    }

    function isTurtleSubmerged(object, lanePhase) {
      const cycle = (lanePhase + object.phase) % 6.4;
      return cycle >= 5.15;
    }

    function findGoal(x) {
      const center = x + FROG_W / 2;
      let bestIndex = -1;
      let bestDistance = Infinity;
      GOAL_CENTERS.forEach((goalX, index) => {
        const distance = Math.abs(center - goalX);
        if (distance < bestDistance) {
          bestDistance = distance;
          bestIndex = index;
        }
      });
      return bestDistance <= GOAL_CATCH_RADIUS ? bestIndex : -1;
    }

    function reachGoal(frog) {
      const goalIndex = findGoal(frog.x);
      if (goalIndex < 0) {
        loseLife(frog, 'water', ISLAND_ROW);
        return;
      }

      frog.score += 100;
      frog.crossings++;
      goals[goalIndex] = goals[goalIndex] || frog.color.main;
      play('goal', { pan: frogs.length > 1 ? (frog.index / (frogs.length - 1)) * 2 - 1 : 0 });

      if (goals.every(Boolean)) {
        goals.fill(null);
        frog.score += 200;
        wave = Math.min(speedWaveMax, wave + 1);
        play('score', { volume: 0.8 });
      }

      respawn(frog, START_ROW);
      frog.invulnerable = 0.6;
    }

    function checkLanding(frog) {
      if (frog.row === GOAL_ROW) {
        reachGoal(frog);
        return;
      }

      if (frog.row >= RIVER_FIRST_ROW && frog.row <= RIVER_LAST_ROW && !findSupport(frog)) {
        loseLife(frog, 'water', ISLAND_ROW);
        return;
      }

      if (frog.row >= ROAD_FIRST_ROW && frog.row <= ROAD_LAST_ROW && frog.invulnerable <= 0) {
        const rect = frogRect(frog);
        const lane = trafficLanes.find(item => item.row === frog.row);
        if (lane && lane.objects.some(vehicle => intersects(rect.x, rect.y, rect.w, rect.h, vehicle.x, vehicle.y, vehicle.w, vehicle.h))) {
          loseLife(frog, 'traffic', START_ROW);
        }
      }
    }

    function startHop(frog, dx, dy) {
      if (phase !== 'playing' || frog.dead || frog.hop || frog.cooldown > 0) return;
      const toRow = clamp(frog.row + dy, 0, ROWS - 1);
      const toX = clamp(frog.x + dx * CELL_W, 0, WIDTH - FROG_W);
      if (toRow === frog.row && toX === frog.x) return;

      frog.hop = { fromX: frog.x, fromRow: frog.row, toX, toRow, elapsed: 0 };
      frog.cooldown = HOP_COOLDOWN;
      play('hop', { pan: frogs.length > 1 ? (frog.index / (frogs.length - 1)) * 2 - 1 : 0, volume: 0.45 });
    }

    function onInput({ player, cmd, source }) {
      if (stopped) return;
      if (phase === 'waiting') {
        if ((player === starter || source === 'keyboard') && (cmd === '99' || cmd === '5')) startCountdown();
        return;
      }
      if (phase !== 'playing') return;

      let controlledSlot = player;
      const twoKeyboardPlayers = players.length === 2 &&
        players[0] === 1 && players[1] === 2 &&
        kernel.slots?.[0]?.type === 'keyboard' &&
        kernel.slots?.[1]?.type === 'keyboard';
      if (source === 'keyboard' && twoKeyboardPlayers) {
        controlledSlot = player === 1 ? 2 : player === 2 ? 1 : player;
      }

      const frog = playerMap.get(controlledSlot);
      if (!frog || frog.dead || cmd === '0') return;
      if (cmd === '1') startHop(frog, 0, -1);
      else if (cmd === '2') startHop(frog, 0, 1);
      else if (cmd === '3') startHop(frog, -1, 0);
      else if (cmd === '4') startHop(frog, 1, 0);
    }

    function updateMovingLanes(dt) {
      const multiplier = speedScale();
      for (const lane of trafficLanes) {
        const delta = lane.direction * lane.speed * multiplier * dt;
        for (const vehicle of lane.objects) {
          vehicle.x += delta;
          if (lane.direction > 0 && vehicle.x > WIDTH + vehicle.w) {
            const leftmost = Math.min(...lane.objects.filter(item => item !== vehicle).map(item => item.x));
            vehicle.x = leftmost - vehicle.w - lane.gap;
          } else if (lane.direction < 0 && vehicle.x + vehicle.w < -vehicle.w) {
            const rightmost = Math.max(...lane.objects.filter(item => item !== vehicle).map(item => item.x + item.w));
            vehicle.x = rightmost + lane.gap;
          }
        }
      }

      for (const lane of riverLanes) {
        lane.phase += dt;
        const delta = lane.direction * lane.speed * multiplier * dt;
        for (const object of lane.objects) {
          object.x += delta;
          if (lane.direction > 0 && object.x > WIDTH + object.w) {
            const leftmost = Math.min(...lane.objects.filter(item => item !== object).map(item => item.x));
            object.x = leftmost - object.w - lane.gap;
          } else if (lane.direction < 0 && object.x + object.w < -object.w) {
            const rightmost = Math.max(...lane.objects.filter(item => item !== object).map(item => item.x + item.w));
            object.x = rightmost + lane.gap;
          }
        }
      }
    }

    function updateFrogs(dt) {
      for (const frog of frogs) {
        if (frog.dead) continue;
        frog.cooldown = Math.max(0, frog.cooldown - dt);
        frog.invulnerable = Math.max(0, frog.invulnerable - dt);

        if (frog.hop) {
          frog.hop.elapsed += dt;
          if (frog.hop.elapsed >= HOP_TIME) {
            const { toX, toRow } = frog.hop;
            frog.x = toX;
            frog.row = toRow;
            frog.hop = null;
            if (frog.row < frog.bestRowThisRun) {
              frog.score += 10;
              frog.bestRowThisRun = frog.row;
            }
            checkLanding(frog);
          }
          continue;
        }

        if (frog.row >= RIVER_FIRST_ROW && frog.row <= RIVER_LAST_ROW) {
          const support = findSupport(frog);
          if (!support) {
            loseLife(frog, 'water', ISLAND_ROW);
            continue;
          }
          const lane = riverLanes.find(item => item.row === frog.row);
          frog.x += lane.direction * lane.speed * speedScale() * dt;
          if (frog.x < 0 || frog.x + FROG_W > WIDTH) {
            loseLife(frog, 'water', ISLAND_ROW);
            continue;
          }
        } else if (frog.row >= ROAD_FIRST_ROW && frog.row <= ROAD_LAST_ROW && frog.invulnerable <= 0) {
          checkLanding(frog);
        }
      }
    }

    function updateFly(dt) {
      fly.phase += dt;
      if (!fly.active) {
        fly.respawnTimer -= dt;
        if (fly.respawnTimer <= 0) {
          fly.x = (1 + Math.floor(Math.random() * (COLS - 2))) * CELL_W + CELL_W / 2;
          fly.active = true;
        }
        return;
      }

      const collector = frogs.find(frog =>
        !frog.dead &&
        frog.row === ISLAND_ROW &&
        Math.abs(frog.x + FROG_W / 2 - fly.x) <= 24
      );
      if (!collector) return;
      collector.score += 50;
      fly.active = false;
      fly.respawnTimer = 6;
      play('score', { pan: frogs.length > 1 ? (collector.index / (frogs.length - 1)) * 2 - 1 : 0 });
    }

    function update(dt) {
      if (phase === 'waiting') return;
      if (phase === 'countdown') {
        countdown -= dt;
        if (countdown <= 0) beginGame();
        return;
      }
      if (phase !== 'playing') return;

      elapsed += dt;
      timeLeft = Math.max(0, GAME_TIME_SEC - elapsed);
      updateMovingLanes(dt);
      updateFrogs(dt);
      updateFly(dt);
      if (timeLeft <= 0) finishGame();
    }

    function drawBackground() {
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      // Tujuan dan sungai.
      ctx.fillStyle = '#0E7490';
      ctx.fillRect(0, 0, WIDTH, ROW_H);
      for (let row = RIVER_FIRST_ROW; row <= RIVER_LAST_ROW; row++) {
        ctx.fillStyle = row % 2 ? '#0E7490' : '#155E75';
        ctx.fillRect(0, row * ROW_H, WIDTH, ROW_H);
        ctx.fillStyle = 'rgba(186, 230, 253, 0.18)';
        const waveOffset = (elapsed * 38 + row * 29) % 170;
        for (let x = -180 + waveOffset; x < WIDTH; x += 170) {
          ctx.fillRect(x, row * ROW_H + 17, 58, 2);
          ctx.fillRect(x + 54, row * ROW_H + 40, 36, 2);
        }
      }

      // Pulau tengah.
      ctx.fillStyle = '#65A30D';
      ctx.fillRect(0, ISLAND_ROW * ROW_H, WIDTH, ROW_H);
      ctx.fillStyle = '#84CC16';
      ctx.fillRect(0, ISLAND_ROW * ROW_H + 5, WIDTH, 6);
      ctx.fillStyle = '#4D7C0F';
      ctx.fillRect(0, ISLAND_ROW * ROW_H + ROW_H - 8, WIDTH, 8);
      for (let x = 28; x < WIDTH; x += 72) {
        ctx.fillStyle = 'rgba(236, 252, 203, 0.5)';
        ctx.beginPath();
        ctx.arc(x + Math.sin(x) * 8, ISLAND_ROW * ROW_H + 33, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Empat jalur jalan.
      for (let row = ROAD_FIRST_ROW; row <= ROAD_LAST_ROW; row++) {
        ctx.fillStyle = row % 2 ? '#334155' : '#293548';
        ctx.fillRect(0, row * ROW_H, WIDTH, ROW_H);
        ctx.fillStyle = 'rgba(248, 250, 252, 0.35)';
        ctx.fillRect(0, row * ROW_H + 3, WIDTH, 2);
        ctx.fillRect(0, row * ROW_H + ROW_H - 5, WIDTH, 2);
        ctx.fillStyle = 'rgba(250, 204, 21, 0.55)';
        for (let x = 16; x < WIDTH; x += 84) {
          ctx.fillRect(x, row * ROW_H + ROW_H / 2 - 1, 40, 2);
        }
      }

      // Trotoar awal.
      ctx.fillStyle = '#78716C';
      ctx.fillRect(0, START_ROW * ROW_H, WIDTH, ROW_H);
      ctx.fillStyle = '#A8A29E';
      for (let x = 0; x < WIDTH; x += 64) {
        ctx.strokeStyle = 'rgba(28, 25, 23, 0.38)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, START_ROW * ROW_H, CELL_W, ROW_H);
      }
    }

    function drawGoals() {
      GOAL_CENTERS.forEach((x, index) => {
        ctx.save();
        ctx.fillStyle = '#15803D';
        ctx.beginPath();
        ctx.ellipse(x, 33, 45, 17, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#4ADE80';
        ctx.beginPath();
        ctx.ellipse(x, 30, 38, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FDE68A';
        ctx.beginPath();
        ctx.arc(x, 30, 6, 0, Math.PI * 2);
        ctx.fill();
        if (goals[index]) {
          ctx.fillStyle = goals[index];
          ctx.beginPath();
          ctx.arc(x, 30, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = 'bold 12px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('✓', x, 34);
        }
        ctx.restore();
      });
    }

    function drawFly() {
      if (!fly.active) return;
      const y = ISLAND_ROW * ROW_H + ROW_H / 2 + Math.sin(fly.phase * 5) * 3;
      ctx.save();
      ctx.shadowColor = '#FDE047';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.ellipse(fly.x - 6, y - 4, 6, 4, -0.5, 0, Math.PI * 2);
      ctx.ellipse(fly.x + 6, y - 4, 6, 4, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.ellipse(fly.x, y, 4, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#14532D';
      ctx.beginPath();
      ctx.arc(fly.x, y - 6, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText('+50', fly.x, y - 12);
      ctx.restore();
    }

    function drawVehicle(vehicle) {
      ctx.save();
      const y = vehicle.y;
      const h = vehicle.h;
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(vehicle.x + 10, y + h - 4, vehicle.w - 20, 7);
      ctx.fillStyle = vehicle.color;
      ctx.beginPath();
      ctx.roundRect(vehicle.x, y + 5, vehicle.w, h - 10, 9);
      ctx.fill();
      if (vehicle.kind === 'truck') {
        ctx.fillStyle = '#CBD5E1';
        ctx.fillRect(vehicle.x + vehicle.w * 0.57, y + 8, vehicle.w * 0.31, h - 16);
        ctx.fillStyle = '#BAE6FD';
        ctx.fillRect(vehicle.x + vehicle.w * 0.1, y + 10, vehicle.w * 0.28, 13);
      } else {
        ctx.fillStyle = '#BAE6FD';
        ctx.fillRect(vehicle.x + vehicle.w * 0.2, y + 9, vehicle.w * 0.58, 13);
      }
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.arc(vehicle.x + vehicle.w * 0.24, y + h - 4, 6, 0, Math.PI * 2);
      ctx.arc(vehicle.x + vehicle.w * 0.76, y + h - 4, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function drawRiverObject(object) {
      ctx.save();
      if (object.type === 'log') {
        ctx.fillStyle = '#713F12';
        ctx.beginPath();
        ctx.roundRect(object.x, object.y + 9, object.w, object.h - 18, 18);
        ctx.fill();
        ctx.fillStyle = '#A16207';
        ctx.fillRect(object.x + 16, object.y + 15, object.w - 32, 5);
        ctx.fillStyle = '#D6A75D';
        for (let x = object.x + 25; x < object.x + object.w - 12; x += 48) {
          ctx.beginPath();
          ctx.ellipse(x, object.y + object.h / 2, 5, 10, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        const submerged = isTurtleSubmerged(object, riverLanes.find(lane => lane.row === Math.floor(object.y / ROW_H))?.phase || 0);
        ctx.globalAlpha = submerged ? 0.32 : 1;
        ctx.fillStyle = '#166534';
        ctx.beginPath();
        ctx.ellipse(object.x + object.w / 2, object.y + object.h / 2 + 5, object.w * 0.47, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        for (let x = object.x + 15; x < object.x + object.w - 8; x += 34) {
          ctx.fillStyle = '#65A30D';
          ctx.beginPath();
          ctx.ellipse(x, object.y + object.h / 2, 13, 15, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#A3E635';
          ctx.beginPath();
          ctx.arc(x - 3, object.y + object.h / 2 - 4, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    function drawFrog(frog, x, row, hopArc = 0) {
      if (frog.dead) return;
      const y = row * ROW_H + (ROW_H - FROG_H) / 2 - hopArc;
      if (frog.invulnerable > 0 && Math.floor(frog.invulnerable * 8) % 2 === 0) return;
      ctx.save();
      ctx.fillStyle = frog.color.main;
      ctx.beginPath();
      ctx.ellipse(x + FROG_W / 2, y + FROG_H * 0.58, FROG_W * 0.43, FROG_H * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x + FROG_W * 0.28, y + FROG_H * 0.24, 8, 0, Math.PI * 2);
      ctx.arc(x + FROG_W * 0.72, y + FROG_H * 0.24, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(x + FROG_W * 0.3, y + FROG_H * 0.22, 4.5, 0, Math.PI * 2);
      ctx.arc(x + FROG_W * 0.7, y + FROG_H * 0.22, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.arc(x + FROG_W * 0.31, y + FROG_H * 0.22, 2, 0, Math.PI * 2);
      ctx.arc(x + FROG_W * 0.71, y + FROG_H * 0.22, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = frog.color.dark;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x + FROG_W / 2, y + FROG_H * 0.56, 8, 0.15, Math.PI - 0.15);
      ctx.stroke();
      ctx.restore();
    }

    function drawHud() {
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.fillRect(0, 40, WIDTH, 20);
      frogs.forEach(frog => {
        const left = 90 + frog.index * (frogs.length === 4 ? 250 : 560);
        ctx.font = frogs.length === 4 ? 'bold 12px sans-serif' : 'bold 14px sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = frog.dead ? '#94A3B8' : frog.color.light;
        ctx.fillText(`P${frog.slot}  ${frog.score} pts  ${'♥'.repeat(frog.lives)}${'♡'.repeat(MAX_LIVES - frog.lives)}`, left, 50);
      });
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.fillRect(WIDTH / 2 - 48, 0, 96, 28);
      ctx.fillStyle = '#FDE68A';
      ctx.textAlign = 'center';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(`⏱ ${Math.ceil(timeLeft)}s`, WIDTH / 2, 14);
      ctx.restore();
    }

    function drawOverlays() {
      if (phase === 'waiting') {
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
        ctx.fillRect(245, 220, 790, 282);
        ctx.strokeStyle = '#4ADE80';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(245, 220, 790, 282, 20);
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#F0FDF4';
        ctx.font = 'bold 42px sans-serif';
        ctx.fillText('🐸 Katak Menyeberang!', WIDTH / 2, 275);
        ctx.fillStyle = '#FDE68A';
        ctx.font = 'bold 20px sans-serif';
        ctx.fillText(`P1 kirim 99# (atau tekan 5 / klik) untuk mulai`, WIDTH / 2, 327);
        ctx.fillStyle = '#E2E8F0';
        ctx.font = '17px sans-serif';
        ctx.fillText('1–4: lompat atas, bawah, kiri, kanan • 0: netral', WIDTH / 2, 370);
        ctx.fillText('Hindari mobil, tumpangi kayu/kura-kura, lalu capai kolam teratai!', WIDTH / 2, 402);
        ctx.fillStyle = '#86EFAC';
        ctx.font = 'bold 16px sans-serif';
        ctx.fillText('3 nyawa • 60 detik • setiap langkah maju +10 • teratai +100', WIDTH / 2, 445);
        ctx.fillStyle = '#CBD5E1';
        ctx.font = '14px sans-serif';
        ctx.fillText('P1: WASD  |  P2: tombol panah  |  P3–P4: micro:bit', WIDTH / 2, 475);
        ctx.restore();
      } else if (phase === 'countdown') {
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#14532D';
        ctx.lineWidth = 8;
        ctx.font = 'bold 132px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const digit = Math.max(1, Math.ceil(countdown));
        ctx.strokeText(String(digit), WIDTH / 2, HEIGHT / 2);
        ctx.fillText(String(digit), WIDTH / 2, HEIGHT / 2);
        ctx.restore();
      } else if (phase === 'over') {
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.52)';
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
        ctx.fillStyle = '#FDE68A';
        ctx.font = 'bold 48px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(timeLeft <= 0 ? 'WAKTU HABIS!' : 'PETUALANGAN SELESAI!', WIDTH / 2, HEIGHT / 2);
        ctx.restore();
      }
    }

    function render() {
      drawBackground();
      drawGoals();
      drawFly();
      for (const lane of riverLanes) for (const object of lane.objects) drawRiverObject(object);
      for (const lane of trafficLanes) for (const vehicle of lane.objects) drawVehicle(vehicle);
      drawHud();

      for (const frog of frogs) {
        if (frog.hop) {
          const t = clamp(frog.hop.elapsed / HOP_TIME, 0, 1);
          const x = frog.hop.fromX + (frog.hop.toX - frog.hop.fromX) * t;
          const row = frog.hop.fromRow + (frog.hop.toRow - frog.hop.fromRow) * t;
          drawFrog(frog, x, row, Math.sin(Math.PI * t) * 17);
        } else {
          drawFrog(frog, frog.x, frog.row);
        }
      }
      drawOverlays();
    }

    function loop(timestamp) {
      if (stopped) return;
      if (lastTimestamp === null) lastTimestamp = timestamp;
      const dt = Math.min((timestamp - lastTimestamp) / 1000, MAX_DT);
      lastTimestamp = timestamp;
      update(dt);
      render();
      frameId = requestAnimationFrame(loop);
    }

    function onCanvasClick() {
      if (phase === 'waiting') startCountdown();
    }

    const offInput = kernel.on('input', onInput);
    canvas.addEventListener('click', onCanvasClick);
    frameId = requestAnimationFrame(loop);

    return {
      stop() {
        stopped = true;
        if (frameId) cancelAnimationFrame(frameId);
        if (finishTimer !== null) clearTimeout(finishTimer);
        offInput();
        canvas.removeEventListener('click', onCanvasClick);
      }
    };
  }
};
