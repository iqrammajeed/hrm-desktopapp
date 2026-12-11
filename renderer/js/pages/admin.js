$(async function () {
  await window.Layout.init({ activePage: "admin", title: "Admin Overview" });

  async function loadAdminData() {
    try {
      const statsRes = await window.Api.get("/Admin-Show", null, { suppressErrorToast: true });
      const $stats = $("#admin-stats").empty();
      const entries = Object.entries(statsRes || {}).filter(([, v]) => typeof v !== "object" || v === null);

      if (entries.length === 0) {
        $stats.append('<div class="col-span-full rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-400">No summary metrics available.</div>');
      } else {
        entries.slice(0, 8).forEach(([k, v]) => {
          const label = k.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase());
          const $card = $(`
            <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p class="text-xs font-semibold uppercase tracking-wider text-slate-400 stat-k"></p>
              <p class="mt-2 text-2xl font-bold text-slate-900 stat-v"></p>
            </div>
          `);
          $card.find(".stat-k").text(label);
          $card.find(".stat-v").text(String(v ?? "—"));
          $stats.append($card);
        });
      }
    } catch (err) {
      $("#admin-stats").html(
        `<div class="col-span-full rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-rose-500">${err.message || "Admin permission required to view overview."}</div>`
      );
    }

    try {
      const leaveRes = await window.Api.get("/Admin-LeaveData", null, { suppressErrorToast: true });
      const leaves = leaveRes?.leaves || leaveRes?.data || leaveRes?.payload || [];
      const $tbody = $("#admin-leaves-tbody").empty();

      if (leaves.length === 0) {
        $tbody.append('<tr><td colspan="5" class="px-6 py-8 text-center text-sm text-slate-400">No pending leave requests.</td></tr>');
        return;
      }

      leaves.forEach((l) => {
        const empName = l.employee ? `${l.employee.fName || ""} ${l.employee.lName || ""}`.trim() : l.name || "—";
        const $row = $(`
          <tr class="hover:bg-slate-50/70">
            <td class="px-6 py-3.5 text-xs font-semibold text-slate-800"></td>
            <td class="px-4 py-3.5 text-xs text-slate-600"></td>
            <td class="px-4 py-3.5 text-xs text-slate-600"></td>
            <td class="px-4 py-3.5 text-xs text-slate-600"></td>
            <td class="px-6 py-3.5 text-right">
              <span class="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">${l.status || "Pending"}</span>
            </td>
          </tr>
        `);
        $row.find("td").eq(0).text(empName);
        $row.find("td").eq(1).text(l.type || "—");
        $row.find("td").eq(2).text(l.from ? String(l.from).slice(0, 10) : "—");
        $row.find("td").eq(3).text(l.to ? String(l.to).slice(0, 10) : "—");
        $tbody.append($row);
      });
    } catch (err) {
      $("#admin-leaves-tbody").html(
        `<tr><td colspan="5" class="px-6 py-8 text-center text-sm text-rose-500">${err.message || "Admin permission required to view pending leaves."}</td></tr>`
      );
    }
  }

  $("#btn-refresh-admin").on("click", loadAdminData);
  await loadAdminData();
});
