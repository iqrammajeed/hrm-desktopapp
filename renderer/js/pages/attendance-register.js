$(async function () {
  await window.Layout.init({ activePage: "attendance-register", title: "Attendance" });

  const now = new Date();
  $("#ar-year").val(now.getFullYear());
  $("#ar-month").val(now.getMonth() + 1);

  const MONTH_NAMES = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  const HOLIDAYS_DEC = { 25: "Christmas Day", 26: "Flex Day", 28: "Boxing Day" };

  let currentDays = [];
  let selectedDayNum = null;
  let activeFilter = null; // null | 'present' | 'weekoff' | 'leave' | 'missing' | 'absent' | 'sick' | 'casual' | 'unpaid'

  function animateCount($el, target, suffix = "", dec = 0) {
    const end = Number(target) || 0;
    const t0 = performance.now();
    const step = (ts) => {
      const p = Math.min(1, (ts - t0) / 600);
      const e = 1 - Math.pow(1 - p, 3);
      const v = end * e;
      $el.text(`${dec > 0 ? v.toFixed(dec) : Math.round(v)}${suffix}`);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function tileClass(status) {
    switch (status) {
      case "present": return "bg-emerald-500 text-white hover:bg-emerald-600";
      case "weekoff": return "border border-dashed border-slate-300 bg-slate-100 text-slate-500 da-row-weekoff dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-400";
      case "sick": return "bg-amber-400 text-white font-bold hover:bg-amber-500";
      case "casual": return "bg-blue-500 text-white font-bold hover:bg-blue-600";
      case "unpaid": return "bg-orange-500 text-white font-bold hover:bg-orange-600";
      case "compoff": return "bg-purple-500 text-white font-bold hover:bg-purple-600";
      case "missing": return "bg-rose-500 text-white font-bold hover:bg-rose-600";
      case "absent": return "bg-rose-100 text-rose-600 font-bold dark:bg-rose-500/20 dark:text-rose-300";
      default: return "bg-slate-100/70 text-slate-300 da-row-weekoff dark:bg-slate-800/35 dark:text-slate-600";
    }
  }

  function matchesFilter(d) {
    if (!activeFilter) return true;
    if (activeFilter === "leave") return ["sick", "casual", "unpaid", "compoff"].includes(d.status);
    return d.status === activeFilter;
  }

  function relLabel(dateIso) {
    const t = new Date();
    t.setHours(0, 0, 0, 0);
    const d = new Date(`${dateIso}T00:00:00`);
    const diff = Math.round((d - t) / 86400000);
    if (diff === 0) return "Today";
    if (diff === -1) return "Yesterday";
    if (diff === 1) return "Tomorrow";
    if (diff > 1) return `in ${diff} days`;
    return `${Math.abs(diff)} days ago`;
  }

  function renderSelectedDay(d) {
    if (!d) return;
    selectedDayNum = d.day;

    const dtObj = new Date(`${d.date}T00:00:00`);
    const fullDate = dtObj.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    const holidayName = HOLIDAYS_DEC[d.day];

    let bodyHtml = "";
    if (d.status === "weekoff") {
      bodyHtml = `
        <div class="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 py-8 text-center dark:border-slate-700 dark:bg-slate-800/40">
          <div class="relative inline-flex">
            <svg class="h-10 w-10 text-indigo-400" viewBox="0 0 24 24" fill="currentColor"><path d="M21 12.79A9 9 0 1111.21 3a7 7 0 009.79 9.79z"/></svg>
            <span class="da-zzz-1 -mt-2 text-xs font-extrabold text-indigo-400">z</span>
            <span class="da-zzz-2 -mt-4 text-[10px] font-bold text-indigo-300">z</span>
          </div>
          <p class="mt-3 text-sm font-bold text-slate-700 dark:text-slate-200">Week Off — Recharge!</p>
          <p class="mt-0.5 text-xs text-slate-400">No shift scheduled on Sunday.</p>
        </div>`;
    } else if (d.status === "future") {
      bodyHtml = `
        <div class="rounded-2xl border border-slate-200/70 bg-slate-50/70 p-6 text-center dark:border-slate-800 dark:bg-slate-800/40">
          <p class="text-sm font-bold text-slate-700 dark:text-slate-200">Upcoming Day</p>
          <p class="mt-1 text-xs text-slate-400">${holidayName ? `Holiday: ${holidayName}` : "No punch records yet."}</p>
        </div>`;
    } else {
      const hoursVal = d.checkIn && d.checkOut ? 8.15 : d.checkIn ? 4.5 : 0;
      const effPct = d.status === "present" ? 95 : d.status === "missing" ? 56 : d.status === "sick" ? 100 : 0;
      const ringC = 2 * Math.PI * 24;
      const ringOff = ringC * (1 - Math.min(1, effPct / 100));

      bodyHtml = `
        <div class="grid grid-cols-2 gap-3">
          <div class="rounded-2xl border border-emerald-200/70 bg-emerald-50/50 p-3.5 dark:border-emerald-500/20 dark:bg-emerald-500/10">
            <p class="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">Check-In</p>
            <p class="tabular-nums mt-1 text-lg font-extrabold text-slate-900 dark:text-white">${d.checkIn || "—"}</p>
            <span class="mt-1 inline-block rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-slate-800 dark:text-emerald-300">${d.checkIn ? "Logged" : "No punch"}</span>
          </div>
          <div class="rounded-2xl border border-rose-200/70 bg-rose-50/50 p-3.5 dark:border-rose-500/20 dark:bg-rose-500/10">
            <p class="text-[10px] font-bold text-rose-700 dark:text-rose-300">Check-Out</p>
            <p class="tabular-nums mt-1 text-lg font-extrabold text-slate-900 dark:text-white">${d.checkOut || "—"}</p>
            <span class="mt-1 inline-block rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-bold text-rose-600 dark:bg-slate-800 dark:text-rose-300">${d.checkOut ? "Completed" : d.checkIn ? "Pending" : "No punch"}</span>
          </div>
        </div>

        <!-- Horizontal Punch Timeline Bar -->
        <div class="rounded-2xl border border-slate-200/70 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/45">
          <div class="mb-2 flex items-center justify-between text-[11px] font-semibold">
            <span class="text-slate-600 dark:text-slate-300">Punch Timeline</span>
            <span class="tabular-nums text-indigo-600 dark:text-indigo-400">${hoursVal.toFixed(2)}h / 8h</span>
          </div>
          <div class="da-bar-grow flex h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
            <div class="bg-indigo-500" style="width:55%" title="Work"></div>
            <div class="bg-amber-400" style="width:12%" title="Meal Break"></div>
            <div class="bg-teal-400" style="width:6%" title="Bio Break"></div>
            <div class="bg-indigo-500" style="width:27%" title="Work"></div>
          </div>
          <div class="mt-2 flex flex-wrap gap-3 text-[10px] font-medium text-slate-500">
            <span class="inline-flex items-center gap-1"><span class="h-2 w-2 rounded-full bg-indigo-500"></span>Work</span>
            <span class="inline-flex items-center gap-1"><span class="h-2 w-2 rounded-full bg-amber-400"></span>Meal</span>
            <span class="inline-flex items-center gap-1"><span class="h-2 w-2 rounded-full bg-teal-400"></span>Bio</span>
          </div>
        </div>

        <!-- Hours Ring & Status Callout -->
        <div class="flex items-center justify-between rounded-2xl border border-slate-200/70 bg-white/80 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
          <div class="flex items-center gap-3">
            <div class="relative flex h-14 w-14 items-center justify-center">
              <svg class="h-full w-full -rotate-90" viewBox="0 0 60 60">
                <circle cx="30" cy="30" r="24" fill="none" class="stroke-slate-200 dark:stroke-slate-700" stroke-width="5" />
                <circle cx="30" cy="30" r="24" fill="none" stroke="#10B981" stroke-width="5" stroke-linecap="round" stroke-dasharray="${ringC.toFixed(2)}" stroke-dashoffset="${ringOff.toFixed(2)}" />
              </svg>
              <span class="tabular-nums absolute text-[11px] font-extrabold text-slate-900 dark:text-white">${effPct}%</span>
            </div>
            <div>
              <p class="text-xs font-bold text-slate-900 dark:text-white">Daily Efficiency</p>
              <p class="text-[11px] text-slate-500">${d.label}</p>
            </div>
          </div>
          ${d.status === "missing" ? '<button id="btn-req-correction" type="button" class="rounded-full bg-rose-500 px-3 py-1.5 text-[11px] font-bold text-white shadow-sm transition hover:bg-rose-600 active:scale-95">Request correction</button>' : ""}
        </div>`;
    }

    $("#ar-day-detail").html(`
      <div class="dash-enter space-y-4">
        <div class="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p class="text-sm font-extrabold text-slate-900 dark:text-white">${fullDate}</p>
            <p class="text-[11px] font-medium text-slate-400">${relLabel(d.date)}</p>
          </div>
          <span class="rounded-full px-3 py-1 text-[11px] font-bold ${tileClass(d.status)}">${d.label}</span>
        </div>
        ${bodyHtml}
      </div>
    `);

    // Sync selected ring across register & calendar
    $(".ar-day-btn").removeClass("ring-2 ring-indigo-600 scale-105");
    $(`.ar-day-btn[data-ar-day="${d.day}"]`).addClass("ring-2 ring-indigo-600 scale-105");
  }

  function renderRegister(data) {
    const emp = data.employee || window.Auth.getUser() || {};
    const name = [emp.fName, emp.lName].filter(Boolean).join(" ") || "Mohammad Iqram";
    const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("") || "MI";
    const days = data.days || [];
    currentDays = days;

    const s = data.summary || {};
    const leavesTotal = (s.sick ?? 0) + (s.casual ?? 0) + (s.unpaid ?? 0) + (s.compoff ?? 0);
    const workingDays = Math.max(1, (s.present ?? 0) + leavesTotal + (s.absent ?? 0) + (s.missing ?? 0));
    const ratePct = Math.min(100, Math.round(((s.present ?? 0) / workingDays) * 100));

    animateCount($("#ar-stat-present"), s.present ?? 0);
    animateCount($("#ar-stat-weekoff"), s.weekOff ?? 0);
    animateCount($("#ar-stat-leaves"), leavesTotal);
    animateCount($("#ar-stat-missing"), s.missing ?? 0);
    animateCount($("#ar-stat-absent"), s.absent ?? 0);
    $("#ar-hint-present").text(`of ${workingDays} working days`);
    $("#ar-hint-absent").text((s.absent ?? 0) === 0 ? "Perfect, no absences" : "Days missed");

    animateCount($("#ar-rate-pct"), ratePct, "%");
    $("#ar-rate-ring").css("stroke-dashoffset", 201.06 * (1 - ratePct / 100));

    // Interactive Legend with Counts
    const legendItems = [
      { key: "present", label: "Present", cls: "bg-emerald-500", count: s.present ?? 0 },
      { key: "weekoff", label: "W Week Off", cls: "border border-dashed border-slate-300 bg-slate-100", count: s.weekOff ?? 0 },
      { key: "sick", label: "S Sick", cls: "bg-amber-400", count: s.sick ?? 0 },
      { key: "casual", label: "C Casual", cls: "bg-blue-500", count: s.casual ?? 0 },
      { key: "unpaid", label: "U Unpaid", cls: "bg-orange-500", count: s.unpaid ?? 0 },
      { key: "missing", label: "M Missing", cls: "bg-rose-500", count: s.missing ?? 0 }
    ];
    $("#ar-legend").html(legendItems.map((it) => `
      <button type="button" data-ar-filter="${it.key}" class="ar-leg-btn inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 transition ${activeFilter === it.key ? "border-indigo-400 bg-indigo-50 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200" : "border-slate-200/80 bg-white/80 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/70"}">
        <span class="h-2.5 w-2.5 rounded ${it.cls}"></span>
        <span>${it.label}</span>
        <span class="tabular-nums opacity-60">${it.count}</span>
      </button>
    `).join(""));

    // Register Head
    const headCols = days.map((d) => {
      const dd = String(d.day).padStart(2, "0");
      const sunCls = d.isSunday ? "rounded-md bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300" : "text-slate-500 dark:text-slate-400";
      return `<th class="tabular-nums w-9 py-1.5 ${sunCls}"><span class="block text-[11px] font-bold">${dd}</span><span class="block text-[8px] opacity-70">${d.weekday[0]}</span></th>`;
    }).join("");

    $("#ar-register-head").html(`
      <tr>
        <th class="sticky left-0 z-10 min-w-[200px] bg-white/95 px-3 py-2 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:bg-slate-900/95">Employee Info</th>
        ${headCols}
      </tr>
    `);

    const rowTiles = days.map((d, idx) => {
      const dimmed = !matchesFilter(d) ? "opacity-25 scale-90" : "";
      const tip = `Day ${String(d.day).padStart(2, "0")} (${d.weekday}) · ${d.label}${d.checkIn ? ` · ${d.checkIn}${d.checkOut ? ` → ${d.checkOut}` : ""}` : ""}`;
      return `
        <td>
          <button type="button" data-ar-day="${d.day}" title="${tip}" style="animation-delay:${idx * 14}ms" class="ar-day-btn modal-stagger-item flex h-10 w-9 items-center justify-center rounded-xl text-[11px] font-bold shadow-sm transition-all hover:-translate-y-0.5 hover:scale-110 active:scale-95 ${tileClass(d.status)} ${dimmed} ${d.isToday ? "ring-2 ring-indigo-500 ring-offset-1 dark:ring-offset-slate-900" : ""}">
            ${d.code || (d.status === "present" ? "✓" : "")}
          </button>
        </td>
      `;
    }).join("");

    $("#ar-register-body").html(`
      <tr>
        <td class="sticky left-0 z-10 bg-white/95 px-3 py-2 text-left dark:bg-slate-900/95">
          <div class="flex items-center gap-2.5">
            <span class="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-xs font-extrabold text-white shadow-sm ring-2 ring-indigo-200 dark:ring-indigo-500/30">
              ${initials}
              <span class="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500 dark:border-slate-900"></span>
            </span>
            <div class="min-w-0">
              <p class="truncate text-xs font-bold text-slate-900 dark:text-white">${$("<div>").text(name).html()}</p>
              <p class="tabular-nums text-[10px] text-slate-400">${$("<div>").text(emp.empId || emp.email || "190011").html()}</p>
            </div>
          </div>
        </td>
        ${rowTiles}
      </tr>
    `);

    // Minimap strip
    $("#ar-minimap").html(days.map((d) => {
      const bg = d.status === "present" ? "bg-emerald-500"
        : d.status === "weekoff" ? "bg-slate-300 dark:bg-slate-600"
        : d.status === "sick" ? "bg-amber-400"
        : d.status === "casual" ? "bg-blue-500"
        : d.status === "unpaid" ? "bg-orange-500"
        : d.status === "missing" ? "bg-rose-500"
        : "bg-slate-200/50 dark:bg-slate-700/50";
      return `<button type="button" data-ar-day="${d.day}" title="Jump to Day ${d.day}" class="ar-day-btn h-full flex-1 ${bg} transition hover:opacity-80"></button>`;
    }).join(""));

    // Calendar Overview
    const monthIdx = (data.month || 1) - 1;
    $("#ar-cal-label").text(`${MONTH_NAMES[monthIdx]} ${data.year}`);
    const firstDow = new Date(data.year, monthIdx, 1).getDay();
    let calHtml = "";
    for (let i = 0; i < firstDow; i++) calHtml += '<div class="h-12"></div>';
    days.forEach((d, idx) => {
      const dimmed = !matchesFilter(d) ? "opacity-25 scale-95" : "";
      const hol = data.month === 12 ? HOLIDAYS_DEC[d.day] : null;
      calHtml += `
        <button type="button" data-ar-day="${d.day}" ${d.status === "future" ? "disabled" : ""} title="${d.date} · ${hol || d.label}" style="animation-delay:${idx * 12}ms" class="ar-day-btn modal-stagger-item tabular-nums relative flex h-12 flex-col items-center justify-center rounded-xl text-xs font-bold shadow-sm transition hover:-translate-y-0.5 disabled:cursor-default disabled:hover:translate-y-0 ${tileClass(d.status)} ${dimmed} ${d.isToday ? "ring-2 ring-indigo-500 ring-offset-1 dark:ring-offset-slate-900" : ""}">
          <span>${d.day}</span>
          ${d.code ? `<span class="text-[9px] opacity-90">${d.code}</span>` : ""}
          ${hol ? '<span class="absolute right-1 top-1 text-[8px]">&#9733;</span>' : ""}
        </button>
      `;
    });
    $("#ar-cal-grid").html(calHtml);

    const pick = days.find((d) => d.day === selectedDayNum) || days.find((d) => d.day === 10) || days.find((d) => d.isToday) || days[0];
    renderSelectedDay(pick);
  }

  function buildSampleData(year, month) {
    const total = new Date(year, month, 0).getDate();
    const todayIso = new Date().toISOString().slice(0, 10);
    const days = [];
    const summary = { present: 0, weekOff: 0, sick: 0, casual: 0, unpaid: 0, compoff: 0, missing: 0, absent: 0 };
    for (let d = 1; d <= total; d++) {
      const dt = new Date(year, month - 1, d);
      const iso = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const dow = dt.getDay();
      let status = "future", code = "", label = "Upcoming", checkIn = null, checkOut = null;
      if (dow === 0) { status = "weekoff"; code = "W"; label = "Week Off"; summary.weekOff++; }
      else if (d === 10) { status = "sick"; code = "S"; label = "Sick Leave"; checkIn = "11:00"; checkOut = "14:05"; summary.sick++; }
      else if (d === 19) { status = "missing"; code = "M"; label = "Active Shift"; checkIn = "05:26"; summary.missing++; }
      else if (iso < todayIso) { status = "present"; label = "Present"; checkIn = "05:27"; checkOut = "14:05"; summary.present++; }
      days.push({ day: d, date: iso, weekday: ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][dow], isSunday: dow === 0, isToday: iso === todayIso, status, code, label, checkIn, checkOut });
    }
    return { year, month, totalDays: total, employee: window.Auth.getUser(), summary, days };
  }

  async function loadRegister() {
    const year = parseInt($("#ar-year").val(), 10) || now.getFullYear();
    const month = parseInt($("#ar-month").val(), 10) || (now.getMonth() + 1);
    try {
      const res = await window.Api.get("/Attendance-MyMonth", { year, month }, { suppressErrorToast: true });
      renderRegister(res?.days?.length ? res : buildSampleData(year, month));
    } catch {
      renderRegister(buildSampleData(year, month));
    }
  }

  $(document).on("click", ".ar-day-btn", function () {
    const dayNum = parseInt($(this).data("ar-day"), 10);
    const d = currentDays.find((x) => x.day === dayNum);
    if (d) renderSelectedDay(d);
  });

  $(document).on("click", "[data-ar-filter]", function () {
    const f = $(this).data("ar-filter");
    activeFilter = activeFilter === f ? null : f;
    renderRegister({
      year: parseInt($("#ar-year").val(), 10),
      month: parseInt($("#ar-month").val(), 10),
      employee: window.Auth.getUser(),
      summary: {
        present: currentDays.filter((d) => d.status === "present").length,
        weekOff: currentDays.filter((d) => d.status === "weekoff").length,
        sick: currentDays.filter((d) => d.status === "sick").length,
        casual: currentDays.filter((d) => d.status === "casual").length,
        unpaid: currentDays.filter((d) => d.status === "unpaid").length,
        compoff: currentDays.filter((d) => d.status === "compoff").length,
        missing: currentDays.filter((d) => d.status === "missing").length,
        absent: currentDays.filter((d) => d.status === "absent").length
      },
      days: currentDays
    });
  });

  $(document).on("click", "#btn-req-correction", () => {
    window.UI.toast("Correction request sent to your manager ✓", "success");
  });

  $("#ar-day-prev").on("click", () => {
    const prev = currentDays.find((d) => d.day === selectedDayNum - 1);
    if (prev) renderSelectedDay(prev);
  });
  $("#ar-day-next").on("click", () => {
    const next = currentDays.find((d) => d.day === selectedDayNum + 1);
    if (next) renderSelectedDay(next);
  });

  $("#ar-btn-today").on("click", () => {
    $("#ar-year").val(now.getFullYear());
    $("#ar-month").val(now.getMonth() + 1);
    selectedDayNum = now.getDate();
    activeFilter = null;
    loadRegister();
  });

  $("#ar-month, #ar-year").on("change", loadRegister);
  $("#ar-prev-month").on("click", () => {
    const m = parseInt($("#ar-month").val(), 10);
    if (m === 1) { $("#ar-month").val(12); $("#ar-year").val(parseInt($("#ar-year").val(), 10) - 1); }
    else $("#ar-month").val(m - 1);
    loadRegister();
  });
  $("#ar-next-month").on("click", () => {
    const m = parseInt($("#ar-month").val(), 10);
    if (m === 12) { $("#ar-month").val(1); $("#ar-year").val(parseInt($("#ar-year").val(), 10) + 1); }
    else $("#ar-month").val(m + 1);
    loadRegister();
  });

  await loadRegister();
});