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
      const dateStr = r.date || r.dateFrame || "—";
      const checkIn = r.login || "—";
      const checkOut = r.logout || (r.login && !r.logout ? "Active Shift" : "—");
      const b1 = r.breakOneMinutes ?? r.b1 ?? 0;
      const b2 = r.breakTwoMinutes ?? r.b2 ?? 0;
      const bio = r.bioBreakMinutes ?? r.bio ?? 0;
      const syncs = r.syncs ?? r.meetings ?? 0;
      const calls = r.calls ?? 0;
      const leaveText = r.leaveIndicator?.hasLeave
        ? (r.leaveIndicator.type || "Approved Leave")
        : r.weekOff
        ? "Week Off"
        : "—";
      const hrs = r.workingHours ?? r.hours ?? "0.00 hrs";
      const eff = r.percent != null ? `${r.percent}%` : (r.efficiency != null ? `${r.efficiency}%` : "—");
      const isLate = r.login && r.onTime === false;
      const isEarly = !!r.earlySignOut;
      const isOverrun = !!r.isOverrun || bio > 15 || b1 > 30 || b2 > 15;

      let stateBadge = "";
      if (r.weekOff) {
        stateBadge = '<span class="inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">Week Off</span>';
      } else if (!r.login) {
        stateBadge = r.leaveIndicator?.hasLeave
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
        ? '<span class="mt-1 inline-block rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-600">Overrun Buffer</span>'
        : "";

      const $row = $(`
        <tr class="hover:bg-slate-50/70">
          <td class="px-6 py-3.5 font-semibold text-slate-800 whitespace-nowrap">${dateStr}</td>
          <td class="px-4 py-3.5 whitespace-nowrap">
            <div class="text-slate-800 font-medium">${checkIn}</div>
            <div class="text-[11px] text-slate-400">${checkOut}</div>
          </td>
          <td class="px-4 py-3.5">
            <div class="flex flex-wrap gap-1.5">
              <span class="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">B1: ${b1}m</span>
              <span class="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">B2: ${b2}m</span>
              <span class="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] text-rose-600">Bio: ${bio}m</span>
              <span class="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">Syncs: ${syncs}</span>
              <span class="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">Calls: ${calls}</span>
            </div>
          </td>
          <td class="px-4 py-3.5 text-slate-600">${leaveText}</td>
          <td class="px-4 py-3.5 whitespace-nowrap">
            <span class="font-semibold text-slate-800">${hrs}</span>
            <span class="ml-2 text-slate-400">${eff}</span>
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
