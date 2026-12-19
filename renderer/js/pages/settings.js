$(async function () {
  await window.Layout.init({ activePage: "settings", title: "Settings" });

  // Easily editable break & policy limits config
  const BREAK_RULES_CONFIG = {
    mealBreakLimitMins: 30,
    mealBreaksPerDay: 2,
    bioBreakTotalLimitMins: 20,
    loginOnTimeStart: "05:25 AM",
    loginOnTimeEnd: "05:30 AM",
    loginBufferEnd: "05:35 AM",
    logoutTime: "02:00 PM",
    firstHalfEnd: "10:00 AM"
  };

  // Files in frontend/assets/docs/
  const LEGAL_DOCS = {
    privacy: {
      title: "Privacy Policy",
      file: "Privacy_Policy.pdf",
      size: "580 KB",
      url: "../../assets/docs/Privacy_Policy.pdf",
      desc: "How Voctrum collects, stores, and protects your personal & attendance data."
    },
    terms: {
      title: "Terms of Service",
      file: "Terms_of_Service.pdf",
      size: "730 KB",
      url: "../../assets/docs/Terms_of_Service.pdf",
      desc: "Portal usage guidelines, employee obligations, and acceptable use policies."
    }
  };

  const SECTION_META = {
    hub: { title: "Settings" },
    security: { title: "Security and Privacy" },
    help: { title: "Help and About" },
    breaks: { title: "Breaks and Rules" },
    leaves: { title: "Leave Rules" }
  };

  // Persisted lightweight preferences
  const PREFS_KEY = "voctrum-settings-prefs";
  const prefs = Object.assign(
    { twoFactor: false, remaskSec: "10s", autoLogoutMin: "30m" },
    JSON.parse(localStorage.getItem(PREFS_KEY) || "{}")
  );
  function savePrefs() {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    window.UI.toast("Saved ✓", "success");
  }

  let currentSection = "hub";

  function positionNavPill() {
    const $active = $(`#settings-left-nav .st-nav-btn[data-section="${currentSection}"]`);
    const $pill = $("#settings-nav-pill");
    if (!$active.length || !$active[0]) {
      $pill.css("opacity", 0);
      return;
    }
    $pill.css({
      transform: `translateY(${$active[0].offsetTop}px)`,
      height: `${$active[0].offsetHeight}px`,
      opacity: 1
    });
  }

  function renderHub() {
    const cards = [
      { id: "security", title: "Security and Privacy", desc: "Change password, enable 2FA, manage active sessions, login history & auto re-mask timers.", grad: "from-emerald-500 to-teal-600", icon: `<path stroke-linecap="round" stroke-linejoin="round" d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>` },
      { id: "help", title: "Help and About", desc: "Contact IT Support, read FAQs, shortcuts, changelog, Privacy Policy & Terms PDF viewer.", grad: "from-sky-500 to-indigo-600", icon: `<circle cx="12" cy="12" r="9"/><path stroke-linecap="round" d="M9.1 9a3 3 0 015.8 1c0 2-3 2-3 4M12 17h.01"/>` },
      { id: "breaks", title: "Breaks and Rules", desc: "Company roles, meal & bio break limits, attendance & timing efficiency calculators.", grad: "from-amber-500 to-orange-600", icon: `<circle cx="12" cy="12" r="9"/><path stroke-linecap="round" d="M12 7v5l3 2"/>` },
      { id: "leaves", title: "Leave Rules", desc: "Annual leave quota, paid vs unpaid rules, efficiency impact & approval flow.", grad: "from-rose-500 to-pink-600", icon: `<rect x="3" y="4" width="18" height="17" rx="3"/><path stroke-linecap="round" d="M8 2v4M16 2v4M3 9.5h18"/>` }
    ];

    return `
      <div class="space-y-5">
        <div class="dash-enter">
          <h1 class="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">Settings Hub</h1>
          <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">Manage your security preferences, company policies, leave rules, and legal documents.</p>
        </div>
        <div class="grid grid-cols-1 gap-5 md:grid-cols-2">
          ${cards.map((c, i) => `
            <button type="button" data-open-section="${c.id}" class="glass-card glass-card-hover dash-enter group relative flex flex-col items-start overflow-hidden rounded-[24px] p-6 text-left" style="animation-delay:${i * 60}ms">
              <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${c.grad} text-white shadow-lg transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:scale-105">
                <svg class="h-6 w-6" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">${c.icon}</svg>
              </div>
              <h2 class="mt-4 text-base font-bold text-slate-900 dark:text-white">${c.title}</h2>
              <p class="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">${c.desc}</p>
              <span class="mt-4 inline-flex items-center gap-1 text-xs font-bold text-indigo-600 transition group-hover:translate-x-1 dark:text-indigo-400">Open section &rarr;</span>
            </button>
          `).join("")}
        </div>
      </div>
    `;
  }

  let lastPasswordUpdatedText = "Not recorded";
  let realTwoFactorEnabled = false;
  let realPinEnabled = false;
  let realPinLength = 6;
  let pendingPinLength = 6;
  let pending2faSecret = "";
  let pending2faUrl = "";

  function formatPwdDate(raw) {
    if (!raw) return "Not recorded";
    const d = new Date(raw);
    if (isNaN(d.getTime())) return "Not recorded";
    return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  }

  async function loadAccountMeta() {
    try {
      const res = await window.Api.get("/Account-Dashboard", null, { suppressErrorToast: true });
      const ts = res?.employeeData?.lastPasswordUpdatedAt;
      realTwoFactorEnabled = !!res?.employeeData?.twoFactorEnabled;
      realPinEnabled = !!res?.employeeData?.pinEnabled;
      realPinLength = res?.employeeData?.pinLength === 8 ? 8 : 6;
      lastPasswordUpdatedText = formatPwdDate(ts);
      $("#st-last-pwd-updated").text(`Last password updated: ${lastPasswordUpdatedText}`);
      $("#st-pin-status").text(realPinEnabled ? `Enabled (${realPinLength}-digit)` : "Disabled");
      $("#st-pin-btn").text(realPinEnabled ? "Manage PIN" : "Set up PIN");
      $("#st-2fa-label").text(realTwoFactorEnabled ? "Enabled" : "Disabled");
      $("#st-2fa-track")
        .toggleClass("bg-emerald-500", realTwoFactorEnabled)
        .toggleClass("bg-slate-300 dark:bg-slate-600", !realTwoFactorEnabled);
      $("#st-2fa-knob")
        .toggleClass("translate-x-3.5", realTwoFactorEnabled)
        .toggleClass("translate-x-0.5", !realTwoFactorEnabled);
    } catch {
      // Keep fallback text silently
    }
  }

  function renderSecurity() {
    return `
      <div class="dash-enter space-y-5">
        <div>
          <h1 class="text-xl font-extrabold text-slate-900 dark:text-white">Security and Privacy</h1>
          <p class="text-xs text-slate-500 dark:text-slate-400">Keep your employee account secure and control sensitive document privacy.</p>
        </div>

        <!-- Change Password -->
        <div class="glass-card rounded-[24px] p-6">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/60 pb-3 dark:border-slate-800">
            <h2 class="text-sm font-bold text-slate-900 dark:text-white">Change Password</h2>
            <span id="st-last-pwd-updated" class="tabular-nums text-[11px] font-medium text-slate-400">Last password updated: ${lastPasswordUpdatedText}</span>
          </div>
          <form id="st-pwd-form" class="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Current password</label>
              <div class="relative">
                <input id="st-pwd-cur" type="password" class="input-field pr-12" placeholder="••••••••" required />
                <button type="button" class="btn-toggle-eye absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-indigo-600">Show</button>
              </div>
            </div>
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">New password</label>
              <div class="relative">
                <input id="st-pwd-new" type="password" class="input-field pr-12" placeholder="Min 8 chars" required />
                <button type="button" class="btn-toggle-eye absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-indigo-600">Show</button>
              </div>
              <div class="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div id="st-pwd-strength" class="h-full w-0 rounded-full bg-rose-500 transition-all duration-300"></div>
              </div>
            </div>
            <div>
              <label class="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">Confirm password</label>
              <div class="relative">
                <input id="st-pwd-conf" type="password" class="input-field pr-12" placeholder="Repeat password" required />
                <button type="button" class="btn-toggle-eye absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-indigo-600">Show</button>
              </div>
            </div>
            <div class="md:col-span-3 flex flex-wrap items-center justify-between gap-3">
              <div id="st-pwd-checks" class="flex flex-wrap gap-2 text-[11px] text-slate-400">
                <span data-chk="len">○ 8+ chars</span>
                <span data-chk="num">○ Number</span>
                <span data-chk="up">○ Uppercase</span>
                <span data-chk="match">○ Matches</span>
              </div>
              <button id="st-pwd-submit" type="submit" class="btn-primary text-xs">Update Password</button>
            </div>
          </form>
        </div>

        <!-- 2FA & Auto Timers -->
        <div class="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div class="glass-card flex flex-col justify-between rounded-[22px] p-5">
            <div>
              <h3 class="text-sm font-bold text-slate-900 dark:text-white">Two-Factor Auth</h3>
              <p class="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Extra verification code required on new sign-ins.</p>
            </div>
            <button id="st-2fa-toggle" type="button" class="mt-4 inline-flex w-fit items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800">
              <span id="st-2fa-label">${realTwoFactorEnabled ? "Enabled" : "Disabled"}</span>
              <span id="st-2fa-track" class="relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${realTwoFactorEnabled ? "bg-emerald-500" : "bg-slate-300 dark:bg-slate-600"}">
                <span id="st-2fa-knob" class="inline-block h-3 w-3 rounded-full bg-white shadow transition-transform ${realTwoFactorEnabled ? "translate-x-3.5" : "translate-x-0.5"}"></span>
              </span>
            </button>
          </div>

          <div class="glass-card rounded-[22px] p-5">
            <h3 class="text-sm font-bold text-slate-900 dark:text-white">Auto Re-Mask IDs</h3>
            <p class="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Automatically hide revealed Aadhaar / PAN.</p>
            <div class="mt-4 flex flex-wrap gap-1.5">
              ${["10s", "30s", "1m"].map((v) => `<button type="button" data-remask="${v}" class="st-remask-btn rounded-full px-3 py-1 text-xs font-bold transition ${prefs.remaskSec === v ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}">${v}</button>`).join("")}
            </div>
          </div>

          <div class="glass-card rounded-[22px] p-5">
            <h3 class="text-sm font-bold text-slate-900 dark:text-white">Inactivity Auto-Logout</h3>
            <p class="mt-1 text-[11px] text-slate-500 dark:text-slate-400">End session automatically when idle.</p>
            <div class="mt-4 flex flex-wrap gap-1.5">
              ${["15m", "30m", "60m"].map((v) => `<button type="button" data-logout="${v}" class="st-logout-btn rounded-full px-3 py-1 text-xs font-bold transition ${prefs.autoLogoutMin === v ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}">${v}</button>`).join("")}
            </div>
          </div>
        </div>

        <!-- Authenticator App 2FA Setup / Disable Panel -->
        <div id="st-2fa-panel" class="glass-card hidden rounded-[24px] p-6"></div>

        <!-- Passwordless PIN Login Card -->
        <div class="glass-card rounded-[24px] p-6">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 class="text-sm font-bold text-slate-900 dark:text-white">Passwordless PIN Login</h3>
              <p class="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">Sign in quickly using your email and a 6-digit or 8-digit numeric PIN.</p>
            </div>
            <div class="flex items-center gap-2.5">
              <span id="st-pin-status" class="rounded-full px-2.5 py-0.5 text-[11px] font-bold ${realPinEnabled ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"}">${realPinEnabled ? `Enabled (${realPinLength}-digit)` : "Disabled"}</span>
              <button id="st-pin-btn" type="button" class="btn-primary text-xs">${realPinEnabled ? "Manage PIN" : "Set up PIN"}</button>
            </div>
          </div>
          <div id="st-pin-panel" class="mt-4 hidden border-t border-slate-200/60 pt-4 dark:border-slate-800"></div>
        </div>

        <!-- Privacy Policy Card -->
        <div class="glass-card rounded-[24px] p-5">
          <button type="button" data-open-pdf="privacy" class="btn-open-pdf flex w-full items-center justify-between rounded-2xl border border-indigo-200/70 bg-indigo-50/70 px-4 py-3 text-left text-xs font-bold text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300">
            <span>View Privacy Policy (PDF)</span>
            <span>&rarr;</span>
          </button>
        </div>
      </div>
    `;
  }

  function renderHelp() {
    const faqs = [
      { q: "How do I punch in and out?", a: "Use the hero Attendance Circle on your Dashboard. Click Punch In to start and Punch Out (with confirmation) to end your shift." },
      { q: "How do Meal and Bio breaks work?", a: "Click Meal Break (30m max each) or Bio Break (20m total daily) on the Dashboard. Timers run live inside the modal and on the tiles." },
      { q: "How do I apply for leave?", a: "Go to Leaves, click Apply for leave, pick Earned/Sick/LOP, choose dates and shift, and submit for approver review." },
      { q: "How is efficiency calculated?", a: "Efficiency combines Attendance Efficiency (net working days / working days) and Timing Efficiency (punch-in/out discipline)." }
    ];

    return `
      <div class="dash-enter space-y-5">
        <div>
          <h1 class="text-xl font-extrabold text-slate-900 dark:text-white">Help and About</h1>
          <p class="text-xs text-slate-500 dark:text-slate-400">Support resources, FAQs, keyboard shortcuts, and official legal documents.</p>
        </div>

        <!-- Legal Documents (Wired to assets/docs/*.pdf) -->
        <div class="glass-card rounded-[24px] p-6">
          <div class="mb-4">
            <h2 class="text-sm font-bold text-slate-900 dark:text-white">Legal Documents</h2>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">Preview, download, or open official company policy PDFs.</p>
          </div>
          <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
            ${Object.entries(LEGAL_DOCS).map(([key, doc]) => `
              <div class="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-700/80 dark:bg-slate-800/45">
                <div class="flex items-start gap-3">
                  <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-500/12 text-xs font-extrabold text-rose-600 dark:text-rose-300">PDF</span>
                  <div>
                    <h3 class="text-sm font-bold text-slate-900 dark:text-white">${doc.title}</h3>
                    <p class="tabular-nums text-[10px] font-semibold text-slate-400">${doc.file} · ${doc.size}</p>
                    <p class="mt-1 text-[11px] text-slate-500 dark:text-slate-400">${doc.desc}</p>
                  </div>
                </div>
                <div class="mt-4 flex flex-wrap gap-2">
                  <button type="button" data-open-pdf="${key}" class="btn-open-pdf rounded-full bg-indigo-600 px-3.5 py-1.5 text-[11px] font-bold text-white shadow-sm transition hover:bg-indigo-700 active:scale-95">View</button>
                  <a href="${doc.url}" download="${doc.file}" class="btn-dl-pdf rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">Download</a>
                  <a href="${doc.url}" target="_blank" rel="noopener" class="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">Open in new tab</a>
                </div>
              </div>
            `).join("")}
          </div>
        </div>

        <div class="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <!-- FAQ Accordion -->
          <div class="glass-card rounded-[24px] p-6 lg:col-span-7">
            <h3 class="mb-3 text-sm font-bold text-slate-900 dark:text-white">Frequently Asked Questions</h3>
            <div class="space-y-2">
              ${faqs.map((f, i) => `
                <div class="overflow-hidden rounded-2xl border border-slate-200/70 dark:border-slate-800">
                  <button type="button" class="st-faq-btn flex w-full items-center justify-between px-4 py-3 text-left text-xs font-bold text-slate-800 hover:bg-slate-50 dark:text-slate-100 dark:hover:bg-slate-800/50" data-faq="hf-${i}">
                    <span>${f.q}</span>
                    <span class="collapsible-chevron text-slate-400">▾</span>
                  </button>
                  <div id="hf-${i}" class="da-accordion-body is-closed"><div><p class="px-4 pb-3 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">${f.a}</p></div></div>
                </div>
              `).join("")}
            </div>
          </div>

          <!-- Contact IT + Feedback + Shortcuts -->
          <div class="space-y-4 lg:col-span-5">
            <div class="glass-card rounded-[24px] p-5">
              <h3 class="text-sm font-bold text-slate-900 dark:text-white">Contact IT Support</h3>
              <p class="mt-1 text-[11px] text-slate-500">Need help with access, hardware, or app bugs?</p>
              <button id="btn-goto-support" type="button" class="btn-primary mt-3 w-full text-xs">Open IT Support &rarr;</button>
            </div>
            <div class="glass-card rounded-[24px] p-5">
              <h3 class="text-sm font-bold text-slate-900 dark:text-white">Keyboard Shortcuts</h3>
              <div class="mt-2.5 space-y-1.5 text-xs">
                <div class="flex justify-between"><span class="text-slate-500">Reload App</span><kbd class="rounded border border-slate-200 px-1.5 py-0.5 text-[10px] font-bold dark:border-slate-700">Cmd + R</kbd></div>
                <div class="flex justify-between"><span class="text-slate-500">Close Modal / Drawer</span><kbd class="rounded border border-slate-200 px-1.5 py-0.5 text-[10px] font-bold dark:border-slate-700">Esc</kbd></div>
                <div class="flex justify-between"><span class="text-slate-500">Save Time Sheet Task</span><kbd class="rounded border border-slate-200 px-1.5 py-0.5 text-[10px] font-bold dark:border-slate-700">Cmd + Enter</kbd></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderBreaks() {
    const roles = [
      { name: "Employee", desc: "Log attendance, breaks, timesheets & leave requests.", you: true },
      { name: "Team Lead", desc: "Monitor team shifts and review daily productivity.", you: false },
      { name: "Manager", desc: "Approve or reject leaves and track team efficiency.", you: false },
      { name: "HR / Admin", desc: "Manage employees, policies, payroll & allocations.", you: false }
    ];

    return `
      <div class="dash-enter space-y-5">
        <div>
          <h1 class="text-xl font-extrabold text-slate-900 dark:text-white">Breaks and Rules</h1>
          <p class="text-xs text-slate-500 dark:text-slate-400">Company roles, break allowances, and interactive efficiency calculators.</p>
        </div>

        <!-- Company Roles -->
        <div class="glass-card rounded-[24px] p-6">
          <h2 class="mb-3 text-sm font-bold text-slate-900 dark:text-white">Company Roles</h2>
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            ${roles.map((r) => `
              <div class="rounded-2xl border p-4 ${r.you ? "border-indigo-300 bg-indigo-50/70 ring-1 ring-indigo-400/30 dark:border-indigo-500/40 dark:bg-indigo-500/15" : "border-slate-200/70 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/45"}">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-xs font-bold text-slate-900 dark:text-white">${r.name}</span>
                  ${r.you ? '<span class="rounded-full bg-indigo-600 px-2 py-0.5 text-[9px] font-bold text-white">You</span>' : ""}
                </div>
                <p class="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">${r.desc}</p>
              </div>
            `).join("")}
          </div>
        </div>

        <!-- Break Timings & Limits -->
        <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div class="glass-card rounded-[24px] border-amber-200/60 bg-amber-50/35 p-6 dark:border-amber-500/20 dark:bg-amber-500/[0.06]">
            <h3 class="text-sm font-bold text-amber-800 dark:text-amber-300">Meal Breaks (B1 &amp; B2)</h3>
            <p class="mt-1 text-xs text-slate-600 dark:text-slate-300">Up to <strong>${BREAK_RULES_CONFIG.mealBreaksPerDay} breaks/day</strong> · <strong>${BREAK_RULES_CONFIG.mealBreakLimitMins}m max</strong> each.</p>
            <div class="mt-4 space-y-1.5 text-[11px]">
              <div class="flex justify-between"><span>Example Overrun</span><span class="rounded-full bg-rose-500/15 px-2 py-0.5 font-bold text-rose-600">43m (+13m over)</span></div>
              <div class="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"><div class="h-full rounded-full bg-rose-500" style="width:100%"></div></div>
            </div>
          </div>

          <div class="glass-card rounded-[24px] border-teal-200/60 bg-teal-50/35 p-6 dark:border-teal-500/20 dark:bg-teal-500/[0.06]">
            <h3 class="text-sm font-bold text-teal-800 dark:text-teal-300">Bio Breaks</h3>
            <p class="mt-1 text-xs text-slate-600 dark:text-slate-300">Combined total daily limit: <strong>${BREAK_RULES_CONFIG.bioBreakTotalLimitMins}m max</strong>.</p>
            <div class="mt-4 space-y-1.5 text-[11px]">
              <div class="flex justify-between"><span>Healthy Usage Example</span><span class="rounded-full bg-emerald-500/15 px-2 py-0.5 font-bold text-emerald-700">12m / 20m</span></div>
              <div class="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"><div class="h-full rounded-full bg-teal-500" style="width:60%"></div></div>
            </div>
          </div>
        </div>

        <!-- Attendance Efficiency Interactive Calculator -->
        <div class="glass-card rounded-[24px] p-6">
          <div class="flex flex-wrap items-center justify-between gap-4">
            <div class="flex-1 min-w-[240px]">
              <h3 class="text-sm font-bold text-slate-900 dark:text-white">1. Attendance Efficiency Calculator</h3>
              <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">December 2026 example: 31 days &minus; 4 Sundays &minus; 3 Holidays = <strong>24 working days</strong></p>
              <div class="mt-4 flex items-center gap-3">
                <span class="text-xs font-semibold text-slate-700 dark:text-slate-200">Leaves taken:</span>
                <button id="calc-leave-minus" type="button" class="h-8 w-8 rounded-full border border-slate-200 bg-white font-bold dark:border-slate-700 dark:bg-slate-800">&minus;</button>
                <span id="calc-leave-val" class="tabular-nums w-6 text-center text-sm font-extrabold">1</span>
                <button id="calc-leave-plus" type="button" class="h-8 w-8 rounded-full border border-slate-200 bg-white font-bold dark:border-slate-700 dark:bg-slate-800">+</button>
                <span id="calc-leave-eq" class="tabular-nums text-xs text-slate-500">23 / 24 net working days</span>
              </div>
            </div>
            <div class="relative flex h-24 w-24 items-center justify-center">
              <svg class="h-full w-full -rotate-90" viewBox="0 0 80 80">
                <circle cx="40" cy="40" r="32" fill="none" class="stroke-slate-200 dark:stroke-slate-700" stroke-width="7"/>
                <circle id="calc-att-ring" cx="40" cy="40" r="32" fill="none" stroke="#10B981" stroke-width="7" stroke-linecap="round" stroke-dasharray="201.06" stroke-dashoffset="8.4" class="progress-ring-stroke"/>
              </svg>
              <span id="calc-att-pct" class="tabular-nums absolute text-sm font-extrabold text-slate-900 dark:text-white">95.8%</span>
            </div>
          </div>
        </div>

        <!-- Timing Efficiency Interactive "Try It" -->
        <div class="glass-card rounded-[24px] p-6 space-y-4">
          <h3 class="text-sm font-bold text-slate-900 dark:text-white">2. Timing Efficiency &amp; Login Window</h3>
          <div class="overflow-hidden rounded-xl">
            <div class="flex h-3 w-full">
              <div class="bg-emerald-500" style="width:35%" title="5:25–5:30 AM On Time"></div>
              <div class="bg-amber-400" style="width:20%" title="5:30–5:35 AM Buffer"></div>
              <div class="bg-rose-500" style="width:45%" title="After 5:35 AM Late"></div>
            </div>
            <div class="tabular-nums mt-1.5 flex justify-between text-[10px] font-semibold text-slate-500">
              <span>5:25 AM (On Time)</span><span>5:30 AM</span><span>5:35 AM (Buffer)</span><span>Late &rarr; Logout 2:00 PM</span>
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-3 rounded-2xl bg-slate-50/80 p-4 dark:bg-slate-800/50">
            <label for="try-login-time" class="text-xs font-bold text-slate-700 dark:text-slate-200">Try a login time:</label>
            <input id="try-login-time" type="time" value="05:28" class="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
            <span id="try-login-result" class="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">On Time! Great start</span>
          </div>
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
            <div class="rounded-2xl border border-slate-200/70 p-3.5 dark:border-slate-800"><strong>First Half:</strong> 5:25 AM &ndash; 10:00 AM</div>
            <div class="rounded-2xl border border-slate-200/70 p-3.5 dark:border-slate-800"><strong>Second Half:</strong> 10:00 AM &ndash; 2:00 PM</div>
          </div>
        </div>
      </div>
    `;
  }

  function renderLeavesRules() {
    return `
      <div class="dash-enter space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 class="text-xl font-extrabold text-slate-900 dark:text-white">Leave Rules</h1>
            <p class="text-xs text-slate-500 dark:text-slate-400">Annual quota, paid vs unpaid rules, and efficiency guidance.</p>
          </div>
          <button id="btn-rules-apply-leave" type="button" class="btn-primary text-xs">Apply for leave &rarr;</button>
        </div>

        <div class="grid grid-cols-3 gap-4">
          <div class="glass-card rounded-[22px] p-5 text-center"><p class="text-xs font-semibold text-slate-500">Total / Year</p><p class="tabular-nums mt-1 text-3xl font-extrabold text-indigo-600">6</p></div>
          <div class="glass-card rounded-[22px] p-5 text-center"><p class="text-xs font-semibold text-slate-500">Paid Leaves</p><p class="tabular-nums mt-1 text-3xl font-extrabold text-emerald-600">3</p></div>
          <div class="glass-card rounded-[22px] p-5 text-center"><p class="text-xs font-semibold text-slate-500">Unpaid (LOP)</p><p class="tabular-nums mt-1 text-3xl font-extrabold text-rose-600">3</p></div>
        </div>

        <div class="glass-card rounded-[24px] p-6 space-y-3">
          <p class="text-xs font-bold text-slate-700 dark:text-slate-200">Paid vs Unpaid Split</p>
          <div class="flex h-3 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div class="bg-emerald-500" style="width:50%"></div>
            <div class="bg-rose-500" style="width:50%"></div>
          </div>
          <div class="flex justify-between text-[11px] font-semibold">
            <span class="text-emerald-600">Paid: 3 days (50%)</span>
            <span class="text-rose-600">Unpaid: 3 days (50%)</span>
          </div>
        </div>

        <!-- Recommendation Banner -->
        <div class="rounded-[22px] border border-amber-200/80 bg-amber-50/80 p-5 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/12 dark:text-amber-200">
          <p class="text-xs font-extrabold">Recommendation</p>
          <p class="mt-1 text-xs leading-relaxed">We recommend taking no more than <strong>3 leaves in a month</strong> to avoid significantly affecting your efficiency rate.</p>
        </div>

        <!-- How it works stepper -->
        <div class="glass-card rounded-[24px] p-6">
          <h3 class="mb-3 text-sm font-bold text-slate-900 dark:text-white">How Leave Approval Works</h3>
          <div class="grid grid-cols-2 gap-3 sm:grid-cols-4 text-center text-xs">
            ${["1. Apply in advance", "2. Approver reviews", "3. Approved / Rejected", "4. Leave taken"].map((s) => `<div class="rounded-2xl border border-indigo-200/60 bg-indigo-50/60 p-3 font-bold text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300">${s}</div>`).join("")}
          </div>
        </div>
      </div>
    `;
  }

  function openSection(section) {
    currentSection = section;
    const isHub = section === "hub";
    $("#btn-settings-back").toggleClass("hidden", isHub).toggleClass("inline-flex", !isHub);
    $("#settings-breadcrumb").html(
      isHub
        ? '<span class="font-bold text-slate-900 dark:text-white">Settings</span>'
        : `<span>Settings</span> <span>&gt;</span> <span class="font-bold text-slate-900 dark:text-white">${SECTION_META[section].title}</span>`
    );

    const html = section === "security" ? renderSecurity()
      : section === "help" ? renderHelp()
      : section === "breaks" ? renderBreaks()
      : section === "leaves" ? renderLeavesRules()
      : renderHub();

    $("#settings-stage").html(html);
    if (section === "security") loadAccountMeta();
    requestAnimationFrame(positionNavPill);
    $("#settings-mobile-backdrop").addClass("hidden");
  }

  // Wire left menu & hub cards
  $(document).on("click", ".st-nav-btn", function () { openSection($(this).data("section")); });
  $(document).on("click", "[data-open-section]", function () { openSection($(this).data("open-section")); });
  $("#btn-settings-back").on("click", () => openSection("hub"));

  // Mobile settings drawer
  $("#settings-mobile-nav").html($("#settings-left-nav").html());
  $("#btn-settings-mobile-menu").on("click", () => $("#settings-mobile-backdrop").removeClass("hidden"));
  $("#settings-mobile-close").on("click", () => $("#settings-mobile-backdrop").addClass("hidden"));

  // Security interactions
  $(document).on("click", ".btn-toggle-eye", function () {
    const $inp = $(this).prev("input");
    const isPwd = $inp.attr("type") === "password";
    $inp.attr("type", isPwd ? "text" : "password");
    $(this).text(isPwd ? "Hide" : "Show");
  });

  $(document).on("input", "#st-pwd-new, #st-pwd-conf", function () {
    const v = $("#st-pwd-new").val() || "";
    const c = $("#st-pwd-conf").val() || "";
    const checks = { len: v.length >= 8, num: /\d/.test(v), up: /[A-Z]/.test(v), match: v.length > 0 && v === c };
    let score = Object.values(checks).filter(Boolean).length;
    $("#st-pwd-strength").css("width", `${score * 25}%`).attr("class", `h-full rounded-full transition-all duration-300 ${score <= 1 ? "bg-rose-500" : score <= 2 ? "bg-amber-500" : "bg-emerald-500"}`);
    Object.entries(checks).forEach(([k, ok]) => {
      const $el = $(`#st-pwd-checks [data-chk="${k}"]`);
      $el.text(`${ok ? "✓" : "○"} ${$el.text().slice(2)}`).toggleClass("text-emerald-600 font-bold", ok);
    });
  });

  $(document).on("submit", "#st-pwd-form", async function (e) {
    e.preventDefault();
    const currentPassword = $("#st-pwd-cur").val();
    const newPassword = $("#st-pwd-new").val();
    const confirmPassword = $("#st-pwd-conf").val();

    if (newPassword !== confirmPassword) {
      window.UI.toast("New password and confirm password do not match.", "warning");
      return;
    }
    if (newPassword.length < 8) {
      window.UI.toast("Password must be at least 8 characters long.", "warning");
      return;
    }

    const $btn = $("#st-pwd-submit").prop("disabled", true).text("Updating...");
    try {
      const res = await window.Api.post("/Account-ChangePassword", {
        currentPassword,
        newPassword,
        confirmPassword
      });
      if (res?.lastPasswordUpdatedAt) {
        lastPasswordUpdatedText = formatPwdDate(res.lastPasswordUpdatedAt);
        $("#st-last-pwd-updated").text(`Last password updated: ${lastPasswordUpdatedText}`);
      }
      window.UI.toast(res?.message || "Password updated successfully ✓", "success");
      this.reset();
      $("#st-pwd-strength").css("width", "0%");
    } catch {
      // Api already shows error toast
    } finally {
      $btn.prop("disabled", false).text("Update Password");
    }
  });

  $(document).on("click", "#st-2fa-toggle", async function () {
    const $panel = $("#st-2fa-panel");
    if (realTwoFactorEnabled) {
      $panel.removeClass("hidden").html(`
        <h3 class="text-sm font-bold text-slate-900 dark:text-white">Disable Two-Factor Authentication</h3>
        <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">Enter your current password to turn off authenticator verification.</p>
        <form id="st-2fa-disable-form" class="mt-4 flex flex-wrap items-center gap-3">
          <input id="st-2fa-disable-pwd" type="password" required placeholder="Current password" class="input-field max-w-xs" />
          <button type="submit" class="btn-danger text-xs">Disable 2FA</button>
          <button type="button" id="st-2fa-cancel" class="btn-secondary text-xs">Cancel</button>
        </form>
      `);
      return;
    }

    try {
      const res = await window.Api.post("/Account-2FA-Setup", {}, { showLoader: true, loaderText: "Generating key..." });
      pending2faSecret = res.secret;
      pending2faUrl = res.otpauthUrl;
      const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(pending2faUrl)}`;

      $panel.removeClass("hidden").html(`
        <div class="flex flex-wrap items-start gap-6">
          <div class="shrink-0 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
            <img src="${qrSrc}" alt="Authenticator QR Code" class="h-44 w-44 rounded-xl" />
          </div>
          <div class="min-w-[240px] flex-1 space-y-3">
            <div>
              <h3 class="text-sm font-bold text-slate-900 dark:text-white">Set Up Authenticator App</h3>
              <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">Scan this QR code with Google Authenticator, Authy, or Microsoft Authenticator, or enter the key manually:</p>
            </div>
            <div class="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
              <code class="font-mono text-xs font-bold tracking-wider text-indigo-700 dark:text-indigo-300">${pending2faSecret}</code>
              <button type="button" id="st-2fa-copy-key" class="ml-auto text-[11px] font-bold text-indigo-600 hover:underline">Copy</button>
            </div>
            <form id="st-2fa-verify-form" class="flex flex-wrap items-center gap-2.5">
              <input id="st-2fa-code" type="text" inputmode="numeric" maxlength="6" required placeholder="6-digit code" class="input-field tabular-nums w-36 text-center font-bold tracking-widest" />
              <button type="submit" class="btn-primary text-xs">Verify &amp; Enable</button>
              <button type="button" id="st-2fa-cancel" class="btn-secondary text-xs">Cancel</button>
            </form>
          </div>
        </div>
      `);
    } catch {
      // Error toast already shown by Api
    }
  });

  $(document).on("click", "#st-2fa-cancel", () => $("#st-2fa-panel").addClass("hidden").empty());
  $(document).on("click", "#st-2fa-copy-key", async () => {
    try {
      await navigator.clipboard.writeText(pending2faSecret);
      window.UI.toast("Setup key copied!", "success");
    } catch {
      window.UI.toast("Copy failed.", "warning");
    }
  });

  $(document).on("submit", "#st-2fa-verify-form", async function (e) {
    e.preventDefault();
    const code = $("#st-2fa-code").val().trim();
    try {
      const res = await window.Api.post("/Account-2FA-Verify", { code }, { showLoader: true, loaderText: "Verifying code..." });
      realTwoFactorEnabled = true;
      window.UI.toast(res?.message || "2FA enabled!", "success");
      openSection("security");
    } catch {
      // Error toast already shown
    }
  });

  $(document).on("submit", "#st-2fa-disable-form", async function (e) {
    e.preventDefault();
    const password = $("#st-2fa-disable-pwd").val();
    try {
      const res = await window.Api.post("/Account-2FA-Disable", { password }, { showLoader: true, loaderText: "Disabling 2FA..." });
      realTwoFactorEnabled = false;
      window.UI.toast(res?.message || "2FA disabled.", "info");
      openSection("security");
    } catch {
      // Error toast already shown
    }
  });
  // --- Passwordless PIN Setup / Disable ---
  $(document).on("click", "#st-pin-btn", function () {
    const $panel = $("#st-pin-panel");
    pendingPinLength = realPinLength || 6;
    $panel.removeClass("hidden").html(`
      <form id="st-pin-setup-form" class="space-y-4">
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-xs font-semibold text-slate-600 dark:text-slate-300">PIN length:</span>
          <button type="button" data-pinlen="6" class="st-pinlen-btn rounded-full px-3 py-1 text-xs font-bold transition ${pendingPinLength === 6 ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}">6 digits</button>
          <button type="button" data-pinlen="8" class="st-pinlen-btn rounded-full px-3 py-1 text-xs font-bold transition ${pendingPinLength === 8 ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}">8 digits</button>
        </div>
        <div class="flex flex-wrap items-center gap-3">
          <input id="st-pin-input" type="password" inputmode="numeric" maxlength="${pendingPinLength}" required placeholder="${pendingPinLength}-digit PIN" class="input-field tabular-nums w-44 text-center font-bold tracking-widest" />
          <input id="st-pin-confirm" type="password" inputmode="numeric" maxlength="${pendingPinLength}" required placeholder="Confirm PIN" class="input-field tabular-nums w-44 text-center font-bold tracking-widest" />
          <button type="submit" class="btn-primary text-xs">Save PIN</button>
          <button type="button" id="st-pin-cancel" class="btn-secondary text-xs">Cancel</button>
        </div>
      </form>
      ${realPinEnabled ? `
        <form id="st-pin-disable-form" class="mt-4 flex flex-wrap items-center gap-3 border-t border-slate-200/60 pt-4 dark:border-slate-800">
          <input id="st-pin-disable-pwd" type="password" required placeholder="Current password to disable PIN" class="input-field max-w-xs" />
          <button type="submit" class="btn-danger text-xs">Disable PIN</button>
        </form>
      ` : ""}
    `);
  });

  $(document).on("click", ".st-pinlen-btn", function () {
    pendingPinLength = Number($(this).data("pinlen"));
    $(".st-pinlen-btn").removeClass("bg-indigo-600 text-white").addClass("bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300");
    $(this).addClass("bg-indigo-600 text-white").removeClass("bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300");
    $("#st-pin-input").attr({ maxlength: pendingPinLength, placeholder: `${pendingPinLength}-digit PIN` }).val("");
    $("#st-pin-confirm").attr({ maxlength: pendingPinLength, placeholder: "Confirm PIN" }).val("");
  });

  $(document).on("click", "#st-pin-cancel", () => $("#st-pin-panel").addClass("hidden").empty());

  $(document).on("submit", "#st-pin-setup-form", async function (e) {
    e.preventDefault();
    const pin = $("#st-pin-input").val().trim();
    const confirm = $("#st-pin-confirm").val().trim();
    if (!new RegExp(`^\\d{${pendingPinLength}}$`).test(pin)) {
      window.UI.toast(`PIN must be exactly ${pendingPinLength} numeric digits.`, "warning");
      return;
    }
    if (pin !== confirm) {
      window.UI.toast("PINs do not match.", "warning");
      return;
    }
    try {
      const res = await window.Api.post("/Account-PIN-Setup", { pin, pinLength: pendingPinLength }, { showLoader: true, loaderText: "Saving PIN..." });
      realPinEnabled = true;
      realPinLength = pendingPinLength;
      window.UI.toast(res?.message || "PIN enabled!", "success");
      openSection("security");
    } catch {
      // Api shows error toast
    }
  });

  $(document).on("submit", "#st-pin-disable-form", async function (e) {
    e.preventDefault();
    const password = $("#st-pin-disable-pwd").val();
    try {
      const res = await window.Api.post("/Account-PIN-Disable", { password }, { showLoader: true, loaderText: "Disabling PIN..." });
      realPinEnabled = false;
      window.UI.toast(res?.message || "PIN disabled.", "info");
      openSection("security");
    } catch {
      // Api shows error toast
    }
  });

  $(document).on("click", ".st-remask-btn", function () { prefs.remaskSec = $(this).data("remask"); savePrefs(); openSection("security"); });
  $(document).on("click", ".st-logout-btn", function () { prefs.autoLogoutMin = $(this).data("logout"); savePrefs(); openSection("security"); });
  $(document).on("click", ".btn-revoke-session", function () { $(this).closest("div").fadeOut(200); window.UI.toast("Session signed out", "info"); });
  $(document).on("click", "#btn-signout-others", () => window.UI.toast("Signed out of all other devices ✓", "success"));

  // Help & FAQ
  $(document).on("click", ".st-faq-btn", function () {
    const id = $(this).data("faq");
    const closed = $(`#${id}`).toggleClass("is-closed").hasClass("is-closed");
    $(this).find(".collapsible-chevron").toggleClass("is-collapsed", closed);
  });
  $(document).on("click", "#btn-goto-support", () => window.electronAPI.navigate("support.html"));
  $(document).on("click", "#btn-rules-apply-leave", () => window.electronAPI.navigate("leaves.html"));
  $(document).on("click", ".btn-dl-pdf", function () { window.UI.toast("Downloaded ✓", "success"); });

  // Breaks & Rules interactive calculators
  let calcLeaves = 1;
  $(document).on("click", "#calc-leave-minus, #calc-leave-plus", function () {
    calcLeaves = Math.max(0, Math.min(24, calcLeaves + (this.id === "calc-leave-plus" ? 1 : -1)));
    const net = 24 - calcLeaves;
    const pct = (net / 24) * 100;
    $("#calc-leave-val").text(calcLeaves);
    $("#calc-leave-eq").text(`${net} / 24 net working days`);
    $("#calc-att-pct").text(`${pct.toFixed(1)}%`);
    $("#calc-att-ring").css("stroke-dashoffset", 201.06 * (1 - pct / 100));
  });

  $(document).on("input", "#try-login-time", function () {
    const val = $(this).val();
    if (!val) return;
    const [h, m] = val.split(":").map(Number);
    const total = h * 60 + m;
    const $res = $("#try-login-result");
    if (total <= 5 * 60 + 30) {
      $res.text("On Time! Great start").attr("class", "rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300");
    } else if (total <= 5 * 60 + 35) {
      $res.text("In Buffer (5:30–5:35 AM)").attr("class", "rounded-full bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-700 dark:text-amber-300");
    } else {
      $res.text("Late Arrival").attr("class", "rounded-full bg-rose-500/15 px-3 py-1 text-xs font-bold text-rose-600 dark:text-rose-300");
    }
  });

  // --- In-App PDF Viewer Modal ---
  function showPdfDoc(key) {
    const doc = LEGAL_DOCS[key] || LEGAL_DOCS.privacy;
    $(".pdf-tab-btn").removeClass("bg-indigo-600 text-white font-bold").addClass("text-slate-600 font-semibold dark:text-slate-300");
    $(`.pdf-tab-btn[data-pdf-key="${key}"]`).addClass("bg-indigo-600 text-white font-bold").removeClass("text-slate-600 font-semibold dark:text-slate-300");
    $("#pdf-download-link").attr({ href: doc.url, download: doc.file });
    $("#pdf-newtab-link").attr("href", doc.url);
    $("#pdf-loading-skel").removeClass("hidden");
    $("#pdf-iframe").attr("src", doc.url).off("load").on("load", () => $("#pdf-loading-skel").addClass("hidden"));

    const $modal = $("#pdf-viewer-modal");
    $modal.removeClass("hidden").addClass("flex");
    requestAnimationFrame(() => $("#pdf-viewer-panel").addClass("is-open"));
  }

  function closePdfViewer() {
    $("#pdf-viewer-panel").removeClass("is-open");
    setTimeout(() => {
      $("#pdf-viewer-modal").addClass("hidden").removeClass("flex");
      $("#pdf-iframe").attr("src", "");
    }, 180);
  }

  $(document).on("click", ".btn-open-pdf", function () { showPdfDoc($(this).data("open-pdf")); });
  $(document).on("click", ".pdf-tab-btn", function () { showPdfDoc($(this).data("pdf-key")); });
  $("#pdf-viewer-close").on("click", closePdfViewer);
  $("#pdf-viewer-modal").on("click", function (e) { if (e.target === this) closePdfViewer(); });
  $("#pdf-fullscreen-btn").on("click", () => {
    const panel = document.getElementById("pdf-viewer-panel");
    if (document.fullscreenElement) document.exitFullscreen();
    else panel.requestFullscreen?.();
  });
  $(document).on("keydown.pdfViewer", (e) => {
    if (e.key === "Escape" && !$("#pdf-viewer-modal").hasClass("hidden")) closePdfViewer();
  });

  openSection("hub");
});