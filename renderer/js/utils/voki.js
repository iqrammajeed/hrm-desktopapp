(function (window, $) {
  if (window.__VOKI_INITIALIZED__) return;
  window.__VOKI_INITIALIZED__ = true;

  // ===========================================================================
  // 1. CONFIG  (edit these)
  // ===========================================================================
  const VOKI_CONFIG = {
    hrEmail: "hr@voctrum.com",
    approverName: "Insha Insha",
    defaultUserName: "Mohammad Iqram",
    balances: { casual: 5.5, sick: 0, unpaidUsed: 4 },
    holidays: ["2026-12-25", "2026-12-26", "2026-12-28"],

    // Neural voice. The browser never sees your API key: it calls YOUR server,
    // which calls ElevenLabs / Azure (see voki-tts-server.js).
    tts: {
      endpoint: "/api/voki/tts",   // <-- YOUR endpoint
      provider: "elevenlabs",      // "elevenlabs" | "azure"  (server decides the real voice)
      voiceId: "",                 // optional hint; the server may ignore it
      timeoutMs: 8000
    },

    // 3D avatar. Leave glbUrl empty (or let it fail) to use the built-in 3D character.
    avatar: {
      glbUrl: "/assets/voki/voki.glb", // <-- YOUR rigged female .glb (ARKit blendshapes + visemes)
      // Extra bone rotations (radians) added on top of the model's rest pose.
      // These depend on how your model is rigged, so tune them once.
      gesture: {
        armRaise: [0, 0, -1.6],   // RightArm delta when waving / celebrating
        foreWave: [0, 0, 0.55]    // RightForeArm swing amplitude while waving
      }
    },

    cdn: {
      three: "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js",
      gltf: "https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js"
    }
  };

  // ===========================================================================
  // 2. BACKEND HOOKS
  // ===========================================================================
  async function applyLeave(payload) {
    try {
      if (window.Api && typeof window.Api.post === "function") {
        await window.Api.post(
          "/Leave-CreateRequest",
          { form: { type: payload.type, shift: payload.shift || "Full Day", from: payload.from, to: payload.to, reason: payload.reason } },
          { suppressErrorToast: true }
        );
        return { success: true, live: true };
      }
    } catch (e) {
      throw e; // real API failed: let Voki show the error + "Try again"
    }
    await sleep(700);
    return { success: true, simulated: true };
  }

  async function sendEmailToHR(payload) {
    await sleep(700); // plug in your real email endpoint here
    return { success: true, to: VOKI_CONFIG.hrEmail, payload };
  }

  // ===========================================================================
  // 3. HELPERS & STATE
  // ===========================================================================
  const MUTE_KEY = "voki-muted", SEEN_KEY = "voki-seen", APPLIED_KEY = "voki-applied-dates";
  const RM = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const esc = (s) => $("<div>").text(s).html();
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  let isOpen = false;
  let isMuted = localStorage.getItem(MUTE_KEY) === "1";
  let vokiState = "idle", stateTimer = null;
  let speaking = false, speakingSim = false, audioLoading = false;
  let pendingZeroBalanceLeave = null, lastLeave = null, epoch = 0, lastFocus = null;

  const ORD = ["", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth", "thirteenth", "fourteenth", "fifteenth", "sixteenth", "seventeenth", "eighteenth", "nineteenth", "twentieth", "twenty-first", "twenty-second", "twenty-third", "twenty-fourth", "twenty-fifth", "twenty-sixth", "twenty-seventh", "twenty-eighth", "twenty-ninth", "thirtieth", "thirty-first"];
  const TYPE_NAME = { Sick: "sick", Earned: "casual", LOP: "unpaid" };

  function getUserName() {
    const u = window.Auth?.getUser?.();
    const full = [u?.fName, u?.lName].filter(Boolean).join(" ").trim() || u?.name || VOKI_CONFIG.defaultUserName;
    return full.split(/\s+/)[0] || "there";
  }
  function dateInfo(d) {
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const label = d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
    const spoken = `${d.toLocaleDateString("en-GB", { weekday: "long" })}, the ${ORD[d.getDate()]} of ${d.toLocaleDateString("en-GB", { month: "long" })}`;
    let issue = null;
    if (d.getDay() === 0) issue = "a Sunday, which is your week off";
    else if (VOKI_CONFIG.holidays.includes(iso)) issue = "a company holiday";
    return { iso, label, spoken, issue };
  }
  const getTomorrowInfo = () => { const d = new Date(); d.setDate(d.getDate() + 1); return dateInfo(d); };
  const getAppliedDates = () => { try { return JSON.parse(sessionStorage.getItem(APPLIED_KEY) || "[]"); } catch { return []; } };
  const markAppliedDate = (iso) => { const l = getAppliedDates(); if (!l.includes(iso)) { l.push(iso); sessionStorage.setItem(APPLIED_KEY, JSON.stringify(l)); } };
  function greeting(first) {
    const h = new Date().getHours();
    const part = h < 12 ? "morning" : h < 17 ? "afternoon" : "evening";
    return `Good ${part}, ${first}! How are you doing? I'm Voki, your personal assistant. I can help with leaves, attendance and more. What would you like to do today?`;
  }
  function loadScript(src) {
    return new Promise((res, rej) => {
      if (document.querySelector(`script[src="${src}"]`)) return res();
      const s = document.createElement("script");
      s.src = src; s.onload = res; s.onerror = () => rej(new Error("load " + src));
      document.head.appendChild(s);
    });
  }

  // ===========================================================================
  // 4. VOICE: neural TTS (cached) -> analyser for lip-sync -> browser fallback
  // ===========================================================================
  const T = VOKI_CONFIG.tts;
  let ttsFailures = 0, notedBasicVoice = false;
  const memCache = new Map();

  const idb = (() => {
    let dbp;
    const open = () => dbp || (dbp = new Promise((res, rej) => {
      const r = indexedDB.open("voki-tts", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("clips");
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    }));
    return {
      get: (k) => open().then((db) => new Promise((res) => { const q = db.transaction("clips").objectStore("clips").get(k); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); })).catch(() => null),
      put: (k, v) => open().then((db) => { db.transaction("clips", "readwrite").objectStore("clips").put(v, k); }).catch(() => {})
    };
  })();

  function fetchClip(text) {
    const key = `${T.provider}|${T.voiceId}|${text}`;
    if (memCache.has(key)) return memCache.get(key);
    const p = (async () => {
      const cached = await idb.get(key);
      if (cached) return cached;
      const ctl = new AbortController();
      const to = setTimeout(() => ctl.abort(), T.timeoutMs);
      try {
        const r = await fetch(T.endpoint, {
          method: "POST", credentials: "include", signal: ctl.signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, provider: T.provider, voiceId: T.voiceId })
        });
        if (!r.ok) throw new Error("tts " + r.status);
        const b = await r.blob();
        if (!b.size) throw new Error("empty audio");
        idb.put(key, b);
        return b;
      } finally { clearTimeout(to); }
    })();
    memCache.set(key, p);
    p.catch(() => memCache.delete(key));
    return p;
  }
  const splitSentences = (t) => (t.match(/[^.!?]+[.!?]*/g) || [t]).map((s) => s.trim()).filter(Boolean);
  function prefetch(text) { if (ttsFailures < 2) splitSentences(text).forEach((s) => fetchClip(s).catch(() => { ttsFailures++; })); }

  const VokiAudio = {
    ctx: null, analyser: null, el: null, data: null,
    init() {
      if (this.ctx) return;
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256; this.analyser.smoothingTimeConstant = 0.55;
      this.el = new window.Audio();
      const src = this.ctx.createMediaElementSource(this.el);
      src.connect(this.analyser); this.analyser.connect(this.ctx.destination);
      this.data = new Uint8Array(this.analyser.frequencyBinCount);
    },
    resume() { this.init(); if (this.ctx.state === "suspended") this.ctx.resume(); },
    // returns {level 0..1, low 0..1 (share of low-frequency energy)}
    read() {
      if (!this.analyser) return { level: 0, low: 0.4 };
      this.analyser.getByteFrequencyData(this.data);
      const avg = (a, b) => { let s = 0; for (let i = a; i < b; i++) s += this.data[i]; return s / (b - a) / 255; };
      const lo = avg(2, 10), hi = avg(10, 40);
      return { level: clamp((lo * 0.7 + hi * 0.9) * 2.1, 0, 1), low: clamp(lo / (lo + hi + 0.001), 0, 1) };
    }
  };

  let speakEpoch = 0, speechChain = Promise.resolve(), currentStop = null, wordHi = null;

  function showCaption(sentence) {
    const words = sentence.split(/\s+/);
    $("#voki-live-caption").removeClass("hidden").html(words.map((w, i) => `<span data-w="${i}" class="text-white/55">${esc(w)}</span>`).join(" "));
    return words.length;
  }
  function highlight(n) {
    $("#voki-live-caption span").each(function (i) { this.className = i <= n ? "font-bold text-white" : "text-white/55"; });
  }
  function playBlob(blob, words) {
    return new Promise((res) => {
      const el = VokiAudio.el, url = URL.createObjectURL(blob);
      let iv;
      const done = () => { clearInterval(iv); el.onended = el.onerror = null; URL.revokeObjectURL(url); currentStop = null; res(); };
      currentStop = () => { try { el.pause(); } catch {} done(); };
      el.onended = el.onerror = done;
      el.src = url;
      iv = setInterval(() => { if (el.duration > 0) highlight(Math.floor((el.currentTime / el.duration) * words)); }, 70);
      el.play().catch(done);
    });
  }
  function browserVoice() {
    if (!("speechSynthesis" in window)) return null;
    const voices = speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang));
    const male = /(^|\s)(David|Mark|Alex|Daniel|Fred|George|James|Guy|Ryan|Male)(\s|$)/i;
    const prefs = ["Aria Online", "Jenny Online", "Google UK English Female", "Samantha", "Microsoft Zira", "Karen", "Moira", "Tessa", "Victoria"];
    for (const n of prefs) { const v = voices.find((x) => x.name.includes(n)); if (v) return v; }
    return voices.find((v) => !male.test(v.name) && /female|woman/i.test(v.name)) || voices.find((v) => !male.test(v.name)) || null;
  }
  if ("speechSynthesis" in window) speechSynthesis.onvoiceschanged = () => {};

  function speakBrowser(sentence, my) {
    return new Promise((res) => {
      if (!("speechSynthesis" in window)) return res();
      const u = new SpeechSynthesisUtterance(sentence);
      const v = browserVoice(); if (v) u.voice = v;
      u.rate = 1; u.pitch = 1; u.volume = 1;
      speakingSim = true;
      currentStop = () => { speechSynthesis.cancel(); };
      u.onend = u.onerror = () => { speakingSim = false; currentStop = null; res(); };
      speechSynthesis.speak(u);
    });
  }

  async function speakNow(text, my) {
    const sentences = splitSentences(text);
    if (isMuted) {
      showCaption(text); highlight(99);
      await sleep(Math.min(4500, 1200 + text.length * 40));
      return;
    }
    speaking = true; $("#voki-stop-speak").removeClass("hidden");
    try {
      VokiAudio.resume();
      for (let i = 0; i < sentences.length; i++) {
        if (my !== speakEpoch) return;
        const s = sentences[i], words = showCaption(s);
        let usedBrowser = false;
        if (ttsFailures < 2) {
          try {
            const p = fetchClip(s);
            const slow = setTimeout(() => { audioLoading = true; }, 250);
            const blob = await p.finally(() => { clearTimeout(slow); audioLoading = false; });
            if (my !== speakEpoch) return;
            await playBlob(blob, words);
          } catch { ttsFailures++; usedBrowser = true; }
        } else usedBrowser = true;
        if (usedBrowser) {
          if (!notedBasicVoice) { notedBasicVoice = true; $("#voki-voice-note").removeClass("hidden"); }
          if (my !== speakEpoch) return;
          highlight(99);
          await speakBrowser(s, my);
        }
        if (my !== speakEpoch) return;
        await sleep(160);
      }
    } finally {
      if (my === speakEpoch) { speaking = false; speakingSim = false; $("#voki-stop-speak").addClass("hidden"); setTimeout(() => { if (!speaking) $("#voki-live-caption").addClass("hidden"); }, 900); }
    }
  }
  function speak(text) {
    const my = speakEpoch;
    speechChain = speechChain.then(() => (my === speakEpoch ? speakNow(text, my) : null)).catch(() => {});
    return speechChain;
  }
  function stopSpeaking() {
    speakEpoch++;
    if (currentStop) currentStop();
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    speaking = false; speakingSim = false; audioLoading = false;
    $("#voki-stop-speak").addClass("hidden");
    $("#voki-live-caption").addClass("hidden");
  }

  // ===========================================================================
  // 5. STATES + 3D STAGE (three.js, lazy-loaded on first open)
  // ===========================================================================
  function setVokiState(s) {
    vokiState = s; clearTimeout(stateTimer);
    if (s === "waving") stateTimer = setTimeout(() => setVokiState("idle"), 3200);
    if (s === "success") stateTimer = setTimeout(() => setVokiState("idle"), 3400);
    if (s === "concerned") stateTimer = setTimeout(() => setVokiState("idle"), 4200);
  }

  const TARGETS = {
    idle: { smile: 0.5 },
    waving: { wave: 1, smile: 0.95 },
    success: { raise: 1, smile: 1, brow: 0.25 },
    concerned: { smile: -0.4, brow: 0.8, tilt: 0.07 },
    thinking: { smile: 0.25, tilt: -0.1, brow: 0.25, lookX: -0.5, lookY: -0.6 }
  };
  const P = { wave: 0, raise: 0, tilt: 0, nod: 0, brow: 0, smile: 0.5, mouth: 0, lowMix: 0.4, blink: 0, lookX: 0, lookY: 0, breathe: 0, m: RM ? 0.3 : 1 };
  const mouse = { x: 0, y: 0 };
  const Stage = { loading: null, raf: 0, ready: false, renderer: null, scene: null, camera: null, rig: null };

  function ensureStage() {
    if (Stage.loading) return Stage.loading;
    Stage.loading = (async () => {
      try {
        await loadScript(VOKI_CONFIG.cdn.three);
        await loadScript(VOKI_CONFIG.cdn.gltf);
      } catch (e) { console.warn("Voki: three.js failed to load", e); $("#voki-skel").text("Voice and chat still work."); return; }
      const THREE = window.THREE, host = document.getElementById("voki-canvas-host");
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      host.appendChild(renderer.domElement);
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
      scene.add(new THREE.HemisphereLight(0xdfe6ff, 0x4a3f8f, 0.9));
      const key = new THREE.DirectionalLight(0xffffff, 0.95); key.position.set(2.5, 4, 4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); scene.add(key);
      const fill = new THREE.DirectionalLight(0xbcc8ff, 0.35); fill.position.set(-3, 2, 2); scene.add(fill);
      const rim = new THREE.DirectionalLight(0xc4b5fd, 0.8); rim.position.set(-1, 3, -4); scene.add(rim);
      Object.assign(Stage, { renderer, scene, camera });

      let rig, root;
      try { ({ rig, root } = await buildGlbRig(THREE, scene)); }
      catch (e) { console.info("Voki: using built-in 3D character (", e.message || e, ")"); ({ rig, root } = buildFallbackRig(THREE, scene)); }
      Stage.rig = rig;
      const box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
      const dist = (size.y * 1.1 / 2) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      camera.position.set(c.x, c.y + size.y * 0.03, c.z + dist + size.z); camera.lookAt(c.x, c.y, c.z);

      const resize = () => { const w = host.clientWidth || 400, h = host.clientHeight || 300; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); };
      resize(); new ResizeObserver(resize).observe(host);
      Stage.ready = true; $("#voki-skel").addClass("hidden");
      if (isOpen) startLoop();
    })();
    return Stage.loading;
  }

  function buildGlbRig(THREE, scene) {
    return new Promise((resolve, reject) => {
      const url = VOKI_CONFIG.avatar.glbUrl;
      if (!url) return reject(new Error("no glbUrl"));
      const to = setTimeout(() => reject(new Error("glb timeout")), 15000);
      new THREE.GLTFLoader().load(url, (gltf) => {
        clearTimeout(to);
        const root = gltf.scene; scene.add(root);
        const bones = {}, morphs = [], base = {};
        root.traverse((o) => {
          if (o.isBone) bones[o.name] = o;
          if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; if (o.morphTargetDictionary) morphs.push(o); }
        });
        Object.keys(bones).forEach((n) => (base[n] = bones[n].rotation.clone()));
        const mt = (n, v) => { for (const m of morphs) { const i = m.morphTargetDictionary[n]; if (i !== undefined) m.morphTargetInfluences[i] = v; } };
        const rot = (n, x = 0, y = 0, z = 0) => { const b = bones[n]; if (b) b.rotation.set(base[n].x + x, base[n].y + y, base[n].z + z); };
        const G = VOKI_CONFIG.avatar.gesture;
        resolve({
          root,
          rig: {
            apply(p, t) {
              mt("eyeBlinkLeft", p.blink); mt("eyeBlinkRight", p.blink);
              mt("jawOpen", p.mouth * 0.55);
              mt("viseme_aa", p.mouth * 0.45 * (1 - p.lowMix)); mt("viseme_O", p.mouth * 0.5 * p.lowMix);
              mt("mouthSmile", clamp(p.smile, 0, 1) * 0.6);
              mt("mouthFrownLeft", clamp(-p.smile, 0, 1) * 0.7); mt("mouthFrownRight", clamp(-p.smile, 0, 1) * 0.7);
              mt("browInnerUp", p.brow); mt("browOuterUpLeft", p.brow * 0.4); mt("browOuterUpRight", p.brow * 0.4);
              rot("Head", p.nod + p.lookY * 0.12, p.lookX * 0.3, p.tilt + Math.sin(t * 0.6) * 0.02 * p.m);
              rot("Neck", p.nod * 0.4, p.lookX * 0.1, p.tilt * 0.4);
              rot("LeftEye", p.lookY * 0.2, p.lookX * 0.25, 0); rot("RightEye", p.lookY * 0.2, p.lookX * 0.25, 0);
              rot("Spine2", p.breathe * 0.012 * p.m, Math.sin(t * 0.5) * 0.03 * p.m, 0);
              const w = Math.max(p.wave, p.raise);
              rot("RightArm", G.armRaise[0] * w, G.armRaise[1] * w, G.armRaise[2] * w + Math.sin(t * 7) * 0.08 * p.raise);
              rot("RightForeArm", 0, 0, G.foreWave[2] * Math.sin(t * 9) * p.wave);
            }
          }
        });
      }, undefined, (e) => { clearTimeout(to); reject(e); });
    });
  }

  function buildFallbackRig(THREE, scene) {
    const g = new THREE.Group(); scene.add(g);
    const M = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.55, metalness: 0 }, o));
    const skin = M(0xf1c3a1, { roughness: 0.6 }), hairM = M(0x1e1b4b, { roughness: 0.35, metalness: 0.1 }), blazer = M(0x4f46e5, { roughness: 0.5 }), pants = M(0x1e293b), shoe = M(0x7c3aed, { roughness: 0.3 });
    const add = (geo, mat, x, y, z, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; (parent || g).add(m); return m; };
    const S = (r) => new THREE.SphereGeometry(r, 28, 20), C = (a, b, h) => new THREE.CylinderGeometry(a, b, h, 24);

    // floor glow
    const fc = document.createElement("canvas"); fc.width = fc.height = 128;
    const fx = fc.getContext("2d"), gr = fx.createRadialGradient(64, 64, 4, 64, 64, 64);
    gr.addColorStop(0, "rgba(79,70,229,.45)"); gr.addColorStop(1, "rgba(79,70,229,0)"); fx.fillStyle = gr; fx.fillRect(0, 0, 128, 128);
    const floor = add(new THREE.CircleGeometry(1.2, 32), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(fc), transparent: true, depthWrite: false }), 0, 0.005, 0);
    floor.rotation.x = -Math.PI / 2; floor.castShadow = false;

    const body = new THREE.Group(); g.add(body);
    // legs + shoes
    [-0.17, 0.17].forEach((x) => { add(C(0.14, 0.115, 1.1), pants, x, 0.68, 0, body); const s = add(S(0.16), shoe, x, 0.07, 0.07, body); s.scale.set(0.85, 0.5, 1.5); });
    // torso
    const torso = add(C(0.40, 0.34, 1.1), blazer, 0, 1.7, 0, body); torso.scale.z = 0.68;
    const vee = add(new THREE.CircleGeometry(0.16, 3), M(0xffffff, { side: THREE.DoubleSide }), 0, 1.98, 0.275, body); vee.rotation.z = Math.PI; vee.castShadow = false;
    const bc = document.createElement("canvas"); bc.width = 128; bc.height = 64;
    const bx = bc.getContext("2d"); bx.fillStyle = "#fff"; bx.fillRect(0, 0, 128, 64); bx.strokeStyle = "#6366f1"; bx.lineWidth = 6; bx.strokeRect(3, 3, 122, 58);
    bx.fillStyle = "#4f46e5"; bx.font = "bold 34px sans-serif"; bx.textAlign = "center"; bx.fillText("Voki", 64, 44);
    const badge = add(new THREE.PlaneGeometry(0.2, 0.1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(bc) }), 0.2, 1.75, 0.222, body); badge.rotation.y = 0.55; badge.castShadow = false;
    // neck
    add(C(0.085, 0.095, 0.3), skin, 0, 2.28, 0, body);

    // arms (pivot at shoulder)
    const makeArm = (side) => {
      const a = new THREE.Group(); a.position.set(side * 0.46, 2.12, 0); body.add(a);
      add(S(0.13), blazer, 0, 0, 0, a);
      add(C(0.095, 0.085, 0.55), blazer, 0, -0.28, 0, a);
      const f = new THREE.Group(); f.position.set(0, -0.56, 0); a.add(f);
      add(C(0.082, 0.07, 0.5), skin, 0, -0.25, 0, f);
      add(S(0.09), skin, 0, -0.55, 0, f);
      return { a, f };
    };
    const R = makeArm(-1), L = makeArm(1); // her right arm is on viewer's left (-x)

    // head
    const head = new THREE.Group(); head.position.set(0, 2.4, 0); body.add(head);
    const face = new THREE.Group(); face.position.set(0, 0.42, 0); head.add(face);
    const skull = add(S(1), skin, 0, 0, 0, face); skull.scale.set(0.38, 0.44, 0.40);
    [-1, 1].forEach((s) => { const ear = add(S(0.06), skin, s * 0.38, -0.02, 0, face); ear.scale.set(0.5, 1, 0.8); add(S(0.018), M(0xfde047, { emissive: 0x6b5a00 }), s * 0.385, -0.1, 0.01, face); });
    // hair
    const cap = add(new THREE.SphereGeometry(0.43, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), hairM, 0, 0.06, -0.01, face); cap.rotation.x = -0.45; cap.scale.set(1.0, 1.05, 1.05);
    const back = add(S(1), hairM, 0, -0.42, -0.2, face); back.scale.set(0.42, 0.78, 0.3);
    const bang = add(S(1), hairM, 0.1, 0.28, 0.3, face); bang.scale.set(0.3, 0.13, 0.12); bang.rotation.z = 0.25;
    // eyes
    const eyes = [], pupils = [];
    [-1, 1].forEach((s) => {
      const e = add(S(0.075), M(0xffffff, { roughness: 0.2 }), s * 0.14, 0.05, 0.345, face); e.scale.z = 0.5;
      const pu = add(S(0.042), M(0x1e1b4b, { roughness: 0.1 }), 0, 0, 0.055, e); pu.scale.z = 0.5;
      add(S(0.012), M(0xffffff, { emissive: 0xffffff }), 0.014, 0.014, 0.04, pu);
      eyes.push(e); pupils.push(pu);
    });
    const brows = [-1, 1].map((s) => add(new THREE.BoxGeometry(0.1, 0.018, 0.02), hairM, s * 0.14, 0.17, 0.35, face));
    add(S(0.04), skin, 0, -0.04, 0.385, face);
    [-1, 1].forEach((s) => { const b = add(S(0.05), M(0xfb7185, { transparent: true, opacity: 0.3 }), s * 0.23, -0.07, 0.3, face); b.scale.set(1, 0.6, 0.3); b.castShadow = false; });
    // mouth: smile arc + open ellipse
    const smileG = new THREE.Group(); smileG.position.set(0, -0.115, 0.37); smileG.rotation.z = Math.PI; face.add(smileG);
    add(new THREE.TorusGeometry(0.085, 0.012, 8, 24, Math.PI), M(0xbe123c, { side: THREE.DoubleSide }), 0, 0, 0, smileG).castShadow = false;
    const open = add(S(1), M(0x7f1d1d), 0, -0.165, 0.366, face); open.scale.set(0.075, 0.02, 0.03); open.castShadow = false;

    return {
      root: g,
      rig: {
        apply(p, t) {
          const m = p.m;
          body.position.y = p.breathe * 0.012 * m; torso.scale.set(1 + p.breathe * 0.005, 1 + p.breathe * 0.009, 0.68);
          g.rotation.y = Math.sin(t * 0.5) * 0.05 * m + p.lookX * 0.1;
          head.rotation.set(p.nod + p.lookY * 0.18, p.lookX * 0.35, p.tilt + Math.sin(t * 0.6) * 0.02 * m);
          pupils.forEach((pu) => pu.position.set(p.lookX * 0.03, -p.lookY * 0.025, 0.055));
          eyes.forEach((e) => (e.scale.y = Math.max(0.08, 1 - p.blink * 0.92)));
          brows[0].position.y = brows[1].position.y = 0.17 + p.brow * 0.035;
          brows[0].rotation.z = p.brow * 0.35; brows[1].rotation.z = -p.brow * 0.35; // inner ends rise when worried
          const showOpen = p.mouth > 0.1;
          open.visible = showOpen; smileG.visible = !showOpen;
          open.scale.y = 0.02 + p.mouth * 0.075; smileG.scale.y = p.smile * 1.1 + 0.02;
          const w = Math.max(p.wave, p.raise);
          R.a.rotation.z = -0.1 + (-2.5 + 0.1) * w + Math.sin(t * 7) * 0.1 * p.raise;
          R.f.rotation.z = Math.sin(t * 9) * 0.55 * p.wave; R.f.rotation.x = -p.raise * 0.8;
          L.a.rotation.z = 0.1 + Math.sin(t * 1.2) * 0.02 * m;
        }
      }
    };
  }

  let blinkAt = 1.5, blinkT = -1, lastT = 0;
  function tick(now) {
    Stage.raf = requestAnimationFrame(tick);
    const t = now / 1000, dt = Math.min(0.05, t - lastT || 0.016); lastT = t;
    const s = audioLoading && !speaking ? "thinking" : vokiState, tgt = TARGETS[s] || TARGETS.idle, k = Math.min(1, dt * 5);
    ["wave", "raise", "tilt", "brow", "smile"].forEach((key) => { P[key] += ((tgt[key] || 0) - P[key]) * k; });
    const lx = tgt.lookX !== undefined ? tgt.lookX : mouse.x * 0.9, ly = tgt.lookY !== undefined ? tgt.lookY : mouse.y * 0.7;
    P.lookX += (lx - P.lookX) * Math.min(1, dt * 4); P.lookY += (ly - P.lookY) * Math.min(1, dt * 4);

    let level = 0;
    if (speaking && !isMuted) {
      if (speakingSim) { level = 0.35 + 0.4 * Math.abs(Math.sin(t * 11) * Math.sin(t * 5.3)); P.lowMix = 0.4 + 0.3 * Math.sin(t * 3); }
      else { const r = VokiAudio.read(); level = r.level; P.lowMix += (r.low - P.lowMix) * 0.3; }
    }
    P.mouth += ((level > 0.05 ? Math.min(1, level * 1.3) : 0) - P.mouth) * Math.min(1, dt * 20);
    P.nod = (Math.sin(t * 3.4) * 0.035 * level + Math.sin(t * 0.7) * 0.01) * P.m;
    P.breathe = Math.sin(t * 1.6);
    if (t > blinkAt && blinkT < 0) { blinkT = t; blinkAt = t + 2 + Math.random() * 4; }
    if (blinkT >= 0) { const x = (t - blinkT) / 0.16; if (x >= 1) { blinkT = -1; P.blink = 0; } else P.blink = Math.sin(x * Math.PI); }
    const browSave = P.brow; P.brow = clamp(P.brow + level * 0.2, 0, 1);

    if (Stage.rig) Stage.rig.apply(P, t);
    P.brow = browSave;
    Stage.renderer.render(Stage.scene, Stage.camera);

    $("#voki-header-wave .voki-wave-bar").each(function (i) { this.style.transform = `scaleY(${speaking ? 0.25 + level * (0.6 + 0.4 * Math.sin(t * 8 + i)) : 0.25})`; });
  }
  function startLoop() { if (!Stage.ready || Stage.raf) return; Stage.raf = requestAnimationFrame(tick); }
  function stopLoop() { cancelAnimationFrame(Stage.raf); Stage.raf = 0; }

  $(document).on("mousemove.vokiLook", (e) => { mouse.x = clamp((e.clientX / window.innerWidth - 0.5) * 2, -1, 1); mouse.y = clamp((e.clientY / window.innerHeight - 0.5) * 2, -1, 1); });

  // ===========================================================================
  // 6. MOUNT UI
  // ===========================================================================
  $("head").append(`<style id="voki-style">
    .voki-panel{transform:translateX(-105%);opacity:0;transition:transform .38s cubic-bezier(.2,.9,.25,1.05),opacity .25s;pointer-events:none}
    .voki-panel.is-open{transform:none;opacity:1;pointer-events:auto}
    @media(max-width:640px){.voki-panel{top:auto!important;height:90vh!important;max-width:none!important;border-radius:26px 26px 0 0!important;transform:translateY(105%)}.voki-panel.is-open{transform:none}}
    .voki-launcher-float{animation:vokiFloat 3.6s ease-in-out infinite}
    .voki-launcher-float::after{content:"";position:absolute;inset:-4px;border-radius:9999px;border:2px solid rgba(129,140,248,.55);animation:vokiPing 2.6s ease-out infinite}
    @keyframes vokiFloat{50%{translate:0 -5px}}
    @keyframes vokiPing{from{transform:scale(.9);opacity:.9}to{transform:scale(1.5);opacity:0}}
    .voki-wave-bar{display:block;width:3px;height:14px;border-radius:2px;background:currentColor;transform:scaleY(.25);transition:transform .08s}
    .voki-msg{animation:vokiIn .28s ease both}
    @keyframes vokiIn{from{opacity:0;transform:translateY(8px)}}
    .voki-dots{display:flex;gap:4px;padding:12px 14px!important}
    .voki-dots span{width:6px;height:6px;border-radius:9999px;background:#94a3b8;animation:vokiDot 1s infinite}
    .voki-dots span:nth-child(2){animation-delay:.15s}.voki-dots span:nth-child(3){animation-delay:.3s}
    @keyframes vokiDot{50%{transform:translateY(-4px);opacity:.5}}
    .voki-spark{position:absolute;width:6px;height:6px;border-radius:9999px;background:#a5b4fc;animation:vokiSpark 6s ease-in-out infinite}
    @keyframes vokiSpark{0%,100%{transform:translateY(0);opacity:.2}50%{transform:translateY(-18px);opacity:.9}}
    .voki-blink{animation:vokiBlink 4.5s infinite;transform-origin:center}
    @keyframes vokiBlink{0%,94%,100%{transform:scaleY(1)}97%{transform:scaleY(.1)}}
    @media(prefers-reduced-motion:reduce){.voki-launcher-float,.voki-launcher-float::after,.voki-spark,.voki-blink{animation:none}}
    .voki-stage-glow{position:absolute;inset:0;background:radial-gradient(circle at 50% 20%,rgba(99,102,241,.16),transparent 60%),radial-gradient(circle at 20% 80%,rgba(168,85,247,.10),transparent 50%);pointer-events:none;z-index:0}
    .voki-stage-vignette{position:absolute;inset:0;background:radial-gradient(circle at 50% 50%,transparent 55%,rgba(0,0,0,.14));pointer-events:none;z-index:20}
    .voki-idle-float{animation:vokiIdleFloat 7s ease-in-out infinite}
    @keyframes vokiIdleFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
    @media(prefers-reduced-motion:reduce){.voki-idle-float{animation:none}}
  </style>`);

  const AV = `<span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-600 to-violet-600 text-[10px] font-extrabold text-white">V</span>`;
  const vokiHtml = `
    <div id="voki-teaser" class="fixed bottom-[86px] right-6 z-[95] hidden rounded-2xl rounded-br-sm border border-indigo-200/80 bg-white/95 px-3.5 py-2 text-xs font-bold text-slate-800 shadow-xl backdrop-blur-md dark:border-indigo-500/30 dark:bg-slate-900/95 dark:text-white">Hi, need a hand?</div>

    <button id="voki-launcher" type="button" aria-label="Open Voki assistant" class="voki-launcher-float fixed bottom-5 right-5 z-[96] flex h-[60px] w-[60px] items-center justify-center rounded-full bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 text-white shadow-xl shadow-indigo-500/40 ring-2 ring-white/80 transition hover:scale-110 active:scale-95 dark:ring-slate-800">
      <span id="voki-unread-dot" class="${localStorage.getItem(SEEN_KEY) ? "hidden" : ""} absolute -right-0.5 -top-0.5 z-10 h-3.5 w-3.5 rounded-full border-2 border-white bg-emerald-400"></span>
      <svg id="voki-launcher-face" class="h-11 w-11" viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <defs><linearGradient id="vlH" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#312e81"/><stop offset="1" stop-color="#1e1b4b"/></linearGradient><radialGradient id="vlS" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#ffe7d6"/><stop offset="1" stop-color="#eeb894"/></radialGradient></defs>
        <path d="M10 24c-2-12 6-18 14-18s16 6 14 18c0 8-2 14-4 16H14c-2-2-4-8-4-16z" fill="url(#vlH)"/>
        <ellipse cx="24" cy="26" rx="11" ry="13" fill="url(#vlS)"/>
        <path d="M12 23c1-8 7-12 13-11 6 0 10 4 11 11-4-5-9-6-14-5-4 1-8 2-10 5z" fill="url(#vlH)"/>
        <g class="voki-blink"><ellipse cx="19.5" cy="26" rx="1.9" ry="2.3" fill="#1e1b4b"/><ellipse cx="28.5" cy="26" rx="1.9" ry="2.3" fill="#1e1b4b"/><circle cx="20.1" cy="25.2" r=".7" fill="#fff"/><circle cx="29.1" cy="25.2" r=".7" fill="#fff"/></g>
        <ellipse cx="16" cy="30" rx="2.4" ry="1.5" fill="#fb7185" opacity=".35"/><ellipse cx="32" cy="30" rx="2.4" ry="1.5" fill="#fb7185" opacity=".35"/>
        <path d="M20 32.5q4 3.4 8 0" stroke="#be123c" stroke-width="1.8" stroke-linecap="round" fill="none"/>
      </svg>
      <svg id="voki-launcher-close" class="hidden h-6 w-6" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" d="M6 18L18 6M6 6l12 12"/></svg>
    </button>

    <div id="voki-backdrop" class="fixed inset-0 z-[97] hidden bg-slate-950/45 backdrop-blur-sm"></div>

    <aside id="voki-panel" tabindex="-1" role="dialog" aria-modal="true" aria-label="Voki assistant" class="voki-panel fixed bottom-0 left-0 top-0 z-[98] flex h-screen w-full max-w-[400px] flex-col overflow-hidden border-r border-white/40 bg-white/95 shadow-2xl backdrop-blur-xl sm:rounded-r-[26px] dark:border-slate-700/70 dark:bg-slate-900/95">
      <div class="flex shrink-0 items-center justify-between border-b border-slate-200/70 px-4 py-3 dark:border-slate-800">
        <div class="flex items-center gap-2.5">
          <span class="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-xs font-extrabold text-white shadow-sm">V</span>
          <div><p class="text-sm font-extrabold leading-none text-slate-900 dark:text-white">Voki</p><p class="mt-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">Your assistant</p></div>
          <div id="voki-header-wave" class="ml-1 flex items-center gap-0.5 text-indigo-500" aria-hidden="true"><span class="voki-wave-bar"></span><span class="voki-wave-bar"></span><span class="voki-wave-bar"></span><span class="voki-wave-bar"></span></div>
        </div>
        <div class="flex items-center gap-1.5">
          <button id="voki-stop-speak" type="button" class="hidden rounded-lg bg-rose-50 px-2 py-1 text-[10px] font-bold text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">Stop</button>
          <button id="voki-mute-btn" type="button" aria-label="Toggle voice" class="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"><span id="voki-mute-icon" class="text-xs">${isMuted ? "🔇" : "🔊"}</span></button>
          <button id="voki-reset-btn" type="button" aria-label="Start over" class="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-xs text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">↺</button>
          <button id="voki-close-btn" type="button" aria-label="Close Voki" class="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-lg text-slate-500 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300">&times;</button>
        </div>
      </div>

      <div id="voki-stage" class="relative h-[300px] shrink-0 overflow-hidden bg-gradient-to-b from-indigo-100 via-violet-50 to-white dark:from-indigo-950 dark:via-slate-900 dark:to-slate-900">
        <div class="voki-stage-glow pointer-events-none"></div>
        <div class="pointer-events-none absolute left-1/2 top-6 h-48 w-48 -translate-x-1/2 rounded-full bg-indigo-400/25 blur-3xl"></div>
        <div class="voki-stage-vignette pointer-events-none"></div>
        <span class="voki-spark" style="left:12%;top:60%"></span><span class="voki-spark" style="left:84%;top:40%;animation-delay:1.4s;background:#f0abfc"></span><span class="voki-spark" style="left:22%;top:20%;animation-delay:2.8s"></span><span class="voki-spark" style="left:74%;top:72%;animation-delay:4s;background:#f0abfc"></span>
        <div id="voki-canvas-host" class="voki-idle-float absolute inset-0"></div>
        <div id="voki-skel" class="absolute inset-0 flex animate-pulse items-center justify-center text-xs font-semibold text-indigo-400">Waking Voki up...</div>
        <p id="voki-live-caption" aria-live="off" class="absolute inset-x-3 bottom-2 hidden rounded-2xl bg-slate-900/75 px-3 py-1.5 text-center text-[11px] leading-snug text-white backdrop-blur-sm"></p>
        <p id="voki-voice-note" class="absolute left-3 top-2 hidden rounded-full bg-amber-100 px-2 py-0.5 text-[9px] font-bold text-amber-700">Basic voice (neural voice unavailable)</p>
      </div>

      <div id="voki-chat" aria-live="polite" class="flex-1 space-y-3 overflow-y-auto px-4 py-4"></div>

      <div class="flex shrink-0 items-center justify-between border-t border-slate-200/70 px-4 py-2.5 text-[11px] font-semibold dark:border-slate-800">
        <button id="voki-back-menu" type="button" class="text-indigo-600 hover:underline dark:text-indigo-400">&larr; Back to menu</button>
        <button id="voki-footer-reset" type="button" class="text-slate-400 hover:text-slate-600">Start over</button>
      </div>
    </aside>`;
  $("body").append(vokiHtml);

  if (!localStorage.getItem(SEEN_KEY)) {
    setTimeout(() => { if (!isOpen) $("#voki-teaser").removeClass("hidden"); setTimeout(() => $("#voki-teaser").addClass("hidden"), 5000); }, 3000);
  }

  // ===========================================================================
  // 7. CHAT (ordered queue with typing indicator)
  // ===========================================================================
  let chain = Promise.resolve();
  const enqueue = (fn) => (chain = chain.then(fn).catch(console.error));
  const scrollChat = () => { const el = document.getElementById("voki-chat"); if (el) el.scrollTop = el.scrollHeight; };

  function addVokiMsg(html, spoken) {
    const ep = epoch;
    return enqueue(async () => {
      if (ep !== epoch) return;
      const $m = $(`<div class="voki-msg flex items-start gap-2.5">${AV}<div class="voki-dots max-w-[85%] rounded-2xl rounded-tl-sm bg-slate-100 text-xs leading-relaxed text-slate-800 dark:bg-slate-800 dark:text-slate-100"><span></span><span></span><span></span></div></div>`);
      $("#voki-chat").append($m); scrollChat();
      await sleep(Math.min(250 + (spoken || "").length * 5, 900));
      if (ep !== epoch) return;
      $m.find("div").first().removeClass("voki-dots").attr("style", "").html(html);
      scrollChat();
      if (spoken) speak(spoken);
    });
  }
  function addUserMsg(text) {
    const ep = epoch;
    return enqueue(async () => { if (ep !== epoch) return; $("#voki-chat").append(`<div class="voki-msg flex justify-end"><span class="max-w-[80%] rounded-2xl rounded-tr-sm bg-gradient-to-r from-indigo-600 to-violet-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm">${esc(text)}</span></div>`); scrollChat(); });
  }
  function addWidget(html) {
    const ep = epoch;
    return enqueue(async () => { if (ep !== epoch) return; $("#voki-chat").append(`<div class="voki-msg">${html}</div>`); scrollChat(); });
  }

  // ===========================================================================
  // 8. FLOWS
  // ===========================================================================
  function menuHtml() {
    return `<div class="grid grid-cols-1 gap-2 pt-1">
      <button type="button" data-voki-action="apply-leave" class="flex items-center justify-between rounded-2xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2.5 text-left text-xs font-bold text-indigo-700 transition hover:-translate-y-0.5 hover:bg-indigo-100 active:scale-[0.98] dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-200"><span>Apply leave</span><span class="rounded-full bg-indigo-600 px-2 py-0.5 text-[9px] font-bold text-white">Ready</span></button>
      ${["Check attendance", "Start a break", "My efficiency", "Help"].map((l) => `<button type="button" data-voki-action="soon" data-soon-label="${l}" class="flex items-center justify-between rounded-2xl border border-slate-200/70 bg-slate-50/70 px-3.5 py-2 text-left text-xs font-semibold text-slate-400 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/40"><span>${l}</span><span class="rounded-full bg-slate-200/80 px-2 py-0.5 text-[9px] font-bold text-slate-500 dark:bg-slate-700 dark:text-slate-400">Soon</span></button>`).join("")}</div>`;
  }
  function resetChat() { epoch++; stopSpeaking(); $("#voki-chat").empty(); }
  function showIntro() {
    resetChat();
    const g = greeting(getUserName());
    setVokiState("waving");
    addVokiMsg(esc(g), g);
    addWidget(menuHtml());
  }
  function showMenu(line) { addVokiMsg(esc(line), line); addWidget(menuHtml()); }

  function showApplyLeaveStep1() {
    const first = getUserName(), tmr = getTomorrowInfo();
    const line = pick([`Sure thing, ${first}! Which leave would you like to apply for?`, `On it, ${first}. Which leave do you need?`]);
    addVokiMsg(esc(line), line);
    if (tmr.issue) { const w = `Heads up: tomorrow is ${tmr.issue}. You may want to pick another date.`; addVokiMsg(esc(w), w); }
    const b = VOKI_CONFIG.balances;
    const opt = (type, cls, label, chip) => `<button type="button" data-leave-pick="${type}" class="flex items-center justify-between rounded-2xl border ${cls} px-3.5 py-2.5 text-left text-xs font-bold transition hover:-translate-y-0.5 active:scale-[0.98]"><span>${label} (${tmr.label})</span><span class="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold dark:bg-slate-800">${chip}</span></button>`;
    addWidget(`<div class="grid grid-cols-1 gap-2">
      ${opt("Sick", "border-emerald-200 bg-emerald-50/70 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300", "Tomorrow's sick leave", `${b.sick} left`)}
      ${opt("Earned", "border-indigo-200 bg-indigo-50/70 text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300", "Tomorrow's casual leave", `${b.casual} left`)}
      ${opt("LOP", "border-rose-200 bg-rose-50/70 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300", "Tomorrow's unpaid leave", `${b.unpaidUsed} used`)}
      <button type="button" id="voki-pick-custom" class="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-left text-xs font-bold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"><span>Pick another date</span><span>&rarr;</span></button></div>`);
  }

  async function executeApplyLeave(req) {
    lastLeave = req;
    const { type, from, to, shift, reason, label, spoken, issue } = req;
    const name = TYPE_NAME[type] || type.toLowerCase();
    if (issue) {
      setVokiState("concerned");
      const m = `${label} is ${issue}, so I can't apply leave for it. Pick another date?`;
      await addVokiMsg(esc(m), m);
      return addWidget(`<button type="button" id="voki-pick-custom" class="rounded-full bg-indigo-600 px-4 py-2 text-xs font-bold text-white">Pick another date</button>`);
    }
    if (getAppliedDates().includes(from)) {
      setVokiState("concerned");
      const d = `You already have a leave for ${spoken}, so I didn't create a duplicate.`;
      return addVokiMsg(esc(`You already applied a leave for ${label}. I didn't create a duplicate.`), d);
    }

    setVokiState("thinking");
    const stepId = `voki-step-${Date.now()}`;
    await addVokiMsg(esc(`Applying your ${name} leave for ${label}...`), `Got it. Applying your ${name} leave for ${spoken}.`);
    await addWidget(`<div id="${stepId}" class="space-y-1.5 rounded-2xl border border-slate-200/80 bg-white p-3 text-[11px] font-semibold dark:border-slate-700 dark:bg-slate-800/70">
      <div data-s="1" class="text-indigo-600">● Creating leave request...</div><div data-s="2" class="text-slate-400">○ Sending email to HR</div><div data-s="3" class="text-slate-400">○ Done</div></div>`);
    const step = (n, txt, cls) => $(`#${stepId} [data-s="${n}"]`).text(txt).attr("class", cls);
    try {
      await applyLeave({ type, from, to, shift, reason });
      step(1, "✓ Leave request created", "text-emerald-600"); step(2, "● Sending email to HR...", "text-indigo-600");
      await sendEmailToHR({ type, from, to, shift, reason });
      step(2, `✓ Email sent to ${VOKI_CONFIG.hrEmail}`, "text-emerald-600"); step(3, "✓ Done!", "font-bold text-emerald-700");

      markAppliedDate(from);
      window.dispatchEvent(new CustomEvent("voki:leave-applied", { detail: { type, from, to, shift, reason, status: "Pending" } }));
      setVokiState("success");
      await addVokiMsg(esc(`Done! Your ${name} leave for ${label} is applied and HR has been emailed.`), pick([`All done! Your ${name} leave for ${spoken} is applied, and I've emailed HR.`, `Done! I've applied your ${name} leave for ${spoken} and let HR know.`]));
      await addWidget(`<div class="rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-3.5 text-xs dark:border-emerald-500/30 dark:bg-emerald-500/10">
        <p class="font-extrabold text-emerald-800 dark:text-emerald-200">Leave summary</p>
        <div class="mt-1.5 space-y-0.5 text-[11px] text-slate-700 dark:text-slate-200"><p><strong>Type:</strong> ${esc(name)} &middot; <strong>Shift:</strong> ${esc(shift)}</p><p><strong>Date:</strong> ${esc(label)}</p><p><strong>Status:</strong> Pending approval &middot; <strong>Approver:</strong> ${esc(VOKI_CONFIG.approverName)}</p><p class="text-emerald-700 dark:text-emerald-300">✓ Email sent to ${esc(VOKI_CONFIG.hrEmail)}</p></div></div>`);
      await addVokiMsg("Is there anything else I can help you with?", "Is there anything else I can help you with?");
      await addWidget(`<div class="flex gap-2"><button type="button" id="voki-after-menu" class="flex-1 rounded-full bg-indigo-600 py-2 text-xs font-bold text-white">Back to menu</button><button type="button" id="voki-after-bye" class="flex-1 rounded-full border border-slate-200 bg-white py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">No, thanks</button></div>`);
      window.UI?.toast?.("Leave request submitted by Voki", "success");
    } catch (err) {
      setVokiState("concerned");
      step(1, "✕ Something went wrong", "font-bold text-rose-600");
      await addVokiMsg(esc("I couldn't submit that. Nothing was sent to HR. Want me to try again?"), "Sorry, I couldn't submit that. Nothing was sent to HR. Want me to try again?");
      await addWidget(`<div class="flex gap-2"><button type="button" id="voki-retry" class="flex-1 rounded-full bg-indigo-600 py-2 text-xs font-bold text-white">Try again</button><button type="button" id="voki-after-menu" class="flex-1 rounded-full border border-slate-200 bg-white py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">Back to menu</button></div>`);
    }
  }

  // ===========================================================================
  // 9. OPEN / CLOSE / EVENTS
  // ===========================================================================
  function openVoki() {
    isOpen = true; lastFocus = document.activeElement;
    localStorage.setItem(SEEN_KEY, "1");
    $("#voki-unread-dot, #voki-teaser").addClass("hidden");
    $("#voki-launcher-face").addClass("hidden"); $("#voki-launcher-close").removeClass("hidden");
    $("#voki-backdrop").removeClass("hidden");
    requestAnimationFrame(() => { $("#voki-panel").addClass("is-open").trigger("focus"); });
    VokiAudio.resume(); // unlocked by this click
    ensureStage().then(() => { if (isOpen) startLoop(); });
    if ($("#voki-chat").children().length === 0) {
      const first = getUserName();
      prefetch(greeting(first)); prefetch(`Sure thing, ${first}! Which leave would you like to apply for?`);
      prefetch("I'm still learning that one, check back soon!"); prefetch("Is there anything else I can help you with?"); prefetch("Bye! Have a great day ahead.");
      showIntro();
    }
  }
  function closeVoki() {
    isOpen = false; stopSpeaking(); stopLoop();
    $("#voki-panel").removeClass("is-open");
    $("#voki-launcher-face").removeClass("hidden"); $("#voki-launcher-close").addClass("hidden");
    setTimeout(() => $("#voki-backdrop").addClass("hidden"), 220);
    if (lastFocus && lastFocus.focus) lastFocus.focus(); else $("#voki-launcher").trigger("focus");
  }

  $("#voki-launcher").on("click", () => (isOpen ? closeVoki() : openVoki()));
  $("#voki-close-btn, #voki-backdrop").on("click", closeVoki);
  $("#voki-stop-speak").on("click", stopSpeaking);
  $("#voki-mute-btn").on("click", () => { isMuted = !isMuted; localStorage.setItem(MUTE_KEY, isMuted ? "1" : "0"); $("#voki-mute-icon").text(isMuted ? "🔇" : "🔊"); if (isMuted) stopSpeaking(); });
  $("#voki-reset-btn, #voki-footer-reset").on("click", showIntro);
  $("#voki-back-menu").on("click", () => showMenu("Sure, here's what I can do."));

  $(document).on("keydown.voki", (e) => {
    if (!isOpen) return;
    if (e.key === "Escape") return closeVoki();
    if (e.key === "Tab") { // focus trap
      const f = $("#voki-panel").find("button:visible, input:visible, select:visible, [tabindex]:not([tabindex='-1'])").filter(":not(:disabled)");
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  $(document).on("click", "[data-voki-action='apply-leave']", () => { addUserMsg("Apply leave"); showApplyLeaveStep1(); });
  $(document).on("click", "[data-voki-action='soon']", function () {
    addUserMsg($(this).data("soon-label"));
    const m = "I'm still learning that one, check back soon!"; addVokiMsg(esc(m), m);
  });

  $(document).on("click", "[data-leave-pick]", function () {
    const type = $(this).data("leave-pick"), tmr = getTomorrowInfo(), name = TYPE_NAME[type];
    addUserMsg(`Tomorrow's ${name} leave`);
    const req = { type, from: tmr.iso, to: tmr.iso, shift: "Full Day", reason: `${name} leave request (via Voki)`, label: tmr.label, spoken: tmr.spoken, issue: tmr.issue };
    const bal = type === "Sick" ? VOKI_CONFIG.balances.sick : type === "Earned" ? VOKI_CONFIG.balances.casual : 1;
    if (bal <= 0 && !tmr.issue) {
      pendingZeroBalanceLeave = req; setVokiState("concerned");
      const w = `Heads up, you have no ${name} leave balance left, so this may be counted as unpaid. Shall I go ahead?`;
      addVokiMsg(esc(w), w);
      addWidget(`<div class="flex gap-2"><button id="voki-confirm-zero" type="button" class="flex-1 rounded-full bg-emerald-600 py-2 text-xs font-bold text-white">Yes, apply</button><button id="voki-cancel-zero" type="button" class="flex-1 rounded-full border border-slate-200 bg-white py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">Cancel</button></div>`);
      return;
    }
    executeApplyLeave(req);
  });
  $(document).on("click", "#voki-confirm-zero", () => { if (!pendingZeroBalanceLeave) return; const p = pendingZeroBalanceLeave; pendingZeroBalanceLeave = null; addUserMsg("Yes, apply"); executeApplyLeave(p); });
  $(document).on("click", "#voki-cancel-zero", () => { pendingZeroBalanceLeave = null; addUserMsg("Cancel"); showMenu("No problem. What would you like to do instead?"); });
  $(document).on("click", "#voki-retry", () => { if (lastLeave) executeApplyLeave(lastLeave); });

  $(document).on("click", "#voki-pick-custom", () => {
    addUserMsg("Pick another date");
    const tmr = getTomorrowInfo();
    addVokiMsg("Sure, fill this in and I'll take care of the rest.", "Sure, fill this in and I'll take care of the rest.");
    addWidget(`<form id="voki-custom-leave-form" class="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 text-xs dark:border-slate-700 dark:bg-slate-800">
      <select id="vc-type" class="input-field py-1.5 text-xs"><option value="Earned">Casual (Earned)</option><option value="Sick">Sick leave</option><option value="LOP">Unpaid (LOP)</option></select>
      <select id="vc-shift" class="input-field py-1.5 text-xs"><option>Full Day</option><option>First Half</option><option>Second Half</option></select>
      <input id="vc-date" type="date" value="${tmr.iso}" required class="input-field py-1.5 text-xs" />
      <input id="vc-reason" type="text" required placeholder="Short reason..." class="input-field py-1.5 text-xs" />
      <button type="submit" class="btn-primary w-full py-2 text-xs">Submit request</button></form>`);
  });
  $(document).on("submit", "#voki-custom-leave-form", (e) => {
    e.preventDefault();
    const type = $("#vc-type").val(), shift = $("#vc-shift").val(), iso = $("#vc-date").val(), reason = $("#vc-reason").val().trim();
    const d = dateInfo(new Date(iso + "T00:00:00"));
    addUserMsg(`${TYPE_NAME[type]} leave, ${d.label}`);
    executeApplyLeave({ type, from: iso, to: iso, shift, reason, label: d.label, spoken: d.spoken, issue: d.issue });
  });

  $(document).on("click", "#voki-after-menu", () => showMenu("Of course. What else can I do for you?"));
  $(document).on("click", "#voki-after-bye", () => {
    addUserMsg("No, thanks");
    setVokiState("waving");
    const bye = "Bye! Have a great day ahead.";
    addVokiMsg(esc(bye), bye).then(() => Promise.all([speechChain, sleep(1800)])).then(() => { if (isOpen) closeVoki(); });
  });
})(window, jQuery);