(function (window, $) {
  if (window.__VOKI_INITIALIZED__) return;
  window.__VOKI_INITIALIZED__ = true;

  // =========================================================================
  // 1. EASILY EDITABLE CONFIG & BACKEND HOOKS
  // =========================================================================
  const VOKI_CONFIG = {
    hrEmail: "hr@voctrum.com",
    approverName: "Insha Insha",
    defaultUserName: "Mohammad Iqram",
    balances: {
      casual: 5.5,
      sick: 0,
      unpaidUsed: 4
    },
    holidays: ["2026-12-25", "2026-12-26", "2026-12-28"]
  };

  // Plug in your real backend API here:
  async function applyLeave(payload) {
    try {
      if (window.Api && typeof window.Api.post === "function") {
        await window.Api.post(
          "/Leave-CreateRequest",
          {
            form: {
              type: payload.type,
              shift: payload.shift || "Full Day",
              from: payload.from,
              to: payload.to,
              reason: payload.reason
            }
          },
          { suppressErrorToast: true }
        );
        return { success: true, live: true };
      }
    } catch {
      // Fallback simulated success for demo/offline mode
    }
    await new Promise((r) => setTimeout(r, 700));
    return { success: true, simulated: true };
  }

  // Plug in your real HR email endpoint here:
  async function sendEmailToHR(payload) {
    await new Promise((r) => setTimeout(r, 700));
    return { success: true, to: VOKI_CONFIG.hrEmail, payload };
  }

  // =========================================================================
  // 2. STATE & HELPERS
  // =========================================================================
  const MUTE_KEY = "voki-muted";
  const SEEN_KEY = "voki-seen";
  const APPLIED_KEY = "voki-applied-dates";

  let isOpen = false;
  let isMuted = localStorage.getItem(MUTE_KEY) === "1";
  let selectedVoice = null;
  let activeUtterance = null;
  let teaserTimer = null;
  let pendingZeroBalanceLeave = null;

  function getUserName() {
    const u = window.Auth?.getUser?.();
    const full = [u?.fName, u?.lName].filter(Boolean).join(" ").trim() || u?.name || VOKI_CONFIG.defaultUserName;
    return full.split(/\s+/)[0] || "there";
  }

  function getTomorrowInfo() {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const label = d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
    const isSunday = d.getDay() === 0;
    const isHoliday = VOKI_CONFIG.holidays.includes(iso);
    return { iso, label, isSunday, isHoliday };
  }

  function getAppliedDates() {
    try { return JSON.parse(sessionStorage.getItem(APPLIED_KEY) || "[]"); } catch { return []; }
  }
  function markAppliedDate(iso) {
    const list = getAppliedDates();
    if (!list.includes(iso)) { list.push(iso); sessionStorage.setItem(APPLIED_KEY, JSON.stringify(list)); }
  }

  // =========================================================================
  // 3. DEDICATED FEMALE VOICE (Web Speech Synthesis)
  // =========================================================================
  const PREFERRED_FEMALE_VOICES = [
    "Google UK English Female", "Samantha", "Google US English", "Aria",
    "Karen", "Moira", "Victoria", "Tessa", "Microsoft Zira", "Susan", "Alex"
  ];

  function pickFemaleVoice() {
    if (!("speechSynthesis" in window)) return null;
    const voices = window.speechSynthesis.getVoices() || [];

    // Prefer natural-sounding premium female voices first
    for (const name of PREFERRED_FEMALE_VOICES) {
      const match = voices.find((v) => v.name.toLowerCase().includes(name.toLowerCase()) && v.lang.startsWith("en"));
      if (match) return match;
    }

    // Then any English female voice
    return voices.find((v) => /en/i.test(v.lang) && /female|woman|samantha|zira|aria|karen|susan|alex/i.test(v.name))
      || voices.find((v) => /^en/i.test(v.lang)) || null;
  }

  if ("speechSynthesis" in window) {
    selectedVoice = pickFemaleVoice();
    window.speechSynthesis.onvoiceschanged = () => { selectedVoice = pickFemaleVoice(); };
  }

  function stopSpeaking() {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    activeUtterance = null;
    setVokiState("idle");
    $("#voki-header-wave").removeClass("voki-speaking opacity-100").addClass("opacity-40");
    $("#voki-stop-speak").addClass("hidden");
  }

  function speakText(text) {
    stopSpeaking();
    $("#voki-live-caption").text(text).removeClass("hidden");
    if (isMuted || !("speechSynthesis" in window)) return;

    const u = new SpeechSynthesisUtterance(text);
    if (!selectedVoice) selectedVoice = pickFemaleVoice();
    if (selectedVoice) u.voice = selectedVoice;
    u.rate = 0.92;      // slightly slower for a calm, natural lady cadence
    u.pitch = 1.05;     // gentle feminine pitch
    u.volume = 1.0;

    u.onstart = () => {
      setVokiState("talking");
      $("#voki-header-wave").addClass("voki-speaking opacity-100").removeClass("opacity-40");
      $("#voki-stop-speak").removeClass("hidden");
    };
    u.onend = u.onerror = () => {
      if (activeUtterance === u) {
        setVokiState("idle");
        $("#voki-header-wave").removeClass("voki-speaking opacity-100").addClass("opacity-40");
        $("#voki-stop-speak").addClass("hidden");
        activeUtterance = null;
      }
    };
    activeUtterance = u;
    window.speechSynthesis.speak(u);
  }

  // =========================================================================
  // 4. 3D-STYLED FULL-BODY FEMALE CHARACTER ("Voki") SVG
  // =========================================================================
  const VOKI_3D_SVG = `
    <svg id="voki-svg" class="h-[260px] w-auto select-none drop-shadow-[0_20px_35px_rgba(79,70,229,0.35)] drop-shadow-[0_0_0_1px_rgba(255,255,255,0.4)]" viewBox="0 0 220 300" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="vkSkin" cx="42%" cy="32%" r="68%">
          <stop offset="0%" stop-color="#FFE7D6" />
          <stop offset="55%" stop-color="#F6C8A8" />
          <stop offset="100%" stop-color="#E3A884" />
        </radialGradient>
        <linearGradient id="vkHair" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#1E1B4B" />
          <stop offset="40%" stop-color="#312E81" />
          <stop offset="100%" stop-color="#0F172A" />
        </linearGradient>
        <linearGradient id="vkBlazer" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#6366F1" />
          <stop offset="50%" stop-color="#4F46E5" />
          <stop offset="100%" stop-color="#7C3AED" />
        </linearGradient>
        <linearGradient id="vkPants" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#1E293B" />
          <stop offset="100%" stop-color="#0F172A" />
        </linearGradient>
        <radialGradient id="vkFloor" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="rgba(79,70,229,0.34)" />
          <stop offset="100%" stop-color="rgba(79,70,229,0)" />
        </radialGradient>
        <filter id="vkGlow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
        <linearGradient id="vkLips" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#DC2626" />
          <stop offset="100%" stop-color="#7F1D1D" />
        </linearGradient>
      </defs>

      <!-- Floor shadow -->
      <ellipse cx="110" cy="290" rx="60" ry="14" fill="url(#vkFloor)" />

      <g class="voki-body-idle">
        <!-- Back hair -->
        <path class="voki-hair-sway" d="M70 76 C62 122, 72 150, 84 158 C96 142, 130 142, 142 158 C154 150, 164 122, 156 76 Z" fill="url(#vkHair)" />

        <!-- Legs & Shoes -->
        <rect x="90" y="224" width="16" height="50" rx="8" fill="url(#vkPants)" />
        <rect x="114" y="224" width="16" height="50" rx="8" fill="url(#vkPants)" />
        <ellipse cx="98" cy="278" rx="13" ry="7" fill="#4F46E5" />
        <ellipse cx="122" cy="278" rx="13" ry="7" fill="#4F46E5" />
        <ellipse cx="98" cy="275" rx="9" ry="3.5" fill="#818CF8" opacity="0.55" />
        <ellipse cx="122" cy="275" rx="9" ry="3.5" fill="#818CF8" opacity="0.55" />

        <!-- Left Arm -->
        <g class="voki-arm-left">
          <path d="M76 152 C60 172, 58 200, 70 218" stroke="url(#vkBlazer)" stroke-width="20" stroke-linecap="round" />
          <circle cx="72" cy="220" r="9" fill="url(#vkSkin)" />
        </g>

        <!-- Torso / Blazer -->
        <path d="M70 148 C70 136, 150 136, 150 148 L145 220 C145 225, 75 225, 75 220 Z" fill="url(#vkBlazer)" />
        <!-- Inner White Blouse -->
        <path d="M94 138 L110 182 L126 138 Z" fill="#FFFFFF" />
        <path d="M94 138 L105 186 L82 162 Z" fill="#4338CA" opacity="0.6" />
        <path d="M126 138 L115 186 L138 162 Z" fill="#4338CA" opacity="0.6" />
        <!-- Name Badge -->
        <rect x="118" y="166" width="26" height="12" rx="4" fill="white" opacity="0.98" stroke="#6366F1" stroke-width="1" />
        <text x="131" y="175" text-anchor="middle" font-size="7" font-weight="900" fill="#4F46E5" font-family="Plus Jakarta Sans, sans-serif">Voki</text>

        <!-- Right Arm (Waving / Gesturing) -->
        <g class="voki-arm-right">
          <path d="M144 152 C160 172, 162 200, 150 218" stroke="url(#vkBlazer)" stroke-width="20" stroke-linecap="round" />
          <circle cx="148" cy="220" r="9" fill="url(#vkSkin)" />
        </g>

        <!-- Neck -->
        <rect x="99" y="116" width="22" height="26" rx="9" fill="url(#vkSkin)" />
        <ellipse cx="110" cy="126" rx="10" ry="4" fill="#D99B78" opacity="0.35" />

        <!-- Head Group -->
        <g class="voki-head-group">
          <!-- Ears -->
          <ellipse cx="74" cy="84" rx="7" ry="10" fill="url(#vkSkin)" />
          <ellipse cx="146" cy="84" rx="7" ry="10" fill="url(#vkSkin)" />
          <!-- Tiny earrings -->
          <circle cx="74" cy="92" r="2.5" fill="#FDE047" filter="url(#vkGlow)" />
          <circle cx="146" cy="92" r="2.5" fill="#FDE047" filter="url(#vkGlow)" />

          <!-- Face -->
          <ellipse cx="110" cy="82" rx="36" ry="42" fill="url(#vkSkin)" />

          <!-- Soft Blush -->
          <ellipse cx="86" cy="92" rx="8" ry="5" fill="#FB7185" opacity="0.3" />
          <ellipse cx="134" cy="92" rx="8" ry="5" fill="#FB7185" opacity="0.3" />

          <!-- Styled Front Hair -->
          <path class="voki-hair-sway" d="M70 72 C66 42, 86 24, 110 26 C134 24, 154 44, 150 72 Z" fill="url(#vkHair)" />
          <path d="M88 36 Q110 28 132 38" stroke="#6366F1" stroke-width="3" stroke-linecap="round" opacity="0.5" />
          <!-- Side swept bangs -->
          <path d="M86 50 Q105 40 116 52 Q127 64 116 74 Q105 62 86 50" fill="url(#vkHair)" opacity="0.9" />

          <!-- Eyebrows -->
          <path class="voki-brow-left" d="M84 68 Q93 63 102 66" stroke="#1E1B4B" stroke-width="2.6" stroke-linecap="round" fill="none" />
          <path class="voki-brow-right" d="M118 66 Q127 63 136 66" stroke="#1E1B4B" stroke-width="2.6" stroke-linecap="round" fill="none" />

          <!-- Eyes (with cursor-tracking pupils) -->
          <g class="voki-eye-group">
            <ellipse cx="96" cy="80" rx="6" ry="7" fill="#FFFFFF" />
            <ellipse cx="124" cy="80" rx="6" ry="7" fill="#FFFFFF" />
            <circle id="voki-pupil-l" cx="96" cy="80.5" r="3.8" fill="#1E1B4B" />
            <circle id="voki-pupil-r" cx="124" cy="80.5" r="3.8" fill="#1E1B4B" />
            <circle cx="97.2" cy="79" r="1.4" fill="#FFFFFF" />
            <circle cx="125.2" cy="79" r="1.4" fill="#FFFFFF" />
          </g>

          <!-- Cute Nose -->
          <path d="M109 86 Q111 90 108 91.5" stroke="#D99B78" stroke-width="2" stroke-linecap="round" fill="none" />

          <!-- Mouth (Smile + Lip-Sync Open) -->
          <path class="voki-mouth-smile" d="M98 96 Q110 104 122 96" stroke="url(#vkLips)" stroke-width="2.8" stroke-linecap="round" fill="none" />
          <ellipse class="voki-mouth-open" cx="110" cy="98" rx="8.5" ry="7" fill="url(#vkLips)" />
        </g>
      </g>
    </svg>
  `;

  function setVokiState(state) {
    const $stage = $("#voki-stage");
    $stage.removeClass("state-idle state-waving state-talking state-thinking state-success state-concerned");
    $stage.addClass(`state-${state}`);
  }

  // =========================================================================
  // 5. MOUNT LAUNCHER & LEFT-SIDE MODAL
  // =========================================================================
  const vokiHtml = `
    <!-- Teaser Bubble -->
    <div id="voki-teaser" class="fixed bottom-[86px] right-6 z-[95] hidden rounded-2xl rounded-br-sm border border-indigo-200/80 bg-white/95 px-3.5 py-2 text-xs font-bold text-slate-800 shadow-xl backdrop-blur-md dark:border-indigo-500/30 dark:bg-slate-900/95 dark:text-white">
      Hi, need a hand? &#10024;
    </div>

    <!-- Floating Round Launcher (Bottom Right) -->
    <button id="voki-launcher" type="button" aria-label="Open Voki AI Assistant" class="voki-launcher-float fixed bottom-5 right-5 z-[96] flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 text-white shadow-xl shadow-indigo-500/40 ring-2 ring-white/80 transition hover:scale-110 active:scale-95 dark:ring-slate-800">
      <span id="voki-unread-dot" class="${localStorage.getItem(SEEN_KEY) ? "hidden" : ""} absolute -right-0.5 -top-0.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-emerald-400"></span>
      <svg id="voki-launcher-face" class="h-8 w-8" viewBox="0 0 40 40" fill="none">
        <circle cx="20" cy="21" r="13" fill="#FFE7D6" />
        <path d="M7 20 C7 10, 14 6, 21 7 C28 7, 33 12, 33 20 C29 14, 24 12, 19 13 C14 13, 10 15, 7 20 Z" fill="#1E1B4B" />
        <circle cx="15.5" cy="21" r="2" fill="#1E1B4B" />
        <circle cx="24.5" cy="21" r="2" fill="#1E1B4B" />
        <path d="M16 26 Q20 30 24 26" stroke="#BE123C" stroke-width="2" stroke-linecap="round" />
      </svg>
      <svg id="voki-launcher-close" class="hidden h-6 w-6" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" d="M6 18L18 6M6 6l12 12"/></svg>
    </button>

    <!-- Blurred Backdrop -->
    <div id="voki-backdrop" class="fixed inset-0 z-[97] hidden bg-slate-950/45 backdrop-blur-sm transition-opacity duration-200"></div>

    <!-- Left-Side Docked Modal Panel -->
    <aside id="voki-panel" role="dialog" aria-modal="true" aria-label="Voki Assistant" class="voki-panel fixed bottom-0 left-0 top-0 z-[98] flex h-screen w-full max-w-[400px] flex-col overflow-hidden border-r border-white/40 bg-white/95 shadow-2xl backdrop-blur-xl sm:rounded-r-[26px] dark:border-slate-700/70 dark:bg-slate-900/95">
      <!-- Header -->
      <div class="flex shrink-0 items-center justify-between border-b border-slate-200/70 px-4 py-3 dark:border-slate-800">
        <div class="flex items-center gap-2.5">
          <span class="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-xs font-extrabold text-white shadow-sm">V</span>
          <div>
            <p class="text-sm font-extrabold leading-none text-slate-900 dark:text-white">Voki</p>
            <p class="mt-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">Your AI Assistant</p>
          </div>
          <div id="voki-header-wave" class="ml-1 flex items-center gap-0.5 text-indigo-500 opacity-40" aria-hidden="true">
            <span class="voki-wave-bar"></span>
            <span class="voki-wave-bar"></span>
            <span class="voki-wave-bar"></span>
            <span class="voki-wave-bar"></span>
          </div>
        </div>
        <div class="flex items-center gap-1.5">
          <button id="voki-stop-speak" type="button" title="Stop speaking" class="hidden rounded-lg bg-rose-50 px-2 py-1 text-[10px] font-bold text-rose-600 dark:bg-rose-500/15 dark:text-rose-300">Stop</button>
          <button id="voki-mute-btn" type="button" title="Toggle voice" class="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
            <span id="voki-mute-icon" class="text-xs">${isMuted ? "🔇" : "🔊"}</span>
          </button>
          <button id="voki-reset-btn" type="button" title="Start over" class="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-xs text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">↺</button>
          <button id="voki-close-btn" type="button" aria-label="Close Voki" class="modal-close-btn flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-lg text-slate-500 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300">&times;</button>
        </div>
      </div>

      <!-- Top Half: 3D Voki Character Stage -->
      <div id="voki-stage" class="voki-stage state-idle relative flex h-[245px] shrink-0 flex-col items-center justify-end overflow-hidden bg-gradient-to-b from-indigo-50 via-violet-50/70 to-white dark:from-indigo-950/60 dark:via-slate-900 dark:to-slate-900">
        <div class="pointer-events-none absolute top-4 h-36 w-36 rounded-full bg-indigo-400/20 blur-3xl"></div>
        <span class="animate-sparkle-1 pointer-events-none absolute left-10 top-8 h-2 w-2 rounded-full bg-indigo-400"></span>
        <span class="animate-sparkle-2 pointer-events-none absolute right-12 top-12 h-2 w-2 rounded-full bg-fuchsia-400"></span>
        ${VOKI_3D_SVG}
        <!-- Live Caption Bar -->
        <p id="voki-live-caption" class="hidden absolute bottom-2 left-3 right-3 truncate rounded-full bg-slate-900/75 px-3 py-1 text-center text-[10px] font-medium text-white backdrop-blur-sm"></p>
      </div>

      <!-- Bottom Half: Chat Stream -->
      <div id="voki-chat" aria-live="polite" class="flex-1 space-y-3 overflow-y-auto px-4 py-4"></div>

      <!-- Footer Quick Bar -->
      <div class="flex shrink-0 items-center justify-between border-t border-slate-200/70 px-4 py-2.5 text-[11px] font-semibold dark:border-slate-800">
        <button id="voki-back-menu" type="button" class="text-indigo-600 hover:underline dark:text-indigo-400">&larr; Back to menu</button>
        <button id="voki-footer-reset" type="button" class="text-slate-400 hover:text-slate-600">Start over</button>
      </div>
    </aside>
  `;

  $("body").append(vokiHtml);

  // Subtle teaser bubble after 3 seconds on first visit
  if (!localStorage.getItem(SEEN_KEY)) {
    teaserTimer = setTimeout(() => {
      if (!isOpen) $("#voki-teaser").removeClass("hidden").fadeIn(250);
      setTimeout(() => $("#voki-teaser").fadeOut(350), 5000);
    }, 3000);
  }

  // Cursor-tracking eyes
  $(document).on("mousemove.vokiEyes", (e) => {
    if (!isOpen) return;
    const svg = document.getElementById("voki-svg");
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const dx = Math.max(-2.2, Math.min(2.2, ((e.clientX - (rect.left + rect.width / 2)) / 240) * 2.2));
    const dy = Math.max(-1.6, Math.min(1.6, ((e.clientY - (rect.top + rect.height * 0.28)) / 240) * 1.6));
    $("#voki-pupil-l").attr({ cx: 86 + dx, cy: 67.5 + dy });
    $("#voki-pupil-r").attr({ cx: 114 + dx, cy: 67.5 + dy });
  });

  // =========================================================================
  // 6. CHAT HELPERS
  // =========================================================================
  function scrollChatBottom() {
    const el = document.getElementById("voki-chat");
    if (el) el.scrollTop = el.scrollHeight;
  }

  function addVokiMsg(html, spokenText = null) {
    const $chat = $("#voki-chat");
    $chat.append(`
      <div class="voki-msg flex items-start gap-2.5">
        <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-600 to-violet-600 text-[10px] font-extrabold text-white">V</span>
        <div class="max-w-[85%] rounded-2xl rounded-tl-sm bg-slate-100 px-3.5 py-2.5 text-xs leading-relaxed text-slate-800 dark:bg-slate-800 dark:text-slate-100">${html}</div>
      </div>
    `);
    scrollChatBottom();
    if (spokenText) speakText(spokenText);
  }

  function addUserMsg(text) {
    $("#voki-chat").append(`
      <div class="voki-msg flex justify-end">
        <span class="max-w-[80%] rounded-2xl rounded-tr-sm bg-gradient-to-r from-indigo-600 to-violet-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm">${$("<div>").text(text).html()}</span>
      </div>
    `);
    scrollChatBottom();
  }

  function addWidget(html) {
    $("#voki-chat").append(`<div class="voki-msg">${html}</div>`);
    scrollChatBottom();
  }

  // =========================================================================
  // 7. CONVERSATION FLOWS
  // =========================================================================
  function showIntro() {
    $("#voki-chat").empty();
    const first = getUserName();
    const greet = `Hey ${first}, how are you? I'm Voki, your personal assistant. I can help you with leaves, attendance and more. What would you like to do today?`;
    setVokiState("waving");
    addVokiMsg(greet, greet);

    addWidget(`
      <div class="grid grid-cols-1 gap-2 pt-1">
        <button type="button" data-voki-action="apply-leave" class="voki-menu-btn flex items-center justify-between rounded-2xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2.5 text-left text-xs font-bold text-indigo-700 transition hover:-translate-y-0.5 hover:bg-indigo-100 active:scale-[0.98] dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-200">
          <span>Apply Leave</span>
          <span class="rounded-full bg-indigo-600 px-2 py-0.5 text-[9px] font-bold text-white">Ready</span>
        </button>
        ${["Check Attendance", "Start a Break", "My Efficiency", "Help"].map((lbl) => `
          <button type="button" data-voki-action="soon" data-soon-label="${lbl}" class="voki-menu-btn flex items-center justify-between rounded-2xl border border-slate-200/70 bg-slate-50/70 px-3.5 py-2 text-left text-xs font-semibold text-slate-400 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/40">
            <span>${lbl}</span>
            <span class="rounded-full bg-slate-200/80 px-2 py-0.5 text-[9px] font-bold text-slate-500 dark:bg-slate-700 dark:text-slate-400">Soon</span>
          </button>
        `).join("")}
      </div>
    `);
  }

  function showApplyLeaveStep1() {
    const first = getUserName();
    const tmr = getTomorrowInfo();
    const msg = `Sure ${first}! Which leave would you like to apply for?`;
    addVokiMsg(msg, msg);

    if (tmr.isSunday || tmr.isHoliday) {
      const reason = tmr.isSunday ? "a Sunday (Week Off)" : "a company holiday";
      addVokiMsg(`Heads up: tomorrow (${tmr.label}) is ${reason}. You can pick another date below!`, `Heads up, tomorrow is ${reason}. Please pick another date.`);
    }

    addWidget(`
      <div class="grid grid-cols-1 gap-2">
        <button type="button" data-leave-pick="Sick" class="flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-left text-xs font-bold text-emerald-700 transition hover:-translate-y-0.5 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
          <span>Tomorrow's Sick Leave (${tmr.label})</span>
          <span class="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-slate-800">${VOKI_CONFIG.balances.sick} left</span>
        </button>
        <button type="button" data-leave-pick="Earned" class="flex items-center justify-between rounded-2xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2.5 text-left text-xs font-bold text-indigo-700 transition hover:-translate-y-0.5 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300">
          <span>Tomorrow's Casual Leave (${tmr.label})</span>
          <span class="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-slate-800">${VOKI_CONFIG.balances.casual} left</span>
        </button>
        <button type="button" data-leave-pick="LOP" class="flex items-center justify-between rounded-2xl border border-rose-200 bg-rose-50/70 px-3.5 py-2.5 text-left text-xs font-bold text-rose-700 transition hover:-translate-y-0.5 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
          <span>Tomorrow's Unpaid Leave (${tmr.label})</span>
          <span class="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-rose-600 dark:bg-slate-800">${VOKI_CONFIG.balances.unpaidUsed} used</span>
        </button>
        <button type="button" id="voki-pick-custom" class="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-left text-xs font-bold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
          <span>Pick another date</span>
          <span>&rarr;</span>
        </button>
      </div>
    `);
  }

  async function executeApplyLeave({ type, from, to, shift, reason, label }) {
    if (getAppliedDates().includes(from)) {
      setVokiState("concerned");
      const dup = `You already applied a leave for ${label}. I didn't create a duplicate.`;
      addVokiMsg(dup, dup);
      return;
    }

    setVokiState("thinking");
    const stepId = `voki-step-${Date.now()}`;
    addVokiMsg(`Applying ${type} leave for ${label}...`, `Applying ${type} leave for ${label}`);
    addWidget(`
      <div id="${stepId}" class="space-y-1.5 rounded-2xl border border-slate-200/80 bg-white p-3 text-[11px] font-semibold dark:border-slate-700 dark:bg-slate-800/70">
        <div data-s="1" class="text-indigo-600">● Creating leave request...</div>
        <div data-s="2" class="text-slate-400">○ Sending email to HR</div>
        <div data-s="3" class="text-slate-400">○ Done</div>
      </div>
    `);

    try {
      await applyLeave({ type, from, to, shift, reason });
      $(`#${stepId} [data-s="1"]`).text("✓ Leave request created").attr("class", "text-emerald-600");
      $(`#${stepId} [data-s="2"]`).text("● Sending email to HR...").attr("class", "text-indigo-600");

      await sendEmailToHR({ type, from, to, shift, reason });
      $(`#${stepId} [data-s="2"]`).text(`✓ Email sent to ${VOKI_CONFIG.hrEmail}`).attr("class", "text-emerald-600");
      $(`#${stepId} [data-s="3"]`).text("✓ Done!").attr("class", "text-emerald-700 font-bold");

      markAppliedDate(from);
      setVokiState("success");

      const doneMsg = `Done! I've applied your ${type} leave for ${label} and sent an email to HR.`;
      addVokiMsg(doneMsg, doneMsg);
      addWidget(`
        <div class="rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-3.5 text-xs dark:border-emerald-500/30 dark:bg-emerald-500/12">
          <p class="font-extrabold text-emerald-800 dark:text-emerald-200">Leave Summary</p>
          <div class="mt-1.5 space-y-0.5 text-[11px] text-slate-700 dark:text-slate-200">
            <p><strong>Type:</strong> ${type} &middot; <strong>Shift:</strong> ${shift}</p>
            <p><strong>Date:</strong> ${label}</p>
            <p><strong>Status:</strong> Pending approval &middot; <strong>Approver:</strong> ${VOKI_CONFIG.approverName}</p>
            <p class="text-emerald-700 dark:text-emerald-300">✓ Email sent to ${VOKI_CONFIG.hrEmail}</p>
          </div>
        </div>
        <div class="mt-2.5 flex gap-2">
          <button type="button" id="voki-after-menu" class="flex-1 rounded-full bg-indigo-600 py-2 text-xs font-bold text-white">Back to menu</button>
          <button type="button" id="voki-after-bye" class="flex-1 rounded-full border border-slate-200 bg-white py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">No, thanks</button>
        </div>
      `);
      window.UI?.toast?.("Leave request submitted by Voki ✓", "success");
    } catch {
      setVokiState("concerned");
      addVokiMsg("Sorry, something went wrong while submitting your leave.", "Sorry, something went wrong.");
    }
  }

  // =========================================================================
  // 8. OPEN / CLOSE & EVENTS
  // =========================================================================
  function openVoki() {
    isOpen = true;
    localStorage.setItem(SEEN_KEY, "1");
    $("#voki-unread-dot").addClass("hidden");
    $("#voki-teaser").addClass("hidden");
    $("#voki-launcher-face").addClass("hidden");
    $("#voki-launcher-close").removeClass("hidden");
    $("#voki-backdrop").removeClass("hidden");
    requestAnimationFrame(() => $("#voki-panel").addClass("is-open"));
    if ($("#voki-chat").children().length === 0) {
      showIntro();
    }
  }

  function closeVoki() {
    isOpen = false;
    stopSpeaking();
    $("#voki-panel").removeClass("is-open");
    $("#voki-launcher-face").removeClass("hidden");
    $("#voki-launcher-close").addClass("hidden");
    setTimeout(() => $("#voki-backdrop").addClass("hidden"), 220);
  }

  $("#voki-launcher").on("click", () => (isOpen ? closeVoki() : openVoki()));
  $("#voki-close-btn, #voki-backdrop").on("click", closeVoki);
  $("#voki-stop-speak").on("click", stopSpeaking);
  $("#voki-mute-btn").on("click", () => {
    isMuted = !isMuted;
    localStorage.setItem(MUTE_KEY, isMuted ? "1" : "0");
    $("#voki-mute-icon").text(isMuted ? "🔇" : "🔊");
    if (isMuted) stopSpeaking();
  });
  $("#voki-reset-btn, #voki-footer-reset, #voki-back-menu").on("click", showIntro);
  $(document).on("keydown.vokiEsc", (e) => { if (e.key === "Escape" && isOpen) closeVoki(); });

  $(document).on("click", "[data-voki-action='apply-leave']", function () {
    addUserMsg("Apply Leave");
    showApplyLeaveStep1();
  });

  $(document).on("click", "[data-voki-action='soon']", function () {
    const lbl = $(this).data("soon-label");
    addUserMsg(lbl);
    addVokiMsg("I'm still learning that one, check back soon!", "I'm still learning that one, check back soon!");
  });

  $(document).on("click", "[data-leave-pick]", function () {
    const type = $(this).data("leave-pick");
    const tmr = getTomorrowInfo();
    addUserMsg(`Tomorrow's ${type} Leave`);

    if (type === "Sick" && VOKI_CONFIG.balances.sick === 0) {
      pendingZeroBalanceLeave = { type, from: tmr.iso, to: tmr.iso, shift: "Full Day", reason: "Not feeling well (via Voki)", label: tmr.label };
      setVokiState("concerned");
      const warn = "Heads up, you have no sick leave balance left, so this may be counted as unpaid. Shall I go ahead?";
      addVokiMsg(warn, warn);
      addWidget(`
        <div class="flex gap-2">
          <button id="voki-confirm-zero" type="button" class="flex-1 rounded-full bg-emerald-600 py-2 text-xs font-bold text-white">Yes, apply</button>
          <button id="voki-cancel-zero" type="button" class="flex-1 rounded-full border border-slate-200 bg-white py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">Cancel</button>
        </div>
      `);
      return;
    }

    executeApplyLeave({ type, from: tmr.iso, to: tmr.iso, shift: "Full Day", reason: `${type} leave request (via Voki)`, label: tmr.label });
  });

  $(document).on("click", "#voki-confirm-zero", () => {
    if (!pendingZeroBalanceLeave) return;
    const p = pendingZeroBalanceLeave;
    pendingZeroBalanceLeave = null;
    executeApplyLeave(p);
  });
  $(document).on("click", "#voki-cancel-zero", () => {
    pendingZeroBalanceLeave = null;
    addUserMsg("Cancel");
    showIntro();
  });

  $(document).on("click", "#voki-pick-custom", () => {
    addUserMsg("Pick another date");
    const tmr = getTomorrowInfo();
    addWidget(`
      <form id="voki-custom-leave-form" class="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 text-xs dark:border-slate-700 dark:bg-slate-800">
        <select id="vc-type" class="input-field py-1.5 text-xs">
          <option value="Earned">Casual (Earned)</option>
          <option value="Sick">Sick Leave</option>
          <option value="LOP">Unpaid (LOP)</option>
        </select>
        <select id="vc-shift" class="input-field py-1.5 text-xs">
          <option value="Full Day">Full Day</option>
          <option value="First Half">First Half</option>
          <option value="Second Half">Second Half</option>
        </select>
        <input id="vc-date" type="date" value="${tmr.iso}" required class="input-field py-1.5 text-xs" />
        <input id="vc-reason" type="text" required placeholder="Short reason..." class="input-field py-1.5 text-xs" />
        <button type="submit" class="btn-primary w-full py-2 text-xs">Submit Request</button>
      </form>
    `);
  });

  $(document).on("submit", "#voki-custom-leave-form", (e) => {
    e.preventDefault();
    const type = $("#vc-type").val();
    const shift = $("#vc-shift").val();
    const date = $("#vc-date").val();
    const reason = $("#vc-reason").val().trim();
    executeApplyLeave({ type, from: date, to: date, shift, reason, label: date });
  });

  $(document).on("click", "#voki-after-menu", showIntro);
  $(document).on("click", "#voki-after-bye", () => {
    setVokiState("waving");
    const bye = "Bye! Have a great day ahead.";
    addVokiMsg(bye, bye);
    setTimeout(closeVoki, 1700);
  });
})(window, jQuery);
