$(async function () {
  await window.Layout.init({ activePage: "dashboard", title: "Dashboard" });

  // --- Theme (Light / Dark) ---
  const THEME_KEY = "voctrum-theme";
  function applyTheme(mode) {
    const isDark = mode === "dark";
    document.documentElement.classList.toggle("dark", isDark);
    localStorage.setItem(THEME_KEY, isDark ? "dark" : "light");
  }
  const savedTheme = localStorage.getItem(THEME_KEY);
  if (savedTheme === "dark" || (!savedTheme && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches)) {
    applyTheme("dark");
  }
  $("#btn-theme-toggle").on("click", () => {
    const isDark = document.documentElement.classList.contains("dark");
    applyTheme(isDark ? "light" : "dark");
  });

  // --- Constants ---
  const SHIFT_TARGET_SECONDS = 8 * 3600; // 8-hour shift target
  const RING_CIRCUMFERENCE = 2 * Math.PI * 92; // r = 92 -> 578.05

  const TIME_SLOTS = [
    { label: "5:30 AM - 6:30 AM", startMin: 5 * 60 + 30, endMin: 6 * 60 + 30 },
    { label: "6:30 AM - 7:00 AM", startMin: 6 * 60 + 30, endMin: 7 * 60 },
    { label: "8:00 AM - 9:00 AM", startMin: 8 * 60, endMin: 9 * 60 },
    { label: "9:00 AM - 10:00 AM", startMin: 9 * 60, endMin: 10 * 60 },
    { label: "10:00 AM - 11:00 AM", startMin: 10 * 60, endMin: 11 * 60 },
    { label: "11:00 AM - 12:00 PM", startMin: 11 * 60, endMin: 12 * 60 },
    { label: "1:00 PM - 2:00 PM", startMin: 13 * 60, endMin: 14 * 60 }
  ];

  // --- State ---
  let sessionData = null;
  let baseWorkSeconds = 0;
  let lastFetchTs = Date.now();
  let breakStartedAt = null; // timestamp ms when active break began
  let pendingBreak = null;   // { kind: 'meal'|'bio', isEnding: boolean, liveMode?: boolean }
  let activeModalKind = null;

  // --- Helpers ---
  function pad2(n) {
    return String(Math.max(0, Math.floor(n))).padStart(2, "0");
  }

  function formatHMS(totalSec) {
    const s = Math.max(0, Math.floor(totalSec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return `${pad2(h)}:${pad2(m)}:${pad2(sec)}`;
  }

  function formatMS(totalSec) {
    const s = Math.max(0, Math.floor(totalSec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return h > 0 ? `${pad2(h)}:${pad2(m)}:${pad2(sec)}` : `${pad2(m)}:${pad2(sec)}`;
  }

  function parseHMSToSeconds(str) {
    if (!str || typeof str !== "string") return 0;
    const match = str.match(/(\d+):(\d+)(?::(\d+))?/);
    if (!match) return 0;
    const h = parseInt(match[1], 10) || 0;
    const m = parseInt(match[2], 10) || 0;
    const s = parseInt(match[3], 10) || 0;
    return h * 3600 + m * 60 + s;
  }

  function getActiveBreakType(data) {
    if (!data) return null;
    const bt = data.breakType;
    if (bt === "REGULAR" || bt === "breakOne" || bt === "breakTwo") return "meal";
    if (bt === "BIO" || bt === "bioBreak") return "bio";
    return null;
  }

  function detectBreakStartTimestamp(data, kind) {
    if (!data || !kind) return null;
    const candidates = [];
    if (kind === "meal") {
      if (data.breakTwo && !(data.breakTwo.end || data.breakTwo.out)) {
        candidates.push(data.breakTwo.start || data.breakTwo.in);
      }
      if (data.breakOne && !(data.breakOne.end || data.breakOne.out)) {
        candidates.push(data.breakOne.start || data.breakOne.in);
      }
    } else if (kind === "bio" && Array.isArray(data.bioBreaks)) {
      const open = [...data.bioBreaks].reverse().find((b) => !(b.end || b.out || b.bioOut));
      if (open) candidates.push(open.start || open.in || open.bioIn);
    }
    for (const raw of candidates) {
      if (!raw) continue;
      const d = new Date(raw);
      if (!isNaN(d.getTime())) return d.getTime();
    }
    return Date.now();
  }

  function getCurrentWorkSeconds() {
    if (!sessionData || sessionData.isNoSession) return 0;
    if (sessionData.logoutTime) return baseWorkSeconds;
    if (getActiveBreakType(sessionData)) return baseWorkSeconds; // pause while on break
    const delta = Math.max(0, (Date.now() - lastFetchTs) / 1000);
    return baseWorkSeconds + delta;
  }

  function updateRingAndTimers() {
    const now = new Date();
    const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const months = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December"
    ];
    const dayNum = now.getDate();
    const suffix =
      dayNum % 10 === 1 && dayNum !== 11 ? "st" :
      dayNum % 10 === 2 && dayNum !== 12 ? "nd" :
      dayNum % 10 === 3 && dayNum !== 13 ? "rd" : "th";

    $("#current-date-label").text(`${days[now.getDay()]}, ${dayNum}${suffix} ${months[now.getMonth()]}`);
    $("#live-clock").text(now.toTimeString().slice(0, 8));

    // Update hero timer & circular progress ring
    const workSec = getCurrentWorkSeconds();
    const formatted = formatHMS(workSec);
    $("#hero-timer").text(formatted);
    $("#metric-hours").text(formatted);

    const pct = Math.min(1, workSec / SHIFT_TARGET_SECONDS);
    const offset = RING_CIRCUMFERENCE * (1 - pct);
    $("#shift-ring-progress").css("stroke-dashoffset", offset);

    // Update active break timers
    const activeBreak = getActiveBreakType(sessionData);
    if (activeBreak && breakStartedAt) {
      const elapsedSec = Math.max(0, (Date.now() - breakStartedAt) / 1000);
      const elapsedText = formatMS(elapsedSec);
      if (activeBreak === "meal") {
        $("#meal-break-timer").text(elapsedText);
      } else {
        $("#bio-break-timer").text(elapsedText);
      }
      if (activeModalKind === activeBreak && !$("#break-modal").hasClass("hidden")) {
        $("#break-modal-elapsed").text(elapsedText);
      }
    }
  }

  function renderBirthdays(birthdays = []) {
    $("#birthday-count").text(birthdays.length);
    if (birthdays.length > 0) {
      const first = birthdays[0];
      const fullName = [first.fName, first.lName].filter(Boolean).join(" ") || first.name || "—";
      $("#birthday-name").text(fullName);
      $("#birthday-date").text(first.dob || first.date || "This month");
      $("#birthday-dept").text(first.department || first.dept || "Team");
    } else {
      $("#birthday-name").text("No upcoming birthdays");
      $("#birthday-date").text("—");
      $("#birthday-dept").text("—");
    }

    const $list = $("#birthdays-list").empty();
    if (birthdays.length === 0) {
      $list.append('<p class="py-8 text-center text-sm text-slate-400">No birthdays this month.</p>');
      return;
    }

    birthdays.forEach((b, idx) => {
      const name = [b.fName, b.lName].filter(Boolean).join(" ") || b.name || "Employee";
      const initials = name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0].toUpperCase())
        .join("") || "B";
      const isNext = idx === 0;
      const avatarBg = isNext
        ? "bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-sm shadow-rose-500/30"
        : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300";
      const pulseDot = isNext
        ? '<span class="animate-heartbeat inline-block h-2 w-2 rounded-full bg-rose-500" title="Upcoming next"></span>'
        : "";
      const dateCls = isNext
        ? "bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30"
        : "bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700";

      $list.append(`
        <div class="flex items-center justify-between gap-3 py-3">
          <div class="flex min-w-0 items-center gap-3">
            <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${avatarBg}">
              ${initials}
            </div>
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <p class="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">${$("<div>").text(name).html()}</p>
                ${pulseDot}
              </div>
              <p class="text-xs text-slate-500 dark:text-slate-400">${$("<div>").text(b.department || b.dept || "Team").html()}</p>
            </div>
          </div>
          <span class="shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${dateCls}">${$("<div>").text(b.dob || b.date || "").html()}</span>
        </div>
      `);
    });
  }

  function getCurrentSlotIndex() {
    const now = new Date();
    const mins = now.getHours() * 60 + now.getMinutes();
    return TIME_SLOTS.findIndex((s) => mins >= s.startMin && mins < s.endMin);
  }

  function renderTimeSheet(tasks = []) {
    const filledCount = Math.min(tasks.filter((t) => t && t.trim() !== "").length, TIME_SLOTS.length);
    const pct = Math.round((filledCount / TIME_SLOTS.length) * 100);
    $("#slots-filled-badge").text(`${filledCount}/${TIME_SLOTS.length} Slots Filled`);
    $("#slots-progress-bar").css("width", `${pct}%`);

    const currentSlotIdx = getCurrentSlotIndex();
    const $tbody = $("#timesheet-body").empty();

    TIME_SLOTS.forEach((slot, idx) => {
      const taskText = tasks[idx] || "";
      const isFilled = taskText.trim().length > 0;
      const isNow = idx === currentSlotIdx;

      const rowHighlight = isNow
        ? "bg-indigo-50/55 hover:bg-indigo-50/80 dark:bg-indigo-500/[0.08] dark:hover:bg-indigo-500/[0.12]"
        : "hover:bg-slate-50/80 dark:hover:bg-slate-800/45";

      const nowChip = isNow
        ? `<span class="ml-2 inline-flex items-center gap-1 rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm shadow-indigo-500/35">
             <span class="relative flex h-1.5 w-1.5">
               <span class="status-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-80"></span>
               <span class="relative inline-flex h-1.5 w-1.5 rounded-full bg-white"></span>
             </span>
             Now
           </span>`
        : "";

      const statusBadge = isFilled
        ? `<span class="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-500/20 dark:bg-emerald-400/15 dark:text-emerald-300">
             <span class="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
             Filled
           </span>`
        : `<span class="inline-flex items-center gap-1.5 rounded-full bg-amber-500/12 px-2.5 py-1 text-[11px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-500/20 dark:bg-amber-400/15 dark:text-amber-300">
             <span class="h-1.5 w-1.5 rounded-full bg-amber-500"></span>
             Not Filled
           </span>`;

      const workHtml = isFilled
        ? `<span class="font-medium text-slate-800 dark:text-slate-100 task-text"></span>`
        : `<span class="inline-flex items-center gap-1.5 text-xs text-slate-400 dark:text-slate-500">
             <svg class="h-3.5 w-3.5 opacity-70" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
               <path stroke-linecap="round" stroke-linejoin="round" d="M12 6v6l4 2m6-2a10 10 0 11-20 0 10 10 0 0120 0z" />
             </svg>
             Ready for your update
           </span>`;

      const actionBtn = isFilled
        ? `<button type="button" class="btn-task-action task-pill-btn inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 shadow-sm hover:border-indigo-300 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-indigo-500/50 dark:hover:text-indigo-300" data-index="${idx}" data-mode="edit">
             <svg class="h-3 w-3" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15.232 5.232l3.536 3.536M9 13l6-6 3 3-6 6H9v-3z" /></svg>
             Edit
           </button>`
        : `<button type="button" class="btn-task-action task-pill-btn inline-flex items-center gap-1 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200/80 hover:bg-indigo-600 hover:text-white hover:ring-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-400/30 dark:hover:bg-indigo-500 dark:hover:text-white" data-index="${idx}" data-mode="add">
             + Add Task
           </button>`;

      const $row = $(`
        <tr class="timesheet-row transition-colors duration-150 ${rowHighlight}" style="animation-delay: ${idx * 45}ms;">
          <td class="tabular-nums px-6 py-4 text-xs font-semibold text-slate-400 dark:text-slate-500">${idx + 1}</td>
          <td class="whitespace-nowrap px-4 py-4">
            <span class="tabular-nums text-xs font-semibold text-slate-800 dark:text-slate-100">${slot.label}</span>
            ${nowChip}
          </td>
          <td class="whitespace-nowrap px-4 py-4">${statusBadge}</td>
          <td class="px-4 py-4 text-xs work-cell">${workHtml}</td>
          <td class="whitespace-nowrap px-6 py-4 text-right">${actionBtn}</td>
        </tr>
      `);

      if (isFilled) {
        $row.find(".task-text").text(taskText);
      }
      $tbody.append($row);
    });
  }

  function applyRingState(state) {
    // state: 'working' | 'meal' | 'bio' | 'idle'
    const $svg = $("#shift-ring-svg");
    const $arc = $("#shift-ring-progress");
    const $pill = $("#shift-status-pill");
    const $ping = $("#shift-status-ping");
    const $dot = $("#shift-status-dot");
    const $tint = $("#hero-ambient-tint");

    $svg.removeClass("ring-glow-working ring-glow-meal ring-glow-bio ring-glow-idle");

    if (state === "meal") {
      $svg.addClass("ring-glow-meal");
      $arc.attr("stroke", "url(#ring-grad-meal)");
      $pill.attr("class", "mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-amber-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-500/25 dark:bg-amber-400/15 dark:text-amber-300");
      $ping.attr("class", "status-ping absolute inline-flex h-full w-full rounded-full bg-amber-400");
      $dot.attr("class", "relative inline-flex h-2 w-2 rounded-full bg-amber-500");
      $tint.attr("class", "pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-amber-500/[0.08] to-transparent dark:from-amber-400/[0.08]");
    } else if (state === "bio") {
      $svg.addClass("ring-glow-bio");
      $arc.attr("stroke", "url(#ring-grad-bio)");
      $pill.attr("class", "mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-teal-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-teal-700 ring-1 ring-inset ring-teal-500/25 dark:bg-teal-400/15 dark:text-teal-300");
      $ping.attr("class", "status-ping absolute inline-flex h-full w-full rounded-full bg-teal-400");
      $dot.attr("class", "relative inline-flex h-2 w-2 rounded-full bg-teal-500");
      $tint.attr("class", "pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-teal-500/[0.08] to-transparent dark:from-teal-400/[0.08]");
    } else if (state === "working") {
      $svg.addClass("ring-glow-working");
      $arc.attr("stroke", "url(#ring-grad-working)");
      $pill.attr("class", "mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-500/20 dark:bg-emerald-400/15 dark:text-emerald-300");
      $ping.attr("class", "status-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400");
      $dot.attr("class", "relative inline-flex h-2 w-2 rounded-full bg-emerald-500");
      $tint.attr("class", "pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-emerald-500/[0.07] to-transparent dark:from-emerald-400/[0.07]");
    } else {
      $svg.addClass("ring-glow-idle");
      $arc.attr("stroke", "url(#ring-grad-idle)");
      $pill.attr("class", "mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-slate-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-inset ring-slate-500/20 dark:bg-slate-400/15 dark:text-slate-300");
      $ping.attr("class", "hidden");
      $dot.attr("class", "relative inline-flex h-2 w-2 rounded-full bg-slate-400");
      $tint.attr("class", "pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-slate-500/[0.05] to-transparent");
    }
  }

  function renderSession(data) {
    sessionData = data;
    baseWorkSeconds = parseHMSToSeconds(data.totalTime);
    lastFetchTs = Date.now();

    const isNoSession = !!data.isNoSession;
    const isLoggedOut = !!data.logoutTime;
    const isActive = !isNoSession && !isLoggedOut;
    const activeBreak = getActiveBreakType(data);

    breakStartedAt = activeBreak ? detectBreakStartTimestamp(data, activeBreak) : null;

    // Hide inline punch confirm bar on fresh render
    $("#punch-confirm-bar").addClass("hidden").removeClass("flex");

    // Metrics
    $("#metric-checkin").text(data.logTime || "--:--:--");
    $("#ring-checkin").text(data.logTime || "--:--:--");

    const checkoutText = data.logoutTime || (isActive ? "Active" : "--:--:--");
    $("#metric-checkout").text(checkoutText);
    $("#ring-checkout")
      .text(checkoutText)
      .toggleClass("text-emerald-600 dark:text-emerald-400", isActive)
      .toggleClass("text-slate-600 dark:text-slate-300", !isActive);

    // Attendance hero & CTA
    const $punchBtn = $("#btn-punch");
    const $punchLabel = $("#btn-punch-label");

    if (isNoSession) {
      applyRingState("idle");
      $("#shift-status-badge").text("Not Started");
      $("#attendance-subtext").text("Ready to punch in");
      $punchLabel.text("Punch In");
      $punchBtn
        .prop("disabled", false)
        .attr("class", "btn-break-apply mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-500/25 disabled:cursor-not-allowed disabled:opacity-50");
    } else if (isLoggedOut) {
      applyRingState("idle");
      $("#shift-status-badge").text("Punched Out");
      $("#attendance-subtext").text(`Ended at ${data.logoutTime}`);
      $punchLabel.text("Punched Out");
      $punchBtn
        .prop("disabled", true)
        .attr("class", "mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-200 px-5 py-3 text-sm font-bold text-slate-500 cursor-not-allowed dark:bg-slate-800 dark:text-slate-500");
    } else if (activeBreak === "meal") {
      applyRingState("meal");
      $("#shift-status-badge").text("On Break");
      $("#attendance-subtext").text("Meal Break");
      $punchLabel.text("Punch Out");
      $punchBtn
        .prop("disabled", false)
        .attr("class", "btn-break-apply mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-pink-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-rose-500/25 disabled:cursor-not-allowed disabled:opacity-50");
    } else if (activeBreak === "bio") {
      applyRingState("bio");
      $("#shift-status-badge").text("On Break");
      $("#attendance-subtext").text("Bio Break");
      $punchLabel.text("Punch Out");
      $punchBtn
        .prop("disabled", false)
        .attr("class", "btn-break-apply mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-pink-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-rose-500/25 disabled:cursor-not-allowed disabled:opacity-50");
    } else {
      applyRingState("working");
      $("#shift-status-badge").text("Shift Active");
      $("#attendance-subtext").text("Working");
      $punchLabel.text("Punch Out");
      $punchBtn
        .prop("disabled", false)
        .attr("class", "btn-break-apply mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-pink-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-rose-500/25 disabled:cursor-not-allowed disabled:opacity-50");
    }

    // Break tiles
    const onMeal = activeBreak === "meal";
    const onBio = activeBreak === "bio";

    const $mealTile = $("#btn-meal-break");
    $mealTile.toggleClass("break-tile-active-amber border-amber-400 dark:border-amber-400", onMeal);
    $("#meal-break-status")
      .text(onMeal ? "On Break" : "Ready")
      .attr("class", onMeal
        ? "rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm"
        : "rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-400");
    $("#meal-break-label").text(onMeal ? "End Meal" : "Meal Break");
    if (!onMeal) $("#meal-break-timer").text(isActive ? "Tap to start" : "Unavailable");

    const $bioTile = $("#btn-bio-break");
    $bioTile.toggleClass("break-tile-active-teal border-teal-400 dark:border-teal-400", onBio);
    $("#bio-break-status")
      .text(onBio ? "On Break" : "Ready")
      .attr("class", onBio
        ? "rounded-full bg-teal-500 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm"
        : "rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-400");
    $("#bio-break-label").text(onBio ? "End Bio" : "Bio Break");
    if (!onBio) $("#bio-break-timer").text(isActive ? "Tap to start" : "Unavailable");

    $mealTile.prop("disabled", !isActive || onBio);
    $bioTile.prop("disabled", !isActive || onMeal);
    $("#btn-resume-session").prop("disabled", !isLoggedOut);

    renderTimeSheet(data.tasks || []);
    renderBirthdays(data.birthdays || []);
    updateRingAndTimers();
  }

  async function loadDashboard() {
    try {
      const data = await window.Api.get("/Session-Show");
      renderSession(data);
    } catch (err) {
      window.UI.toast(err.message || "Failed to load dashboard.", "error");
    }
  }

  // --- Punch In / Out (with inline confirmation state) ---
  $("#btn-punch").on("click", async function () {
    if (!sessionData) return;
    if (sessionData.isNoSession) {
      await window.Api.post("/Session-Start", {}, { showLoader: true, loaderText: "Punching in..." });
      window.UI.toast("Punched in!", "success");
      await loadDashboard();
    } else if (!sessionData.logoutTime) {
      $("#punch-confirm-bar").removeClass("hidden").addClass("flex");
    }
  });

  $("#punch-confirm-no").on("click", () => {
    $("#punch-confirm-bar").addClass("hidden").removeClass("flex");
  });

  $("#punch-confirm-yes").on("click", async () => {
    $("#punch-confirm-bar").addClass("hidden").removeClass("flex");
    await window.Api.post("/Session-Out", {}, { showLoader: true, loaderText: "Punching out..." });
    window.UI.toast("Punched out!", "success");
    await loadDashboard();
  });

  // --- Animated Break Modal (Meal & Bio) ---
  const MEAL_SVG = `
    <div class="animate-float relative flex h-24 w-24 items-center justify-center">
      <svg class="h-24 w-24" viewBox="0 0 96 96" fill="none" xmlns="http://www.w3.org/2000/svg">
        <!-- Sparkles -->
        <path class="animate-sparkle-1" d="M20 26L22 21L24 26L29 28L24 30L22 35L20 30L15 28L20 26Z" fill="#FBBF24" />
        <path class="animate-sparkle-2" d="M74 22L75.5 18L77 22L81 23.5L77 25L75.5 29L74 25L70 23.5L74 22Z" fill="#F59E0B" />
        <circle class="animate-sparkle-3" cx="72" cy="54" r="2.5" fill="#FDE68A" />
        <!-- Rising Steam -->
        <path class="animate-steam-1" d="M36 30C33 22 39 18 36 10" stroke="#D97706" stroke-width="2.8" stroke-linecap="round" />
        <path class="animate-steam-2" d="M47 28C44 20 50 16 47 8" stroke="#F59E0B" stroke-width="2.8" stroke-linecap="round" />
        <path class="animate-steam-3" d="M58 30C55 22 61 18 58 10" stroke="#D97706" stroke-width="2.8" stroke-linecap="round" />
        <!-- Cup -->
        <rect x="24" y="38" width="44" height="36" rx="10" fill="url(#cupGrad)" />
        <rect x="24" y="38" width="44" height="10" rx="5" fill="#FDE68A" opacity="0.65" />
        <path d="M68 46C79 46 79 64 68 64" stroke="#D97706" stroke-width="4.5" stroke-linecap="round" fill="none" />
        <!-- Saucer -->
        <rect x="16" y="76" width="60" height="6" rx="3" fill="#B45309" opacity="0.28" />
        <defs>
          <linearGradient id="cupGrad" x1="24" y1="38" x2="68" y2="74" gradientUnits="userSpaceOnUse">
            <stop stop-color="#FBBF24" />
            <stop offset="1" stop-color="#D97706" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  `;

  const BIO_SVG = `
    <div class="relative flex h-24 w-24 items-center justify-center">
      <span class="animate-pulse-ring absolute inset-0 rounded-full bg-teal-400/35"></span>
      <span class="animate-pulse-ring absolute inset-2.5 rounded-full bg-teal-400/25" style="animation-delay: 0.6s;"></span>
      <div class="animate-breath relative flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-teal-400 to-emerald-600 text-white shadow-xl shadow-teal-500/30">
        <svg class="h-8 w-8" viewBox="0 0 24 24" fill="none">
          <path d="M12 2.7C12 2.7 6 9.3 6 14a6 6 0 1012 0c0-4.7-6-11.3-6-11.3z" fill="rgba(255,255,255,0.28)" stroke="white" stroke-width="1.9" stroke-linejoin="round" />
          <path d="M9.5 14.5a2.5 2.5 0 002.5 2.5" stroke="white" stroke-width="1.8" stroke-linecap="round" />
        </svg>
      </div>
    </div>
  `;

  function openBreakModal(kind, isEnding) {
    activeModalKind = kind;
    pendingBreak = { kind, isEnding };
    const isMeal = kind === "meal";

    $("#break-modal-header")
      .attr(
        "class",
        isMeal
          ? "relative flex flex-col items-center justify-center px-6 pb-6 pt-9 bg-gradient-to-b from-amber-100/90 via-amber-50/70 to-white dark:from-amber-500/20 dark:via-amber-500/10 dark:to-slate-900"
          : "relative flex flex-col items-center justify-center px-6 pb-6 pt-9 bg-gradient-to-b from-teal-100/90 via-emerald-50/70 to-white dark:from-teal-500/20 dark:via-emerald-500/10 dark:to-slate-900"
      );

    $("#break-modal-anim").html(isMeal ? MEAL_SVG : BIO_SVG);

    const title = isMeal
      ? (isEnding ? "Meal Break Active" : "Start Meal Break")
      : (isEnding ? "Bio Break Active" : "Start Bio Break");
    const desc = isMeal
      ? (isEnding ? "Enjoy your meal — tap End Break when you're ready to jump back in." : "Enjoy your meal, your timer starts once applied.")
      : (isEnding ? "Take your time — tap End Break whenever you're refreshed." : "Step away, breathe, and recharge for a few minutes.");

    $("#break-modal-title").text(title);
    $("#break-modal-desc").text(desc);

    const $timerWrap = $("#break-live-timer-wrap");
    const $liveRing = $("#break-live-ring");
    const $elapsed = $("#break-modal-elapsed");

    if (isEnding) {
      $timerWrap.removeClass("hidden").addClass("flex");
      $liveRing.attr(
        "class",
        isMeal
          ? "animate-breath flex h-24 w-24 items-center justify-center rounded-full border-4 border-amber-400/70 bg-white/80 shadow-inner dark:bg-slate-900/70"
          : "animate-breath flex h-24 w-24 items-center justify-center rounded-full border-4 border-teal-400/70 bg-white/80 shadow-inner dark:bg-slate-900/70"
      );
      $elapsed.attr(
        "class",
        isMeal
          ? "tabular-nums text-lg font-extrabold text-amber-700 dark:text-amber-300"
          : "tabular-nums text-lg font-extrabold text-teal-700 dark:text-teal-300"
      );
      const sec = breakStartedAt ? Math.max(0, (Date.now() - breakStartedAt) / 1000) : 0;
      $elapsed.text(formatMS(sec));
    } else {
      $timerWrap.addClass("hidden").removeClass("flex");
    }

    const btnText = isEnding ? "End Break" : "Apply Break";
    const btnCls = isMeal
      ? "btn-break-apply flex-1 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-amber-500/25"
      : "btn-break-apply flex-1 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-teal-500/25";

    $("#break-modal-cancel").text(isEnding ? "Keep Going" : "Cancel");
    $("#break-modal-apply").text(btnText).attr("class", btnCls).prop("disabled", false);

    const $modal = $("#break-modal");
    const $panel = $("#break-modal-panel");
    $modal.removeClass("hidden").addClass("flex");
    requestAnimationFrame(() => $panel.addClass("is-open"));
  }

  function closeBreakModal() {
    const $modal = $("#break-modal");
    const $panel = $("#break-modal-panel");
    $panel.removeClass("is-open");
    setTimeout(() => {
      $modal.addClass("hidden").removeClass("flex");
      pendingBreak = null;
      activeModalKind = null;
    }, 220);
  }

  $("#break-modal-cancel").on("click", closeBreakModal);
  $("#break-modal").on("click", function (e) {
    if (e.target === this) closeBreakModal();
  });
  $(document).on("keydown.breakModal", (e) => {
    if (e.key === "Escape" && !$("#break-modal").hasClass("hidden")) closeBreakModal();
  });

  $("#break-modal-apply").on("click", async function () {
    if (!pendingBreak) return;
    const { kind, isEnding } = pendingBreak;
    const endpoint =
      kind === "meal"
        ? (isEnding ? "/Session-BreakEnd" : "/Session-BreakStart")
        : (isEnding ? "/Session-BreakBioOut" : "/Session-BreakBioIn");

    $(this).prop("disabled", true);
    try {
      await window.Api.post(endpoint, {}, { showLoader: true });
      window.UI.toast(
        kind === "meal"
          ? (isEnding ? "Meal break ended" : "Meal break started")
          : (isEnding ? "Bio break ended" : "Bio break started"),
        "success"
      );
      await loadDashboard();
      if (!isEnding) {
        // Transition seamlessly into active live timer view inside the modal!
        openBreakModal(kind, true);
      } else {
        closeBreakModal();
      }
    } catch (err) {
      $(this).prop("disabled", false);
      if (err?.message && /already/i.test(err.message)) {
        closeBreakModal();
        await loadDashboard();
      }
    }
  });

  $("#btn-meal-break").on("click", function () {
    if (!sessionData) return;
    openBreakModal("meal", getActiveBreakType(sessionData) === "meal");
  });

  $("#btn-bio-break").on("click", function () {
    if (!sessionData) return;
    openBreakModal("bio", getActiveBreakType(sessionData) === "bio");
  });

  // --- Resume Session ---
  $("#btn-resume-session").on("click", async function () {
    await window.Api.post("/Session-CheckBackIn", {}, { showLoader: true, loaderText: "Resuming session..." });
    window.UI.toast("Session resumed!", "success");
    await loadDashboard();
  });

  // --- Slide-in Task Drawer ---
  function openTaskDrawer(idx, mode) {
    const slot = TIME_SLOTS[idx];
    const existing = (sessionData?.tasks || [])[idx] || "";
    $("#task-slot-index").val(idx);
    $("#task-mode").val(mode);
    $("#task-modal-title").text(mode === "edit" ? "Edit Work Log" : "Add Task");
    $("#task-modal-slot").text(slot ? slot.label : "");
    $("#task-input").val(existing);
    $("#task-save").prop("disabled", false).text(mode === "edit" ? "Update Task" : "Save Task");

    const $backdrop = $("#task-drawer-backdrop");
    const $panel = $("#task-drawer-panel");
    $backdrop.removeClass("hidden");
    requestAnimationFrame(() => {
      $panel.addClass("is-open");
      setTimeout(() => $("#task-input").focus(), 180);
    });
  }

  function closeTaskDrawer() {
    const $backdrop = $("#task-drawer-backdrop");
    const $panel = $("#task-drawer-panel");
    $panel.removeClass("is-open");
    setTimeout(() => $backdrop.addClass("hidden"), 260);
  }

  $(document).on("click", ".btn-task-action", function () {
    const idx = parseInt($(this).data("index"), 10);
    const mode = $(this).data("mode");
    openTaskDrawer(idx, mode);
  });

  $("#task-drawer-close, #task-cancel").on("click", closeTaskDrawer);
  $("#task-drawer-backdrop").on("click", function (e) {
    if (e.target === this) closeTaskDrawer();
  });
  $(document).on("keydown.taskDrawer", (e) => {
    if (e.key === "Escape" && !$("#task-drawer-backdrop").hasClass("hidden")) closeTaskDrawer();
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !$("#task-drawer-backdrop").hasClass("hidden")) {
      $("#task-form").trigger("submit");
    }
  });

  $("#task-form").on("submit", async function (e) {
    e.preventDefault();
    const idx = parseInt($("#task-slot-index").val(), 10);
    const mode = $("#task-mode").val();
    const task = $("#task-input").val().trim();
    if (!task) {
      $("#task-input").focus();
      return;
    }

    $("#task-save").prop("disabled", true);
    try {
      if (mode === "edit") {
        await window.Api.post("/Session-EditDailySheet", { form: { id: idx, task } }, { showLoader: true });
      } else {
        await window.Api.post("/Session-AddDailySheet", { task }, { showLoader: true });
      }
      window.UI.toast("Time sheet updated!", "success");
      closeTaskDrawer();
      await loadDashboard();
    } catch {
      $("#task-save").prop("disabled", false);
    }
  });

  // --- Birthdays Modal ---
  function openBirthdaysModal() {
    const $modal = $("#birthdays-modal");
    const $panel = $("#birthdays-panel");
    $modal.removeClass("hidden").addClass("flex");
    requestAnimationFrame(() => $panel.addClass("is-open"));
  }

  function closeBirthdaysModal() {
    const $modal = $("#birthdays-modal");
    const $panel = $("#birthdays-panel");
    $panel.removeClass("is-open");
    setTimeout(() => $modal.addClass("hidden").removeClass("flex"), 200);
  }

  $("#btn-all-birthdays").on("click", openBirthdaysModal);
  $("#birthdays-close").on("click", closeBirthdaysModal);
  $("#birthdays-modal").on("click", function (e) {
    if (e.target === this) closeBirthdaysModal();
  });
  $(document).on("keydown.birthdaysModal", (e) => {
    if (e.key === "Escape" && !$("#birthdays-modal").hasClass("hidden")) closeBirthdaysModal();
  });

  // --- View Logs Modal ---
  function formatLogTime(val) {
    if (!val) return "Active / —";
    const d = new Date(val);
    return isNaN(d.getTime()) ? String(val) : d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  }

  function openLogsModal() {
    const $modal = $("#logs-modal");
    const $panel = $("#logs-panel");
    $modal.removeClass("hidden").addClass("flex");
    requestAnimationFrame(() => $panel.addClass("is-open"));
  }

  function closeLogsModal() {
    const $modal = $("#logs-modal");
    const $panel = $("#logs-panel");
    $panel.removeClass("is-open");
    setTimeout(() => $modal.addClass("hidden").removeClass("flex"), 200);
  }

  $("#btn-view-logs").on("click", () => {
    const $content = $("#logs-content").empty();
    if (!sessionData || sessionData.isNoSession) {
      $content.append('<p class="py-6 text-center text-slate-400">No active session for today.</p>');
      openLogsModal();
      return;
    }

    $content.append(`
      <div class="rounded-2xl border border-slate-100 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-800/60">
        <p class="text-xs font-bold text-slate-500 dark:text-slate-400">Timeclock Summary</p>
        <div class="mt-2.5 grid grid-cols-3 gap-2 text-xs">
          <div><span class="block text-slate-400">Check-In</span><strong class="tabular-nums text-slate-800 dark:text-white">${sessionData.logTime || "—"}</strong></div>
          <div><span class="block text-slate-400">Check-Out</span><strong class="tabular-nums text-slate-800 dark:text-white">${sessionData.logoutTime || "Active"}</strong></div>
          <div><span class="block text-slate-400">Total</span><strong class="tabular-nums text-indigo-600 dark:text-indigo-400">${sessionData.totalTime || "00:00:00"}</strong></div>
        </div>
      </div>
    `);

    const mealBreaks = [];
    if (sessionData.breakOne && (sessionData.breakOne.start || sessionData.breakOne.in)) {
      mealBreaks.push({ label: "Meal Break 1", ...sessionData.breakOne });
    }
    if (sessionData.breakTwo && (sessionData.breakTwo.start || sessionData.breakTwo.in)) {
      mealBreaks.push({ label: "Meal Break 2", ...sessionData.breakTwo });
    }

    let mealHtml = '<div class="space-y-2"><p class="text-xs font-bold text-slate-500 dark:text-slate-400">Meal Breaks</p>';
    if (mealBreaks.length === 0) {
      mealHtml += '<p class="text-xs text-slate-400">No meal breaks taken today.</p>';
    } else {
      mealBreaks.forEach((b) => {
        mealHtml += `
          <div class="flex items-center justify-between rounded-xl border border-slate-100 px-3.5 py-2.5 text-xs dark:border-slate-800">
            <span class="font-semibold text-slate-700 dark:text-slate-200">${b.label}</span>
            <span class="tabular-nums text-slate-600 dark:text-slate-300">${formatLogTime(b.start || b.in)} &rarr; ${formatLogTime(b.end || b.out)}</span>
          </div>
        `;
      });
    }
    mealHtml += "</div>";
    $content.append(mealHtml);

    const bioBreaks = sessionData.bioBreaks || [];
    let bioHtml = '<div class="space-y-2"><p class="text-xs font-bold text-slate-500 dark:text-slate-400">Bio Breaks</p>';
    if (bioBreaks.length === 0) {
      bioHtml += '<p class="text-xs text-slate-400">No bio breaks taken today.</p>';
    } else {
      bioBreaks.forEach((b, i) => {
        bioHtml += `
          <div class="flex items-center justify-between rounded-xl border border-slate-100 px-3.5 py-2.5 text-xs dark:border-slate-800">
            <span class="font-semibold text-slate-700 dark:text-slate-200">Bio Break #${i + 1}</span>
            <span class="tabular-nums text-slate-600 dark:text-slate-300">${formatLogTime(b.start || b.in || b.bioIn)} &rarr; ${formatLogTime(b.end || b.out || b.bioOut)}</span>
          </div>
        `;
      });
    }
    bioHtml += "</div>";
    $content.append(bioHtml);

    openLogsModal();
  });

  $("#logs-close").on("click", closeLogsModal);
  $("#logs-modal").on("click", function (e) {
    if (e.target === this) closeLogsModal();
  });
  $(document).on("keydown.logsModal", (e) => {
    if (e.key === "Escape" && !$("#logs-modal").hasClass("hidden")) closeLogsModal();
  });

  // --- Voctrum Holiday Calendar 2026 ---
  const VOCTRUM_HOLIDAYS_2026 = [
    { name: "New Year's Day", date: "2026-01-01", displayDate: "Thu, 1 Jan", month: 0, day: 1, type: "public", label: "Public Holiday" },
    { name: "Australia Day", date: "2026-01-26", displayDate: "Mon, 26 Jan", month: 0, day: 26, type: "public", label: "Public Holiday" },
    { name: "Labour Day", date: "2026-03-09", displayDate: "Mon, 9 Mar", month: 2, day: 9, type: "public", label: "Public Holiday" },
    { name: "Good Friday", date: "2026-04-03", displayDate: "Fri, 3 Apr", month: 3, day: 3, type: "public", label: "Public Holiday" },
    { name: "Flex Day", date: "2026-04-04", displayDate: "Sat, 4 Apr", month: 3, day: 4, type: "flex", label: "Flex Day (AFL Swap)" },
    { name: "Easter Monday", date: "2026-04-06", displayDate: "Mon, 6 Apr", month: 3, day: 6, type: "public", label: "Public Holiday" },
    { name: "ANZAC Day", date: "2026-04-25", displayDate: "Sat, 25 Apr", month: 3, day: 25, type: "public", label: "Public Holiday" },
    { name: "King's Birthday", date: "2026-06-08", displayDate: "Mon, 8 Jun", month: 5, day: 8, type: "public", label: "Public Holiday" },
    { name: "Friday before the AFL Grand Final", date: null, displayDate: "Subject to AFL schedule", month: 8, day: null, type: "none", label: "No Holiday" },
    { name: "Melbourne Cup", date: "2026-11-03", displayDate: "Tue, 3 Nov", month: 10, day: 3, type: "none", label: "No Holiday" },
    { name: "Christmas Day", date: "2026-12-25", displayDate: "Fri, 25 Dec", month: 11, day: 25, type: "public", label: "Public Holiday" },
    { name: "Flex Day", date: "2026-12-26", displayDate: "Sat, 26 Dec", month: 11, day: 26, type: "flex", label: "Flex Day (Cup Swap)" },
    { name: "Boxing Day", date: "2026-12-28", displayDate: "Mon, 28 Dec", month: 11, day: 28, type: "public", label: "Public Holiday" }
  ];

  const MONTH_NAMES = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  let calMonth = new Date().getFullYear() === 2026 ? new Date().getMonth() : 11;

  function updateUpcomingHolidayCard() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayIso = today.toISOString().slice(0, 10);
    const upcoming =
      VOCTRUM_HOLIDAYS_2026.find((h) => h.date && h.date >= todayIso && h.type !== "none") ||
      VOCTRUM_HOLIDAYS_2026.find((h) => h.name === "Christmas Day");

    if (upcoming) {
      $("#holiday-name").text(upcoming.name);
      $("#holiday-date").text(upcoming.displayDate);
      $("#holiday-type").text(upcoming.label);

      if (upcoming.date) {
        const target = new Date(`${upcoming.date}T00:00:00`);
        const diffDays = Math.round((target - today) / (1000 * 60 * 60 * 24));
        const chipText = diffDays === 0 ? "today" : diffDays === 1 ? "tomorrow" : `in ${diffDays} days`;
        $("#holiday-countdown").text(chipText);
      }
    }
  }

  function renderCalendarGrid(monthIdx) {
    const $grid = $("#cal-grid");
    $grid.addClass("opacity-0");
    setTimeout(() => {
      $("#cal-month-label").text(`${MONTH_NAMES[monthIdx]} 2026`);
      $grid.empty();

      const firstDay = new Date(2026, monthIdx, 1).getDay();
      const daysInMonth = new Date(2026, monthIdx + 1, 0).getDate();
      const today = new Date();
      const isCurrentMonth = today.getFullYear() === 2026 && today.getMonth() === monthIdx;

      for (let i = 0; i < firstDay; i++) {
        $grid.append('<div class="h-11 rounded-xl"></div>');
      }

      for (let d = 1; d <= daysInMonth; d++) {
        const holiday = VOCTRUM_HOLIDAYS_2026.find((h) => h.month === monthIdx && h.day === d);
        const isToday = isCurrentMonth && today.getDate() === d;

        let cls = "bg-slate-50 text-slate-700 hover:bg-slate-100 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800";
        let titleAttr = "";
        let dotHtml = "";

        if (holiday) {
          titleAttr = `${holiday.name} (${holiday.label})`;
          if (holiday.type === "public") {
            cls = "bg-indigo-600 text-white font-bold shadow-sm hover:bg-indigo-700 hover:scale-105";
            dotHtml = '<span class="mt-0.5 h-1 w-1 rounded-full bg-indigo-200"></span>';
          } else if (holiday.type === "flex") {
            cls = "bg-amber-500 text-white font-bold shadow-sm hover:bg-amber-600 hover:scale-105";
            dotHtml = '<span class="mt-0.5 h-1 w-1 rounded-full bg-amber-100"></span>';
          } else {
            cls = "bg-rose-50 text-rose-600 font-semibold border border-rose-200 hover:bg-rose-100 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30";
            dotHtml = '<span class="mt-0.5 h-1 w-1 rounded-full bg-rose-400"></span>';
          }
        }

        if (isToday) {
          cls += " ring-2 ring-emerald-500 ring-offset-1 dark:ring-offset-slate-900";
        }

        $grid.append(
          `<div class="flex h-11 cursor-default flex-col items-center justify-center rounded-xl text-xs transition-all duration-150 ${cls}" title="${titleAttr}">
            <span>${d}</span>
            ${dotHtml}
          </div>`
        );
      }

      $grid.removeClass("opacity-0");
    }, 80);
  }

  function renderHolidayList() {
    const $list = $("#holiday-list").empty();
    VOCTRUM_HOLIDAYS_2026.forEach((h) => {
      let badgeCls = "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30";
      let dotCls = "bg-indigo-600";
      if (h.type === "flex") {
        badgeCls = "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30";
        dotCls = "bg-amber-500";
      } else if (h.type === "none") {
        badgeCls = "bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30";
        dotCls = "bg-rose-400";
      }

      const activeRing = h.month === calMonth
        ? "ring-2 ring-indigo-400/50 bg-indigo-50/50 dark:bg-indigo-500/10"
        : "hover:bg-slate-50 dark:hover:bg-slate-800/60";

      $list.append(`
        <button type="button" data-month="${h.month}" class="holiday-list-item flex w-full items-center justify-between rounded-xl border border-slate-100 px-3 py-2.5 text-left transition dark:border-slate-800 ${activeRing}">
          <div class="flex min-w-0 items-center gap-2.5">
            <span class="h-2.5 w-2.5 shrink-0 rounded-full ${dotCls}"></span>
            <div class="min-w-0">
              <p class="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">${h.name}</p>
              <p class="text-[11px] text-slate-500 dark:text-slate-400">${h.displayDate}</p>
            </div>
          </div>
          <span class="ml-2 shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badgeCls}">${h.type === "public" ? "Public" : h.type === "flex" ? "Flex" : "No Holiday"}</span>
        </button>
      `);
    });
  }

  function openHolidayModal() {
    renderCalendarGrid(calMonth);
    renderHolidayList();
    const $modal = $("#holiday-calendar-modal");
    const $panel = $("#holiday-calendar-panel");
    $modal.removeClass("hidden").addClass("flex");
    requestAnimationFrame(() => $panel.addClass("is-open"));
  }

  function closeHolidayModal() {
    const $modal = $("#holiday-calendar-modal");
    const $panel = $("#holiday-calendar-panel");
    $panel.removeClass("is-open");
    setTimeout(() => $modal.addClass("hidden").removeClass("flex"), 200);
  }

  $("#btn-full-calendar").on("click", openHolidayModal);
  $("#holiday-calendar-close").on("click", closeHolidayModal);
  $("#holiday-calendar-modal").on("click", function (e) {
    if (e.target === this) closeHolidayModal();
  });
  $(document).on("keydown.holidayModal", (e) => {
    if (e.key === "Escape" && !$("#holiday-calendar-modal").hasClass("hidden")) closeHolidayModal();
  });

  $("#cal-prev-month").on("click", () => {
    calMonth = (calMonth + 11) % 12;
    renderCalendarGrid(calMonth);
    renderHolidayList();
  });

  $("#cal-next-month").on("click", () => {
    calMonth = (calMonth + 1) % 12;
    renderCalendarGrid(calMonth);
    renderHolidayList();
  });

  $(document).on("click", ".holiday-list-item", function () {
    calMonth = parseInt($(this).data("month"), 10);
    renderCalendarGrid(calMonth);
    renderHolidayList();
  });

  // --- Boot ---
  updateUpcomingHolidayCard();
  updateRingAndTimers();
  setInterval(updateRingAndTimers, 1000);
  await loadDashboard();
});