const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const overlay = document.getElementById("overlay");
const startButton = document.getElementById("startButton");
const coinCountEl = document.getElementById("coinCount");
const coinTotalEl = document.getElementById("coinTotal");
const lifeCountEl = document.getElementById("lifeCount");
const timeCountEl = document.getElementById("timeCount");
const musicButton = document.getElementById("musicButton");

const world = { width: 6400, height: 540 };
const keys = {};
let gameState = "menu";
let lives = 3;
let coins = 0;
let elapsedSeconds = 0;
let cameraX = 0;
let invulnerable = 0;
let lastTime = 0;
let dustParticles = [];
let audioContext;
let musicTimer;
let musicStep = 0;
let musicSongIndex = 0;
let musicEnabled = true;
let nightProgress = 0;
let nightTarget = 0;
let nightTransitioning = false;
let nightTimer;

const songMelody = [
  0, 523.25, 659.25, 783.99, 659.25, 0, 587.33, 659.25, 880, 0, 783.99, 659.25, 587.33, 0, 523.25, 0,
  523.25, 659.25, 783.99, 880, 783.99, 659.25, 587.33, 659.25, 783.99, 659.25, 523.25, 659.25, 587.33, 523.25, 440, 0,
  659.25, 783.99, 880, 1046.5, 880, 783.99, 659.25, 587.33, 659.25, 783.99, 880, 783.99, 659.25, 587.33, 523.25, 0,
  392, 523.25, 659.25, 783.99, 880, 783.99, 659.25, 523.25, 440, 523.25, 659.25, 783.99, 987.77, 880, 783.99, 0,
  523.25, 659.25, 783.99, 880, 1046.5, 880, 783.99, 659.25, 587.33, 659.25, 783.99, 880, 987.77, 880, 783.99, 659.25,
  659.25, 783.99, 880, 783.99, 659.25, 587.33, 523.25, 523.25
];
const songBass = [
  130.81, 130.81, 174.61, 174.61, 196, 196, 174.61, 174.61,
  130.81, 130.81, 174.61, 174.61, 196, 196, 220, 220,
  220, 220, 174.61, 174.61, 196, 196, 130.81, 130.81,
  146.83, 146.83, 196, 196, 220, 220, 174.61, 174.61,
  130.81, 130.81, 174.61, 174.61, 196, 196, 130.81, 130.81,
  130.81, 130.81, 130.81, 130.81
];
const followupMelody = [
  0, 392, 493.88, 587.33, 659.25, 587.33, 493.88, 440, 392, 0, 440, 493.88, 587.33, 493.88, 440, 0,
  783.99, 659.25, 587.33, 493.88, 587.33, 659.25, 493.88, 440, 392, 440, 493.88, 587.33, 659.25, 587.33, 493.88, 0,
  587.33, 659.25, 783.99, 659.25, 587.33, 493.88, 440, 493.88, 587.33, 0, 659.25, 783.99, 880, 783.99, 659.25, 0,
  493.88, 587.33, 659.25, 783.99, 659.25, 587.33, 493.88, 440, 493.88, 587.33, 659.25, 587.33, 493.88, 440, 392, 0,
  783.99, 880, 783.99, 659.25, 587.33, 659.25, 783.99, 587.33, 493.88, 587.33, 659.25, 783.99, 880, 783.99, 659.25, 587.33,
  493.88, 587.33, 659.25, 587.33, 493.88, 440, 392, 392
];
const followupBass = [
  98, 98, 146.83, 146.83, 130.81, 130.81, 146.83, 146.83,
  98, 98, 146.83, 146.83, 164.81, 164.81, 146.83, 146.83,
  130.81, 130.81, 196, 196, 174.61, 174.61, 146.83, 146.83,
  98, 98, 146.83, 146.83, 130.81, 130.81, 98, 98,
  196, 196, 174.61, 174.61, 146.83, 146.83, 130.81, 130.81,
  98, 98, 98, 98
];
const songs = [
  { melody: songMelody, bass: songBass },
  { melody: followupMelody, bass: followupBass }
];

function playTone(frequency, startAt, duration, type, volume) {
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, startAt);
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(volume, startAt + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start(startAt);
  oscillator.stop(startAt + duration + 0.02);
}

function playCoinSound() {
  if (!audioContext) return;
  const time = audioContext.currentTime + 0.01;
  playTone(1046.5, time, 0.09, "triangle", 0.08);
  playTone(1568, time + 0.07, 0.14, "triangle", 0.06);
}

function playMusicStep() {
  if (!audioContext || !musicEnabled) return;
  const song = songs[musicSongIndex];
  if (musicStep >= song.melody.length) {
    musicStep = 0;
    musicSongIndex = Math.min(musicSongIndex + 1, songs.length - 1);
  }
  const currentSong = songs[musicSongIndex];
  const time = audioContext.currentTime + 0.025;
  const note = currentSong.melody[musicStep];
  if (note > 0) playTone(note, time, 0.17, "square", 0.025);
  if (musicStep % 2 === 0) {
    const bass = currentSong.bass[Math.floor(musicStep / 2)];
    playTone(bass, time, 0.31, "triangle", 0.045);
  }
  musicStep++;
}

function startMusic() {
  if (!musicEnabled) return;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) {
    musicEnabled = false;
    musicButton.textContent = "♫ Music unavailable";
    musicButton.setAttribute("aria-pressed", "false");
    return;
  }
  if (!audioContext) audioContext = new AudioContextClass();
  audioContext.resume();
  if (!musicTimer) {
    playMusicStep();
    musicTimer = window.setInterval(playMusicStep, 190);
  }
}

const player = {
  x: 90, y: 426, w: 34, h: 44,
  vx: 0, vy: 0, speed: 290, jump: 780,
  grounded: true, facing: 1, respawnX: 90, respawnY: 426
};

const platforms = [
  { x: 0, y: 470, w: 610, h: 70 },
  { x: 610, y: 470, w: 550, h: 70 },
  { x: 1160, y: 470, w: 430, h: 70 },
  { x: 1690, y: 470, w: 410, h: 70 },
  { x: 2200, y: 470, w: 1000, h: 70 },
  { x: 330, y: 350, w: 160, h: 22 },
  { x: 580, y: 330, w: 130, h: 22 },
  { x: 790, y: 270, w: 150, h: 22 },
  { x: 1040, y: 350, w: 150, h: 22 },
  { x: 1290, y: 290, w: 150, h: 22 },
  { x: 1530, y: 360, w: 150, h: 22 },
  { x: 1810, y: 300, w: 160, h: 22 },
  { x: 2050, y: 350, w: 130, h: 22 },
  { x: 2310, y: 320, w: 150, h: 22 },
  { x: 2570, y: 270, w: 170, h: 22 },
  { x: 2840, y: 360, w: 150, h: 22 },
  { x: 3200, y: 470, w: 360, h: 70 },
  { x: 3650, y: 470, w: 350, h: 70 },
  { x: 4050, y: 470, w: 330, h: 70 },
  { x: 4420, y: 470, w: 380, h: 70 },
  { x: 3290, y: 350, w: 145, h: 22 },
  { x: 3540, y: 285, w: 145, h: 22 },
  { x: 3820, y: 345, w: 150, h: 22 },
  { x: 4100, y: 275, w: 150, h: 22 },
  { x: 4370, y: 340, w: 150, h: 22 },
  { x: 4610, y: 260, w: 150, h: 22 },
  { x: 4800, y: 470, w: 330, h: 70 },
  { x: 5230, y: 470, w: 350, h: 70 },
  { x: 5680, y: 470, w: 370, h: 70 },
  { x: 6100, y: 470, w: 300, h: 70 },
  { x: 4860, y: 330, w: 145, h: 22 },
  { x: 5120, y: 270, w: 145, h: 22 },
  { x: 5410, y: 350, w: 150, h: 22 },
  { x: 5680, y: 280, w: 150, h: 22 },
  { x: 5950, y: 340, w: 140, h: 22 },
  { x: 6200, y: 250, w: 150, h: 22 }
];

const coinSeeds = [
  [380, 305], [430, 305], [630, 285], [815, 225], [870, 225],
  [1080, 305], [1130, 305], [1330, 245], [1380, 245],
  [1570, 315], [1850, 255], [1900, 255], [2080, 305],
  [2340, 275], [2390, 275], [2610, 225], [2660, 225],
  [2870, 315], [2920, 315], [3000, 425],
  [3325, 305], [3375, 305], [3575, 240], [3625, 240],
  [3860, 300], [3910, 300], [4135, 230], [4185, 230],
  [4410, 295], [4460, 295], [4645, 215], [4695, 215],
  [4750, 425],
  [4870, 285], [4915, 285], [5145, 225], [5190, 225],
  [5440, 305], [5490, 305], [5720, 235], [5770, 235],
  [5980, 295], [6030, 295], [6235, 205], [6285, 205],
  [5030, 425], [5350, 425], [5600, 425], [5860, 425], [6150, 425]
];
let stars = coinSeeds.map(([x, y]) => ({ x, y, r: 10, collected: false, spin: Math.random() * 6 }));

const enemies = [
  { x: 950, startX: 950, y: 438, w: 38, h: 32, min: 900, max: 1140, vx: 55, phase: 0 },
  { x: 1330, startX: 1330, y: 258, w: 38, h: 32, min: 1290, max: 1440, vx: -65, phase: 1 },
  { x: 1860, startX: 1860, y: 268, w: 38, h: 32, min: 1810, max: 1970, vx: 70, phase: 2 },
  { x: 2360, startX: 2360, y: 288, w: 38, h: 32, min: 2310, max: 2460, vx: -60, phase: 3 },
  { x: 2780, startX: 2780, y: 438, w: 38, h: 32, min: 2740, max: 3130, vx: 75, phase: 4 },
  { x: 3260, startX: 3260, y: 438, w: 38, h: 32, min: 3210, max: 3520, vx: 65, phase: 5 },
  { x: 3720, startX: 3720, y: 438, w: 38, h: 32, min: 3660, max: 3970, vx: -70, phase: 6 },
  { x: 4150, startX: 4150, y: 243, w: 38, h: 32, min: 4100, max: 4250, vx: 75, phase: 7 },
  { x: 4660, startX: 4660, y: 228, w: 38, h: 32, min: 4610, max: 4760, vx: -65, phase: 8 },
  { x: 4860, startX: 4860, y: 438, w: 38, h: 32, min: 4810, max: 5100, vx: 70, phase: 9 },
  { x: 5170, startX: 5170, y: 238, w: 38, h: 32, min: 5120, max: 5265, vx: -75, phase: 10 },
  { x: 5750, startX: 5750, y: 438, w: 38, h: 32, min: 5690, max: 6020, vx: 65, phase: 11 },
  { x: 6250, startX: 6250, y: 218, w: 38, h: 32, min: 6200, max: 6350, vx: -70, phase: 12 }
];

const flag = { x: 6300, y: 310, w: 18, h: 160 };

function resetPlayer() {
  player.x = player.respawnX;
  player.y = player.respawnY;
  player.vx = 0;
  player.vy = 0;
  invulnerable = 1.2;
}

function resetGame() {
  lives = 3;
  coins = 0;
  elapsedSeconds = 0;
  window.clearInterval(nightTimer);
  nightProgress = 0;
  nightTarget = 0;
  nightTransitioning = false;
  player.respawnX = 90;
  player.respawnY = 426;
  stars = coinSeeds.map(([x, y]) => ({ x, y, r: 10, collected: false, spin: Math.random() * 6 }));
  enemies.forEach(e => { e.x = e.startX; });
  resetPlayer();
  updateHud();
}

function updateHud() {
  coinCountEl.textContent = coins;
  coinTotalEl.textContent = stars.length;
  lifeCountEl.textContent = lives;
  timeCountEl.textContent = formatElapsedTime(elapsedSeconds);
}

function formatElapsedTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const wholeSeconds = Math.floor(seconds % 60);
  const centiseconds = Math.floor((seconds % 1) * 100);
  return `${String(minutes).padStart(2, "0")}:${String(wholeSeconds).padStart(2, "0")}.${String(centiseconds).padStart(2, "0")}`;
}

function showOverlay(eyebrow, title, text, button) {
  document.getElementById("overlayEyebrow").textContent = eyebrow;
  document.getElementById("overlayTitle").textContent = title;
  document.getElementById("overlayText").textContent = text;
  startButton.textContent = button;
  overlay.classList.remove("hidden");
}

function startNightCountdown() {
  window.clearInterval(nightTimer);
  nightProgress = 0;
  nightTarget = 0;
  nightTransitioning = false;
  nightTimer = window.setInterval(() => {
    nightTarget = nightTarget === 1 ? 0 : 1;
    nightTransitioning = true;
  }, 24000);
}

function startGame() {
  if (gameState === "won" || gameState === "lost") resetGame();
  gameState = "playing";
  startNightCountdown();
  startMusic();
  overlay.classList.add("hidden");
  lastTime = performance.now();
  requestAnimationFrame(loop);
}

startButton.addEventListener("click", startGame);

musicButton.addEventListener("click", () => {
  musicEnabled = !musicEnabled;
  musicButton.textContent = musicEnabled ? "♫ Music on" : "♫ Music off";
  musicButton.setAttribute("aria-pressed", String(musicEnabled));
  if (musicEnabled) {
    startMusic();
  } else if (musicTimer) {
    window.clearInterval(musicTimer);
    musicTimer = null;
  }
});

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x &&
    a.y < b.y + b.h && a.y + a.h > b.y;
}

function loseLife() {
  if (invulnerable > 0) return;
  lives--;
  updateHud();
  if (lives <= 0) {
    gameState = "lost";
    showOverlay("Try again", "Out of lives", `Time: ${formatElapsedTime(elapsedSeconds)} | Coins: ${coins} / ${stars.length}`, "Restart");
  } else {
    resetPlayer();
  }
}

function update(dt) {
  if (gameState !== "playing") return;
  elapsedSeconds += dt;
  timeCountEl.textContent = formatElapsedTime(elapsedSeconds);
  if (nightTransitioning) {
    const remaining = nightTarget - nightProgress;
    nightProgress += Math.sign(remaining) * Math.min(Math.abs(remaining), dt / 12);
    if (nightProgress === nightTarget) nightTransitioning = false;
  }
  invulnerable = Math.max(0, invulnerable - dt);

  const left = keys.ArrowLeft || keys.KeyA;
  const right = keys.ArrowRight || keys.KeyD;
  const targetVx = (right ? 1 : 0) - (left ? 1 : 0);
  const acceleration = player.grounded ? 2200 : 1200;
  if (targetVx) {
    player.vx += targetVx * acceleration * dt;
    player.vx = Math.max(-player.speed, Math.min(player.speed, player.vx));
    player.facing = targetVx;
  } else {
    player.vx *= Math.pow(player.grounded ? 0.0008 : 0.08, dt);
  }

  const wantsJump = keys.ArrowUp || keys.KeyW || keys.Space;
  if (wantsJump && player.grounded) {
    player.vy = -player.jump;
    player.grounded = false;
  }

  const previousY = player.y;
  player.vy += 1250 * dt;
  player.vy = Math.min(player.vy, 900);
  player.x += player.vx * dt;
  player.x = Math.max(0, Math.min(world.width - player.w, player.x));

  for (const platform of platforms) {
    if (previousY + player.h <= platform.y || previousY >= platform.y + platform.h) continue;
    if (rectsOverlap(player, platform)) {
      if (player.vx > 0) player.x = platform.x - player.w;
      else if (player.vx < 0) player.x = platform.x + platform.w;
      player.vx = 0;
    }
  }

  player.y += player.vy * dt;
  player.grounded = false;
  for (const platform of platforms) {
    if (rectsOverlap(player, platform)) {
      if (player.vy > 0) {
        player.y = platform.y - player.h;
        player.vy = 0;
        player.grounded = true;
      } else if (player.vy < 0) {
        player.y = platform.y + platform.h;
        player.vy = 0;
      }
    }
  }

  if (player.y > world.height + 100) loseLife();

  for (const enemy of enemies) {
    const horizontalDistance = player.x + player.w / 2 - (enemy.x + enemy.w / 2);
    const verticalDistance = player.y + player.h / 2 - (enemy.y + enemy.h / 2);
    const seesPlayer = Math.abs(horizontalDistance) < 300 &&
      Math.abs(verticalDistance) < 120 &&
      horizontalDistance * Math.sign(enemy.vx) > 0;
    const speedMultiplier = seesPlayer ? 1.55 : 1.2;
    enemy.x += Math.sign(enemy.vx) * Math.min(Math.abs(enemy.vx) * speedMultiplier, 115) * dt;
    if (enemy.x < enemy.min || enemy.x + enemy.w > enemy.max) {
      enemy.vx *= -1;
      enemy.x = Math.max(enemy.min, Math.min(enemy.max - enemy.w, enemy.x));
    }
    if (rectsOverlap(player, enemy)) {
      if (player.vy > 100 && player.y + player.h - enemy.y < 24) {
        enemy.x = -1000;
        player.vy = -430;
        addDust(enemy.x + enemy.w / 2, enemy.y + enemy.h);
      } else {
        loseLife();
      }
    }
  }

  for (const star of stars) {
    star.spin += dt * 3;
    if (!star.collected) {
      const dx = player.x + player.w / 2 - star.x;
      const dy = player.y + player.h / 2 - star.y;
      if (dx * dx + dy * dy < 28 * 28) {
        star.collected = true;
        coins++;
        playCoinSound();
        updateHud();
        addDust(star.x, star.y);
      }
    }
  }

  if (player.x + player.w > flag.x && player.x < flag.x + flag.w &&
      player.y + player.h > flag.y) {
    gameState = "won";
    showOverlay("Course complete", "You made it!", `Time: ${formatElapsedTime(elapsedSeconds)} | Coins: ${coins} / ${stars.length}`, "Play again");
  }

  dustParticles = dustParticles.filter(p => p.life > 0);
  for (const p of dustParticles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 300 * dt;
    p.life -= dt;
  }

  const targetCamera = Math.max(0, Math.min(world.width - canvas.width, player.x - canvas.width * 0.38));
  cameraX += (targetCamera - cameraX) * Math.min(1, dt * 5);
}

function addDust(x, y) {
  for (let i = 0; i < 8; i++) {
    dustParticles.push({
      x, y,
      vx: (Math.random() - 0.5) * 180,
      vy: (Math.random() - 0.7) * 180,
      life: 0.45 + Math.random() * 0.25,
      size: 3 + Math.random() * 4
    });
  }
}

function roundedRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function blendColor(day, night, amount) {
  const dayValue = Number.parseInt(day.slice(1), 16);
  const nightValue = Number.parseInt(night.slice(1), 16);
  const red = Math.round(((dayValue >> 16) & 255) * (1 - amount) + ((nightValue >> 16) & 255) * amount);
  const green = Math.round(((dayValue >> 8) & 255) * (1 - amount) + ((nightValue >> 8) & 255) * amount);
  const blue = Math.round((dayValue & 255) * (1 - amount) + (nightValue & 255) * amount);
  return `rgb(${red}, ${green}, ${blue})`;
}

function drawBackground() {
  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, blendColor("#77b8a6", "#111a37", nightProgress));
  gradient.addColorStop(0.65, blendColor("#a7cfbd", "#263655", nightProgress));
  gradient.addColorStop(1, blendColor("#d5dec1", "#46516a", nightProgress));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (nightProgress > 0) {
    ctx.globalAlpha = nightProgress;
    ctx.fillStyle = "rgba(239, 230, 177, 0.9)";
    ctx.beginPath();
    ctx.arc(canvas.width - 112, 82, 25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(248, 246, 220, 0.8)";
    for (let i = 0; i < 42; i++) {
      const x = (i * 173 + 37) % canvas.width;
      const y = (i * 71 + 19) % 230;
      ctx.fillRect(x, y, i % 4 === 0 ? 2 : 1, i % 4 === 0 ? 2 : 1);
    }
    ctx.globalAlpha = 1;
  }

  ctx.fillStyle = blendColor("#eef6dc", "#c4d1e6", nightProgress);
  ctx.globalAlpha = 0.42 * (1 - nightProgress) + 0.15 * nightProgress;
  for (let i = 0; i < 7; i++) {
    const x = 80 + i * 210 - cameraX * 0.12;
    const y = 95 + (i % 3) * 55;
    ctx.beginPath();
    ctx.arc(x, y, 28, 0, Math.PI * 2);
    ctx.arc(x + 32, y - 8, 38, 0, Math.PI * 2);
    ctx.arc(x + 70, y, 26, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = blendColor("#3a6858", "#080f22", nightProgress);
  ctx.globalAlpha = 0.14 * (1 - nightProgress) + 0.38 * nightProgress;
  ctx.beginPath();
  ctx.moveTo(0, 430);
  for (let x = 0; x <= canvas.width + 100; x += 100) {
    const worldX = x + cameraX * 0.28;
    ctx.lineTo(x, 390 - Math.sin(worldX * 0.006) * 55);
  }
  ctx.lineTo(canvas.width, canvas.height);
  ctx.lineTo(0, canvas.height);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawPlatform(p) {
  const x = p.x - cameraX;
  ctx.fillStyle = blendColor("#31483e", "#1c2940", nightProgress);
  ctx.fillRect(x, p.y, p.w, p.h);
  ctx.fillStyle = blendColor("#75a58b", "#526985", nightProgress);
  ctx.fillRect(x, p.y, p.w, 9);
  ctx.fillStyle = blendColor("#9bc0a5", "#8194a8", nightProgress);
  ctx.fillRect(x, p.y, p.w, 3);

  ctx.fillStyle = "rgba(20, 43, 35, 0.2)";
  for (let sx = x + 14, row = 0; sx < x + p.w - 8; sx += 42, row++) {
    ctx.fillRect(sx + (row % 2) * 12, p.y + 20, 22, 3);
    ctx.fillRect(sx, p.y + 42, 14, 3);
  }
}

function drawStar(star) {
  if (star.collected) return;
  const x = star.x - cameraX;
  const y = star.y + Math.sin(star.spin) * 4;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(star.spin * 0.35);
  ctx.fillStyle = "#f7d978";
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 ? 5 : 12;
    const angle = -Math.PI / 2 + i * Math.PI / 5;
    ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawEnemy(enemy) {
  const x = enemy.x - cameraX;
  if (x < -60 || x > canvas.width + 60) return;
  ctx.fillStyle = "#493f37";
  roundedRect(x, enemy.y, enemy.w, enemy.h, 12);
  ctx.fillStyle = "#e8e1c9";
  ctx.fillRect(x + 8, enemy.y + 9, 7, 7);
  ctx.fillRect(x + 23, enemy.y + 9, 7, 7);
  ctx.fillStyle = "#262925";
  ctx.fillRect(x + 11, enemy.y + 11, 3, 3);
  ctx.fillRect(x + 26, enemy.y + 11, 3, 3);
  ctx.fillStyle = "#252d29";
  ctx.fillRect(x + 7, enemy.y + enemy.h - 5, 8, 5);
  ctx.fillRect(x + 23, enemy.y + enemy.h - 5, 8, 5);
}

function drawPlayer() {
  const x = player.x - cameraX;
  if (invulnerable > 0 && Math.floor(invulnerable * 12) % 2 === 0) return;

  ctx.save();
  if (player.facing < 0) {
    ctx.translate(x + player.w, player.y);
    ctx.scale(-1, 1);
  } else {
    ctx.translate(x, player.y);
  }

  ctx.fillStyle = "#17372f";
  ctx.fillRect(5, 31, 8, 13);
  ctx.fillRect(21, 31, 8, 13);
  ctx.fillStyle = "#dfe9d7";
  ctx.fillRect(7, 40, 9, 4);
  ctx.fillRect(18, 40, 9, 4);

  ctx.fillStyle = "#e8b88f";
  ctx.fillRect(7, 10, 20, 22);
  ctx.fillStyle = "#eff0dc";
  ctx.fillRect(2, 20, 30, 15);
  ctx.fillStyle = "#263d35";
  ctx.fillRect(11, 16, 4, 4);
  ctx.fillRect(21, 16, 4, 4);
  ctx.fillStyle = "#b9cdd0";
  ctx.fillRect(6, 8, 22, 5);
  ctx.fillStyle = "#79b39d";
  ctx.fillRect(3, 11, 28, 4);
  ctx.restore();
}

function drawFlag() {
  const x = flag.x - cameraX;
  ctx.fillStyle = "#e8eee1";
  ctx.fillRect(x, flag.y, 7, flag.h);
  ctx.fillStyle = "#e1c66e";
  ctx.beginPath();
  ctx.moveTo(x + 7, flag.y + 8);
  ctx.lineTo(x + 68, flag.y + 24);
  ctx.lineTo(x + 7, flag.y + 42);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#31483e";
  ctx.beginPath();
  ctx.arc(x + 3.5, flag.y, 7, 0, Math.PI * 2);
  ctx.fill();
}

function draw() {
  drawBackground();
  ctx.save();
  ctx.translate(0, 0);
  platforms.forEach(drawPlatform);
  stars.forEach(drawStar);
  enemies.forEach(drawEnemy);
  drawFlag();
  drawPlayer();

  for (const p of dustParticles) {
    ctx.globalAlpha = Math.max(0, p.life * 2);
    ctx.fillStyle = "#f3edb3";
    ctx.beginPath();
    ctx.arc(p.x - cameraX, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

function loop(time) {
  const dt = Math.min((time - lastTime) / 1000, 0.032);
  lastTime = time;
  update(dt);
  draw();
  if (gameState === "playing") requestAnimationFrame(loop);
  else draw();
}

window.addEventListener("keydown", event => {
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "Space"].includes(event.code)) event.preventDefault();
  if (event.code === "KeyR") {
    resetGame();
    if (gameState === "playing") {
      startNightCountdown();
      overlay.classList.add("hidden");
    } else {
      gameState = "menu";
      startGame();
    }
  }
  keys[event.code] = true;
});

window.addEventListener("keyup", event => {
  keys[event.code] = false;
});

function bindTouch(id, code) {
  const button = document.getElementById(id);
  button.addEventListener("pointerdown", event => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    keys[code] = true;
    button.classList.add("is-pressed");
  });
  const release = () => {
    keys[code] = false;
    button.classList.remove("is-pressed");
  };
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("lostpointercapture", release);
}

bindTouch("leftButton", "ArrowLeft");
bindTouch("rightButton", "ArrowRight");
bindTouch("jumpButton", "ArrowUp");

resetGame();
draw();
