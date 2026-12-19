$(async function () {
  await window.Layout.init({ activePage: "daily-arrival", title: "Daily Arrival" });

  // Sync saved theme
  const savedTheme = localStorage.getItem("voctrum-theme");
  if (savedTheme === "dark") document.documentElement.classList.add("dark");

  const MEAL_LIMIT_MIN = 30;
  const BIO_LIMIT_MIN = 20;
  const SHIFT_START_MIN = 5 * 60 + 30; // 05:30 reference

  // Exact sample dataset fallback (matches brief)
  const SAMPLE_DATA = {
    stats: { present: 17, lateArrival: 3, earlyOut: 0, absent: 0 },
    page: 1,
    totalPages: 1,
    sessions: [
      { date: "19/12/2026", dateIso: "2026-12-19", login: "05:26:38", logout: null, onTime: true, breakOne: { duration: 43, excess: 13 }, breakTwo: { duration: 0, excess: 0 }, bioBreak: { totalDuration: 261, excess: 241 }, meetings: 0, calls: 0, totalHours: 12.34, percent: 100, excessDeductionMins: 254 },
      { date: "18/12/2026", dateIso: "2026-12-18", login: "05:25:21", logout: "14:05:00", onTime: true, breakOne: { duration: 34, excess: 4 }, breakTwo: { duration: 0, excess: 0 }, bioBreak: { totalDuration: 3, excess: 0 }, meetings: 0, calls: 0, totalHours: 8.04, percent: 95, excessDeductionMins: 4 },
      { date: "17/12/2026", dateIso: "2026-12-17", login: "05:25:38", logout: "14:05:00", onTime: true, breakOne: { duration: 0, excess: 0 }, breakTwo: { duration: 0, excess: 0 }, bioBreak: { totalDuration: 34, excess: 14 }, meetings: 0, calls: 0, totalHours: 8.09, percent: 95, excessDeductionMins: 14 },
      { date: "16/12/2026", dateIso: "2026-12-16", login: "05:27:09", logout: "14:05:00", onTime: true, breakOne: { duration: 0, excess: 0 }, breakTwo: { duration: 0, excess: 0 }, bioBreak: { totalDuration: 457, excess: 437 }, meetings: 0, calls: 0, totalHours: 1.01, percent: 12, excessDeductionMins: 437 },
      { date: "15/12/2026", dateIso: "2026-12-15", login: "05:29:49", logout: "14:05:00", onTime: true, breakOne: { duration: 0, excess: 0 }, breakTwo: { duration: 0, excess: 0 }, bioBreak: { totalDuration: 421, excess: 401 }, meetings: 0, calls: 0, totalHours: 1.57, percent: 18, excessDeductionMins: 401 },
      { date: "14/12/2026", dateIso: "2026-12-14", login: "05:29:31", logout: "14:05:00", onTime: true, breakOne: { duration: 35, excess: 5 }, breakTwo: { duration: 0, excess: 0 }, bioBreak: { totalDuration: 152, excess: 132 }, meetings: 0, calls: 0, totalHours: 5.47, percent: 64, excessDeductionMins: 137 },
      { date: "13/12/2026", dateIso: "2026-12-13", login: null, logout: null, weekOff: true, totalHours: 0, percent: 0, excessDeductionMins: 0 },
      { date: "12/12/2026", dateIso: "2026-12-12", login: "05:46:40", logout: "14:05:00", onTime: false, breakOne: { duration: 0, excess: 0 }, breakTwo: { duration: 0, excess: 0 }, bioBreak: { totalDuration: 224, excess: 204 }, meetings: 0, calls: 0, totalHours: 4.57, percent: 54, excessDeductionMins: 204 },
      { date: "11/12/2026", dateIso: "2026-12-11", login: "05:28:03", logout: "14:05:00", onTime: true, breakOne: { duration: 0, excess: 0 }, breakTwo: { duration: 0, excess: 0 }, bioBreak: { totalDuration: 40, excess: 20 }, meetings: 0, calls: 0, totalHours: 7.95, percent: 94, excessDeductionMins: 20 },
      { date: "10/12/2026", dateIso: "2026-12-10", login: "11:00:00", logout: "14:05:00", onTime: false, breakOne: { duration: 35, excess: 5 }, breakTwo: { duration: 0, excess: 0 }, bioBreak: { totalDuration: 131, excess: 111 }, leaveIndicator: { hasLeave: true, leaveType: "Sick", from: "2026-12-10", to: "2026-12-10" }, totalHours: 4.57, percent: 100, excessDeductionMins: 116 },
      { date: "09/12/2026", dateIso: "2026-12-09", login: "05:29:21", logout: "14:05:00", onTime: true, breakOne: { duration: 0, excess: 0 }, breakTwo: { duration: 0, excess: 0 }, bioBreak: { totalDuration: 0, excess: 0 }, meetings: 0, calls: 0, totalHours: 8.59, percent: 100, excessDeductionMins: 0 }
    ]
  };

  const now = new Date();
  const currentYear = now.getFullYear();
  const $yearSel = $("#da-year");
  for (let y = currentYear; y >= currentYear - 3; y--) {
    $yearSel.append($("<option>").val(y).text(y));
  }
  $yearSel.val(currentYear);
  $("#da-month").val(now.getMonth() + 1);

  let currentPage = 1;
  let totalPages = 1;
  let allRecords = [];
  let activeQuickFilter = "all";
  let isCompact = false;

  // --- Utilities ---
  function esc(str) {
    return $("<div>").text(str ?? "").html();
  }

  function animateCount($el, target, suffix = "", duration = 650) {
    const end = Number(target) || 0;
    const startTime = performance.now();
    const step = (ts) => {
      const p = Math.min(1, (ts - startTime) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      $el.text(`${Math.round(end * eased)}${suffix}`);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function parseMinutesLate(loginStr) {
    if (!loginStr) return 0;
    const m = String(loginStr).match(/(\d{1,2}):(\d{2})/);
    if (!m) return 0;
    const totalMin = parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
    return Math.max(0, totalMin - SHIFT_START_MIN);
  }

  function getPerfTone(pct, isOffOrLeave) {
    if (isOffOrLeave) return { stroke: "#94A3B8", bar: "from-slate-400 to-slate-500", text: "text-slate-500 dark:text-slate-400", accent: "#94A3B8" };
    if (pct >= 90) return { stroke: "#10B981", bar: "from-emerald-500 to-teal-500", text: "text-emerald-700 dark:text-emerald-300", accent: "#10B981" };
    if (pct >= 50) return { stroke: "#F59E0B", bar: "from-amber-500 to-orange-500", text: "text-amber-700 dark:text-amber-300", accent: "#F59E0B" };
    return { stroke: "#F43F5E", bar: "from-rose-500 to-pink-500", text: "text-rose-600 dark:text-rose-400", accent: "#F43F5E" };
  }

  // --- Signature Inline SVG Animations ---
  function onTimeBadgeHtml(size = "sm") {
    const rocket = size === "lg" ? "h-8 w-8" : "h-3.5 w-3.5";
    return `
      <span class="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 px-2.5 py-1 text-[11px] font-bold text-emerald-700 ring-1 ring-inset ring-emerald-500/25 shadow-sm shadow-emerald-500/10 dark:bg-emerald-400/15 dark:text-emerald-300">
        <svg class="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">
          <path class="da-check-draw" d="M5 13l4 4L19 7" />
        </svg>
        <span>On Time</span>
        <svg class="da-rocket-anim ${rocket} text-emerald-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M5 15l-1 4 4-1 10-10a3 3 0 00-4-4L5 14z" fill="currentColor" fill-opacity="0.2" />
          <path d="M15 5l4 4" />
        </svg>
      </span>`;
  }

  function lateBadgeHtml(minsLate) {
    const lateLabel = minsLate > 0 ? `+${minsLate}m late` : "Late Arrival";
    return `
      <span class="da-late-badge inline-flex items-center gap-1.5 rounded-full bg-amber-500/12 px-2.5 py-1 text-[11px] font-bold text-amber-700 ring-1 ring-inset ring-amber-500/25 dark:bg-amber-400/15 dark:text-amber-300" title="Arrived ${lateLabel}">
        <span class="relative inline-flex items-center">
          <span class="da-dust mr-0.5 h-1 w-1 rounded-full bg-amber-400/80"></span>
          <svg class="da-turtle-walk h-4 w-5 text-amber-600 dark:text-amber-400" viewBox="0 0 28 20" fill="none">
            <path d="M5 13a7 6 0 0114 0H5z" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.6" />
            <circle cx="22" cy="11" r="2.6" fill="currentColor" />
            <path d="M7 13v2.5M11 13v2.5M16 13v2.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
            <path d="M26 6v10" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2 2" opacity="0.55" />
          </svg>
        </span>
        <span>Late ${minsLate > 0 ? `<strong class="tabular-nums">+${minsLate}m</strong>` : "Arrival"}</span>
      </span>`;
  }

  function weekOffBadgeHtml() {
    return `
      <span class="inline-flex items-center gap-1.5 rounded-full bg-slate-500/12 px-2.5 py-1 text-[11px] font-semibold text-slate-600 ring-1 ring-inset ring-slate-500/20 dark:bg-slate-400/15 dark:text-slate-300">
        <span class="relative inline-flex items-center">
          <svg class="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" viewBox="0 0 24 24" fill="currentColor">
            <path d="M21 12.79A9 9 0 1111.21 3a7 7 0 009.79 9.79z" />
          </svg>
          <span class="da-zzz-1 -mt-2 ml-0.5 text-[8px] font-extrabold text-indigo-400">z</span>
          <span class="da-zzz-2 -mt-3 text-[7px] font-bold text-indigo-300">z</span>
        </span>
        Week Off
      </span>`;
  }

  function leaveBadgeHtml(type) {
    return `
      <span class="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/12 px-2.5 py-1 text-[11px] font-bold text-indigo-700 ring-1 ring-inset ring-indigo-500/25 dark:bg-indigo-400/15 dark:text-indigo-300">
        <svg class="animate-heartbeat h-3.5 w-3.5 text-rose-500" viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 21s-7-4.5-9.2-8.4C.9 9 3.1 5 6.8 5c2.1 0 3.7 1.1 5.2 2.8C13.5 6.1 15.1 5 17.2 5c3.7 0 5.9 4 4 7.6C19 16.5 12 21 12 21z" />
        </svg>
        <span class="capitalize">${esc(type || "Leave")}</span>
      </span>`;
  }

  // --- Summary & Analytics Snapshot ---
  function renderSummary(stats = {}, records = []) {
    animateCount($("#stat-present"), stats.present ?? 0);
    animateCount($("#stat-late"), stats.lateArrival ?? 0);
    animateCount($("#stat-early"), stats.earlyOut ?? 0);
    animateCount($("#stat-absent"), stats.absent ?? 0);

    // Compute live analytics snapshot from loaded rows
    const workDays = records.filter((r) => !!r.login);
    const avgEff = workDays.length
      ? Math.round(workDays.reduce((a, r) => a + (Number(r.percent) || 0), 0) / workDays.length)
      : 0;
    const totalOverrun = records.reduce((a, r) => a + (Number(r.excessDeductionMins) || 0), 0);

    let streak = 0;
    for (const r of records) {
      if (r.weekOff) continue;
      if (r.login && r.onTime !== false) streak++;
      else break;
    }

    const donutCirc = 2 * Math.PI * 25;
    const donutOffset = donutCirc * (1 - Math.min(1, avgEff / 100));
    $("#snap-donut-arc").css("stroke-dashoffset", donutOffset);
    animateCount($("#snap-avg-eff"), avgEff, "%");
    animateCount($("#snap-overrun-mins"), totalOverrun, "m");
    animateCount($("#snap-streak"), streak, "d");
  }

  // --- Today's Highlight Card ---
  function renderTodayBanner(records = []) {
    const todayRec = records[0];
    const $banner = $("#da-today-banner");
    if (!todayRec || !todayRec.login) {
      $banner.addClass("hidden");
      return;
    }
    $banner.removeClass("hidden");

    const isLate = todayRec.onTime === false;
    const minsLate = parseMinutesLate(todayRec.login);
    const isActive = !todayRec.logout;
    const hrs = Number(todayRec.totalHours ?? 0).toFixed(2);

    const toneCls = isLate
      ? "from-amber-500/[0.08] via-orange-500/[0.04] to-transparent"
      : "from-emerald-500/[0.08] via-teal-500/[0.04] to-transparent";
    const headline = isLate
      ? `Fashionably late (+${minsLate}m) — catch up strong today!`
      : "You arrived on time — great start to the shift!";
    const sub = isActive
      ? `Checked in at ${todayRec.login} · Shift is live (${hrs} hrs logged so far)`
      : `Checked in at ${todayRec.login} · Completed ${hrs} hrs`;

    const graphic = isLate
      ? `<div class="da-late-badge flex h-14 w-16 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 ring-1 ring-inset ring-amber-500/25">
           <svg class="da-turtle-walk h-10 w-12 text-amber-600 dark:text-amber-400" viewBox="0 0 28 20" fill="none">
             <path d="M5 13a7 6 0 0114 0H5z" fill="currentColor" fill-opacity="0.32" stroke="currentColor" stroke-width="1.6" />
             <circle cx="22" cy="11" r="2.6" fill="currentColor" />
             <path d="M7 13v2.5M11 13v2.5M16 13v2.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
           </svg>
         </div>`
      : `<div class="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/25">
           <svg class="da-rocket-anim h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
             <path d="M5 15l-1 4 4-1 10-10a3 3 0 00-4-4L5 14z" fill="rgba(255,255,255,0.22)" />
             <path d="M15 5l4 4" />
           </svg>
         </div>`;

    $banner.html(`
      <div class="pointer-events-none absolute inset-0 bg-gradient-to-r ${toneCls}"></div>
      <div class="relative flex flex-wrap items-center justify-between gap-4">
        <div class="flex items-center gap-4">
          ${graphic}
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <span class="rounded-full bg-indigo-500/12 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300">Today · ${esc(todayRec.date)}</span>
              ${isActive ? '<span class="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300"><span class="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-ping"></span>LIVE</span>' : ""}
            </div>
            <h3 class="mt-1 text-sm font-bold text-slate-900 dark:text-white">${headline}</h3>
            <p class="tabular-nums text-xs text-slate-500 dark:text-slate-400">${sub}</p>
          </div>
        </div>
        ${isLate ? lateBadgeHtml(minsLate) : onTimeBadgeHtml("sm")}
      </div>
    `);
  }

  // --- Month Heatmap Overview Strip ---
  function renderHeatmap(records = []) {
    const $strip = $("#da-heatmap-strip").empty();
    const sorted = [...records].reverse();
    sorted.forEach((r) => {
      const dayNum = (r.date || "").split("/")[0] || "?";
      let dotCls = "bg-emerald-500 text-white hover:scale-110";
      let stateTxt = "On Time";
      if (r.weekOff) {
        dotCls = "bg-slate-200 text-slate-500 dark:bg-slate-800 dark:text-slate-400";
        stateTxt = "Week Off";
      } else if (!r.login) {
        if (r.leaveIndicator?.hasLeave) {
          dotCls = "bg-indigo-500 text-white";
          stateTxt = "Leave";
        } else {
          dotCls = "bg-rose-500 text-white";
          stateTxt = "Absent";
        }
      } else if (r.onTime === false) {
        dotCls = "bg-amber-500 text-white";
        stateTxt = "Late Arrival";
      }

      const $dot = $(`
        <button type="button" data-date-iso="${esc(r.dateIso || r.date)}" title="${esc(r.date)} · ${stateTxt} (${Number(r.totalHours || 0).toFixed(2)}h)" class="da-heat-dot tabular-nums flex h-8 w-8 items-center justify-center rounded-xl text-[11px] font-bold shadow-sm transition-transform hover:-translate-y-0.5 active:scale-95 ${dotCls}">
          ${esc(dayNum)}
        </button>
      `);
      $strip.append($dot);
    });
  }

  // --- Filter Helpers ---
  function filterRecords(records) {
    if (activeQuickFilter === "all") return records;
    return records.filter((r) => {
      const hasOverrun = (r.excessDeductionMins ?? 0) > 0 || (r.breakOne?.excess ?? 0) > 0 || (r.breakTwo?.excess ?? 0) > 0 || (r.bioBreak?.excess ?? 0) > 0;
      const hasLeave = !!r.leaveIndicator?.hasLeave;
      if (activeQuickFilter === "ontime") return !!r.login && r.onTime !== false;
      if (activeQuickFilter === "late") return !!r.login && r.onTime === false;
      if (activeQuickFilter === "overrun") return hasOverrun;
      if (activeQuickFilter === "leave") return hasLeave;
      if (activeQuickFilter === "weekoff") return !!r.weekOff;
      return true;
    });
  }

  // --- Break Icon Chips ---
  function breakChip(kind, label, mins, limit, excess) {
    const icons = {
      meal: `<svg class="h-3 w-3 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 10h11v6a4 4 0 01-4 4H9a4 4 0 01-4-4v-6z"/><path d="M16 11h2a2 2 0 010 4h-2"/></svg>`,
      bio: `<svg class="h-3 w-3 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3s6 6.2 6 10.5a6 6 0 11-12 0C6 9.2 12 3 12 3z"/></svg>`,
      sync: `<svg class="h-3 w-3 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4v5h5M20 20v-5h-5"/><path d="M5.5 15a7 7 0 0012.2 2.2M18.5 9A7 7 0 006.3 6.8"/></svg>`,
      call: `<svg class="h-3 w-3 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.9v3a2 2 0 01-2.2 2 19.8 19.8 0 01-8.6-3.1 19.5 19.5 0 01-6-6A19.8 19.8 0 012.1 4.2 2 2 0 014.1 2h3a2 2 0 012 1.7c.1 1 .4 1.9.7 2.8a2 2 0 01-.5 2.1L8 9.9a16 16 0 006 6l1.3-1.3a2 2 0 012.1-.5c.9.3 1.8.6 2.8.7a2 2 0 011.7 2.1z"/></svg>`
    };

    const isZero = mins === 0;
    const isOver = excess > 0;
    const isExtreme = mins >= 120;
    const pct = limit > 0 ? Math.min(100, Math.round((mins / limit) * 100)) : 0;

    let chipCls = "bg-slate-100/90 text-slate-400 dark:bg-slate-800/70 dark:text-slate-500";
    let barCls = "bg-slate-300";
    if (!isZero && !isOver) {
      chipCls = kind === "bio"
        ? "bg-teal-500/12 text-teal-700 ring-1 ring-inset ring-teal-500/20 dark:text-teal-300"
        : "bg-indigo-500/10 text-indigo-700 ring-1 ring-inset ring-indigo-500/15 dark:text-indigo-300";
      barCls = kind === "bio" ? "bg-teal-500" : "bg-indigo-500";
    } else if (isOver) {
      chipCls = isExtreme
        ? "bg-rose-600/15 text-rose-700 ring-1 ring-inset ring-rose-500/40 font-bold dark:bg-rose-500/20 dark:text-rose-200"
        : "bg-rose-500/12 text-rose-600 ring-1 ring-inset ring-rose-500/25 font-semibold dark:bg-rose-500/15 dark:text-rose-300";
      barCls = "bg-rose-500";
    }

    const tooltip = limit > 0
      ? `${label}: ${mins}m used / ${limit}m allowed${isOver ? ` (+${excess}m over)` : ""}`
      : `${label}: ${mins}`;

    const overTag = isOver ? `<span class="text-[9px] font-bold">+${excess}m</span>` : "";
    const reviewFlag = isExtreme ? `<span class="rounded bg-rose-600 px-1 py-0.2 text-[8px] font-bold text-white">Review</span>` : "";

    return `
      <span title="${esc(tooltip)}" class="inline-flex flex-col rounded-lg px-2 py-1 text-[10px] transition hover:-translate-y-0.5 ${chipCls}">
        <span class="tabular-nums inline-flex items-center gap-1 whitespace-nowrap">
          ${isOver ? '<span class="h-1.5 w-1.5 rounded-full bg-rose-500 animate-ping"></span>' : ""}
          ${icons[kind]}
          <span>${label}: ${mins}${limit > 0 ? "m" : ""}</span>
          ${overTag}
          ${reviewFlag}
        </span>
        ${limit > 0 && !isZero ? `<span class="mt-0.5 h-0.5 w-full overflow-hidden rounded-full bg-slate-200/70 dark:bg-slate-700"><span class="block h-full rounded-full ${barCls}" style="width:${pct}%"></span></span>` : ""}
      </span>`;
  }

  // --- Render Rows (Desktop Table + Mobile Cards) ---
  function renderRows(rawRecords = []) {
    const records = filterRecords(rawRecords);
    const $tbody = $("#da-tbody").empty();
    const $mobile = $("#da-mobile-cards").empty();

    $("#ledger-subtitle").text(`Showing ${records.length} operational ${records.length === 1 ? "day" : "days"}`);

    if (records.length === 0) {
      const emptyHtml = `
        <div class="flex flex-col items-center justify-center py-14 text-center">
          <svg class="animate-float h-12 w-12 text-slate-300 dark:text-slate-600" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24">
            <circle cx="11" cy="11" r="7" />
            <path stroke-linecap="round" d="M20 20l-3.5-3.5" />
          </svg>
          <p class="mt-3 text-sm font-bold text-slate-700 dark:text-slate-200">No matching shifts found</p>
          <p class="mt-1 text-xs text-slate-400">Try clearing your date or switching the quick filter chip.</p>
        </div>`;
      $tbody.append(`<tr><td colspan="6">${emptyHtml}</td></tr>`);
      $mobile.html(emptyHtml);
      return;
    }

    records.forEach((r, idx) => {
      const isOffOrLeave = !!r.weekOff || !r.login;
      const isActiveShift = !!r.login && !r.logout;
      const isLate = !!r.login && r.onTime === false;
      const minsLate = parseMinutesLate(r.login);
      const hrsNum = Number(r.totalHours ?? 0);
      const effPct = Number(r.percent ?? 0);
      const tone = getPerfTone(effPct, isOffOrLeave);

      const b1 = r.breakOne?.duration ?? 0;
      const b1Ex = r.breakOne?.excess ?? 0;
      const b2 = r.breakTwo?.duration ?? 0;
      const b2Ex = r.breakTwo?.excess ?? 0;
      const bio = r.bioBreak?.totalDuration ?? 0;
      const bioEx = r.bioBreak?.excess ?? 0;
      const syncs = Array.isArray(r.meetings) ? r.meetings.length : (r.meetings ?? 0);
      const calls = Array.isArray(r.calls) ? r.calls.length : (r.calls ?? 0);
      const isOverrun = (r.excessDeductionMins ?? 0) > 0 || b1Ex > 0 || b2Ex > 0 || bioEx > 0;
      const hasLeave = !!r.leaveIndicator?.hasLeave;

      // Mini circular progress meter per row
      const miniC = 2 * Math.PI * 19;
      const miniOff = miniC * (1 - Math.min(1, effPct / 100));
      const ringTooltip = `Worked: ${hrsNum.toFixed(2)}h / 8.00h target (${effPct}%)`;

      const ringHtml = `
        <div class="relative flex h-12 w-12 shrink-0 items-center justify-center" title="${esc(ringTooltip)}">
          <svg class="h-full w-full -rotate-90 ${isActiveShift ? "ring-glow-working" : ""}" viewBox="0 0 46 46">
            <circle cx="23" cy="23" r="19" fill="none" class="stroke-slate-200/80 dark:stroke-slate-800" stroke-width="4" />
            <circle cx="23" cy="23" r="19" fill="none" stroke="${tone.stroke}" stroke-width="4" stroke-linecap="round" stroke-dasharray="${miniC.toFixed(2)}" stroke-dashoffset="${miniOff.toFixed(2)}" class="progress-ring-stroke" />
          </svg>
          <span class="tabular-nums absolute text-[9px] font-extrabold text-slate-800 dark:text-slate-100">${hrsNum.toFixed(1)}h</span>
        </div>`;

      // Stacked proportional bar (Work vs Meal vs Bio)
      const workMins = Math.max(0, Math.round(hrsNum * 60));
      const totalBarMins = Math.max(1, workMins + b1 + b2 + bio);
      const wPct = Math.round((workMins / totalBarMins) * 100);
      const mPct = Math.round(((b1 + b2) / totalBarMins) * 100);
      const bPct = Math.max(0, 100 - wPct - mPct);

      const leaveHtml = hasLeave
        ? `<div>
             <span class="inline-block rounded-full bg-indigo-500/12 px-2 py-0.5 text-[10px] font-bold text-indigo-700 capitalize dark:text-indigo-300">${esc(r.leaveIndicator.leaveType || "Leave")}</span>
             <div class="tabular-nums mt-0.5 text-[10px] text-slate-400">${esc(r.leaveIndicator.from || "")} → ${esc(r.leaveIndicator.to || "")}</div>
           </div>`
        : r.weekOff
        ? '<span class="text-[11px] font-medium text-slate-400">Week Off</span>'
        : '<span class="text-slate-400">—</span>';

      // State badge
      let stateHtml = "";
      if (r.weekOff) stateHtml = weekOffBadgeHtml();
      else if (!r.login) stateHtml = hasLeave ? leaveBadgeHtml(r.leaveIndicator.leaveType) : '<span class="inline-block rounded-full bg-rose-500/12 px-2.5 py-1 text-[11px] font-bold text-rose-600">Absent</span>';
      else if (isLate) stateHtml = lateBadgeHtml(minsLate);
      else stateHtml = onTimeBadgeHtml("sm");

      const overrunData = JSON.stringify({
        date: r.date,
        b1, b1Ex, b2, b2Ex, bio, bioEx,
        totalEx: r.excessDeductionMins ?? (b1Ex + b2Ex + bioEx)
      }).replace(/"/g, "&quot;");

      const overrunBtn = isOverrun
        ? `<button type="button" data-overrun="${overrunData}" class="btn-overrun-info mt-1.5 inline-flex items-center gap-1 rounded-full bg-rose-500/12 px-2.5 py-0.5 text-[10px] font-bold text-rose-600 ring-1 ring-inset ring-rose-500/25 transition hover:bg-rose-500 hover:text-white active:scale-95 dark:bg-rose-500/15 dark:text-rose-300">
             <span class="h-1.5 w-1.5 rounded-full bg-rose-500 animate-pulse"></span>
             Overrun Buffer
           </button>`
        : "";

      const rowCls = r.weekOff
        ? "da-row-weekoff"
        : isActiveShift
        ? "bg-emerald-50/40 dark:bg-emerald-500/[0.06] ring-1 ring-inset ring-emerald-400/35"
        : "hover:bg-slate-50/80 dark:hover:bg-slate-800/45";

      $tbody.append(`
        <tr id="da-row-${esc(r.dateIso || r.date)}" class="da-ledger-row modal-stagger-item ${rowCls}" style="--row-accent:${tone.accent}; animation-delay:${idx * 32}ms;">
          <td class="whitespace-nowrap px-5 py-3.5">
            <div class="tabular-nums font-bold text-slate-900 dark:text-white">${esc(r.date || "—")}</div>
            <div class="tabular-nums text-[10px] text-slate-400">${esc(r.dateIso || "")}</div>
          </td>
          <td class="whitespace-nowrap px-3 py-3.5">
            <div class="flex items-center gap-2.5">
              ${ringHtml}
              <div>
                <div class="tabular-nums flex items-center gap-1 text-[11px] font-semibold text-slate-800 dark:text-slate-100">
                  <span class="h-1.5 w-1.5 rounded-full ${r.login ? "bg-emerald-500" : "bg-slate-300"}"></span>
                  <span>${esc(r.login || "—")}</span>
                </div>
                <div class="tabular-nums mt-0.5 flex items-center gap-1 text-[10px] ${isActiveShift ? "font-bold text-emerald-600 dark:text-emerald-400" : "text-slate-400"}">
                  <span class="h-1.5 w-1.5 rounded-full ${isActiveShift ? "bg-emerald-500 animate-ping" : "bg-slate-300"}"></span>
                  <span>${esc(r.logout || (isActiveShift ? "Active Shift" : "—"))}</span>
                </div>
              </div>
            </div>
          </td>
          <td class="px-3 py-3.5">
            <div class="flex flex-wrap gap-1.5">
              ${breakChip("meal", "B1", b1, MEAL_LIMIT_MIN, b1Ex)}
              ${breakChip("meal", "B2", b2, MEAL_LIMIT_MIN, b2Ex)}
              ${breakChip("bio", "Bio", bio, BIO_LIMIT_MIN, bioEx)}
              ${breakChip("sync", "Syncs", syncs, 0, 0)}
              ${breakChip("call", "Calls", calls, 0, 0)}
            </div>
            ${!isOffOrLeave ? `
              <div class="da-bar-grow mt-2 flex h-1.5 w-full max-w-[260px] overflow-hidden rounded-full bg-slate-200/70 dark:bg-slate-800" title="Work ${wPct}% · Meal ${mPct}% · Bio ${bPct}%">
                <div class="bg-emerald-500" style="width:${wPct}%"></div>
                <div class="bg-amber-400" style="width:${mPct}%"></div>
                <div class="bg-rose-400" style="width:${bPct}%"></div>
              </div>` : ""}
          </td>
          <td class="whitespace-nowrap px-3 py-3.5">${leaveHtml}</td>
          <td class="whitespace-nowrap px-3 py-3.5">
            <div class="flex items-center gap-2">
              <span class="tabular-nums font-bold text-slate-900 dark:text-white">${hrsNum.toFixed(2)} hrs</span>
              <span class="tabular-nums rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold ${tone.text} dark:bg-slate-800">${effPct}%</span>
            </div>
            <div class="mt-1.5 h-1.5 w-24 overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
              <div class="da-bar-grow h-full rounded-full bg-gradient-to-r ${tone.bar}" style="width:${Math.min(100, effPct)}%"></div>
            </div>
          </td>
          <td class="whitespace-nowrap px-5 py-3.5 text-right">
            <div class="flex flex-col items-end">${stateHtml}${overrunBtn}</div>
          </td>
        </tr>
      `);

      // Mobile card equivalent
      $mobile.append(`
        <div class="modal-stagger-item rounded-2xl border border-slate-200/70 bg-white/80 p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/70 ${r.weekOff ? "da-row-weekoff" : ""}" style="animation-delay:${idx * 30}ms;">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2.5">
              ${ringHtml}
              <div>
                <p class="tabular-nums text-sm font-bold text-slate-900 dark:text-white">${esc(r.date)}</p>
                <p class="tabular-nums text-[11px] text-slate-500">${esc(r.login || "—")} &rarr; ${esc(r.logout || (isActiveShift ? "Active" : "—"))}</p>
              </div>
            </div>
            <div class="flex flex-col items-end">${stateHtml}${overrunBtn}</div>
          </div>
          <div class="mt-3 flex flex-wrap gap-1.5">
            ${breakChip("meal", "B1", b1, MEAL_LIMIT_MIN, b1Ex)}
            ${breakChip("meal", "B2", b2, MEAL_LIMIT_MIN, b2Ex)}
            ${breakChip("bio", "Bio", bio, BIO_LIMIT_MIN, bioEx)}
          </div>
        </div>
      `);
    });
  }

  // --- Load Data (API with Sample Fallback) ---
  async function loadDailyArrivals(page = 1) {
    currentPage = page;
    const year = parseInt($("#da-year").val(), 10);
    const month = parseInt($("#da-month").val(), 10);
    const date = $("#da-date").val() || null;

    $("#da-clear-date").toggleClass("hidden", !date);
    $("#da-content").addClass("hidden");
    $("#da-loading").removeClass("hidden");

    try {
      const res = await window.Api.post("/Session-EmployeeDailyArrivals", { year, month, date, page: currentPage });
      const sessions = res?.sessions?.length ? res.sessions : SAMPLE_DATA.sessions;
      const stats = res?.stats && Object.keys(res.stats).length ? res.stats : SAMPLE_DATA.stats;
      allRecords = sessions;
      totalPages = res?.totalPages || 1;
      currentPage = res?.page || currentPage;

      $("#da-pagination-info").text(`Page ${currentPage} of ${totalPages}`);
      $("#da-prev-page").prop("disabled", currentPage <= 1);
      $("#da-next-page").prop("disabled", currentPage >= totalPages);

      renderSummary(stats, allRecords);
      renderTodayBanner(allRecords);
      renderHeatmap(allRecords);
      renderRows(allRecords);
    } catch {
      allRecords = SAMPLE_DATA.sessions;
      $("#da-pagination-info").text("Page 1 of 1");
      $("#da-prev-page, #da-next-page").prop("disabled", true);
      renderSummary(SAMPLE_DATA.stats, allRecords);
      renderTodayBanner(allRecords);
      renderHeatmap(allRecords);
      renderRows(allRecords);
    } finally {
      $("#da-loading").addClass("hidden");
      $("#da-content").removeClass("hidden");
    }
  }

  // --- Event Listeners ---
  $("#da-year, #da-month, #da-date").on("change", () => loadDailyArrivals(1));
  $("#da-clear-date").on("click", () => {
    $("#da-date").val("");
    loadDailyArrivals(1);
  });
  $("#da-prev-page").on("click", () => currentPage > 1 && loadDailyArrivals(currentPage - 1));
  $("#da-next-page").on("click", () => currentPage < totalPages && loadDailyArrivals(currentPage + 1));

  // Quick Filter Chips
  $(".da-quick-chip").on("click", function () {
    activeQuickFilter = $(this).data("filter");
    $(".da-quick-chip")
      .removeClass("bg-indigo-600 text-white shadow-sm")
      .addClass("border border-slate-200 bg-white/70 text-slate-600 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300");
    $(this)
      .addClass("bg-indigo-600 text-white shadow-sm")
      .removeClass("border border-slate-200 bg-white/70 text-slate-600 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300");
    renderRows(allRecords);
  });

  // Density Toggle
  $("#da-density-toggle").on("click", function () {
    isCompact = !isCompact;
    $("#da-ledger-table").toggleClass("is-compact", isCompact);
    $("#da-density-label").text(isCompact ? "Compact" : "Comfortable");
  });

  // Heatmap Day Click -> Scroll to Row
  $(document).on("click", ".da-heat-dot", function () {
    const key = $(this).data("date-iso");
    const $row = $(`#da-row-${key}`);
    if ($row.length) {
      $row[0].scrollIntoView({ behavior: "smooth", block: "center" });
      $row.removeClass("da-row-flash");
      void $row[0].offsetWidth;
      $row.addClass("da-row-flash");
    }
  });

  // Accordion Policies
  $(".da-accordion-toggle").on("click", function () {
    const target = $(this).data("target");
    const $body = $(`#${target}`);
    const closed = $body.toggleClass("is-closed").hasClass("is-closed");
    $(this).find(".collapsible-chevron").toggleClass("is-collapsed", closed);
  });

  // Overrun Popover
  function closeOverrunPopover() {
    $("#overrun-popover-panel").removeClass("is-open");
    setTimeout(() => $("#overrun-popover").addClass("hidden").removeClass("flex"), 180);
  }

  $(document).on("click", ".btn-overrun-info", function () {
    const d = $(this).data("overrun");
    $("#overrun-popover-date").text(d.date || "—");
    $("#overrun-popover-body").html(`
      <div class="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/70">
        <span class="text-slate-600 dark:text-slate-300">Meal Break 1 (30m max)</span>
        <strong class="tabular-nums ${d.b1Ex > 0 ? "text-rose-600" : "text-emerald-600"}">${d.b1}m ${d.b1Ex > 0 ? `(+${d.b1Ex}m over)` : "OK"}</strong>
      </div>
      <div class="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/70">
        <span class="text-slate-600 dark:text-slate-300">Meal Break 2 (30m max)</span>
        <strong class="tabular-nums ${d.b2Ex > 0 ? "text-rose-600" : "text-emerald-600"}">${d.b2}m ${d.b2Ex > 0 ? `(+${d.b2Ex}m over)` : "OK"}</strong>
      </div>
      <div class="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/70">
        <span class="text-slate-600 dark:text-slate-300">Bio Breaks (20m total max)</span>
        <strong class="tabular-nums ${d.bioEx > 0 ? "text-rose-600" : "text-emerald-600"}">${d.bio}m ${d.bioEx > 0 ? `(+${d.bioEx}m over)` : "OK"}</strong>
      </div>
      <div class="mt-2 flex items-center justify-between rounded-xl border border-rose-200/80 bg-rose-50 px-3 py-2 font-bold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
        <span>Total Overrun Deduction</span>
        <span class="tabular-nums">+${d.totalEx}m</span>
      </div>
    `);
    $("#overrun-popover").removeClass("hidden").addClass("flex");
    requestAnimationFrame(() => $("#overrun-popover-panel").addClass("is-open"));
  });

  $("#overrun-popover-close").on("click", closeOverrunPopover);
  $("#overrun-popover").on("click", function (e) {
    if (e.target === this) closeOverrunPopover();
  });
  $(document).on("keydown.overrunPopover", (e) => {
    if (e.key === "Escape" && !$("#overrun-popover").hasClass("hidden")) closeOverrunPopover();
  });

  await loadDailyArrivals(1);
});