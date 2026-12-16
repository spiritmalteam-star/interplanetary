// Worlds the Mirror designs itself (no preset buildings): written the way the composer will receive them.
export const ARCHITECT = {
  vaeltar: {
    title: "Vael'tar, the City That Floats", classification: "symbolic-imagined", context: "An unknown civilization, imagined — nothing here is a record.",
    setting: "cosmic", era: "future", time: "night", mood: "mysterious",
    ground: { variant: "glass", relief: 1.2, color: "#1A1830", water: "none" },
    palette: { background: "#07060F", colors: ["#E8E4FF", "#9FE8FF", "#C9B6FF", "#3A3160", "#7FD4E8"] },
    sky: { stars: 0.9, nebula: "#6A4FB0", nebulaK: 0.8, aurora: "#5FE3D0", bodies: [{ kind: "ringed", azimuth: -25, elevation: 22, size: 26, color: "#B9A6F0" }, { kind: "moon", azimuth: 40, elevation: 38, size: 6, color: "#DDF6FF" }] },
    forms: [
      { id: "spire", parts: [
        { shape: "crystal", at: [0, 0, 0], size: [3.2, 20, 3.2], material: "crystal", color: "#A8ECFF", glow: 0.35, sides: 6 },
        { shape: "ring", at: [0, 6, 0], size: [8, 0.35, 8], rot: [0, 12, 0], material: "light", color: "#C9B6FF", glow: 0.8 },
        { shape: "ring", at: [0, 11, 0], size: [6, 0.3, 6], rot: [40, -15, 0], material: "light", color: "#9FE8FF", glow: 0.8 },
        { shape: "crystal", at: [2.4, 0, 1], size: [1.2, 7, 1.2], rot: [0, 0, -14], material: "crystal", color: "#C9B6FF", sides: 5 },
        { shape: "crystal", at: [-2.2, 0, -1.2], size: [1, 5.5, 1], rot: [0, 0, 16], material: "crystal", color: "#A8ECFF", sides: 5 },
      ] },
      { id: "isle", parts: [
        { shape: "shard", at: [0, 0, 0], size: [11, 7, 9], rot: [0, 180, 0], material: "obsidian", pattern: "veins" },
        { shape: "plane", at: [0, 0, 0], size: [10, 0.4, 8], material: "obsidian", pattern: "grid", color: "#2A2450" },
        { shape: "crystal", at: [1.5, 0, 0], size: [1.6, 6, 1.6], material: "crystal", color: "#9FE8FF", glow: 0.4 },
        { shape: "crystal", at: [-2, 0, 1.5], size: [1.1, 4, 1.1], material: "crystal", color: "#C9B6FF", glow: 0.4 },
        { shape: "cloud", at: [0, -6, 0], size: [8, 4, 6], material: "light", color: "#7FD4E8", glow: 0.6 },
      ] },
      { id: "gate", parts: [
        { shape: "column", at: [-4, 0, 0], size: [1.2, 9, 1.2], material: "obsidian", sides: 5, taper: 0.55, pattern: "glyphs" },
        { shape: "column", at: [4, 0, 0], size: [1.2, 9, 1.2], material: "obsidian", sides: 5, taper: 0.55, pattern: "glyphs" },
        { shape: "arch", at: [0, 7.5, 0], size: [9.4, 3.5, 1], material: "light", color: "#C9B6FF", glow: 0.7 },
        { shape: "sphere", at: [0, 11.5, 0], size: [1, 1, 1], material: "light", color: "#FFFFFF", glow: 1 },
      ] },
      { id: "shardbloom", parts: [
        { shape: "shard", at: [0, 0, 0], size: [1, 2.4, 1], material: "crystal", color: "#9FE8FF", glow: 0.5 },
        { shape: "shard", at: [0.6, 0, 0.3], size: [0.7, 1.5, 0.7], material: "crystal", color: "#C9B6FF", glow: 0.5 },
      ] },
    ],
    landmarks: [
      { form: "spire", label: "The Listening Spire", question: "What does the spire listen to?" },
      { form: "isle", label: "The floating isles", question: "Why do the isles float?", lift: 9, arrange: { pattern: "ring", count: 5, radius: 22 }, motion: "spin", motionK: 0.25 },
      { form: "gate", label: "The Gate of Arrival", question: "" },
      { form: "shardbloom", label: "Crystal meadow", question: "", arrange: { pattern: "scatter", count: 18, radius: 12 }, motion: "pulse", motionK: 0.6 },
    ],
    people: [
      { role: "The Tall Ones", count: 6, activity: "gathered", near: 0, body: "tall", color: "#CFF6FF", glow: 0.5, height: 2.6, question: "Who are the Tall Ones?" },
      { role: "Light-bearers", count: 4, activity: "standing", near: 2, body: "orb", color: "#FFFFFF", glow: 0.9, height: 2.2 },
      { role: "A sky-serpent", count: 1, activity: "watching", near: 3, body: "serpent", color: "#9FE8FF", glow: 0.5, height: 1.4 },
    ],
    narration: [{ at: 1, text: "A civilization imagined, not remembered." }],
  },
  mycelia: {
    title: "The Glowing Forest of Mycelia", classification: "symbolic-imagined", context: "A world of living light, imagined.",
    setting: "forest", era: "timeless", time: "night", mood: "serene",
    ground: { variant: "meadow", relief: 4, color: "#1E4A44", water: "lake" },
    palette: { background: "#04090A", colors: ["#DFFCEB", "#F2C46B", "#7FE8C8", "#1E4A44", "#B48CFF"] },
    sky: { stars: 0.7, nebula: "#1F7A6A", nebulaK: 0.6, bodies: [{ kind: "moon", azimuth: 15, elevation: 30, size: 9, color: "#CFFFF0" }, { kind: "moon", azimuth: 50, elevation: 18, size: 4, color: "#FFC9E8" }] },
    forms: [
      { id: "cap", parts: [
        { shape: "column", at: [0, 0, 0], size: [1.2, 9, 1.2], material: "pearl", taper: 0.8, pattern: "flutes" },
        { shape: "sphere", at: [0, 7, 0], size: [10, 5, 10], material: "light", color: "#B48CFF", glow: 0.5, taper: 0.5, pattern: "dots" },
        { shape: "ring", at: [0, 6.8, 0], size: [9, 0.2, 9], material: "light", color: "#7FE8C8", glow: 1 },
      ] },
      { id: "pod", parts: [
        { shape: "strand", at: [0, 0, 0], size: [0.12, 2.5, 0.6], material: "foliage", color: "#3E8A70" },
        { shape: "sphere", at: [0.6, 2.3, 0], size: [0.6, 0.8, 0.6], material: "light", color: "#F2C46B", glow: 0.9 },
      ] },
      { id: "fern", parts: [
        { shape: "strand", at: [0, 0, 0], size: [0.15, 3, 1.4], rot: [0, 0, 0], material: "foliage", color: "#7FE8C8", glow: 0.3 },
        { shape: "strand", at: [0, 0, 0], size: [0.15, 2.6, 1.2], rot: [120, 0, 0], material: "foliage", color: "#7FE8C8", glow: 0.3 },
        { shape: "strand", at: [0, 0, 0], size: [0.15, 2.8, 1.3], rot: [240, 0, 0], material: "foliage", color: "#7FE8C8", glow: 0.3 },
      ] },
    ],
    landmarks: [
      { form: "cap", label: "The Mother Cap", question: "What does the Mother Cap remember?", scale: 1.4 },
      { form: "cap", label: "The ring of caps", question: "", arrange: { pattern: "ring", count: 7, radius: 26 }, scale: 0.8, motion: "pulse", motionK: 0.5 },
      { form: "pod", label: "Lantern pods", question: "", arrange: { pattern: "scatter", count: 22, radius: 16 }, motion: "sway", motionK: 0.6 },
      { form: "fern", label: "Ferns of light", question: "", arrange: { pattern: "scatter", count: 16, radius: 20 } },
    ],
    people: [
      { role: "Tree-walkers", count: 3, activity: "walking", near: 0, body: "tree", color: "#7FE8C8", glow: 0.3, height: 3.2 },
      { role: "Winged ones", count: 5, activity: "gathered", near: 0, body: "winged", color: "#F2C46B", glow: 0.4 },
      { role: "Grazers", count: 3, activity: "standing", near: 1, body: "quadruped", color: "#DFFCEB", height: 1.6 },
    ],
    narration: [],
  },
};
