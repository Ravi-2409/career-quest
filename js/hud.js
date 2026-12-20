// DOM overlay: HUD, timeline, popups
const $ = (id) => document.getElementById(id);

export class Hud {
  constructor(journey) {
    this.journey = journey;
    const tl = $("timeline");
    const n = journey.chapters.length;
    tl.innerHTML = `<div class="track"></div><div class="fill" id="tlFill"></div>`;
    this.nodes = journey.chapters.map((c, i) => {
      const pct = ((i + 1) / n) * 100;
      const node = document.createElement("div");
      node.className = "node";
      node.style.left = pct + "%";
      const lbl = document.createElement("div");
      lbl.className = "lbl";
      lbl.style.left = pct + "%";
      lbl.textContent = c.year;
      tl.append(node, lbl);
      return node;
    });
    $("titleName").textContent = journey.player.name;
    $("titleTagline").textContent = journey.player.tagline || "";
    this.toastTimer = null;
  }

  show(id) { $(id).classList.remove("hidden"); }
  hide(id) { $(id).classList.add("hidden"); }

  setChapter(i) {
    const c = this.journey.chapters[i];
    $("chapterYear").textContent = c.year;
    $("chapterTitle").textContent = c.level || c.title;
    $("statCoinsLabel").textContent = c.collectible || "Knowledge";
    this.nodes.forEach((n, k) => {
      n.classList.toggle("done", k < i);
      n.classList.toggle("current", k === i);
    });
  }

  setProgress(f) { $("tlFill").style.width = Math.max(0, Math.min(1, f)) * 100 + "%"; }

  setStats(s) {
    $("statCoins").textContent = s.coins;
    $("statFoes").textContent = s.foes;
    $("statSetbacks").textContent = s.setbacks;
  }

  setBlaster(blaster, duration) {
    const el = $("blasterBar");
    if (!el) return;
    if (blaster > 0) {
      el.classList.remove("hidden");
      $("blasterFill").style.width = Math.max(0, blaster / duration) * 100 + "%";
    } else {
      el.classList.add("hidden");
    }
  }

  setForms(formKey, formTimer, formCooldown) {
    const DURATION = 8, COOLDOWN = 2.5;
    document.querySelectorAll("#formBar .formSlot").forEach((el) => {
      const k = el.dataset.form;
      const cool = el.querySelector(".fcool");
      el.classList.toggle("active", k === formKey);
      let frac = 0;
      if (k === formKey) frac = Math.max(0, formTimer / DURATION);
      else if (!formKey && formCooldown > 0) frac = Math.max(0, formCooldown / COOLDOWN);
      if (cool) cool.style.transform = `scaleY(${frac})`;
    });
  }

  toast(msg, ms = 1600) {
    const t = $("toast");
    t.textContent = msg;
    t.classList.remove("hidden");
    t.style.animation = "none"; void t.offsetWidth; t.style.animation = "";
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => t.classList.add("hidden"), ms);
  }

  banner(c) {
    const b = $("chapterBanner");
    $("bannerYear").textContent = c.year;
    $("bannerTitle").textContent = c.level || c.title;
    $("bannerIntro").textContent = c.intro || "";
    b.classList.remove("hidden");
    b.style.animation = "none"; void b.offsetWidth; b.style.animation = "";
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => b.classList.add("hidden"), 3300);
  }

  statsHtml(s) {
    const label = s.collectible || "Knowledge";
    return `<div><b>${s.coins}</b>${label}</div><div><b>${s.foes}</b>Hurdles beaten</div><div><b>${s.setbacks}</b>Setbacks overcome</div>`;
  }

  milestone(c, chapterStats) {
    $("msYear").textContent = c.year;
    $("msTitle").textContent = c.title;
    const res = $("msResult");
    if (c.result) { res.textContent = `🎓 ${c.result}`; res.classList.remove("hidden"); }
    else res.classList.add("hidden");
    $("msText").textContent = c.achievement;
    $("msStats").innerHTML = this.statsHtml({ ...chapterStats, collectible: c.collectible });
    this.show("milestone");
  }

  ending(total) {
    $("endName").textContent = this.journey.player.name;
    $("endList").innerHTML = this.journey.chapters
      .map((c) => `<li><b>${c.year}</b><span>${c.title}</span>${c.result ? `<em>${c.result}</em>` : ""}</li>`)
      .join("");
    $("endStats").innerHTML = this.statsHtml({ ...total, collectible: "Collected" });
    this.show("ending");
  }
}
