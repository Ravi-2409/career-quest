// =============================================================
//  Career Quest — main game loop, physics and game states
// =============================================================
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { World } from "./world.js";
import { Avatar } from "./avatar.js";
import { Hud } from "./hud.js";
import { sfx } from "./sfx.js";
import { FORMS, buildFormMesh } from "./transform.js";

const J = window.JOURNEY;
const $ = (id) => document.getElementById(id);

// ---------- tuning ----------
const PHYS = {
  gravity: 34,
  walk: 6.2,
  run: 9.5,
  accelGround: 45,
  accelAir: 26,
  friction: 30,
  jumpVel: 13.2,
  jumpCut: 0.45,
  maxFall: 24,
  coyote: 0.1,
  jumpBuffer: 0.13,
  stompBounce: 10,
  glideGravity: 0.28,
  glideMaxFall: 3.2,
};
const HALF_W = 0.3;
const FORM_DURATION = 8;
const FORM_COOLDOWN = 2.5;
const BASE_FOV = 45;
const SPRINT_FOV = 51;
const SAVE_KEY = "careerquest_progress_v1";
const VOLUME_KEY = "careerquest_volume_v1";
const FORM_KEYS = { Digit1: "titan", Digit2: "skyfin", Digit3: "pyra", Digit4: "voltrex" };
const ENCOURAGE = [
  "Setback! Get up and go again 💪",
  "Every expert was once a beginner.",
  "Fall seven times, stand up eight.",
  "Not failure — just a plot twist.",
  "Keep going. It's part of the journey.",
];

// wait (briefly) for the web font so 3D signs use it
try { await Promise.race([document.fonts.load("700 64px Fredoka"), new Promise((r) => setTimeout(r, 2500))]); } catch (e) {}

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
$("game").appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 600);

// soft procedural environment reflections, for more realistic metal/glass/plastic shading
// (kept subtle — a strong env map here blows out the whole scene under the existing lights)
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
if ("environmentIntensity" in scene) scene.environmentIntensity = 0.25;
pmrem.dispose();

// post-processing: a touch of bloom on genuinely bright/emissive things (coins, the
// gate beam, Flux forms) — threshold kept high so it doesn't wash out the whole frame
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.35, 0.4, 0.92);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

// gradient sky dome
const skyUniforms = { top: { value: new THREE.Color(J.chapters[0].theme.skyTop) }, bottom: { value: new THREE.Color(J.chapters[0].theme.skyBottom) } };
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(400, 32, 16),
  new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 top; uniform vec3 bottom; varying vec3 vP;
      void main(){ float h = clamp(vP.y*1.6+0.25,0.0,1.0); gl_FragColor = vec4(mix(bottom, top, h),1.0); }`,
  })
);
sky.renderOrder = -1;
scene.add(sky);
scene.fog = new THREE.Fog(J.chapters[0].theme.skyBottom, 45, 140);

const hemi = new THREE.HemisphereLight(0xffffff, 0x445566, 1.1);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 16, bottom: -10, near: 1, far: 80 });
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);

// ---------- world, player, hud ----------
const world = new World(scene, J);
const hud = new Hud(J);
const avatar = new Avatar(J.player);
scene.add(avatar.root);

const player = {
  x: world.startX + 3, y: 0, vx: 0, vy: 0, dir: 1,
  onGround: false, coyote: 0, jumpBuf: 0, jumpHeld: false, cut: false,
  invuln: 0, safe: { x: world.startX + 3, y: 0 },
  form: null, formTimer: 0, formCooldown: 0,
  blaster: 0, shootCooldown: 0,
};

// ---------- the Blaster — a timed power-up from Power Blocks ----------
const BLASTER_DURATION = 14;
const SHOOT_COOLDOWN = 0.16;
const BULLET_SPEED = 24;
const BULLET_LIFE = 0.9;
const bullets = [];
const bulletGeo = new THREE.IcosahedronGeometry(0.1, 0);
const bulletMat = new THREE.MeshStandardMaterial({ color: "#ffd166", emissive: "#ff7043", emissiveIntensity: 1.6, flatShading: true });

function activateBlaster() {
  player.blaster = BLASTER_DURATION;
  avatar.setBlaster(true);
  sfx.powerUp();
  hud.toast("Blaster power! Press X to shoot ⚡", 1800);
}

function fireBullet() {
  const m = new THREE.Mesh(bulletGeo, bulletMat);
  m.position.set(player.x + 0.35 * (player.dir || 1), player.y + avatar.height * 0.55, 0.05);
  scene.add(m);
  bullets.push({ m, vx: (player.dir || 1) * BULLET_SPEED, y: m.position.y, life: BULLET_LIFE });
  sfx.shoot();
}

function updateBullets(dt) {
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.life -= dt;
    b.m.position.x += b.vx * dt;
    b.m.rotation.x += dt * 20;
    b.m.rotation.y += dt * 14;
    let hit = false;
    for (const e of world.enemies) {
      if (!e.alive) continue;
      if (Math.abs(e.x - b.m.position.x) < e.w / 2 + 0.12 && Math.abs(b.y - (e.y + e.h * 0.5)) < e.h * 0.5 + 0.2) {
        e.alive = false; e.dying = 1;
        stats.foes++;
        sfx.stomp();
        burst(e.x, e.h * 0.5, ["#ffd166", "#ff7043"], 14, 5);
        hud.toast(`Blasted “${e.labelText}”!`, 1000);
        hit = true;
        break;
      }
    }
    if (hit || b.life <= 0) {
      scene.remove(b.m);
      bullets.splice(i, 1);
    }
  }
}

// ---------- Flux Band — the transformation gadget ----------
const formMeshes = {};
for (const key of Object.keys(FORMS)) {
  const m = buildFormMesh(key);
  m.visible = false;
  avatar.facing.add(m);
  formMeshes[key] = m;
}

function setActiveFormMesh(key) {
  for (const k in formMeshes) formMeshes[k].visible = k === key;
  if (avatar.body) avatar.body.visible = !key;
}

function activateForm(key) {
  player.form = key;
  player.formTimer = FORM_DURATION;
  setActiveFormMesh(key);
  burst(player.x, player.y + avatar.height * 0.5, [FORMS[key].color, "#ffffff"], 26, 6, 0.7);
  sfx.grow();
  hud.toast(`${FORMS[key].name} — ${FORMS[key].desc}`, 1600);
  if (FORMS[key].dash) {
    player.vx = (player.dir || 1) * 14;
    player.invuln = Math.max(player.invuln, 0.5);
  }
}

function revertForm() {
  if (!player.form) return;
  burst(player.x, player.y + avatar.height * 0.5, ["#ffffff", FORMS[player.form].color], 14, 4, 0.5);
  player.form = null;
  player.formCooldown = FORM_COOLDOWN;
  setActiveFormMesh(null);
}

function handleFormKey(key) {
  if (state !== "playing") return;
  if (player.form === key) { revertForm(); return; }
  if (player.form || player.formCooldown > 0) { sfx.bump(); return; }
  activateForm(key);
}
const stats = { coins: 0, foes: 0, setbacks: 0 };
let chapterSnapshot = { ...stats };
let chapterIdx = 0;
let state = "loading"; // loading | title | playing | milestone | paused | ending
let time = 0;
let msReady = false;

function applyChapterLook(i, instant = false) {
  const c = J.chapters[i];
  avatar.build(c.outfit);
  avatar.setGrowth(c.growth ?? 1, instant);
  hud.setChapter(i);
}

// ---------- input ----------
const keys = { left: false, right: false, jump: false, run: false, shoot: false };
const KEYMAP = {
  ArrowLeft: "left", KeyA: "left",
  ArrowRight: "right", KeyD: "right",
  ArrowUp: "jump", KeyW: "jump", Space: "jump",
  ShiftLeft: "run", ShiftRight: "run",
  KeyX: "shoot",
};
function press(k, down) {
  if (k === "jump" && down && !keys.jump) player.jumpBuf = PHYS.jumpBuffer;
  keys[k] = down;
}
addEventListener("keydown", (e) => {
  const k = KEYMAP[e.code];
  if (k) { press(k, true); e.preventDefault(); }
  if (e.code === "Enter" || (e.code === "Space" && state !== "playing")) {
    if (state === "title") startGame();
    else if (state === "milestone") continueAfterMilestone();
  }
  if (e.code === "KeyP") togglePause();
  if (e.code === "KeyM") hud.toast(sfx.toggleMute() ? "Sound off 🔇" : "Sound on 🔊", 900);
  if (FORM_KEYS[e.code]) handleFormKey(FORM_KEYS[e.code]);
});
addEventListener("keyup", (e) => { const k = KEYMAP[e.code]; if (k) press(k, false); });
addEventListener("blur", () => { for (const k in keys) keys[k] = false; });

if ("ontouchstart" in window || navigator.maxTouchPoints > 0) {
  document.querySelectorAll("#touch button").forEach((b) => {
    const k = b.dataset.key;
    b.addEventListener("pointerdown", (e) => { e.preventDefault(); press(k, true); });
    ["pointerup", "pointercancel", "pointerleave"].forEach((ev) => b.addEventListener(ev, () => press(k, false)));
  });
}
document.querySelectorAll("#formBar .formSlot").forEach((el) => {
  el.addEventListener("pointerdown", (e) => { e.preventDefault(); handleFormKey(el.dataset.form); });
});

$("startBtn").onclick = () => startGame(0);
$("msBtn").onclick = () => continueAfterMilestone();
$("replayBtn").onclick = () => location.reload();

function togglePause() {
  if (state === "playing") { state = "paused"; hud.show("pause"); }
  else if (state === "paused") { state = "playing"; hud.hide("pause"); }
}

// ---------- progress persistence (so a refresh doesn't lose your place) ----------
function loadSave() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { return null; }
}
function saveProgress(idx) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ chapter: idx })); } catch (e) {}
}

function startGame(fromChapter = 0) {
  sfx.unlock();
  sfx.startMusic();
  hud.hide("titleScreen");
  hud.show("hud");
  hud.show("formBar");
  if ("ontouchstart" in window || navigator.maxTouchPoints > 0) hud.show("touch");
  state = "playing";
  if (fromChapter > 0) gotoChapter(fromChapter);
  chapterSnapshot = { ...stats };
  hud.banner(J.chapters[fromChapter]);
}

// show a "Continue" option + a small chapter-select strip if there's a save
(function setupContinue() {
  const save = loadSave();
  if (!save || !save.chapter) return;
  const idx = Math.max(0, Math.min(J.chapters.length - 1, save.chapter));
  $("startBtn").textContent = "Start over ↺";
  const box = $("continueBox");
  const btn = $("continueBtn");
  btn.textContent = `Continue — ${J.chapters[idx].level || J.chapters[idx].title} ▶`;
  btn.onclick = () => startGame(idx);
  const sel = $("chapterSelect");
  for (let i = 0; i <= idx; i++) {
    const b = document.createElement("button");
    b.textContent = J.chapters[i].year;
    b.title = `Replay: ${J.chapters[i].title}`;
    b.onclick = () => startGame(i);
    sel.appendChild(b);
  }
  box.classList.remove("hidden");
})();

// ---------- volume ----------
(function setupVolume() {
  let v = 1;
  try { const s = localStorage.getItem(VOLUME_KEY); if (s !== null) v = +s; } catch (e) {}
  sfx.setVolume(v);
  const slider = $("volumeSlider");
  slider.value = v;
  slider.addEventListener("input", (e) => {
    const nv = +e.target.value;
    sfx.setVolume(nv);
    try { localStorage.setItem(VOLUME_KEY, String(nv)); } catch (err) {}
  });
})();

// ---------- particles ----------
const particles = [];
const pGeo = new THREE.BoxGeometry(0.12, 0.12, 0.12);
function burst(x, y, color, n = 12, speed = 5, life = 0.8) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(pGeo, new THREE.MeshBasicMaterial({ color: Array.isArray(color) ? color[i % color.length] : color, transparent: true }));
    m.position.set(x, y, 0.3);
    scene.add(m);
    const a = Math.random() * Math.PI * 2;
    particles.push({ m, vx: Math.cos(a) * speed * Math.random(), vy: Math.sin(a) * speed * Math.random() + speed * 0.5, vz: (Math.random() - 0.5) * 3, life, max: life });
  }
}
// speed-line streaks while sprinting, for a sense of real momentum
const speedLines = [];
const slGeo = new THREE.PlaneGeometry(0.55, 0.045);
const slMat = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, depthWrite: false });
let speedLineTimer = 0;
function spawnSpeedLine(x, y, dir) {
  const m = new THREE.Mesh(slGeo, slMat.clone());
  m.position.set(x - dir * 0.55, y, 0.25);
  scene.add(m);
  speedLines.push({ m, vx: -dir * 16, life: 0.22, max: 0.22 });
}
function updateSpeedLines(dt) {
  for (let i = speedLines.length - 1; i >= 0; i--) {
    const s = speedLines[i];
    s.life -= dt;
    s.m.position.x += s.vx * dt;
    s.m.material.opacity = Math.max(0, (s.life / s.max) * 0.45);
    if (s.life <= 0) { scene.remove(s.m); s.m.material.dispose(); speedLines.splice(i, 1); }
  }
}

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    p.vy -= 18 * dt;
    p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt;
    p.m.rotation.x += dt * 8; p.m.rotation.y += dt * 6;
    p.m.material.opacity = Math.max(0, p.life / p.max);
    if (p.life <= 0) { scene.remove(p.m); p.m.material.dispose(); particles.splice(i, 1); }
  }
}

// popping coin from a ? block
const popCoins = [];
function popCoin(x, y) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.07, 20), new THREE.MeshStandardMaterial({ color: "#ffcc1a", metalness: 0.3, roughness: 0.3, emissive: "#b38600", emissiveIntensity: 0.55 }));
  m.rotation.x = Math.PI / 2;
  m.position.set(x, y, 0);
  scene.add(m);
  popCoins.push({ m, vy: 9, life: 0.6 });
}

// ---------- physics ----------
function playerBox() {
  const h = avatar.height * 0.92;
  return { x0: player.x - HALF_W, x1: player.x + HALF_W, y0: player.y, y1: player.y + h, h };
}
function overlap(b, s) { return b.x0 < s.maxX && b.x1 > s.minX && b.y0 < s.maxY && b.y1 > s.minY; }

function nearbySolids() {
  const out = [];
  for (const s of world.solids) if (s.maxX > player.x - 4 && s.minX < player.x + 4) out.push(s);
  return out;
}

function hitFromBelow(s) {
  if (s.type === "question" && !s.used) {
    s.used = true;
    s.bump = 1;
    s.mesh.material.map = null;
    s.mesh.material.color.set("#8d6e63");
    s.mesh.material.emissiveIntensity = 0;
    s.mesh.material.needsUpdate = true;
    popCoin((s.minX + s.maxX) / 2, s.maxY + 0.4);
    stats.coins += 1;
    sfx.coin();
  } else if (s.type === "power" && !s.used) {
    s.used = true;
    s.bump = 1;
    s.mesh.material.map = null;
    s.mesh.material.color.set("#8d6e63");
    s.mesh.material.emissiveIntensity = 0;
    s.mesh.material.needsUpdate = true;
    activateBlaster();
  } else {
    if (s.type === "question" || s.type === "power") s.bump = 1;
    sfx.bump();
  }
}

function step(dt) {
  const p = player;

  // Flux Band form timer / cooldown
  if (p.form) {
    p.formTimer -= dt;
    if (p.formTimer <= 0) revertForm();
  } else if (p.formCooldown > 0) {
    p.formCooldown -= dt;
  }

  // Blaster power timer + firing (not while transformed — the Flux form has its own moves)
  if (p.blaster > 0) {
    p.blaster -= dt;
    if (p.blaster <= 0) { p.blaster = 0; avatar.setBlaster(false); }
  }
  p.shootCooldown = Math.max(0, p.shootCooldown - dt);
  if (keys.shoot && p.blaster > 0 && !p.form && p.shootCooldown <= 0) {
    fireBullet();
    p.shootCooldown = SHOOT_COOLDOWN;
  }

  // horizontal intent
  const dirIn = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  const maxV = keys.run ? PHYS.run : PHYS.walk;
  const acc = p.onGround ? PHYS.accelGround : PHYS.accelAir;
  if (dirIn) {
    p.vx += dirIn * acc * dt;
    p.vx = Math.max(-maxV, Math.min(maxV, p.vx));
    if (Math.abs(p.vx) > maxV) p.vx = Math.sign(p.vx) * maxV;
    p.dir = dirIn;
  } else if (p.onGround) {
    const f = PHYS.friction * dt;
    p.vx = Math.abs(p.vx) <= f ? 0 : p.vx - Math.sign(p.vx) * f;
  }

  // sprint motion feedback: a trail of speed-line streaks behind a fast-moving player
  speedLineTimer -= dt;
  if (p.onGround && Math.abs(p.vx) > PHYS.run * 0.85 && speedLineTimer <= 0) {
    spawnSpeedLine(p.x, p.y + avatar.height * 0.5, p.dir);
    speedLineTimer = 0.07;
  }

  // jumping (coyote time + buffer + variable height)
  p.coyote = p.onGround ? PHYS.coyote : p.coyote - dt;
  p.jumpBuf -= dt;
  if (p.jumpBuf > 0 && p.coyote > 0) {
    p.vy = PHYS.jumpVel + Math.abs(p.vx) * 0.12;
    p.onGround = false; p.coyote = 0; p.jumpBuf = 0; p.cut = false;
    avatar.squash = -0.5;
    sfx.jump();
  }
  if (!keys.jump && p.vy > 0 && !p.cut) { p.vy *= PHYS.jumpCut; p.cut = true; }

  // Skyfin glides: much softer gravity while holding jump and falling
  const gliding = p.form === "skyfin" && keys.jump && p.vy < 0;
  const grav = gliding ? PHYS.gravity * PHYS.glideGravity : PHYS.gravity;
  const maxFall = gliding ? PHYS.glideMaxFall : PHYS.maxFall;
  p.vy = Math.max(-maxFall, p.vy - grav * dt);

  const solids = nearbySolids();
  // --- X axis ---
  p.x += p.vx * dt;
  let b = playerBox();
  for (const s of solids) {
    if (s.broken) continue;
    if (!overlap(b, s)) continue;
    if (s.reqForm && p.form === s.reqForm) {
      world.breakSolid(s);
      burst((s.minX + s.maxX) / 2, (s.minY + s.maxY) / 2, [FORMS[s.reqForm].color, "#ffffff"], 20, 7, 0.7);
      sfx.stomp();
      continue;
    }
    // step up tiny ledges (<0.25) instead of blocking
    if (p.onGround && s.maxY - p.y < 0.25 && s.maxY - p.y > 0) { p.y = s.maxY; b = playerBox(); continue; }
    if (p.vx > 0) p.x = s.minX - HALF_W - 0.001;
    else if (p.vx < 0) p.x = s.maxX + HALF_W + 0.001;
    p.vx = 0;
    b = playerBox();
  }
  if (p.x < world.startX - 12) { p.x = world.startX - 12; p.vx = 0; }

  // --- Y axis ---
  const wasGround = p.onGround;
  p.y += p.vy * dt;
  p.onGround = false;
  b = playerBox();
  let headHit = null;
  for (const s of solids) {
    if (s.broken) continue;
    if (!overlap(b, s)) continue;
    if (s.reqForm && p.form === s.reqForm) {
      world.breakSolid(s);
      burst((s.minX + s.maxX) / 2, (s.minY + s.maxY) / 2, [FORMS[s.reqForm].color, "#ffffff"], 20, 7, 0.7);
      sfx.stomp();
      continue;
    }
    if (p.vy <= 0) {
      p.y = s.maxY; p.vy = 0; p.onGround = true;
      if (s.type === "ground" && p.x - s.minX > 1.2 && s.maxX - p.x > 1.2 && p.invuln <= 0) p.safe = { x: p.x, y: s.maxY };
    } else {
      p.y = s.minY - b.h - 0.001; p.vy = 0;
      // pick the block most centred over the head
      if (!headHit || Math.abs((s.minX + s.maxX) / 2 - p.x) < Math.abs((headHit.minX + headHit.maxX) / 2 - p.x)) headHit = s;
    }
    b = playerBox();
  }
  if (headHit) hitFromBelow(headHit);
  if (p.onGround && !wasGround) avatar.squash = 0.6;

  p.invuln = Math.max(0, p.invuln - dt);

  // --- fall into a pit ---
  if (p.y < -9) {
    stats.setbacks++;
    sfx.fall();
    hud.toast(ENCOURAGE[stats.setbacks % ENCOURAGE.length]);
    respawn();
  }

  // --- enemies ---
  for (const e of world.enemies) {
    if (!e.alive) continue;
    if (Math.abs(e.x - p.x) > 30) continue;
    e.x += e.vx * dt;
    if (e.x < e.minX) { e.x = e.minX; e.vx = Math.abs(e.vx); }
    if (e.x > e.maxX) { e.x = e.maxX; e.vx = -Math.abs(e.vx); }
    const eb = { minX: e.x - e.w / 2, maxX: e.x + e.w / 2, minY: 0, maxY: e.h };
    if (!overlap(b, eb)) continue;
    if (p.form) {
      // any Flux Band form beats a hindrance on contact, no stomp needed
      e.alive = false; e.dying = 1;
      stats.foes++;
      sfx.stomp();
      burst(e.x, 0.4, [FORMS[p.form].color, "#ffffff"], 16, 6);
      hud.toast(`${FORMS[p.form].name} beat “${e.labelText}”!`, 1100);
      continue;
    }
    if (p.vy < 0 && p.y > e.h * 0.45) {
      // stomp!
      e.alive = false; e.dying = 1;
      p.vy = keys.jump ? PHYS.stompBounce * 1.3 : PHYS.stompBounce;
      p.cut = !keys.jump;
      stats.foes++;
      sfx.stomp();
      burst(e.x, 0.4, [J.chapters[chapterIdx].theme.enemy, "#ffffff"], 14, 5);
      hud.toast(`Beat “${e.labelText}”!`, 1100);
    } else if (p.invuln <= 0) {
      stats.setbacks++;
      sfx.hurt();
      hud.toast(ENCOURAGE[stats.setbacks % ENCOURAGE.length]);
      p.invuln = 1.6;
      p.vx = (p.x < e.x ? -1 : 1) * 8;
      p.vy = 8;
      p.onGround = false;
    }
  }

  // --- coins ---
  const cy = p.y + b.h / 2;
  for (const c of world.coins) {
    if (c.taken) continue;
    if (Math.abs(c.x - p.x) < 0.55 && Math.abs(c.y - cy) < b.h / 2 + 0.25) {
      c.taken = true;
      c.mesh.visible = false;
      stats.coins++;
      sfx.coin();
      burst(c.x, c.y, ["#f5c518", "#fff6a8"], 6, 3, 0.5);
    }
  }

  // --- milestone gate ---
  const gate = world.gates[chapterIdx];
  if (gate && !gate.reached && p.x >= gate.x) {
    gate.reached = true;
    reachMilestone();
  }
}

function respawn() {
  player.x = player.safe.x;
  player.y = player.safe.y + 0.5;
  player.vx = 0; player.vy = 0;
  player.invuln = 1.2;
  // nudge enemies away from the respawn point
  for (const e of world.enemies) if (e.alive && Math.abs(e.x - player.x) < 3) e.x = e.x < player.x ? e.minX : e.maxX;
}

// ---------- milestones ----------
function reachMilestone() {
  state = "milestone";
  keys.left = keys.right = keys.run = false;
  player.vx = 0;
  sfx.milestone();
  closeupT = 1.1; // a brief hero close-up on the character before the popup covers the screen
  const c = J.chapters[chapterIdx];
  burst(player.x, player.y + 2, ["#f1c40f", "#e74c3c", "#2ecc71", "#3498db", "#9b59b6"], 60, 9, 1.6);
  const cs = { coins: stats.coins - chapterSnapshot.coins, foes: stats.foes - chapterSnapshot.foes, setbacks: stats.setbacks - chapterSnapshot.setbacks };
  msReady = false;
  setTimeout(() => { hud.milestone(c, cs); msReady = true; }, 500);
}

function continueAfterMilestone() {
  if (state !== "milestone" || !msReady) return;
  hud.hide("milestone");
  const c = J.chapters[chapterIdx];
  if (c.final || chapterIdx === J.chapters.length - 1) {
    state = "ending";
    hud.hide("hud");
    hud.hide("touch");
    hud.hide("formBar");
    hud.ending(stats);
    return;
  }
  chapterIdx++;
  chapterSnapshot = { ...stats };
  saveProgress(chapterIdx);
  applyChapterLook(chapterIdx);
  burst(player.x, player.y + 1, ["#ffffff", J.chapters[chapterIdx].theme.accent], 40, 6, 1.2);
  sfx.grow();
  hud.banner(J.chapters[chapterIdx]);
  hud.toast("Level up! You grew 🌱", 1400);
  state = "playing";
}

// ---------- camera & visuals ----------
const camPos = new THREE.Vector3(player.x + 3, 4, 14);
const camLook = new THREE.Vector3(player.x + 3, 1.8, 0);
const skyTarget = { top: new THREE.Color(), bottom: new THREE.Color() };
let closeupT = 0;

function updateVisuals(dt) {
  const p = player;
  avatar.root.position.set(p.x, p.y, 0);
  avatar.update(dt, { vx: p.vx, vy: p.vy, onGround: p.onGround, dir: p.dir });
  avatar.root.visible = p.invuln <= 0 || Math.floor(time * 16) % 2 === 0;

  // enemies
  for (const e of world.enemies) {
    if (e.alive) {
      e.t += dt;
      e.mesh.position.x = e.x;
      e.body.scale.y = 0.42 + Math.sin(e.t * 10) * 0.025;
      e.mesh.rotation.y = e.vx > 0 ? 0.5 : -0.5;
    } else if (e.dying > 0) {
      e.dying -= dt * 2.5;
      e.mesh.scale.set(1 + (1 - e.dying) * 0.5, Math.max(0.05, e.dying * 0.3), 1);
      if (e.dying <= 0) e.mesh.visible = false;
    }
  }
  for (let i = popCoins.length - 1; i >= 0; i--) {
    const c = popCoins[i];
    c.life -= dt; c.vy -= 30 * dt;
    c.m.position.y += c.vy * dt; c.m.rotation.z += dt * 20;
    if (c.life <= 0) { burst(c.m.position.x, c.m.position.y, "#f5c518", 6, 3, 0.4); scene.remove(c.m); popCoins.splice(i, 1); }
  }

  // camera follow with look-ahead
  const ahead = p.dir * 2.2 + p.vx * 0.15;
  const tx = p.x + ahead;
  const ty = Math.max(0, p.y) * 0.55;
  const k = 1 - Math.pow(0.02, dt);
  camLook.x += (tx - camLook.x) * k;
  camLook.y += (ty + 2.4 - camLook.y) * k;
  camPos.set(camLook.x, camLook.y + 1.2, 10.5);
  camera.position.copy(camPos);
  camera.lookAt(camLook);

  // sprint FOV kick — a subtle wide-angle push that sells top speed
  const sprinting = p.onGround && Math.abs(p.vx) > PHYS.run * 0.85;
  const targetFov = sprinting ? SPRINT_FOV : BASE_FOV;
  camera.fov += (targetFov - camera.fov) * (1 - Math.pow(0.001, dt));
  camera.updateProjectionMatrix();

  if (closeupT > 0 || window.CQ?.closeup) { // milestone hero shot (and debug portrait view)
    if (closeupT > 0) closeupT -= dt;
    camera.position.set(p.x + 0.4, p.y + 1.7 * avatar.growth, 2.6);
    camera.lookAt(p.x, p.y + 1.35 * avatar.growth, 0);
  }
  sky.position.copy(camera.position);

  sun.position.set(p.x - 8, 20, 12);
  sun.target.position.set(p.x, 0, 0);

  // sky colour follows the chapter you're in
  const ci = world.chapterAt(p.x);
  const th = J.chapters[ci].theme;
  skyTarget.top.set(th.skyTop); skyTarget.bottom.set(th.skyBottom);
  const sk = 1 - Math.pow(0.3, dt);
  skyUniforms.top.value.lerp(skyTarget.top, sk);
  skyUniforms.bottom.value.lerp(skyTarget.bottom, sk);
  scene.fog.color.copy(skyUniforms.bottom.value);

  // HUD progress
  hud.setProgress((p.x - world.startX) / (world.endX - world.startX));
  hud.setStats(stats);
  hud.setForms(p.form, p.formTimer, p.formCooldown);
  avatar.setBandState(p.form ? FORMS[p.form].color : null, !p.form && p.formCooldown > 0);
  hud.setBlaster(p.blaster, BLASTER_DURATION);
}

// ---------- main loop ----------
const clock = new THREE.Clock();
let acc = 0;
const FIXED = 1 / 120;
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 1 / 20);
  time += dt;
  if (state === "playing") {
    acc += dt;
    while (acc >= FIXED) { step(FIXED); acc -= FIXED; if (state !== "playing") { acc = 0; break; } }
  }
  if (state !== "paused") {
    world.update(dt, time);
    updateParticles(dt);
    updateSpeedLines(dt);
    updateBullets(dt);
    updateVisuals(state === "playing" || state === "milestone" || state === "ending" ? dt : dt * 0.5);
  }
  composer.render();
}

addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
});

// ---------- boot ----------
async function boot() {
  applyChapterLook(0, true);
  if (J.player.avatarModel) {
    try { await avatar.loadModel(J.player.avatarModel, J.player.avatarModelScale || 1); }
    catch (err) { console.warn("Could not load avatar model, using built-in character.", err); }
  }
  hud.setStats(stats);
  hud.hide("loading");
  state = "title";
  frame();
}
boot();

// handy for debugging / testing from the browser console
function gotoChapter(i) {
  i = Math.max(0, Math.min(J.chapters.length - 1, i | 0));
  world.gates.forEach((g, k) => (g.reached = k < i));
  chapterIdx = i;
  chapterSnapshot = { ...stats };
  const x = world.chapters[i].start + 3;
  Object.assign(player, { x, y: 0.5, vx: 0, vy: 0, safe: { x, y: 0 } });
  camLook.x = x;
  applyChapterLook(i, true);
}
// Jump straight to a chapter while testing: index.html?chapter=3  (0 = first)
const startCh = new URLSearchParams(location.search).get("chapter");
if (startCh !== null) gotoChapter(+startCh);

window.CQ = { player, world, stats, keys, bullets, get state() { return state; }, step, gotoChapter, teleport(x) { player.x = x; player.y = 6; player.vy = 0; } };
