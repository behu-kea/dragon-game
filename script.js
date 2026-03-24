const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const assetStatus = document.getElementById("assetStatus");
const startButton = document.getElementById("startButton");
const fullscreenButton = document.getElementById("fullscreenButton");
const overlayFullscreenButton = document.getElementById(
  "overlayFullscreenButton",
);
const startOverlay = document.getElementById("startOverlay");
const dragonHealthEl = document.getElementById("dragonHealth");
const levelValueEl = document.getElementById("levelValue");
const castleHealthEl = document.getElementById("castleHealth");
const catapultHealthEl = document.getElementById("catapultHealth");
const enemyDragonHealthEl = document.getElementById("enemyDragonHealth");
const gameMessageEl = document.getElementById("gameMessage");

const ASSET_PATH = encodeURI("./ChatGPT Image 15. mar. 2026, 08.38.50.png");

const WORLD = {
  width: canvas.width,
  height: canvas.height,
  floorY: 565,
};

const REFERENCE_SIZE = {
  width: 1152,
  height: 768,
};

const SPRITE_RECTS = {
  castle: { x: 180, y: 225, width: 355, height: 335 },
  dragon: { x: 580, y: 160, width: 220, height: 155 },
  catapult: { x: 790, y: 380, width: 175, height: 160 },
};

const LEVELS = [
  {
    name: "Første belejring",
    castles: [{ x: 90, y: 245, width: 350, height: 320, health: 12 }],
    catapults: [
      {
        x: 940,
        y: 438,
        width: 150,
        height: 125,
        health: 8,
        fireInterval: 1.7,
      },
    ],
    enemyDragons: [],
  },
  {
    name: "Dobbelt mur",
    castles: [
      { x: 55, y: 272, width: 250, height: 255, health: 8 },
      { x: 285, y: 220, width: 310, height: 310, health: 10 },
    ],
    catapults: [
      {
        x: 910,
        y: 445,
        width: 145,
        height: 120,
        health: 7,
        fireInterval: 1.55,
      },
    ],
    enemyDragons: [],
  },
  {
    name: "Katapultregn",
    castles: [{ x: 120, y: 245, width: 320, height: 320, health: 11 }],
    catapults: [
      {
        x: 860,
        y: 448,
        width: 140,
        height: 118,
        health: 7,
        fireInterval: 1.45,
      },
      {
        x: 1020,
        y: 452,
        width: 132,
        height: 112,
        health: 6,
        fireInterval: 1.9,
      },
    ],
    enemyDragons: [],
  },
  {
    name: "Drage mod drage",
    castles: [{ x: 95, y: 250, width: 320, height: 315, health: 11 }],
    catapults: [
      {
        x: 960,
        y: 445,
        width: 145,
        height: 120,
        health: 7,
        fireInterval: 1.5,
      },
    ],
    enemyDragons: [
      {
        x: 845,
        y: 132,
        width: 145,
        height: 95,
        health: 5,
        fireInterval: 1.25,
        travel: 150,
      },
    ],
  },
];

const input = {
  up: false,
  down: false,
  left: false,
  right: false,
  aimUp: false,
  aimDown: false,
  aimLeft: false,
  aimRight: false,
  fire: false,
  mouseX: WORLD.width * 0.7,
  mouseY: WORLD.height * 0.28,
  aimAngle: Math.PI,
};

const sprites = {
  ready: false,
  source: null,
  dragon: null,
  castle: null,
  catapult: null,
};

const state = {
  running: false,
  gameOver: false,
  levelWon: false,
  campaignWon: false,
  levelIndex: 0,
  dragon: null,
  castles: [],
  catapults: [],
  enemyDragons: [],
  playerShots: [],
  enemyShots: [],
  particles: [],
  lastTime: 0,
};

function getFullscreenElement() {
  return document.fullscreenElement;
}

function updateFullscreenButtons() {
  const isFullscreen = Boolean(getFullscreenElement());
  const label = isFullscreen ? "Exit fullscreen" : "Fullscreen";
  fullscreenButton.textContent = label;
  overlayFullscreenButton.textContent = label;
}

async function toggleFullscreen() {
  const target = document.documentElement;

  try {
    if (getFullscreenElement()) {
      await document.exitFullscreen();
    } else {
      await target.requestFullscreen();
    }
  } catch {
    setMessage("Fullscreen er ikke tilgængelig i denne browser.");
  } finally {
    updateFullscreenButtons();
  }
}

function setMessage(text) {
  gameMessageEl.textContent = text;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function normalize(x, y) {
  const length = Math.hypot(x, y) || 1;
  return { x: x / length, y: y / length };
}

function countAlive(units) {
  return units.reduce((total, unit) => total + Number(unit.alive), 0);
}

function syncHud() {
  dragonHealthEl.textContent = state.dragon.health;
  levelValueEl.textContent = state.levelIndex + 1;
  castleHealthEl.textContent = countAlive(state.castles);
  catapultHealthEl.textContent = countAlive(state.catapults);
  enemyDragonHealthEl.textContent = countAlive(state.enemyDragons);
}

function createPlayerDragon() {
  return {
    x: 860,
    y: 190,
    width: 170,
    height: 110,
    speed: 320,
    health: 5,
    maxHealth: 5,
    fireCooldown: 0,
    invulnerableTimer: 0,
  };
}

function createCastle(config, index) {
  return {
    id: `castle-${index}`,
    type: "castle",
    x: config.x,
    y: config.y,
    width: config.width,
    height: config.height,
    health: config.health,
    maxHealth: config.health,
    alive: true,
    fireTimer: 0.8 + index * 0.5,
    fireInterval: config.fireInterval ?? 1.9,
  };
}

function createCatapult(config, index) {
  return {
    id: `catapult-${index}`,
    type: "catapult",
    x: config.x,
    y: config.y,
    width: config.width,
    height: config.height,
    health: config.health,
    maxHealth: config.health,
    alive: true,
    fireTimer: 1 + index * 0.35,
    fireInterval: config.fireInterval ?? 1.7,
  };
}

function createEnemyDragon(config, index) {
  return {
    id: `enemy-dragon-${index}`,
    type: "enemyDragon",
    baseX: config.x,
    baseY: config.y,
    x: config.x,
    y: config.y,
    width: config.width,
    height: config.height,
    health: config.health,
    maxHealth: config.health,
    alive: true,
    fireTimer: 0.6 + index * 0.5,
    fireInterval: config.fireInterval ?? 1.3,
    travel: config.travel ?? 120,
    phase: index * 1.7,
  };
}

function updateAimFromAngle() {
  const dragon = state.dragon;
  if (!dragon) {
    return;
  }

  const distanceFromDragon = 190;
  const centerX = dragon.x + dragon.width * 0.42;
  const centerY = dragon.y + dragon.height * 0.48;
  input.mouseX = centerX + Math.cos(input.aimAngle) * distanceFromDragon;
  input.mouseY = centerY + Math.sin(input.aimAngle) * distanceFromDragon;
}

function updateAimAngleFromTarget(targetX, targetY) {
  const dragon = state.dragon;
  if (!dragon) {
    return;
  }

  const centerX = dragon.x + dragon.width * 0.42;
  const centerY = dragon.y + dragon.height * 0.48;
  input.aimAngle = Math.atan2(targetY - centerY, targetX - centerX);
}

function aabbIntersects(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function makeSpriteCanvas(image, rect) {
  const scaleX = image.width / REFERENCE_SIZE.width;
  const scaleY = image.height / REFERENCE_SIZE.height;
  const sourceX = Math.round(rect.x * scaleX);
  const sourceY = Math.round(rect.y * scaleY);
  const sourceWidth = Math.round(rect.width * scaleX);
  const sourceHeight = Math.round(rect.height * scaleY);

  const sourceCanvas = document.createElement("canvas");
  sourceCanvas.width = sourceWidth;
  sourceCanvas.height = sourceHeight;
  const sourceCtx = sourceCanvas.getContext("2d", { willReadFrequently: true });
  sourceCtx.drawImage(
    image,
    sourceX,
    sourceY,
    sourceWidth,
    sourceHeight,
    0,
    0,
    sourceWidth,
    sourceHeight,
  );

  const imageData = sourceCtx.getImageData(0, 0, sourceWidth, sourceHeight);
  const { data } = imageData;

  let minX = sourceWidth;
  let minY = sourceHeight;
  let maxX = 0;
  let maxY = 0;

  for (let index = 0; index < data.length; index += 4) {
    const r = data[index];
    const g = data[index + 1];
    const b = data[index + 2];
    const alphaIndex = index + 3;
    const brightness = (r + g + b) / 3;
    const spread = Math.max(r, g, b) - Math.min(r, g, b);
    const pixel = index / 4;
    const x = pixel % sourceWidth;
    const y = Math.floor(pixel / sourceWidth);

    if (brightness > 239 && spread < 18) {
      data[alphaIndex] = 0;
      continue;
    }

    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }

  sourceCtx.putImageData(imageData, 0, 0);

  if (maxX <= minX || maxY <= minY) {
    return sourceCanvas;
  }

  const padding = 8;
  minX = clamp(minX - padding, 0, sourceWidth);
  minY = clamp(minY - padding, 0, sourceHeight);
  maxX = clamp(maxX + padding, 0, sourceWidth);
  maxY = clamp(maxY + padding, 0, sourceHeight);

  const trimmedCanvas = document.createElement("canvas");
  trimmedCanvas.width = Math.max(1, maxX - minX);
  trimmedCanvas.height = Math.max(1, maxY - minY);
  const trimmedCtx = trimmedCanvas.getContext("2d");
  trimmedCtx.drawImage(
    sourceCanvas,
    minX,
    minY,
    trimmedCanvas.width,
    trimmedCanvas.height,
    0,
    0,
    trimmedCanvas.width,
    trimmedCanvas.height,
  );

  return trimmedCanvas;
}

function applyImage(image) {
  sprites.source = image;
  sprites.dragon = makeSpriteCanvas(image, SPRITE_RECTS.dragon);
  sprites.castle = makeSpriteCanvas(image, SPRITE_RECTS.castle);
  sprites.catapult = makeSpriteCanvas(image, SPRITE_RECTS.catapult);
  sprites.ready = true;
  assetStatus.textContent =
    "Billedet er indlæst. Sprites er klippet ud og klar.";
  assetStatus.style.color = "var(--success)";
  setMessage(`Tryk Start for level ${state.levelIndex + 1}`);
}

function loadLevel(levelIndex) {
  const level = LEVELS[levelIndex];
  state.levelIndex = levelIndex;
  state.running = false;
  state.gameOver = false;
  state.levelWon = false;
  state.playerShots = [];
  state.enemyShots = [];
  state.particles = [];
  state.lastTime = 0;
  state.dragon = createPlayerDragon();
  state.castles = level.castles.map((config, index) =>
    createCastle(config, index),
  );
  state.catapults = level.catapults.map((config, index) =>
    createCatapult(config, index),
  );
  state.enemyDragons = level.enemyDragons.map((config, index) =>
    createEnemyDragon(config, index),
  );
  syncHud();
  updateAimFromAngle();
  setMessage(sprites.ready ? level.name : "Indlæser billede");
}

function spawnPlayerShot() {
  const dragon = state.dragon;
  const originX = dragon.x + dragon.width * 0.18;
  const originY = dragon.y + dragon.height * 0.48;
  const direction = normalize(input.mouseX - originX, input.mouseY - originY);

  state.playerShots.push({
    owner: "player",
    x: originX,
    y: originY,
    radius: 9,
    vx: direction.x * 520,
    vy: direction.y * 520,
    life: 1.3,
  });
}

function spawnCastleShot(castle) {
  const dragonCenterX = state.dragon.x + state.dragon.width * 0.5;
  const dragonCenterY = state.dragon.y + state.dragon.height * 0.48;
  const originX = castle.x + castle.width - 26;
  const originY = castle.y + castle.height * 0.3;
  const direction = normalize(dragonCenterX - originX, dragonCenterY - originY);

  state.enemyShots.push({
    owner: "castle",
    x: originX,
    y: originY,
    radius: 8,
    vx: direction.x * 360,
    vy: direction.y * 360,
    gravity: 0,
    life: 2.2,
    color: "#ffdd8d",
  });
}

function spawnCatapultShot(catapult) {
  const dragonCenterX = state.dragon.x + state.dragon.width * 0.5;
  const dragonCenterY = state.dragon.y + state.dragon.height * 0.5;
  const originX = catapult.x + 12;
  const originY = catapult.y + 16;
  const direction = normalize(
    dragonCenterX - originX,
    dragonCenterY - originY - 50,
  );

  state.enemyShots.push({
    owner: "catapult",
    x: originX,
    y: originY,
    radius: 12,
    vx: direction.x * 260,
    vy: direction.y * 260 - 80,
    gravity: 210,
    life: 4,
    color: "#574133",
  });
}

function spawnEnemyDragonShot(enemyDragon) {
  const dragonCenterX = state.dragon.x + state.dragon.width * 0.5;
  const dragonCenterY = state.dragon.y + state.dragon.height * 0.5;
  const originX = enemyDragon.x + 10;
  const originY = enemyDragon.y + enemyDragon.height * 0.46;
  const direction = normalize(dragonCenterX - originX, dragonCenterY - originY);

  state.enemyShots.push({
    owner: "enemyDragon",
    x: originX,
    y: originY,
    radius: 10,
    vx: direction.x * 380,
    vy: direction.y * 380,
    gravity: 0,
    life: 2.3,
    color: "#ff8c52",
  });
}

function burst(x, y, color, count) {
  for (let index = 0; index < count; index += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 60 + Math.random() * 160;
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.6 + Math.random() * 0.4,
      color,
      radius: 2 + Math.random() * 5,
    });
  }
}

function damageDragon() {
  if (
    state.dragon.invulnerableTimer > 0 ||
    state.gameOver ||
    state.levelWon ||
    state.campaignWon
  ) {
    return;
  }

  state.dragon.health -= 1;
  state.dragon.invulnerableTimer = 1.1;
  syncHud();
  burst(state.dragon.x + 40, state.dragon.y + 45, "#ffe483", 18);

  if (state.dragon.health <= 0) {
    state.gameOver = true;
    state.running = false;
    startButton.textContent = `Prøv level ${state.levelIndex + 1} igen`;
    setMessage("Dragen faldt. Start level igen.");
    startOverlay.classList.remove("hidden");
  }
}

function checkLevelCompletion() {
  const enemiesLeft =
    countAlive(state.castles) +
    countAlive(state.catapults) +
    countAlive(state.enemyDragons);

  if (enemiesLeft > 0) {
    return;
  }

  state.running = false;
  state.levelWon = true;
  startOverlay.classList.remove("hidden");

  if (state.levelIndex < LEVELS.length - 1) {
    state.levelIndex += 1;
    startButton.textContent = `Start level ${state.levelIndex + 1}`;
    setMessage("Level klaret. Næste bølge venter.");
    syncHud();
    return;
  }

  state.campaignWon = true;
  startButton.textContent = "Spil kampagnen igen";
  setMessage("Alle levels er klaret.");
}

function hitTarget(target, amount) {
  target.health -= amount;
  burst(
    target.x + target.width * 0.5,
    target.y + target.height * 0.4,
    "#ff8a3d",
    16,
  );

  if (target.health <= 0) {
    target.alive = false;
    burst(
      target.x + target.width * 0.5,
      target.y + target.height * 0.5,
      "#ffd089",
      28,
    );
  }

  syncHud();
  checkLevelCompletion();
}

function getEnemyUnits() {
  return [...state.castles, ...state.catapults, ...state.enemyDragons].filter(
    (unit) => unit.alive,
  );
}

function update(deltaTime) {
  if (!state.running || state.gameOver || state.levelWon || state.campaignWon) {
    return;
  }

  const dragon = state.dragon;
  const moveX = Number(input.right) - Number(input.left);
  const moveY = Number(input.down) - Number(input.up);
  const movement = normalize(moveX, moveY);
  const aimX = Number(input.aimRight) - Number(input.aimLeft);
  const aimY = Number(input.aimDown) - Number(input.aimUp);

  if (moveX || moveY) {
    dragon.x += movement.x * dragon.speed * deltaTime;
    dragon.y += movement.y * dragon.speed * deltaTime;
  }

  dragon.x = clamp(dragon.x, 250, WORLD.width - dragon.width - 30);
  dragon.y = clamp(dragon.y, 40, WORLD.floorY - dragon.height - 80);
  dragon.fireCooldown = Math.max(0, dragon.fireCooldown - deltaTime);
  dragon.invulnerableTimer = Math.max(0, dragon.invulnerableTimer - deltaTime);

  if (aimX || aimY) {
    input.aimAngle = Math.atan2(aimY, aimX);
    updateAimFromAngle();
  } else {
    updateAimAngleFromTarget(input.mouseX, input.mouseY);
  }

  if (input.fire && dragon.fireCooldown === 0) {
    spawnPlayerShot();
    dragon.fireCooldown = 0.18;
  }

  state.castles.forEach((castle) => {
    if (!castle.alive) {
      return;
    }
    castle.fireTimer -= deltaTime;
    if (castle.fireTimer <= 0) {
      spawnCastleShot(castle);
      castle.fireTimer = castle.fireInterval;
    }
  });

  state.catapults.forEach((catapult) => {
    if (!catapult.alive) {
      return;
    }
    catapult.fireTimer -= deltaTime;
    if (catapult.fireTimer <= 0) {
      spawnCatapultShot(catapult);
      catapult.fireTimer = catapult.fireInterval;
    }
  });

  state.enemyDragons.forEach((enemyDragon) => {
    if (!enemyDragon.alive) {
      return;
    }
    enemyDragon.phase += deltaTime;
    enemyDragon.x =
      enemyDragon.baseX +
      Math.cos(enemyDragon.phase * 1.25) * enemyDragon.travel;
    enemyDragon.y = enemyDragon.baseY + Math.sin(enemyDragon.phase * 1.8) * 42;
    enemyDragon.fireTimer -= deltaTime;
    if (enemyDragon.fireTimer <= 0) {
      spawnEnemyDragonShot(enemyDragon);
      enemyDragon.fireTimer = enemyDragon.fireInterval;
    }
  });

  state.playerShots = state.playerShots.filter((shot) => {
    shot.x += shot.vx * deltaTime;
    shot.y += shot.vy * deltaTime;
    shot.life -= deltaTime;

    if (
      shot.life <= 0 ||
      shot.x < -40 ||
      shot.x > WORLD.width + 40 ||
      shot.y < -40 ||
      shot.y > WORLD.height + 40
    ) {
      return false;
    }

    const shotBounds = {
      x: shot.x - shot.radius,
      y: shot.y - shot.radius,
      width: shot.radius * 2,
      height: shot.radius * 2,
    };

    for (const enemy of getEnemyUnits()) {
      if (aabbIntersects(shotBounds, enemy)) {
        hitTarget(enemy, 1);
        return false;
      }
    }

    return true;
  });

  state.enemyShots = state.enemyShots.filter((shot) => {
    shot.life -= deltaTime;
    shot.vy += shot.gravity * deltaTime;
    shot.x += shot.vx * deltaTime;
    shot.y += shot.vy * deltaTime;

    const shotBounds = {
      x: shot.x - shot.radius,
      y: shot.y - shot.radius,
      width: shot.radius * 2,
      height: shot.radius * 2,
    };

    if (aabbIntersects(shotBounds, state.dragon)) {
      damageDragon();
      return false;
    }

    if (
      shot.life <= 0 ||
      shot.y > WORLD.floorY + 26 ||
      shot.y < -40 ||
      shot.x < -30 ||
      shot.x > WORLD.width + 30
    ) {
      burst(shot.x, Math.min(shot.y, WORLD.floorY), "#574133", 6);
      return false;
    }

    return true;
  });

  state.particles = state.particles.filter((particle) => {
    particle.x += particle.vx * deltaTime;
    particle.y += particle.vy * deltaTime;
    particle.life -= deltaTime;
    particle.vy += 180 * deltaTime;
    return particle.life > 0;
  });
}

function drawBackground() {
  const sky = ctx.createLinearGradient(0, 0, 0, WORLD.height);
  sky.addColorStop(0, "#8fd3ff");
  sky.addColorStop(0.55, "#d8f4ff");
  sky.addColorStop(0.551, "#d9d0aa");
  sky.addColorStop(1, "#ab7c3a");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);

  ctx.fillStyle = "rgba(255, 240, 198, 0.6)";
  ctx.beginPath();
  ctx.arc(1030, 108, 70, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
  ctx.beginPath();
  ctx.ellipse(260, 90, 120, 34, 0, 0, Math.PI * 2);
  ctx.ellipse(340, 110, 80, 24, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#b88946";
  ctx.fillRect(0, WORLD.floorY, WORLD.width, WORLD.height - WORLD.floorY);
}

function drawSprite(spriteCanvas, x, y, width, height, options = {}) {
  if (!spriteCanvas) {
    return;
  }

  ctx.save();

  if (options.flash) {
    ctx.globalAlpha = 0.45;
  }

  if (options.flipX) {
    ctx.translate(x + width, y);
    ctx.scale(-1, 1);
    ctx.drawImage(spriteCanvas, 0, 0, width, height);
  } else {
    ctx.drawImage(spriteCanvas, x, y, width, height);
  }

  ctx.restore();
}

function drawHealthBar(x, y, width, value, maxValue, color) {
  ctx.fillStyle = "rgba(36, 23, 15, 0.22)";
  ctx.fillRect(x, y, width, 10);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, width * clamp(value / maxValue, 0, 1), 10);
}

function drawProjectiles() {
  state.playerShots.forEach((shot) => {
    const gradient = ctx.createRadialGradient(
      shot.x,
      shot.y,
      1,
      shot.x,
      shot.y,
      shot.radius * 1.8,
    );
    gradient.addColorStop(0, "#fff2a5");
    gradient.addColorStop(0.35, "#ff9e4f");
    gradient.addColorStop(1, "rgba(255, 92, 48, 0.05)");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(shot.x, shot.y, shot.radius * 1.8, 0, Math.PI * 2);
    ctx.fill();
  });

  const dragon = state.dragon;
  const aimOriginX = dragon.x + dragon.width * 0.18;
  const aimOriginY = dragon.y + dragon.height * 0.48;
  const direction = normalize(
    input.mouseX - aimOriginX,
    input.mouseY - aimOriginY,
  );
  const reticleX = aimOriginX + direction.x * 120;
  const reticleY = aimOriginY + direction.y * 120;

  ctx.save();
  ctx.strokeStyle = "rgba(255, 110, 58, 0.92)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(aimOriginX, aimOriginY);
  ctx.lineTo(reticleX, reticleY);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(reticleX, reticleY, 16, 0, Math.PI * 2);
  ctx.moveTo(reticleX - 22, reticleY);
  ctx.lineTo(reticleX + 22, reticleY);
  ctx.moveTo(reticleX, reticleY - 22);
  ctx.lineTo(reticleX, reticleY + 22);
  ctx.stroke();
  ctx.restore();

  state.enemyShots.forEach((shot) => {
    if (shot.owner === "castle") {
      ctx.fillStyle = shot.color;
      ctx.beginPath();
      ctx.arc(shot.x, shot.y, shot.radius * 1.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.5)";
      ctx.lineWidth = 2;
      ctx.stroke();
      return;
    }

    ctx.fillStyle = shot.color;
    ctx.beginPath();
    ctx.arc(shot.x, shot.y, shot.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
    ctx.lineWidth = 2;
    ctx.stroke();
  });
}

function drawParticles() {
  state.particles.forEach((particle) => {
    ctx.globalAlpha = clamp(particle.life, 0, 1);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  });
}

function drawFallbackShapes() {
  ctx.save();
  ctx.strokeStyle = "#43332a";
  ctx.lineWidth = 4;

  state.castles.forEach((castle) => {
    if (!castle.alive) {
      return;
    }

    ctx.fillStyle = "#c2d6df";
    ctx.beginPath();
    ctx.moveTo(castle.x, castle.y + castle.height);
    ctx.lineTo(castle.x + 40, castle.y + 40);
    ctx.lineTo(castle.x + castle.width - 30, castle.y + 40);
    ctx.lineTo(castle.x + castle.width, castle.y + castle.height);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });

  state.catapults.forEach((catapult) => {
    if (!catapult.alive) {
      return;
    }

    ctx.fillStyle = "#4f4134";
    ctx.fillRect(catapult.x + 20, catapult.y + 20, 80, 28);
  });

  state.enemyDragons.forEach((enemyDragon) => {
    if (!enemyDragon.alive) {
      return;
    }

    ctx.fillStyle = "#e08f80";
    ctx.beginPath();
    ctx.ellipse(
      enemyDragon.x + 40,
      enemyDragon.y + 35,
      60,
      30,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.stroke();
  });

  ctx.fillStyle = "#d4b6a0";
  ctx.beginPath();
  ctx.ellipse(
    state.dragon.x + 50,
    state.dragon.y + 45,
    70,
    38,
    -0.2,
    0,
    Math.PI * 2,
  );
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawScene() {
  drawBackground();

  if (sprites.ready) {
    state.castles.forEach((castle) => {
      if (!castle.alive) {
        return;
      }
      drawSprite(
        sprites.castle,
        castle.x,
        castle.y,
        castle.width,
        castle.height,
      );
    });

    state.catapults.forEach((catapult) => {
      if (!catapult.alive) {
        return;
      }
      drawSprite(
        sprites.catapult,
        catapult.x,
        catapult.y,
        catapult.width,
        catapult.height,
      );
    });

    state.enemyDragons.forEach((enemyDragon) => {
      if (!enemyDragon.alive) {
        return;
      }
      drawSprite(
        sprites.dragon,
        enemyDragon.x,
        enemyDragon.y,
        enemyDragon.width,
        enemyDragon.height,
      );
    });

    drawSprite(
      sprites.dragon,
      state.dragon.x,
      state.dragon.y,
      state.dragon.width,
      state.dragon.height,
      { flipX: true, flash: state.dragon.invulnerableTimer > 0 },
    );
  } else {
    drawFallbackShapes();
  }

  drawProjectiles();
  drawParticles();

  drawHealthBar(
    state.dragon.x,
    state.dragon.y - 18,
    state.dragon.width,
    state.dragon.health,
    state.dragon.maxHealth,
    "#42a35b",
  );

  state.castles.forEach((castle) => {
    if (!castle.alive) {
      return;
    }
    drawHealthBar(
      castle.x,
      castle.y - 18,
      castle.width,
      castle.health,
      castle.maxHealth,
      "#d46234",
    );
  });

  state.catapults.forEach((catapult) => {
    if (!catapult.alive) {
      return;
    }
    drawHealthBar(
      catapult.x,
      catapult.y - 18,
      catapult.width,
      catapult.health,
      catapult.maxHealth,
      "#d46234",
    );
  });

  state.enemyDragons.forEach((enemyDragon) => {
    if (!enemyDragon.alive) {
      return;
    }
    drawHealthBar(
      enemyDragon.x,
      enemyDragon.y - 18,
      enemyDragon.width,
      enemyDragon.health,
      enemyDragon.maxHealth,
      "#8f3ee8",
    );
  });

  if (!sprites.ready) {
    ctx.fillStyle = "rgba(36, 23, 15, 0.72)";
    ctx.font = "700 28px Nunito";
    ctx.textAlign = "center";
    ctx.fillText("Indlæser billede fra projektmappen", WORLD.width / 2, 70);
  }
}

function gameLoop(timestamp) {
  if (!state.lastTime) {
    state.lastTime = timestamp;
  }

  const deltaTime = Math.min(0.033, (timestamp - state.lastTime) / 1000);
  state.lastTime = timestamp;

  update(deltaTime);
  drawScene();
  requestAnimationFrame(gameLoop);
}

function loadSpriteSheet() {
  const image = new Image();
  image.onload = () => {
    applyImage(image);
  };
  image.onerror = () => {
    assetStatus.textContent = "Kunne ikke hente billedet fra projektmappen.";
    assetStatus.style.color = "#a12d1d";
    setMessage("Billedet mangler");
  };
  image.src = ASSET_PATH;
}

function startGame() {
  const levelToLoad = state.campaignWon ? 0 : state.levelIndex;
  state.campaignWon = false;
  loadLevel(levelToLoad);
  state.running = sprites.ready;

  if (sprites.ready) {
    setMessage(
      `Level ${state.levelIndex + 1}: ${LEVELS[state.levelIndex].name}`,
    );
    startButton.textContent = "Genstart level";
    startOverlay.classList.add("hidden");
  } else {
    setMessage("Vent på at billedet bliver indlæst");
    startOverlay.classList.remove("hidden");
  }
}

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (key === "arrowup" || key === "w") {
    input.up = true;
  }
  if (key === "arrowdown" || key === "s") {
    input.down = true;
  }
  if (key === "arrowleft" || key === "a") {
    input.left = true;
  }
  if (key === "arrowright" || key === "d") {
    input.right = true;
  }
  if (key === "i") {
    input.aimUp = true;
  }
  if (key === "k") {
    input.aimDown = true;
  }
  if (key === "j") {
    input.aimLeft = true;
  }
  if (key === "l") {
    input.aimRight = true;
  }
  if (key === " ") {
    input.fire = true;
    event.preventDefault();
  }
});

window.addEventListener("keyup", (event) => {
  const key = event.key.toLowerCase();
  if (key === "arrowup" || key === "w") {
    input.up = false;
  }
  if (key === "arrowdown" || key === "s") {
    input.down = false;
  }
  if (key === "arrowleft" || key === "a") {
    input.left = false;
  }
  if (key === "arrowright" || key === "d") {
    input.right = false;
  }
  if (key === "i") {
    input.aimUp = false;
  }
  if (key === "k") {
    input.aimDown = false;
  }
  if (key === "j") {
    input.aimLeft = false;
  }
  if (key === "l") {
    input.aimRight = false;
  }
  if (key === " ") {
    input.fire = false;
  }
});

canvas.addEventListener("mousemove", (event) => {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  input.mouseX = (event.clientX - rect.left) * scaleX;
  input.mouseY = (event.clientY - rect.top) * scaleY;
  updateAimAngleFromTarget(input.mouseX, input.mouseY);
});

canvas.addEventListener("mousedown", () => {
  input.fire = true;
});

window.addEventListener("mouseup", () => {
  input.fire = false;
});

startButton.addEventListener("click", startGame);
fullscreenButton.addEventListener("click", toggleFullscreen);
overlayFullscreenButton.addEventListener("click", toggleFullscreen);
document.addEventListener("fullscreenchange", updateFullscreenButtons);

loadLevel(0);
updateAimFromAngle();
loadSpriteSheet();
updateFullscreenButtons();
drawScene();
requestAnimationFrame(gameLoop);
