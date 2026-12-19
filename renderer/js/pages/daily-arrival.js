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

    records.forEach((r, idx) => {
      const zebra = idx % 2 === 1 ? "bg-slate-50/40" : "bg-white";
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
            <span class="inline-block rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 capitalize">${r.leaveIndicator.leaveType || "Leave"}</span>
            <div class="tabular-nums mt-0.5 text-[10px] text-slate-400">${r.leaveIndicator.from || ""} → ${r.leaveIndicator.to || ""}</div>
          </div>`
        : r.weekOff
        ? '<span class="text-slate-500">Week Off</span>'
        : '<span class="text-slate-400">—</span>';

      const hrs = r.totalHours != null ? `${r.totalHours} hrs` : "0.00 hrs";
      const eff = r.percent != null ? `${r.percent}%` : "0%";
      const isLate = !!r.login && r.onTime === false;
      const isEarly = !!r.earlySignOut;
      const isOverrun = (r.excessDeductionMins ?? 0) > 0 || b1Excess || b2Excess || bioExcess;

      const breakPill = (label, mins, isExceeded) => {
        if (isExceeded) {
          return `
            <span class="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-600 shadow-sm" title="${label} exceeded allowed buffer">
              <span class="relative flex h-1.5 w-1.5">
                <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75"></span>
                <span class="relative inline-flex h-1.5 w-1.5 rounded-full bg-rose-500"></span>
              </span>
              ${label}: ${mins}m
            </span>
          `;
        }
        return `<span class="tabular-nums rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] text-slate-600">${label}: ${mins}m</span>`;
      };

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
        ? `<span class="mt-1 inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-600 animate-pulse">
            <span class="h-1.5 w-1.5 rounded-full bg-rose-500"></span>
            Overrun Buffer
          </span>`
        : "";

      const $row = $(`
        <tr class="${zebra} transition-colors hover:bg-indigo-50/30">
          <td class="px-6 py-3.5 whitespace-nowrap">
            <div class="tabular-nums font-bold text-slate-900">${dateDisplay}</div>
            <div class="tabular-nums text-[11px] text-slate-400">${dateIso}</div>
          </td>
          <td class="px-4 py-3.5 whitespace-nowrap">
            <div class="tabular-nums flex items-center gap-1.5 font-medium text-slate-800">
              <span class="h-1.5 w-1.5 rounded-full ${r.login ? "bg-emerald-500" : "bg-slate-300"}"></span>
              <span>${checkIn}</span>
            </div>
            <div class="tabular-nums mt-0.5 flex items-center gap-1.5 text-[11px] ${isActiveShift ? "font-semibold text-indigo-600" : "text-slate-400"}">
              <span class="h-1.5 w-1.5 rounded-full ${isActiveShift ? "bg-indigo-500 animate-pulse" : "bg-slate-300"}"></span>
              <span>${checkOut}</span>
            </div>
          </td>
          <td class="px-4 py-3.5">
            <div class="flex flex-wrap gap-1.5">
              ${breakPill("B1", b1, b1Excess)}
              ${breakPill("B2", b2, b2Excess)}
              ${breakPill("Bio", bio, bioExcess)}
              <span class="tabular-nums rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] text-slate-600">Syncs: ${syncs}</span>
              <span class="tabular-nums rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] text-slate-600">Calls: ${calls}</span>
            </div>
          </td>
          <td class="px-4 py-3.5 whitespace-nowrap">${leaveHtml}</td>
          <td class="px-4 py-3.5 whitespace-nowrap">
            <span class="tabular-nums font-bold text-slate-900">${hrs}</span>
            <span class="tabular-nums ml-3 text-slate-400">${eff}</span>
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

    $("#da-content").addClass("hidden");
    $("#da-loading").removeClass("hidden");

    try {
      const res = await window.Api.post(
        "/Session-EmployeeDailyArrivals",
        { year, month, date, page: currentPage }
      );
      const records = res?.sessions || [];
      totalPages = res?.totalPages || 1;
      currentPage = res?.page || currentPage;

      $("#da-pagination-info").text(`Page ${currentPage} of ${totalPages}`);
      $("#da-prev-page").prop("disabled", currentPage <= 1);
      $("#da-next-page").prop("disabled", currentPage >= totalPages);

      renderSummary(res?.stats || {});
      renderRows(records);
      $("#da-loading").addClass("hidden");
      $("#da-content").removeClass("hidden");
    } catch (err) {
      $("#da-loading").addClass("hidden");
      $("#da-content").removeClass("hidden");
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
