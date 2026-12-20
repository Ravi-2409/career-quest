// =============================================================
//  Avatar — the player character.
//  Built from simple 3D shapes and dressed per chapter (school
//  uniform -> hoodie -> casual -> office wear). Can optionally be
//  replaced by a realistic .glb model (see journey.js).
// =============================================================
import * as THREE from "three";

// flat shading everywhere by default — crisp faceted low-poly look, not smooth plastic
const mat = (color, opts = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.65, metalness: 0.0, flatShading: true, ...opts });
// a low-poly "gem" — an icosahedron is the standard low-poly stand-in for a sphere
const gem = (r, detail = 1) => new THREE.IcosahedronGeometry(r, detail);

function shade(hex, amt) {
  const c = new THREE.Color(hex);
  c.offsetHSL(0, 0, amt);
  return c;
}

export class Avatar {
  constructor(playerCfg) {
    this.cfg = playerCfg;
    this.root = new THREE.Group();      // positioned at the feet by the game
    this.facing = new THREE.Group();    // rotated to face left/right
    this.root.add(this.facing);
    this.phase = 0;
    this.blinkT = 2;
    this.growth = 1;
    this.targetGrowth = 1;
    this.model = null;                  // optional GLB
    this.mixer = null;
    this.actions = {};
    this.faceDir = 1;
    this.squash = 0;
  }

  // ---------- Procedural character ----------
  build(outfit) {
    if (this.model) return; // a GLB avatar ignores outfits
    if (this.body) {
      this.facing.remove(this.body);
      this.body.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    }
    const c = this.cfg;
    const skin = mat(c.skinTone, { roughness: 0.55 });
    const hair = mat(c.hairColor, { roughness: 0.9 });
    const shirt = mat(outfit.shirt);
    const pants = mat(outfit.pants, { roughness: 0.8 });
    const shoes = mat(outfit.shoes, { roughness: 0.4 });
    const jacketColor = outfit.blazer || (outfit.hoodie ? outfit.shirt : null);
    const sleeve = jacketColor ? mat(jacketColor) : shirt;

    const body = new THREE.Group();
    this.body = body;
    const cast = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };

    // --- legs (pivot at hip) ---
    const legGeo = new THREE.CapsuleGeometry(0.1, 0.55, 2, 6);
    const shoeGeo = new THREE.BoxGeometry(0.17, 0.11, 0.3);
    this.legs = [-1, 1].map((s) => {
      const pivot = new THREE.Group();
      pivot.position.set(0.11 * s, 0.86, 0);
      const leg = cast(new THREE.Mesh(legGeo, pants));
      leg.position.y = -0.4;
      const shoe = cast(new THREE.Mesh(shoeGeo, shoes));
      shoe.position.set(0, -0.8, 0.06);
      pivot.add(leg, shoe);
      body.add(pivot);
      return pivot;
    });

    // --- hips & torso ---
    const hips = cast(new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.08, 2, 8), pants));
    hips.rotation.z = Math.PI / 2;
    hips.scale.set(1, 1, 0.75);
    hips.position.y = 0.9;
    body.add(hips);

    const torsoMat = jacketColor ? mat(jacketColor) : shirt;
    const torso = cast(new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.34, 2, 8), torsoMat));
    torso.position.y = 1.2;
    torso.scale.set(1, 1, 0.72);
    body.add(torso);

    // collar (a little tailoring detail under a tie or blazer)
    if (outfit.tie || outfit.blazer) {
      [-1, 1].forEach((s) => {
        const c = cast(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 0.02), shirt));
        c.position.set(0.05 * s, 1.41, 0.145);
        c.rotation.set(-0.15, 0, 0.55 * s);
        body.add(c);
      });
    }

    if (outfit.blazer) {
      // shirt front + lapels
      const front = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.42), shirt);
      front.position.set(0, 1.26, 0.161);
      body.add(front);
      [-1, 1].forEach((s) => {
        const lapel = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.3), mat(shade(outfit.blazer, -0.08)));
        lapel.position.set(0.085 * s, 1.33, 0.165);
        lapel.rotation.z = -0.35 * s;
        body.add(lapel);
      });
    }
    if (outfit.hoodie) {
      const hood = cast(new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.06, 8, 20), torsoMat));
      hood.position.set(0, 1.46, -0.06);
      hood.rotation.x = Math.PI / 2.4;
      body.add(hood);
      const pocket = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.12), mat(shade(outfit.shirt, -0.06)));
      pocket.position.set(0, 1.05, 0.162);
      body.add(pocket);
    }
    if (outfit.tie) {
      const tie = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.3), mat(outfit.tie));
      tie.position.set(0, 1.27, 0.168);
      body.add(tie);
    }
    if (outfit.lanyard) {
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.012, 6, 24, Math.PI), mat(outfit.lanyard));
      strap.position.set(0, 1.38, 0.15);
      strap.rotation.z = Math.PI;
      strap.scale.set(0.8, 1.2, 1);
      body.add(strap);
      const badge = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.015), mat("#ffffff"));
      badge.position.set(0, 1.18, 0.175);
      body.add(badge);
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.03), mat(outfit.lanyard));
      stripe.position.set(0, 1.22, 0.184);
      body.add(stripe);
    }
    if (outfit.backpack) {
      const bp = cast(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.16), mat(outfit.backpack, { roughness: 0.8 })));
      bp.position.set(0, 1.18, -0.22);
      body.add(bp);
      const flap = cast(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.04), mat(shade(outfit.backpack, -0.1))));
      flap.position.set(0, 1.08, -0.31);
      body.add(flap);
    }

    // --- arms (pivot at shoulder) ---
    const armGeo = new THREE.CapsuleGeometry(0.075, 0.42, 2, 6);
    const handGeo = gem(0.078, 0);
    const fingerGeo = new THREE.CapsuleGeometry(0.016, 0.05, 2, 5);
    const bandMat = mat("#eef3f8", { emissive: "#55d6ff", emissiveIntensity: 0.7, roughness: 0.25, metalness: 0.5 });
    this.bandMat = bandMat;
    this.arms = [-1, 1].map((s) => {
      const pivot = new THREE.Group();
      pivot.position.set(0.29 * s, 1.4, 0);
      const arm = cast(new THREE.Mesh(armGeo, sleeve));
      arm.position.y = -0.24;
      const hand = cast(new THREE.Mesh(handGeo, skin));
      hand.position.y = -0.53;
      pivot.add(arm, hand);
      // fingers, so the hand doesn't read as a plain ball
      for (let i = -1; i <= 1; i++) {
        const finger = cast(new THREE.Mesh(fingerGeo, skin));
        finger.position.set(i * 0.032, -0.6, 0.045);
        finger.rotation.x = -0.25;
        pivot.add(finger);
      }
      // the Flux Band — the transformation device, worn on the right wrist
      if (s === 1) {
        const band = cast(new THREE.Mesh(new THREE.TorusGeometry(0.086, 0.023, 5, 10), bandMat));
        band.rotation.x = Math.PI / 2;
        band.position.y = -0.44;
        pivot.add(band);
        const core = cast(new THREE.Mesh(gem(0.032, 0), bandMat));
        core.position.set(0, -0.44, 0.08);
        pivot.add(core);
        this.band = band;
      }
      // the Blaster — an original arm-mounted pickup weapon, hidden until powered up
      if (s === -1) {
        const blaster = new THREE.Group();
        const blasterMat = mat("#5d6d7e", { roughness: 0.4, metalness: 0.4 });
        const tipMat = mat("#ff7043", { emissive: "#ff5722", emissiveIntensity: 0.9, roughness: 0.3 });
        const barrel = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.3, 6), blasterMat));
        barrel.rotation.z = Math.PI / 2;
        barrel.position.set(0.1, 0, 0.03);
        blaster.add(barrel);
        const grip = cast(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.11, 0.08), blasterMat));
        grip.position.set(-0.02, -0.02, 0);
        blaster.add(grip);
        const tip = cast(new THREE.Mesh(gem(0.045, 0), tipMat));
        tip.position.set(0.25, 0, 0.03);
        blaster.add(tip);
        blaster.position.set(0, -0.56, 0.06);
        blaster.rotation.y = -0.2;
        blaster.visible = false;
        pivot.add(blaster);
        this.blaster = blaster;
        this.blasterTip = tipMat;
      }
      pivot.rotation.z = 0.08 * s;
      body.add(pivot);
      return pivot;
    });

    // --- neck & head ---
    const neck = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.14, 6), skin));
    neck.position.y = 1.52;
    body.add(neck);

    const head = new THREE.Group();
    head.position.y = 1.72;
    this.head = head;
    body.add(head);

    const skull = cast(new THREE.Mesh(gem(0.2, 1), skin));
    skull.scale.set(0.92, 1.08, 0.98);
    head.add(skull);
    const jaw = cast(new THREE.Mesh(gem(0.15, 1), skin));
    jaw.position.set(0, -0.09, 0.03);
    jaw.scale.set(1, 0.85, 1);
    head.add(jaw);

    // ears
    [-1, 1].forEach((s) => {
      const ear = cast(new THREE.Mesh(gem(0.045, 0), skin));
      ear.position.set(0.185 * s, 0, -0.01);
      ear.scale.set(0.5, 1, 0.8);
      head.add(ear);
    });
    // nose
    const nose = cast(new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.08, 5), mat(shade(c.skinTone, -0.03))));
    nose.position.set(0, -0.02, 0.2);
    nose.rotation.x = Math.PI / 2.2;
    head.add(nose);
    // eyes
    const white = mat("#ffffff", { roughness: 0.3 });
    const iris = mat(c.eyeColor, { roughness: 0.2 });
    this.eyes = [-1, 1].map((s) => {
      const g = new THREE.Group();
      g.position.set(0.072 * s, 0.035, 0.165);
      const w = new THREE.Mesh(new THREE.SphereGeometry(0.038, 14, 10), white);
      w.scale.set(1, 0.85, 0.6);
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), iris);
      p.position.z = 0.02;
      g.add(w, p);
      head.add(g);
      return g;
    });
    // eyebrows
    [-1, 1].forEach((s) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.016, 0.02), hair);
      b.position.set(0.072 * s, 0.095, 0.18);
      b.rotation.z = -0.12 * s;
      head.add(b);
    });
    // smile
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.009, 6, 16, Math.PI), mat("#7a2e2e"));
    smile.position.set(0, -0.085, 0.18);
    smile.rotation.z = Math.PI;
    head.add(smile);

    // hair
    if (c.hairStyle !== "bald") {
      const cap = cast(new THREE.Mesh(new THREE.SphereGeometry(0.212, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.52), hair));
      cap.scale.set(0.95, 1.1, 1.02);
      cap.position.y = 0.012;
      cap.rotation.x = -0.25;
      head.add(cap);
      const back = cast(new THREE.Mesh(gem(0.2, 1), hair));
      back.position.set(0, 0.0, -0.04);
      back.scale.set(0.95, 1.0, 0.95);
      head.add(back);
      if (c.hairStyle === "spiky") {
        for (let i = 0; i < 9; i++) {
          const sp = cast(new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 5), hair));
          const a = (i / 8 - 0.5) * 1.6;
          sp.position.set(Math.sin(a) * 0.13, 0.2, Math.cos(a) * 0.05 - 0.02);
          sp.rotation.set(-0.3, 0, -a * 0.6);
          head.add(sp);
        }
      } else {
        // front quiff / side-part
        const quiff = cast(new THREE.Mesh(gem(0.1, 0), hair));
        quiff.position.set(c.hairStyle === "side-part" ? -0.06 : 0.02, 0.17, 0.09);
        quiff.scale.set(1.6, 0.6, 0.9);
        quiff.rotation.z = c.hairStyle === "side-part" ? 0.25 : -0.1;
        head.add(quiff);
      }
    }
    // beard
    if (c.beard && c.beard !== "none" && outfit.beard !== false) {
      const full = c.beard === "full";
      const bm = mat(c.hairColor, { roughness: 1, transparent: !full, opacity: full ? 1 : 0.4 });
      const beard = new THREE.Mesh(
        new THREE.SphereGeometry(0.158, 10, 7, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.45),
        bm
      );
      beard.position.set(0, -0.085, 0.035);
      beard.scale.set(1.02, 0.95, 1.02);
      head.add(beard);
      const stache = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.018, 0.02), bm);
      stache.position.set(0, -0.06, 0.188);
      head.add(stache);
    }
    // glasses
    if (c.glasses) {
      const fm = mat("#111111", { roughness: 0.3 });
      [-1, 1].forEach((s) => {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.008, 6, 20), fm);
        rim.position.set(0.072 * s, 0.035, 0.2);
        head.add(rim);
      });
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.008, 0.008), fm);
      bridge.position.set(0, 0.04, 0.205);
      head.add(bridge);
    }

    this.facing.add(body);
  }

  // ---------- Optional realistic GLB avatar ----------
  async loadModel(url, scale = 1) {
    const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
    const gltf = await new GLTFLoader().loadAsync(url);
    const model = gltf.scene;
    // normalise to ~1.8 units tall with feet at y=0
    const box = new THREE.Box3().setFromObject(model);
    const h = box.max.y - box.min.y || 1;
    const s = (1.8 / h) * scale;
    model.scale.setScalar(s);
    model.position.y = -box.min.y * s;
    model.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    if (this.body) this.facing.remove(this.body);
    this.body = model;
    this.model = model;
    this.facing.add(model);
    if (gltf.animations.length) {
      this.mixer = new THREE.AnimationMixer(model);
      for (const clip of gltf.animations) {
        const n = clip.name.toLowerCase();
        const key = n.includes("run") ? "run" : n.includes("walk") ? "walk" : n.includes("jump") ? "jump" : n.includes("idle") ? "idle" : null;
        if (key && !this.actions[key]) this.actions[key] = this.mixer.clipAction(clip);
      }
      if (!this.actions.idle) this.actions.idle = this.mixer.clipAction(gltf.animations[0]);
      this.actions.idle.play();
      this.current = "idle";
    }
  }

  playClip(name) {
    const next = this.actions[name] || this.actions.walk || this.actions.idle;
    if (!next || this.currentAction === next) return;
    if (this.currentAction) this.currentAction.fadeOut(0.2);
    next.reset().fadeIn(0.2).play();
    this.currentAction = next;
  }

  setGrowth(g, instant = false) {
    this.targetGrowth = g;
    if (instant) this.growth = g;
  }

  // tint the Flux Band: a form's colour while transformed, a soft idle glow
  // otherwise, dimmed while it's cooling down.
  setBandState(formColor, cooling) {
    if (!this.bandMat) return;
    if (formColor) {
      this.bandMat.emissive.set(formColor);
      this.bandMat.emissiveIntensity = 1.3;
    } else {
      this.bandMat.emissive.set("#55d6ff");
      this.bandMat.emissiveIntensity = cooling ? 0.25 : 0.8;
    }
  }

  setBlaster(visible) {
    if (this.blaster) this.blaster.visible = visible;
  }

  get height() { return 1.85 * this.growth; }

  // ---------- Per-frame animation ----------
  update(dt, st) {
    // grow smoothly toward the chapter's growth value
    this.growth += (this.targetGrowth - this.growth) * Math.min(1, dt * 3);
    const sq = this.squash;
    this.squash *= Math.pow(0.001, dt);
    this.root.scale.set(this.growth * (1 + sq * 0.25), this.growth * (1 - sq * 0.3), this.growth * (1 + sq * 0.25));

    // face left/right, but turned a little toward the camera so we see the face
    this.faceDir = st.dir;
    const targetRot = st.dir > 0 ? Math.PI / 2 - 0.55 : -Math.PI / 2 + 0.55;
    this.facing.rotation.y += (targetRot - this.facing.rotation.y) * Math.min(1, dt * 14);

    const speed = Math.abs(st.vx);
    if (this.mixer) {
      this.playClip(!st.onGround ? "jump" : speed > 6.5 ? "run" : speed > 0.3 ? "walk" : "idle");
      this.mixer.update(dt);
      return;
    }
    if (!this.legs) return;

    if (st.onGround) {
      this.phase += dt * (4 + speed * 1.6);
      const amp = Math.min(1, speed / 6) * 0.9;
      const sw = Math.sin(this.phase);
      this.legs[0].rotation.x = sw * amp;
      this.legs[1].rotation.x = -sw * amp;
      this.arms[0].rotation.x = -sw * amp * 0.9;
      this.arms[1].rotation.x = sw * amp * 0.9;
      this.body.position.y = Math.abs(Math.cos(this.phase)) * 0.06 * amp + Math.sin(performance.now() / 600) * 0.008;
      this.body.rotation.x = amp * 0.12;
    } else {
      // airborne pose
      const up = st.vy > 0;
      this.legs[0].rotation.x += ((up ? -0.9 : -0.3) - this.legs[0].rotation.x) * dt * 12;
      this.legs[1].rotation.x += ((up ? 0.5 : 0.25) - this.legs[1].rotation.x) * dt * 12;
      this.arms[0].rotation.x += ((up ? -2.6 : -1.4) - this.arms[0].rotation.x) * dt * 12;
      this.arms[1].rotation.x += ((up ? 0.6 : -1.2) - this.arms[1].rotation.x) * dt * 12;
      this.body.position.y = 0;
      this.body.rotation.x = 0.05;
    }
    // blink
    this.blinkT -= dt;
    const closed = this.blinkT < 0.12;
    if (this.blinkT < 0) this.blinkT = 2 + Math.random() * 3;
    for (const e of this.eyes) e.scale.y = closed ? 0.1 : 1;
    // head looks slightly toward camera
    this.head.rotation.y = -0.15 * st.dir;
  }
}
