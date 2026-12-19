$(async function () {
  await window.Layout.init({ activePage: "daily-arrival", title: "Daily Arrival" });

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

  function renderSummary(stats = {}) {
    $("#stat-present").text(stats.present ?? 0);
    $("#stat-late").text(stats.lateArrival ?? 0);
    $("#stat-early").text(stats.earlyOut ?? 0);
    $("#stat-absent").text(stats.absent ?? 0);
  }

  function renderRows(records = []) {
    const $tbody = $("#da-tbody").empty();
    $("#ledger-subtitle").text(`Showing ${records.length} operational days`);

    if (records.length === 0) {
      $tbody.append('<tr><td colspan="6" class="px-6 py-8 text-center text-sm text-slate-400">No daily arrival records found.</td></tr>');
      return;
    }

    records.forEach((r) => {
      const dateDisplay = r.date || "—";
      const dateIso = r.dateIso || "";
      const checkIn = r.login || "—";
      const isActiveShift = !!r.login && !r.logout;
      const checkOut = r.logout || (isActiveShift ? "Active Shift" : "—");

      const b1 = r.breakOne?.duration ?? 0;
      const b1Excess = (r.breakOne?.excess ?? 0) > 0;
      const b2 = r.breakTwo?.duration ?? 0;
      const b2Excess = (r.breakTwo?.excess ?? 0) > 0;
      const bio = r.bioBreak?.totalDuration ?? 0;
      const bioExcess = (r.bioBreak?.excess ?? 0) > 0;
      const syncs = Array.isArray(r.meetings) ? r.meetings.length : (r.meetings ?? 0);
      const calls = Array.isArray(r.calls) ? r.calls.length : (r.calls ?? 0);

      const hasLeave = !!r.leaveIndicator?.hasLeave;
      const leaveHtml = hasLeave
        ? `<div>
            <span class="inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 capitalize">${r.leaveIndicator.leaveType || "Leave"}</span>
            <div class="mt-0.5 text-[10px] text-slate-400">${r.leaveIndicator.from || ""} → ${r.leaveIndicator.to || ""}</div>
          </div>`
        : r.weekOff
        ? '<span class="text-slate-500">Week Off</span>'
        : '<span class="text-slate-400">—</span>';

      const hrs = r.totalHours != null ? `${r.totalHours} hrs` : "0.00 hrs";
      const eff = r.percent != null ? `${r.percent}%` : "0%";
      const isLate = !!r.login && r.onTime === false;
      const isEarly = !!r.earlySignOut;
      const isOverrun = (r.excessDeductionMins ?? 0) > 0 || b1Excess || b2Excess || bioExcess;

      const b1Cls = b1Excess ? "bg-rose-50 text-rose-600 border border-rose-200 font-semibold" : "bg-slate-100 text-slate-600";
      const b2Cls = b2Excess ? "bg-rose-50 text-rose-600 border border-rose-200 font-semibold" : "bg-slate-100 text-slate-600";
      const bioCls = bioExcess ? "bg-rose-50 text-rose-600 border border-rose-200 font-semibold" : "bg-slate-100 text-slate-600";

      let stateBadge = "";
      if (r.weekOff) {
        stateBadge = '<span class="inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">Week Off</span>';
      } else if (!r.login) {
        stateBadge = hasLeave
          ? '<span class="inline-block rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">On Leave</span>'
          : '<span class="inline-block rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-600">Absent</span>';
      } else if (isLate) {
        stateBadge = '<span class="inline-block rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">Late Arrival</span>';
      } else {
        stateBadge = '<span class="inline-block rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">On Time</span>';
      }

      const earlyBadge = isEarly
        ? '<span class="mt-1 inline-block rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">Early Out</span>'
        : "";
      const overrunBadge = isOverrun
        ? '<span class="mt-1 inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-600">Overrun Buffer</span>'
        : "";

      const $row = $(`
        <tr class="hover:bg-slate-50/70">
          <td class="px-6 py-3.5 whitespace-nowrap">
            <div class="font-bold text-slate-900">${dateDisplay}</div>
            <div class="text-[11px] text-slate-400">${dateIso}</div>
          </td>
          <td class="px-4 py-3.5 whitespace-nowrap">
            <div class="flex items-center gap-1.5 text-slate-800 font-medium">
              <span class="h-1.5 w-1.5 rounded-full ${r.login ? "bg-emerald-500" : "bg-slate-300"}"></span>
              <span>${checkIn}</span>
            </div>
            <div class="mt-0.5 flex items-center gap-1.5 text-[11px] ${isActiveShift ? "font-semibold text-indigo-600" : "text-slate-400"}">
              <span class="h-1.5 w-1.5 rounded-full ${isActiveShift ? "bg-indigo-500" : "bg-slate-300"}"></span>
              <span>${checkOut}</span>
            </div>
          </td>
          <td class="px-4 py-3.5">
            <div class="flex flex-wrap gap-1.5">
              <span class="rounded-full px-2.5 py-0.5 text-[11px] ${b1Cls}">B1: ${b1}m</span>
              <span class="rounded-full px-2.5 py-0.5 text-[11px] ${b2Cls}">B2: ${b2}m</span>
              <span class="rounded-full px-2.5 py-0.5 text-[11px] ${bioCls}">Bio: ${bio}m</span>
              <span class="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] text-slate-600">Syncs: ${syncs}</span>
              <span class="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] text-slate-600">Calls: ${calls}</span>
            </div>
          </td>
          <td class="px-4 py-3.5 whitespace-nowrap">${leaveHtml}</td>
          <td class="px-4 py-3.5 whitespace-nowrap">
            <span class="font-bold text-slate-900">${hrs}</span>
            <span class="ml-3 text-slate-400">${eff}</span>
          </td>
          <td class="px-6 py-3.5 text-right whitespace-nowrap">
            <div class="flex flex-col items-end">${stateBadge}${earlyBadge}${overrunBadge}</div>
          </td>
        </tr>
      `);
      $tbody.append($row);
    });
  }

  async function loadDailyArrivals(page = 1) {
    currentPage = page;
    const year = parseInt($("#da-year").val(), 10);
    const month = parseInt($("#da-month").val(), 10);
    const date = $("#da-date").val() || null;

    try {
      const res = await window.Api.post(
        "/Session-EmployeeDailyArrivals",
        { year, month, date, page: currentPage },
        { showLoader: true }
      );
      const records = res?.sessions || [];
      totalPages = res?.totalPages || 1;
      currentPage = res?.page || currentPage;

      $("#da-pagination-info").text(`Page ${currentPage} of ${totalPages}`);
      $("#da-prev-page").prop("disabled", currentPage <= 1);
      $("#da-next-page").prop("disabled", currentPage >= totalPages);

      renderSummary(res?.stats || {});
      renderRows(records);
    } catch (err) {
      $("#da-tbody").html(
        `<tr><td colspan="6" class="px-6 py-8 text-center text-sm text-rose-500">${err.message || "Failed to load daily arrivals."}</td></tr>`
      );
    }
  }

  $("#da-year, #da-month, #da-date").on("change", () => loadDailyArrivals(1));
  $("#da-clear-date").on("click", () => {
    $("#da-date").val("");
    loadDailyArrivals(1);
  });
  $("#da-prev-page").on("click", () => {
    if (currentPage > 1) loadDailyArrivals(currentPage - 1);
  });
  $("#da-next-page").on("click", () => {
    if (currentPage < totalPages) loadDailyArrivals(currentPage + 1);
  });

  await loadDailyArrivals(1);
});
