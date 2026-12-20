/*
 * ============================================================
 *  JOURNEY CONFIG  —  edit this file to personalise the game
 * ============================================================
 *  Everything about YOU lives here: your look, your milestones,
 *  the hindrances in each chapter, and the achievement text.
 *  No need to touch the engine code to change the story.
 */
window.JOURNEY = {
  player: {
    name: "Your Name",          // shown on the title screen and the ending
    tagline: "From Class 10 to VegaPay",

    // ---- How your character looks (hex colours) ----
    skinTone: "#c68863",        // try "#e0ac69", "#8d5524", "#f1c27d"
    hairColor: "#1b1410",
    hairStyle: "short",         // "short" | "spiky" | "side-part" | "bald"
    beard: "stubble",           // "none" | "stubble" | "full"
    glasses: false,
    eyeColor: "#2b1a10",

    // Optional: a realistic 3D avatar (.glb). Put the file in /assets
    // and set e.g. avatarModel: "assets/me.glb". Leave null to use the
    // built-in character above. (Needs the local server — see README.)
    avatarModel: null,
    avatarModelScale: 1.0,
  },

  // Each chapter = one level. The player ends a level by reaching the
  // gate, which unlocks the achievement popup.
  // outfit: what you wear during that chapter (beard: false hides the beard)
  // growth: how tall you are (you literally grow through the game)
  chapters: [
    {
      year: "2016",
      level: "Class 10 · Board Exams",          // shown while playing
      title: "Class 10th — Passed!",
      place: "School",
      intro: "Where it all began. Board exams loom large.",
      achievement:
        "Cleared the Class 10 board exams in 2016. The first big milestone — and proof that consistency pays off.",
      hindrances: ["Board Exam Fear", "Maths Doubts", "Late-night Study", "Tuition Rush", "Class Bully"],
      collectible: "Knowledge",
      sign: "SCHOOL",
      photoURL: "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/87/Ida_B_Wells_High_School_San_Francisco_January_2013_002.jpg/1280px-Ida_B_Wells_High_School_San_Francisco_January_2013_002.jpg",
      growth: 0.78,
      outfit: { shirt: "#f4f6f8", pants: "#1f2f5c", shoes: "#111111", tie: "#9b1c1c", backpack: "#2f6fb0", beard: false },
      theme: { skyTop: "#7ec8f5", skyBottom: "#dff3ff", ground: "#6bbf59", dirt: "#8a5a3b", enemy: "#c0392b", accent: "#f1c40f" },
      difficulty: 1,
    },
    {
      year: "2018",
      level: "Class 12 · Boards + Entrance",          // shown while playing
      title: "Class 12th — Passed!",
      place: "Senior Secondary",
      intro: "PCM, boards and entrance prep — all at once.",
      achievement:
        "Completed Class 12 in 2018 while juggling board exams and entrance preparation.",
      hindrances: ["PCM Pressure", "Boards + Entrance", "Distractions", "Practical Files", "Senior Bully"],
      collectible: "Knowledge",
      sign: "CLASS XII",
      photoURL: "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/87/Ida_B_Wells_High_School_San_Francisco_January_2013_002.jpg/1280px-Ida_B_Wells_High_School_San_Francisco_January_2013_002.jpg",
      growth: 0.86,
      outfit: { shirt: "#dfe9f5", pants: "#2b2b2b", shoes: "#1a1a1a", tie: "#1d3d7a", backpack: "#7a3db0", beard: false },
      theme: { skyTop: "#f6a96b", skyBottom: "#ffe6c7", ground: "#8bc34a", dirt: "#7b5034", enemy: "#8e44ad", accent: "#ff7043" },
      difficulty: 2,
    },
    {
      year: "Kota",
      level: "Allen · Kota",          // shown while playing
      title: "Allen, Kota — Coaching",
      place: "Kota, Rajasthan",
      intro: "Away from home, among the toughest competition in the country.",
      achievement:
        "Survived and grew through coaching at Allen, Kota — discipline, resilience and a thousand mock tests.",
      hindrances: ["Homesickness", "Weekly Tests", "Competition", "Burnout", "Rank Anxiety"],
      collectible: "Grit",
      sign: "ALLEN · KOTA",
      growth: 0.92,
      outfit: { shirt: "#5d6d7e", pants: "#2c3e50", shoes: "#222222", tie: null, backpack: "#c0392b", hoodie: true },
      theme: { skyTop: "#e9b872", skyBottom: "#fbe7c6", ground: "#d4a35a", dirt: "#9c6b30", enemy: "#6d4c41", accent: "#e67e22" },
      difficulty: 3,
    },
    {
      year: "B.Tech",
      level: "B.Tech CSE · LPU",          // shown while playing
      title: "B.Tech CSE — LPU",
      place: "Lovely Professional University",
      intro: "Four years of code, exams, hackathons and placements.",
      achievement:
        "Graduated with a B.Tech in Computer Science & Engineering from LPU after 4 years of learning to build things.",
      hindrances: ["Semester Exams", "Bugs", "Backlogs", "Assignments", "Placement Season"],
      collectible: "Skills",
      sign: "LPU",
      photoURL: "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4b/Hallidie_Building_in_San_Francisco_dllu.jpg/1280px-Hallidie_Building_in_San_Francisco_dllu.jpg",
      growth: 0.97,
      outfit: { shirt: "#e67e22", pants: "#34495e", shoes: "#ecf0f1", tie: null, backpack: "#16a085" },
      theme: { skyTop: "#5dade2", skyBottom: "#d6eaf8", ground: "#58b368", dirt: "#7a4f33", enemy: "#d35400", accent: "#f39c12" },
      difficulty: 4,
    },
    {
      year: "Job #1",
      level: "Xperi · First Job",          // shown while playing
      title: "First Job — Xperi",
      place: "Xperi",
      intro: "Hello, corporate world. Time to ship real code.",
      achievement:
        "Landed the first job at Xperi — the jump from student to professional engineer.",
      hindrances: ["Imposter Syndrome", "Legacy Code", "Deadlines", "Code Review"],
      collectible: "Experience",
      sign: "XPERI",
      photoURL: "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8f/149_New_Montgomery_Street%2C_San_Francisco.jpg/1280px-149_New_Montgomery_Street%2C_San_Francisco.jpg",
      growth: 1.0,
      outfit: { shirt: "#aed6f1", pants: "#2c3e50", shoes: "#3e2723", tie: null, lanyard: "#2980b9" },
      theme: { skyTop: "#85c1e9", skyBottom: "#eaf2f8", ground: "#7f8c8d", dirt: "#566573", enemy: "#34495e", accent: "#3498db" },
      difficulty: 5,
    },
    {
      year: "Job #2",
      level: "Asper · Second Job",          // shown while playing
      title: "Second Job — Asper",
      place: "Asper",
      intro: "Bigger scope, new stack, more ownership.",
      achievement:
        "Moved to Asper — took on bigger responsibilities and levelled up as an engineer.",
      hindrances: ["New Tech Stack", "Scaling Issues", "Tight Sprints", "Prod Bugs"],
      collectible: "Experience",
      sign: "ASPER",
      photoURL: "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8f/149_New_Montgomery_Street%2C_San_Francisco.jpg/1280px-149_New_Montgomery_Street%2C_San_Francisco.jpg",
      growth: 1.02,
      outfit: { shirt: "#ffffff", pants: "#1c2833", shoes: "#212121", tie: null, lanyard: "#8e44ad", blazer: "#34495e" },
      theme: { skyTop: "#a569bd", skyBottom: "#f4ecf7", ground: "#95a5a6", dirt: "#5d6d7e", enemy: "#4a235a", accent: "#af7ac5" },
      difficulty: 6,
    },
    {
      year: "Now",
      level: "VegaPay · Today",          // shown while playing
      title: "Current — VegaPay",
      place: "VegaPay",
      intro: "Building fintech at VegaPay. The journey continues…",
      achievement:
        "Currently at VegaPay, building the future of payments. Still growing — the best levels are yet to come.",
      hindrances: ["Prod Incidents", "Compliance", "3 AM On-call", "Scale", "Big Launch"],
      collectible: "Impact",
      sign: "VEGAPAY",
      photoURL: "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8f/149_New_Montgomery_Street%2C_San_Francisco.jpg/1280px-149_New_Montgomery_Street%2C_San_Francisco.jpg",
      growth: 1.05,
      outfit: { shirt: "#f8f9f9", pants: "#17202a", shoes: "#111111", tie: null, lanyard: "#27ae60", blazer: "#1b2631" },
      theme: { skyTop: "#1f3a5f", skyBottom: "#f0b27a", ground: "#2e4053", dirt: "#1b2631", enemy: "#922b21", accent: "#2ecc71" },
      difficulty: 7,
      final: true,
    },
  ],
};
