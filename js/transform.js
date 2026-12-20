// =============================================================
//  Flux Band — an original transformation gadget (not affiliated
//  with any licensed character or franchise). Four original
//  creature forms, each with its own fight + puzzle-solving use.
// =============================================================
import * as THREE from "three";

// flat shading everywhere by default — matches the game's crisp faceted low-poly look
const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, flatShading: true, ...opts });
const gem = (r, detail = 0) => new THREE.IcosahedronGeometry(r, detail);

export const FORMS = {
  titan: {
    name: "Titan",
    color: "#c0392b",
    desc: "A rock-armoured brute. Smashes through rockwalls.",
    reqType: "rockwall",
  },
  skyfin: {
    name: "Skyfin",
    color: "#2980b9",
    desc: "A winged glider. Hold jump to float over wide gaps.",
    glide: true,
  },
  pyra: {
    name: "Pyra",
    color: "#e67e22",
    desc: "A living flame. Melts frostwalls.",
    reqType: "frostwall",
  },
  voltrex: {
    name: "Voltrex",
    color: "#f4d03f",
    desc: "A lightning sprinter. Dashes straight through circuit gates.",
    reqType: "circuitgate",
    dash: true,
  },
};

const cast = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };

function buildTitan() {
  const g = new THREE.Group();
  const stone = mat("#8a6a52", { roughness: 0.95 });
  const crack = mat("#e67e22", { emissive: "#ff6b35", emissiveIntensity: 1.3, roughness: 0.4 });
  const eyeMat = mat("#ffdf6b", { emissive: "#ffdf6b", emissiveIntensity: 1.4 });

  [-1, 1].forEach((s) => {
    const leg = cast(new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.48, 2, 6), stone));
    leg.position.set(0.19 * s, 0.5, 0);
    g.add(leg);
    const foot = cast(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.42), stone));
    foot.position.set(0.19 * s, 0.16, 0.1);
    g.add(foot);
  });

  const torso = cast(new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.64, 0.42), stone));
  torso.position.y = 1.05;
  g.add(torso);
  const crackStripe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.6, 0.44), crack);
  crackStripe.position.set(0.05, 1.05, 0);
  crackStripe.rotation.z = 0.2;
  g.add(crackStripe);

  const neck = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.1, 6), stone));
  neck.position.y = 1.42;
  g.add(neck);
  const head = cast(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, 0.34), stone));
  head.position.y = 1.62;
  g.add(head);
  [-1, 1].forEach((s) => {
    const eye = new THREE.Mesh(gem(0.05), eyeMat);
    eye.position.set(0.09 * s, 1.64, 0.18);
    g.add(eye);
    const browRidge = cast(new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.05, 0.08), stone));
    browRidge.position.set(0.09 * s, 1.73, 0.17);
    g.add(browRidge);

    const arm = cast(new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.46, 2, 6), stone));
    arm.position.set(0.52 * s, 1.08, 0);
    arm.rotation.z = 0.2 * s;
    g.add(arm);
    const fist = cast(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), stone));
    fist.position.set(0.62 * s, 0.74, 0);
    g.add(fist);
    const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 0.32), crack);
    knuckle.position.set(0.62 * s + 0.13 * s, 0.74, 0);
    g.add(knuckle);
  });
  return g;
}

function buildSkyfin() {
  const g = new THREE.Group();
  const skin = mat("#2e86c1", { roughness: 0.5, metalness: 0.1 });
  const belly = mat("#aed6f1", { roughness: 0.6 });
  const wingMat = new THREE.MeshStandardMaterial({
    color: "#5dade2", roughness: 0.4, transparent: true, opacity: 0.82,
    side: THREE.DoubleSide, emissive: "#1b4f72", emissiveIntensity: 0.3,
  });
  const eyeMat = mat("#fff6a8", { emissive: "#fff6a8", emissiveIntensity: 1.2 });

  const torso = cast(new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.55, 2, 7), skin));
  torso.position.y = 1.1;
  g.add(torso);
  const bellyPlate = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.4, 2, 6), belly);
  bellyPlate.position.set(0, 1.1, 0.12);
  bellyPlate.scale.z = 0.5;
  g.add(bellyPlate);

  [-1, 1].forEach((s) => {
    const wing = new THREE.Mesh(new THREE.ConeGeometry(0.85, 0.05, 3), wingMat);
    wing.rotation.z = Math.PI / 2;
    wing.rotation.y = s > 0 ? 0.35 : -0.35;
    wing.scale.set(1, 1, 1.9);
    wing.position.set(0.42 * s, 1.32, -0.05);
    g.add(wing);

    const leg = cast(new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.48, 2, 6), skin));
    leg.position.set(0.11 * s, 0.52, 0);
    g.add(leg);
    const foot = cast(new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.22, 5), skin));
    foot.rotation.x = Math.PI / 2;
    foot.position.set(0.11 * s, 0.14, 0.09);
    g.add(foot);

    const arm = cast(new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.36, 2, 6), skin));
    arm.position.set(0.24 * s, 1.14, 0);
    arm.rotation.z = 0.3 * s;
    g.add(arm);

    const eye = new THREE.Mesh(gem(0.04), eyeMat);
    eye.position.set(0.085 * s, 1.72, 0.18);
    g.add(eye);
  });

  const head = cast(new THREE.Mesh(gem(0.2, 1), skin));
  head.scale.set(0.85, 1, 1.1);
  head.position.y = 1.7;
  g.add(head);
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.32, 6), wingMat);
  fin.position.set(0, 1.96, -0.03);
  g.add(fin);
  const beak = cast(new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 8), belly));
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 1.66, 0.24);
  g.add(beak);
  return g;
}

function buildPyra() {
  const g = new THREE.Group();
  const body = mat("#7b241c", { roughness: 0.6 });
  const flame = mat("#ff7043", { emissive: "#ff5722", emissiveIntensity: 1.5, roughness: 0.3 });
  const core = mat("#ffeb3b", { emissive: "#ffeb3b", emissiveIntensity: 1.8 });

  [-1, 1].forEach((s) => {
    const leg = cast(new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.5, 2, 6), body));
    leg.position.set(0.13 * s, 0.52, 0);
    g.add(leg);
    const footFlame = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.2, 6), flame);
    footFlame.position.set(0.13 * s, 0.1, 0);
    g.add(footFlame);
  });

  const torso = cast(new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.48, 2, 7), body));
  torso.position.y = 1.05;
  g.add(torso);
  const chest = new THREE.Mesh(gem(0.1), core);
  chest.position.set(0, 1.16, 0.19);
  g.add(chest);

  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.3, 5), flame);
    fl.position.set(Math.cos(a) * 0.14, 1.52, Math.sin(a) * 0.14);
    fl.rotation.set((Math.random() - 0.5) * 0.4, 0, (Math.random() - 0.5) * 0.4);
    g.add(fl);
  }

  [-1, 1].forEach((s) => {
    const arm = cast(new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.4, 2, 6), body));
    arm.position.set(0.3 * s, 1.1, 0);
    arm.rotation.z = 0.35 * s;
    g.add(arm);
    const hand = new THREE.Mesh(gem(0.08), flame);
    hand.position.set(0.44 * s, 0.86, 0);
    g.add(hand);
    const eye = new THREE.Mesh(gem(0.04), core);
    eye.position.set(0.08 * s, 1.68, 0.17);
    g.add(eye);
  });

  const head = cast(new THREE.Mesh(gem(0.17, 1), body));
  head.position.y = 1.65;
  g.add(head);
  const crest = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.3, 8), flame);
  crest.position.set(0, 1.9, -0.02);
  g.add(crest);
  return g;
}

function buildVoltrex() {
  const g = new THREE.Group();
  const body = mat("#1c2833", { roughness: 0.5, metalness: 0.2 });
  const volt = mat("#f4d03f", { emissive: "#f4d03f", emissiveIntensity: 1.5, roughness: 0.3 });

  [-1, 1].forEach((s) => {
    const leg = cast(new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.52, 2, 6), body));
    leg.position.set(0.12 * s, 0.53, 0);
    g.add(leg);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.4, 0.03), volt);
    stripe.position.set(0.12 * s + 0.08 * s, 0.53, 0.1);
    stripe.rotation.z = 0.3 * s;
    g.add(stripe);
    const foot = cast(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.26), body));
    foot.position.set(0.12 * s, 0.1, 0.06);
    g.add(foot);
  });

  const torso = cast(new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.46, 2, 7), body));
  torso.position.y = 1.08;
  torso.scale.set(0.85, 1, 0.8);
  g.add(torso);
  for (let i = 0; i < 3; i++) {
    const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12 + i * 0.05, 0.02), volt);
    bolt.position.set(-0.02 + i * 0.07, 1.25 - i * 0.14, 0.17);
    bolt.rotation.z = 0.5;
    g.add(bolt);
  }

  [-1, 1].forEach((s) => {
    const arm = cast(new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.38, 2, 6), body));
    arm.position.set(0.26 * s, 1.14, 0);
    arm.rotation.z = 0.3 * s;
    g.add(arm);
    const hand = cast(new THREE.Mesh(gem(0.07), volt));
    hand.position.set(0.38 * s, 0.9, 0);
    g.add(hand);
    const eye = new THREE.Mesh(gem(0.035), volt);
    eye.position.set(0.07 * s, 1.63, 0.15);
    g.add(eye);
  });

  const head = cast(new THREE.Mesh(gem(0.15, 1), body));
  head.position.y = 1.58;
  head.scale.set(0.85, 1, 0.95);
  g.add(head);
  for (let i = -2; i <= 2; i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.18 - Math.abs(i) * 0.03, 5), volt);
    spike.position.set(i * 0.04, 1.78, -0.03 + Math.abs(i) * 0.01);
    spike.rotation.x = -0.25;
    g.add(spike);
  }
  return g;
}

const BUILDERS = { titan: buildTitan, skyfin: buildSkyfin, pyra: buildPyra, voltrex: buildVoltrex };

export function buildFormMesh(key) {
  const g = BUILDERS[key]();
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
