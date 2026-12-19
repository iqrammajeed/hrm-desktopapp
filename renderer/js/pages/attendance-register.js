$(async function () {
  await window.Layout.init({ activePage: "attendance-register", title: "Attendance" });

  const now = new Date();
  $("#ar-year").val(now.getFullYear());
  $("#ar-month").val(now.getMonth() + 1);

  const MONTH_NAMES = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  let currentDays = [];

  function tileClass(status) {
    switch (status) {
      case "present": return "bg-emerald-500 text-white hover:bg-emerald-600";
      case "weekoff": return "border border-dashed border-slate-300 bg-slate-100 text-slate-500 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-400";
      case "sick": return "bg-amber-400 text-white font-bold hover:bg-amber-500";
      case "casual": return "bg-blue-500 text-white font-bold hover:bg-blue-600";
      case "unpaid": return "bg-orange-500 text-white font-bold hover:bg-orange-600";
      case "compoff": return "bg-purple-500 text-white font-bold hover:bg-purple-600";
      case "missing": return "bg-rose-500 text-white font-bold hover:bg-rose-600";
      case "absent": return "bg-rose-100 text-rose-600 font-bold dark:bg-rose-500/20 dark:text-rose-300";
      default: return "bg-slate-100/80 text-slate-300 dark:bg-slate-800/40 dark:text-slate-600";
    }
  }

  function showDayDetail(d) {
    if (!d) return;
    const badge = tileClass(d.status);
    $("#ar-day-detail").html(`
      <div class="flex items-center justify-between">
        <div>
          <p class="tabular-nums text-sm font-extrabold text-slate-900 dark:text-white">${d.date}</p>
          <p class="text-[11px] text-slate-400">${d.weekday}</p>
        </div>
        <span class="rounded-full px-3 py-1 text-[11px] font-bold ${badge}">${d.label}</span>
      </div>
      <div class="mt-4 grid grid-cols-2 gap-2.5">
        <div class="rounded-xl bg-white p-3 dark:bg-slate-900">
          <p class="text-[10px] font-semibold text-slate-400">Check-In</p>
          <p class="tabular-nums mt-0.5 text-sm font-bold text-slate-900 dark:text-white">${d.checkIn || "—"}</p>
        </div>
        <div class="rounded-xl bg-white p-3 dark:bg-slate-900">
          <p class="text-[10px] font-semibold text-slate-400">Check-Out</p>
          <p class="tabular-nums mt-0.5 text-sm font-bold text-slate-900 dark:text-white">${d.checkOut || "—"}</p>
        </div>
      </div>
    `);
  }

  function renderRegister(data) {
    const emp = data.employee || window.Auth.getUser() || {};
    const name = [emp.fName, emp.lName].filter(Boolean).join(" ") || "Employee";
    const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("") || "E";
    const days = data.days || [];
    currentDays = days;

    // Summary stats
    const s = data.summary || {};
    $("#ar-stat-present").text(s.present ?? 0);
    $("#ar-stat-weekoff").text(s.weekOff ?? 0);
    $("#ar-stat-leaves").text((s.sick ?? 0) + (s.casual ?? 0) + (s.unpaid ?? 0) + (s.compoff ?? 0));
    $("#ar-stat-missing").text(s.missing ?? 0);
    $("#ar-stat-absent").text(s.absent ?? 0);

    // Header
    const headCols = days.map((d) => {
      const dd = String(d.day).padStart(2, "0");
      const sunCls = d.isSunday ? "rounded-md bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300" : "text-slate-500 dark:text-slate-400";
      return `<th class="tabular-nums w-9 py-1.5 text-[11px] font-bold ${sunCls}">${dd}</th>`;
    }).join("");

    $("#ar-register-head").html(`
      <tr>
        <th class="sticky left-0 z-10 min-w-[190px] bg-white/95 px-3 py-2 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:bg-slate-900/95">Employee Info</th>
        ${headCols}
      </tr>
    `);

    const rowTiles = days.map((d) => {
      const tip = `Day ${String(d.day).padStart(2, "0")} · ${d.label}${d.checkIn ? ` (${d.checkIn}${d.checkOut ? ` → ${d.checkOut}` : ""})` : ""}`;
      return `
        <td>
          <button type="button" data-ar-day="${d.day}" title="${tip}" class="ar-day-btn flex h-10 w-9 items-center justify-center rounded-lg text-[11px] font-bold shadow-sm transition hover:-translate-y-0.5 hover:scale-110 active:scale-95 ${tileClass(d.status)} ${d.isToday ? "ring-2 ring-indigo-500 ring-offset-1" : ""}">
            ${d.code || ""}
          </button>
        </td>
      `;
    }).join("");

    $("#ar-register-body").html(`
      <tr>
        <td class="sticky left-0 z-10 bg-white/95 px-3 py-2 text-left dark:bg-slate-900/95">
          <div class="flex items-center gap-2.5">
            <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-xs font-bold text-white shadow-sm">${initials}</span>
            <div class="min-w-0">
              <p class="truncate text-xs font-bold text-slate-900 dark:text-white">${$("<div>").text(name).html()}</p>
              <p class="tabular-nums text-[10px] text-slate-400">${$("<div>").text(emp.empId || emp.email || "").html()}</p>
            </div>
          </div>
        </td>
        ${rowTiles}
      </tr>
    `);

    // Monthly Calendar Grid
    const monthIdx = (data.month || 1) - 1;
    $("#ar-cal-label").text(`${MONTH_NAMES[monthIdx]} ${data.year}`);
    const firstDow = new Date(data.year, monthIdx, 1).getDay();
    let calHtml = "";
    for (let i = 0; i < firstDow; i++) calHtml += '<div class="h-12"></div>';
    days.forEach((d) => {
      calHtml += `
        <button type="button" data-ar-day="${d.day}" title="${d.date} · ${d.label}" class="ar-day-btn tabular-nums flex h-12 flex-col items-center justify-center rounded-xl text-xs font-bold shadow-sm transition hover:-translate-y-0.5 ${tileClass(d.status)} ${d.isToday ? "ring-2 ring-indigo-500 ring-offset-1" : ""}">
          <span>${d.day}</span>
          ${d.code ? `<span class="text-[9px] opacity-90">${d.code}</span>` : ""}
        </button>
      `;
    });
    $("#ar-cal-grid").html(calHtml);

    const todayObj = days.find((d) => d.isToday) || days[0];
    showDayDetail(todayObj);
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
      else if (d === 10) { status = "sick"; code = "S"; label = "Sick Leave"; summary.sick++; }
      else if (d === 19) { status = "missing"; code = "M"; label = "Active Shift"; checkIn = "05:26"; summary.missing++; }
      else if (iso <= todayIso) { status = "present"; label = "Present"; checkIn = "05:27"; checkOut = "14:05"; summary.present++; }
      days.push({ day: d, date: iso, weekday: ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][dow], isSunday: dow === 0, isToday: iso === todayIso, status, code, label, checkIn, checkOut });
    }
    return { year, month, totalDays: total, employee: window.Auth.getUser(), summary, days };
  }

  async function loadRegister() {
    const year = parseInt($("#ar-year").val(), 10) || now.getFullYear();
    const month = parseInt($("#ar-month").val(), 10) || (now.getMonth() + 1);
    try {
      const res = await window.Api.get("/Attendance-MyMonth", { year, month }, { suppressErrorToast: true });
      if (res?.days?.length) {
        renderRegister(res);
      } else {
        renderRegister(buildSampleData(year, month));
      }
    } catch {
      renderRegister(buildSampleData(year, month));
    }
  }

  $(document).on("click", ".ar-day-btn", function () {
    const dayNum = parseInt($(this).data("ar-day"), 10);
    const d = currentDays.find((x) => x.day === dayNum);
    showDayDetail(d);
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