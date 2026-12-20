// =============================================================
//  World — builds every chapter of the journey as one long,
//  continuous side-scrolling level.
// =============================================================
import * as THREE from "three";

// ---------- helpers ----------
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// flat shading everywhere by default — crisp faceted low-poly look, not smooth plastic
const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, flatShading: true, ...o });

// ---------- real-photo building textures ----------
const texLoader = new THREE.TextureLoader();
texLoader.crossOrigin = "anonymous";
const photoCache = new Map(); // url -> { base: Texture|null, waiters: fn[] }
function requestPhotoTexture(url, cb) {
  let entry = photoCache.get(url);
  if (!entry) {
    entry = { base: null, waiters: [] };
    photoCache.set(url, entry);
    texLoader.load(
      url,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        entry.base = tex;
        entry.waiters.forEach((w) => w(tex));
        entry.waiters = [];
      },
      undefined,
      () => { entry.waiters = []; } // silently keep the flat colour if the photo fails to load
    );
  }
  if (entry.base) cb(entry.base);
  else entry.waiters.push(cb);
}

export function textCanvas(text, { font = 64, color = "#fff", bg = null, pad = 24, stroke = "#000", strokeW = 0, radius = 18, bold = 700 } = {}) {
  const c = document.createElement("canvas");
  const ctx = c.getContext("2d");
  const f = `${bold} ${font}px Fredoka, system-ui, sans-serif`;
  ctx.font = f;
  const w = Math.ceil(ctx.measureText(text).width) + pad * 2;
  const h = Math.ceil(font * 1.35) + pad;
  c.width = w; c.height = h;
  ctx.font = f;
  if (bg) {
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(0, 0, w, h, radius);
    ctx.fill();
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (strokeW) { ctx.lineWidth = strokeW; ctx.strokeStyle = stroke; ctx.lineJoin = "round"; ctx.strokeText(text, w / 2, h / 2 + 2); }
  ctx.fillStyle = color;
  ctx.fillText(text, w / 2, h / 2 + 2);
  return c;
}

export function makeLabel(text, height = 0.5, opts = {}) {
  const c = textCanvas(text, opts);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }));
  sp.scale.set((height * c.width) / c.height, height, 1);
  return sp;
}

function textPlane(text, height, opts) {
  const c = textCanvas(text, opts);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry((height * c.width) / c.height, height),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true })
  );
  return m;
}

// shared geometries — low segment counts + flatShading (set on materials) give the
// crisp faceted low-poly look, instead of smooth default-primitive spheres/cylinders
const G = {
  coin: new THREE.CylinderGeometry(0.28, 0.28, 0.07, 9),
  box: new THREE.BoxGeometry(1, 1, 1),
  sphere: new THREE.SphereGeometry(1, 10, 7),
  poly: new THREE.IcosahedronGeometry(1, 1), // the low-poly "gem" used for organic blobby shapes
  polyLow: new THREE.IcosahedronGeometry(1, 0), // even chunkier, for small bits
  cone: new THREE.ConeGeometry(1, 1, 6),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 6),
};
const coinMat = M("#ffcc1a", { metalness: 0.3, roughness: 0.3, emissive: "#b38600", emissiveIntensity: 0.55 });

// =============================================================
export class World {
  constructor(scene, journey) {
    this.scene = scene;
    this.journey = journey;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.solids = [];     // {minX,maxX,minY,maxY,type,mesh,...}
    this.coins = [];
    this.enemies = [];
    this.gates = [];
    this.chapters = [];   // {start,end,cfg}
    this.animated = [];   // things that bob/spin
    this.build();
  }

  addSolid(minX, maxX, minY, maxY, mesh, type = "ground", extra = {}) {
    const s = { minX, maxX, minY, maxY, mesh, type, ...extra };
    this.solids.push(s);
    return s;
  }

  // ---------- primitives ----------
  ground(x0, x1, th, depth = 4) {
    const w = x1 - x0;
    const dirt = new THREE.Mesh(G.box, M(th.dirt));
    dirt.scale.set(w, 6, depth);
    dirt.position.set((x0 + x1) / 2, -3, 0);
    dirt.receiveShadow = true;
    const grass = new THREE.Mesh(G.box, M(th.ground, { roughness: 0.95 }));
    grass.scale.set(w + 0.02, 0.35, depth + 0.1);
    grass.position.set((x0 + x1) / 2, -0.17, 0);
    grass.receiveShadow = true;
    this.group.add(dirt, grass);
    this.addSolid(x0, x1, -10, 0, grass, "ground");
  }

  block(x, y, w, h, color, type = "block") {
    const m = new THREE.Mesh(G.box, M(color, { roughness: 0.6 }));
    m.scale.set(w, h, 1.2);
    m.position.set(x + w / 2, y + h / 2, 0);
    m.castShadow = m.receiveShadow = true;
    this.group.add(m);
    return this.addSolid(x, x + w, y, y + h, m, type);
  }

  questionBlock(x, y, th) {
    const c = textCanvas("?", { font: 90, color: "#fff", bg: th.accent, pad: 30, radius: 10, strokeW: 8, stroke: "rgba(0,0,0,.35)" });
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mats = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, emissive: th.accent, emissiveIntensity: 0.15 });
    const m = new THREE.Mesh(G.box, mats);
    m.scale.set(0.95, 0.95, 0.95);
    m.position.set(x + 0.475, y + 0.475, 0);
    m.castShadow = true;
    this.group.add(m);
    return this.addSolid(x, x + 0.95, y, y + 0.95, m, "question", { used: false, baseY: y + 0.475, bump: 0 });
  }

  // a Power Block — hit it from below for a timed Blaster (an original pickup,
  // not tied to any licensed game)
  powerBlock(x, y, th) {
    const c = textCanvas("★", { font: 92, color: "#fff", bg: "#c0392b", pad: 26, radius: 10, strokeW: 8, stroke: "rgba(0,0,0,.35)" });
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mats = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, flatShading: true, emissive: "#c0392b", emissiveIntensity: 0.3 });
    const m = new THREE.Mesh(G.box, mats);
    m.scale.set(0.95, 0.95, 0.95);
    m.position.set(x + 0.475, y + 0.475, 0);
    m.castShadow = true;
    this.group.add(m);
    return this.addSolid(x, x + 0.95, y, y + 0.95, m, "power", { used: false, baseY: y + 0.475, bump: 0 });
  }

  coin(x, y) {
    const m = new THREE.Mesh(G.coin, coinMat);
    m.rotation.x = Math.PI / 2;
    m.position.set(x, y, 0);
    m.castShadow = true;
    this.group.add(m);
    this.coins.push({ x, y, mesh: m, taken: false });
  }

  hurdle(x, h, label, th) {
    const w = 1.1;
    const s = this.block(x, 0, w, h, th.enemy, "hurdle");
    s.mesh.material.color.offsetHSL(0, -0.1, -0.05);
    // caution stripes
    const stripe = new THREE.Mesh(G.box, M("#f1c40f"));
    stripe.scale.set(w + 0.02, 0.18, 1.22);
    stripe.position.set(x + w / 2, h - 0.15, 0);
    this.group.add(stripe);
    const lbl = makeLabel(label, 0.42, { font: 54, bg: "rgba(0,0,0,.7)", color: "#fff", pad: 18 });
    lbl.position.set(x + w / 2, h + 0.55, 0.3);
    this.group.add(lbl);
  }

  // ---------- Flux-Band obstacles: each needs a specific transformation to pass ----------
  rockwall(x, h, label, th) {
    const w = 1.3;
    const stone = M("#7d6354", { roughness: 0.95 });
    const m = new THREE.Mesh(G.box, stone);
    m.scale.set(w, h, 1.3);
    m.position.set(x + w / 2, h / 2, 0);
    m.castShadow = m.receiveShadow = true;
    this.group.add(m);
    const crack = new THREE.Mesh(G.box, new THREE.MeshStandardMaterial({ color: "#e67e22", emissive: "#ff6b35", emissiveIntensity: 0.9, roughness: 0.4 }));
    crack.scale.set(w * 0.16, h * 0.85, 1.32);
    crack.position.set(x + w / 2, h / 2, 0);
    crack.rotation.z = 0.18;
    this.group.add(crack);
    const lbl = makeLabel(`${label} · needs Titan`, 0.4, { font: 46, bg: "rgba(0,0,0,.72)", color: "#ffd7c2", pad: 16 });
    lbl.position.set(x + w / 2, h + 0.5, 0.3);
    this.group.add(lbl);
    return this.addSolid(x, x + w, 0, h, m, "rockwall", { reqForm: "titan", extra: [crack, lbl] });
  }

  frostwall(x, h, label, th) {
    const w = 1.3;
    const ice = new THREE.MeshStandardMaterial({ color: "#d6eaf8", roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.86, emissive: "#aed6f1", emissiveIntensity: 0.35 });
    const m = new THREE.Mesh(G.box, ice);
    m.scale.set(w, h, 1.3);
    m.position.set(x + w / 2, h / 2, 0);
    m.castShadow = m.receiveShadow = true;
    this.group.add(m);
    const lbl = makeLabel(`${label} · needs Pyra`, 0.4, { font: 46, bg: "rgba(0,0,0,.72)", color: "#d6eaf8", pad: 16 });
    lbl.position.set(x + w / 2, h + 0.5, 0.3);
    this.group.add(lbl);
    return this.addSolid(x, x + w, 0, h, m, "frostwall", { reqForm: "pyra", extra: [lbl] });
  }

  circuitGate(x, h, label, th) {
    const w = 1.3;
    const m = new THREE.Mesh(G.box, new THREE.MeshStandardMaterial({ color: "#1c2833", emissive: "#f4d03f", emissiveIntensity: 0.6, roughness: 0.4, transparent: true, opacity: 0.9 }));
    m.scale.set(w, h, 1.3);
    m.position.set(x + w / 2, h / 2, 0);
    m.castShadow = m.receiveShadow = true;
    this.group.add(m);
    const bolts = [];
    for (let i = 0; i < 3; i++) {
      const bolt = new THREE.Mesh(G.box, new THREE.MeshStandardMaterial({ color: "#f4d03f", emissive: "#f4d03f", emissiveIntensity: 1.5 }));
      bolt.scale.set(w * 0.9, 0.05, 1.34);
      bolt.position.set(x + w / 2, 0.3 + i * (h / 3.2), 0);
      this.group.add(bolt);
      bolts.push(bolt);
    }
    const lbl = makeLabel(`${label} · needs Voltrex`, 0.4, { font: 46, bg: "rgba(0,0,0,.72)", color: "#fcf3cf", pad: 16 });
    lbl.position.set(x + w / 2, h + 0.5, 0.3);
    this.group.add(lbl);
    return this.addSolid(x, x + w, 0, h, m, "circuitgate", { reqForm: "voltrex", extra: [...bolts, lbl] });
  }

  // remove a Flux-Band obstacle once it's been smashed / melted / dashed through
  breakSolid(s) {
    if (s.broken) return;
    s.broken = true;
    const idx = this.solids.indexOf(s);
    if (idx >= 0) this.solids.splice(idx, 1);
    const dispose = (m) => {
      this.group.remove(m);
      m.geometry?.dispose?.();
      m.material?.dispose?.();
    };
    if (s.mesh) dispose(s.mesh);
    if (s.extra) for (const m of s.extra) dispose(m);
  }

  enemy(x, minX, maxX, label, th, speed) {
    const isBully = /bully/i.test(label);
    const g = new THREE.Group();
    const bodyMat = M(isBully ? "#4a3728" : th.enemy, { roughness: 0.6 });
    const body = new THREE.Mesh(G.poly, bodyMat);
    body.scale.set(isBully ? 0.56 : 0.48, isBully ? 0.5 : 0.42, isBully ? 0.52 : 0.45);
    body.position.y = isBully ? 0.48 : 0.42;
    body.castShadow = true;
    g.add(body);
    const white = M("#fff", { roughness: 0.3 });
    const black = M("#111");
    [-1, 1].forEach((s) => {
      const e = new THREE.Mesh(G.polyLow, white);
      e.scale.setScalar(0.11);
      e.position.set(0.15 * s, isBully ? 0.6 : 0.52, isBully ? 0.42 : 0.36);
      const p = new THREE.Mesh(G.polyLow, black);
      p.scale.setScalar(0.055);
      p.position.set(0.15 * s, isBully ? 0.6 : 0.52, isBully ? 0.5 : 0.45);
      const brow = new THREE.Mesh(G.box, black);
      brow.scale.set(0.18, 0.04, 0.04);
      brow.position.set(0.14 * s, isBully ? 0.73 : 0.66, isBully ? 0.47 : 0.42);
      brow.rotation.z = 0.5 * s;
      const foot = new THREE.Mesh(G.polyLow, M("#2b2b2b"));
      foot.scale.set(0.16, 0.09, 0.2);
      foot.position.set(0.22 * s, 0.07, 0.05);
      foot.castShadow = true;
      g.add(e, p, brow, foot);
    });
    if (isBully) {
      // a bandana and a raised fist — a schoolyard-bully look, done in our own style
      const bandMat = M("#c0392b", { roughness: 0.7 });
      const band = new THREE.Mesh(G.box, bandMat);
      band.scale.set(0.5, 0.14, 0.52);
      band.position.y = 0.72;
      g.add(band);
      [-1, 1].forEach((s) => {
        const fist = new THREE.Mesh(G.polyLow, bodyMat);
        fist.scale.setScalar(s > 0 ? 0.17 : 0.14);
        fist.position.set(0.4 * s, s > 0 ? 0.75 : 0.3, 0.1);
        fist.castShadow = true;
        g.add(fist);
      });
    }
    const lbl = makeLabel(label, 0.38, { font: 50, bg: "rgba(0,0,0,.65)", color: isBully ? "#ffd7c2" : "#ffdede", pad: 16 });
    lbl.position.y = isBully ? 1.5 : 1.35;
    g.add(lbl);
    g.position.set(x, 0, 0);
    this.group.add(g);
    this.enemies.push({ x, y: 0, w: isBully ? 1.0 : 0.85, h: isBully ? 0.92 : 0.8, vx: -speed, minX, maxX, mesh: g, body, alive: true, dying: 0, label: lbl, labelText: label, t: Math.random() * 10 });
  }

  tree(x, z, th, r) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(G.cyl, M("#6d4c41"));
    trunk.scale.set(0.18, 1.6, 0.18);
    trunk.position.y = 0.8;
    const leafColor = new THREE.Color(th.ground).offsetHSL(0.02 * (r() - 0.5), 0.05, -0.08 + r() * 0.08);
    const leafMat = M(leafColor, { roughness: 1 });
    const s = 0.9 + r() * 0.7;
    // two offset low-poly "gems" instead of one smooth ball — reads as a crisp, faceted crown
    const crown = new THREE.Mesh(G.poly, leafMat);
    crown.scale.set(s, s * 1.1, s);
    crown.position.y = 1.6 + s * 0.7;
    crown.rotation.y = r() * Math.PI;
    const crown2 = new THREE.Mesh(G.polyLow, leafMat);
    const s2 = s * (0.55 + r() * 0.2);
    crown2.scale.set(s2, s2, s2);
    crown2.position.set((r() - 0.5) * s * 0.7, 1.6 + s * 0.7 + s * 0.55, (r() - 0.5) * s * 0.5);
    trunk.castShadow = crown.castShadow = crown2.castShadow = true;
    g.add(trunk, crown, crown2);
    g.position.set(x, 0, z);
    this.group.add(g);
  }

  building(x, z, w, h, color, sign, th, windows = true, photoURL = null) {
    const g = new THREE.Group();
    const b = new THREE.Mesh(G.box, M(color, { roughness: 0.9 }));
    b.scale.set(w, h, 3);
    b.position.y = h / 2;
    b.castShadow = b.receiveShadow = true;
    g.add(b);
    if (photoURL) {
      // a real building photo on the facade, cropped to cover like CSS background-size:cover
      const facadeMat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.75 });
      const facade = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.1, h - 0.1), facadeMat);
      facade.position.set(0, h / 2, 1.52);
      g.add(facade);
      requestPhotoTexture(photoURL, (baseTex) => {
        // bake the cover-fit crop plus a colour grade, vignette and frame onto a
        // canvas — reads as a "photo pinned to the building" instead of a stock
        // image stretched flat onto a low-poly box
        const img = baseTex.image;
        const texAspect = img.width / img.height;
        const boxAspect = w / h;
        const outW = 480;
        const outH = Math.round(outW / boxAspect);
        const canvas = document.createElement("canvas");
        canvas.width = outW; canvas.height = outH;
        const ctx = canvas.getContext("2d");
        let sx, sy, sw, sh;
        if (texAspect > boxAspect) { sh = img.height; sw = sh * boxAspect; sx = (img.width - sw) / 2; sy = 0; }
        else { sw = img.width; sh = sw / boxAspect; sx = 0; sy = (img.height - sh) / 2; }
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
        // tint toward this chapter's accent colour so the photo sits inside its palette
        ctx.globalCompositeOperation = "multiply";
        ctx.fillStyle = th.accent;
        ctx.globalAlpha = 0.16;
        ctx.fillRect(0, 0, outW, outH);
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 1;
        // vignette, so the photo fades into the facade instead of a hard edge
        const vg = ctx.createRadialGradient(outW / 2, outH / 2, outH * 0.25, outW / 2, outH / 2, outH * 0.85);
        vg.addColorStop(0, "rgba(0,0,0,0)");
        vg.addColorStop(1, "rgba(0,0,0,.4)");
        ctx.fillStyle = vg;
        ctx.fillRect(0, 0, outW, outH);
        // a simple frame, like a photo pinned up rather than a texture pasted on
        const bw = Math.max(4, outW * 0.025);
        ctx.strokeStyle = "rgba(255,255,255,.85)";
        ctx.lineWidth = bw;
        ctx.strokeRect(bw / 2, bw / 2, outW - bw, outH - bw);

        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        facadeMat.map = tex;
        facadeMat.needsUpdate = true;
      });
    } else if (windows) {
      const winMat = M("#cfe8ff", { emissive: "#9fd3ff", emissiveIntensity: 0.25, roughness: 0.2 });
      const cols = Math.max(2, Math.floor(w / 1.4));
      const rows = Math.max(1, Math.floor((h - 1.6) / 1.4));
      for (let i = 0; i < cols; i++)
        for (let j = 0; j < rows; j++) {
          const wm = new THREE.Mesh(G.box, winMat);
          wm.scale.set(0.7, 0.8, 0.05);
          wm.position.set(-w / 2 + (i + 0.5) * (w / cols), 1.2 + j * 1.4, 1.52);
          g.add(wm);
        }
    }
    if (sign) {
      const t = textPlane(sign, 1.0, { font: 90, bg: th.accent, color: "#fff", pad: 30, strokeW: 6, stroke: "rgba(0,0,0,.3)" });
      t.position.set(0, h + 0.7, 1.4);
      const pole = new THREE.Mesh(G.box, M("#333"));
      pole.scale.set(0.15, 0.6, 0.15);
      pole.position.set(0, h + 0.1, 1.2);
      g.add(t, pole);
    }
    g.position.set(x, 0, z);
    this.group.add(g);
    return g;
  }

  gate(x, ch, idx, th) {
    const g = new THREE.Group();
    const pMat = M("#ecf0f1", { roughness: 0.4 });
    [-1, 1].forEach((s) => {
      const p = new THREE.Mesh(G.box, pMat);
      p.scale.set(0.5, 5, 0.5);
      p.position.set(1.8 * s, 2.5, 0);
      p.castShadow = true;
      g.add(p);
    });
    const beam = new THREE.Mesh(G.box, M(th.accent, { emissive: th.accent, emissiveIntensity: 0.3 }));
    beam.scale.set(4.3, 0.6, 0.6);
    beam.position.y = 5.1;
    beam.castShadow = true;
    g.add(beam);
    const t = textPlane(`MILESTONE · ${ch.year}`, 0.42, { font: 60, color: "#fff", pad: 10 });
    t.position.set(0, 5.1, 0.32);
    g.add(t);
    // flag
    const pole = new THREE.Mesh(G.cyl, M("#bdc3c7", { metalness: 0.6, roughness: 0.3 }));
    pole.scale.set(0.05, 2, 0.05);
    pole.position.set(0, 6.4, 0);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.65, 10, 1), new THREE.MeshStandardMaterial({ color: th.accent, side: THREE.DoubleSide }));
    flag.position.set(0.55, 7.0, 0);
    g.add(pole, flag);
    // glowing ring
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.06, 8, 48), new THREE.MeshBasicMaterial({ color: th.accent, transparent: true, opacity: 0.7 }));
    ring.position.y = 2.3;
    g.add(ring);
    g.position.set(x, 0, -0.2);
    this.group.add(g);
    this.animated.push({ type: "flag", mesh: flag, ring, base: flag.geometry.attributes.position.array.slice() });
    this.gates.push({ x, idx, reached: false, group: g });
  }

  // ---------- build all chapters ----------
  build() {
    const chapters = this.journey.chapters;
    let x = -6;
    // a little safe ground before the very start
    this.ground(-20, -6, chapters[0].theme);
    chapters.forEach((ch, idx) => {
      const r = rng(1000 + idx * 7919);
      const th = ch.theme;
      const d = ch.difficulty || idx + 1;
      const len = 70 + d * 7;
      const start = x;
      const end = start + len;
      const hind = ch.hindrances;
      let hi = Math.floor(r() * hind.length);
      const nextHind = () => hind[hi++ % hind.length];

      // --- opening zone: landmark building + sign ---
      const office = d >= 5;
      this.ground(x, x + 12, th);
      this.building(x + 6, -6, office ? 9 : 11, office ? 10 + d : 6, office ? "#5d6d7e" : "#d7ccc8", ch.sign, th, true, ch.photoURL);
      x += 12;

      // --- sections ---
      while (x < end - 14) {
        const type = r();
        const segLen = 7 + Math.floor(r() * 6);
        const segStart = x;
        if (type < 0.22) {
          // ground with a gap after
          this.ground(x, x + segLen, th);
          for (let i = 1; i < segLen - 1; i += 1.2) if (r() < 0.35) this.coin(x + i, 0.9);
          if (r() < 0.35 + d * 0.06) this.enemy(x + segLen * 0.6, x + 0.6, x + segLen - 0.6, nextHind(), th, 1.1 + d * 0.15);
          x += segLen;
          const gap = 1.8 + r() * Math.min(1.4, 0.5 + d * 0.15);
          // coins arc over the gap
          for (let i = 0; i < 3; i++) this.coin(x + gap * (0.2 + i * 0.3), 2.2 + Math.sin((i / 2) * Math.PI) * 0.9);
          x += gap;
        } else if (type < 0.42) {
          // floating platforms with coins
          this.ground(x, x + segLen + 2, th);
          const py = 2.6 + r() * 0.6;
          const pw = 3 + Math.floor(r() * 2);
          this.block(x + 2, py, pw, 0.5, new THREE.Color(th.dirt).offsetHSL(0, 0, 0.12), "platform");
          for (let i = 0; i < pw; i++) this.coin(x + 2.5 + i, py + 1.1);
          if (r() < 0.5) this.enemy(x + segLen - 1, x + 0.6, x + segLen + 1.4, nextHind(), th, 1.1 + d * 0.15);
          x += segLen + 2;
        } else if (type < 0.6) {
          // hurdle wall labelled with a hindrance
          this.ground(x, x + segLen, th);
          const h = Math.min(2.0, 1.0 + r() * 0.5 + d * 0.1);
          this.hurdle(x + segLen / 2, h, nextHind(), th);
          this.coin(x + segLen / 2 + 0.55, h + 1.3);
          x += segLen;
        } else if (type < 0.78) {
          // question blocks, with an occasional Power Block for a timed Blaster
          this.ground(x, x + segLen + 1, th);
          const qx = x + 2;
          const n = 2 + Math.floor(r() * 3);
          const powerSlot = r() < 0.35 ? Math.floor(r() * n) : -1;
          for (let i = 0; i < n; i++) {
            if (i === powerSlot) this.powerBlock(qx + i * 0.95, 3.0, th);
            else if (i % 2 === 0) this.questionBlock(qx + i * 0.95, 3.0, th);
            else this.block(qx + i * 0.95, 3.0, 0.95, 0.95, new THREE.Color(th.dirt).offsetHSL(0, 0, 0.08), "brick");
          }
          if (r() < 0.4 + d * 0.05) this.enemy(x + segLen - 1, x + 0.6, x + segLen + 0.4, nextHind(), th, 1.1 + d * 0.15);
          x += segLen + 1;
        } else if (type < 0.84) {
          // rockwall — too tall to jump; needs the Titan form to smash through
          this.ground(x, x + segLen, th);
          const h = Math.min(3.4, 2.8 + r() * 0.4);
          this.rockwall(x + segLen / 2, h, nextHind(), th);
          this.coin(x + segLen / 2 + 0.65, h + 1.1);
          x += segLen;
        } else if (type < 0.89) {
          // frostwall — needs the Pyra form to melt through
          this.ground(x, x + segLen, th);
          const h = Math.min(3.4, 2.8 + r() * 0.4);
          this.frostwall(x + segLen / 2, h, nextHind(), th);
          this.coin(x + segLen / 2 + 0.65, h + 1.1);
          x += segLen;
        } else if (type < 0.94) {
          // circuit gate — needs the Voltrex form to dash through
          this.ground(x, x + segLen, th);
          const h = Math.min(3.4, 2.8 + r() * 0.4);
          this.circuitGate(x + segLen / 2, h, nextHind(), th);
          this.coin(x + segLen / 2 + 0.65, h + 1.1);
          x += segLen;
        } else if (type < 0.98) {
          // a gap too wide to clear normally — glide across it as Skyfin
          this.ground(x, x + segLen, th);
          x += segLen;
          const gap = 7.5 + r() * 2.5;
          const lbl = makeLabel("Glide gap · needs Skyfin", 0.42, { font: 48, bg: "rgba(0,0,0,.72)", color: "#aed6f1", pad: 16 });
          lbl.position.set(x + gap / 2, 3.6, 0.3);
          this.group.add(lbl);
          for (let i = 0; i < 4; i++) this.coin(x + gap * (0.15 + i * 0.23), 2.0 + Math.sin((i / 3) * Math.PI) * 1.2);
          x += gap;
        } else {
          // staircase up & down (a climb)
          const steps = 3 + Math.min(2, Math.floor(d / 3));
          this.ground(x, x + steps * 2 + 5, th);
          const col = new THREE.Color(th.dirt).offsetHSL(0, 0, 0.05);
          for (let i = 0; i < steps; i++) this.block(x + 1 + i, 0, 1, i + 1, col, "stair");
          for (let i = 0; i < steps; i++) this.block(x + 1 + steps + i, 0, 1, steps - i, col, "stair");
          this.coin(x + steps + 0.5, steps + 1.0);
          this.coin(x + steps + 1.5, steps + 1.0);
          this.coin(x + steps + 1.0, steps + 1.9);
          x += steps * 2 + 5;
          if (d >= 3 && r() < 0.6) {
            // gap after the stairs
            x += 2 + r();
          }
        }
        // background decoration for this section
        for (let i = segStart; i < x; i += 3 + r() * 4) {
          if (office && r() < 0.7) {
            const h = 6 + r() * 12;
            this.building(i, -10 - r() * 8, 3 + r() * 3, h, new THREE.Color().setHSL(0.6, 0.08, 0.3 + r() * 0.25), null, th);
          } else {
            this.tree(i, -2.8 - r() * 5, th, r);
          }
        }
      }

      // --- finish zone with gate ---
      this.ground(x, x + 14, th);
      this.gate(x + 7, ch, idx, th);
      for (let i = 0; i < 4; i++) this.coin(x + 2 + i * 0.9, 1.0);
      x += 14;
      this.chapters.push({ start, end: x, cfg: ch, gateX: x - 7 });
    });
    // a little ground after the final gate
    this.ground(x, x + 30, chapters[chapters.length - 1].theme);
    this.endX = x;
    this.startX = this.chapters[0].start;

    // far hills & clouds per chapter
    this.chapters.forEach((c, idx) => {
      const r = rng(77 + idx * 31);
      const th = c.cfg.theme;
      for (let x = c.start - 10; x < c.end + 10; x += 14 + r() * 10) {
        const hill = new THREE.Mesh(G.poly, M(new THREE.Color(th.ground).offsetHSL(0, -0.15, 0.05), { roughness: 1 }));
        const s = 10 + r() * 12;
        hill.scale.set(s * 1.4, s * 0.6, s * 0.5);
        hill.position.set(x, -2, -40 - r() * 10);
        this.group.add(hill);
      }
      for (let x = c.start; x < c.end; x += 12 + r() * 12) this.cloud(x, 9 + r() * 5, -20 - r() * 10, r);
    });
  }

  cloud(x, y, z, r) {
    const g = new THREE.Group();
    const m = M("#ffffff", { roughness: 1, emissive: "#ffffff", emissiveIntensity: 0.25 });
    const n = 3 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const p = new THREE.Mesh(G.polyLow, m);
      const s = 1 + r() * 1.2;
      p.scale.set(s * 1.3, s, s);
      p.position.set(i * 1.4 - n * 0.7, r() * 0.6, 0);
      g.add(p);
    }
    g.position.set(x, y, z);
    this.group.add(g);
    this.animated.push({ type: "cloud", mesh: g, base: x, sp: 0.2 + r() * 0.3 });
  }

  chapterAt(x) {
    for (let i = 0; i < this.chapters.length; i++) if (x < this.chapters[i].end) return i;
    return this.chapters.length - 1;
  }

  // ---------- per-frame ----------
  update(dt, t) {
    for (const c of this.coins) if (!c.taken) c.mesh.rotation.z += dt * 3;
    for (const a of this.animated) {
      if (a.type === "flag") {
        const pos = a.mesh.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const bx = a.base[i * 3];
          pos.setZ(i, Math.sin(t * 5 + bx * 4) * 0.12 * (bx + 0.55));
        }
        pos.needsUpdate = true;
        a.ring.rotation.y = t * 1.5;
      } else if (a.type === "cloud") {
        a.mesh.position.x = a.base + Math.sin(t * 0.1 * a.sp) * 3;
      }
    }
    for (const s of this.solids) {
      if (s.type === "question" && s.bump > 0) {
        s.bump = Math.max(0, s.bump - dt * 4);
        s.mesh.position.y = s.baseY + Math.sin(s.bump * Math.PI) * 0.3;
      }
    }
  }
}
