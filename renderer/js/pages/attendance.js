$(async function () {
  await window.Layout.init({ activePage: "attendance", title: "Attendance" });

  const now = new Date();
  $("#att-month").val(now.getMonth() + 1);
  $("#att-year").val(now.getFullYear());

  let allRows = [];
  let totalDays = 30;

  const COLOR_MAP = {
    green: "bg-emerald-500",
    amber: "bg-amber-400",
    blue: "bg-blue-500",
    yellow: "bg-yellow-400",
    orange: "bg-orange-500",
    purple: "bg-purple-500"
  };

  function renderMatrix(filterText = "") {
    const q = filterText.trim().toLowerCase();
    const rows = q
      ? allRows.filter(
          (r) =>
            (r.name || "").toLowerCase().includes(q) ||
            (r.email || "").toLowerCase().includes(q) ||
            (r.department || "").toLowerCase().includes(q)
        )
      : allRows;

    let headHtml = '<tr><th class="sticky left-0 z-10 bg-slate-50 px-4 py-3 font-semibold">Employee</th>';
    for (let d = 1; d <= totalDays; d++) {
      headHtml += `<th class="px-1.5 py-3 text-center font-semibold">${d}</th>`;
    }
    headHtml += "</tr>";
    $("#att-thead").html(headHtml);

    const $tbody = $("#att-tbody").empty();
    if (rows.length === 0) {
      $tbody.append(`<tr><td colspan="${totalDays + 1}" class="px-6 py-8 text-center text-sm text-slate-400">No attendance records found.</td></tr>`);
      return;
    }

    rows.forEach((emp) => {
      let cells = "";
      for (let d = 1; d <= totalDays; d++) {
        const c = emp.daysRecord?.[d];
        const dotCls = COLOR_MAP[c] || "bg-slate-200";
        cells += `<td class="px-1.5 py-2.5 text-center"><span class="inline-block h-3.5 w-3.5 rounded ${dotCls}" title="Day ${d}: ${c || "None"}"></span></td>`;
      }
      const $tr = $(`
        <tr class="hover:bg-slate-50/70">
          <td class="sticky left-0 z-10 bg-white px-4 py-2.5 font-medium text-slate-800 whitespace-nowrap">
            <div class="emp-name"></div>
            <div class="text-[11px] text-slate-400 emp-dept"></div>
          </td>
          ${cells}
        </tr>
      `);
      $tr.find(".emp-name").text(emp.name || "—");
      $tr.find(".emp-dept").text(emp.department || "");
      $tbody.append($tr);
    });
  }

  async function loadAttendance() {
    const month = $("#att-month").val();
    const year = $("#att-year").val();
    try {
      const res = await window.Api.get("/Attendance-ShowByMonth", { month, year }, { showLoader: true, skipAuthRedirect: true });
      totalDays = res.totalDaysInMonth || 30;
      allRows = res.data || [];
      renderMatrix($("#att-search").val());
    } catch (err) {
      $("#att-tbody").html(`<tr><td class="px-6 py-8 text-center text-sm text-rose-500">${err.message || "Unable to load attendance (admin permission may be required)."}</td></tr>`);
    }
  }

  $("#att-load").on("click", loadAttendance);
  $("#att-search").on("input", function () {
    renderMatrix($(this).val());
  });

  await loadAttendance();
});
