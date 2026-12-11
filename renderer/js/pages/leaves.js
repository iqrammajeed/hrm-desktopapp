$(async function () {
  await window.Layout.init({ activePage: "leaves", title: "Leaves" });

  let currentPage = 1;
  const limit = 8;

  function statusBadge(status) {
    const s = (status || "Pending").toLowerCase();
    if (s === "approved") {
      return '<span class="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">Approved</span>';
    }
    if (s === "rejected" || s === "declined") {
      return '<span class="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">Rejected</span>';
    }
    return '<span class="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">Pending</span>';
  }

  async function loadLeaves(page = 1) {
    currentPage = page;
    try {
      const res = await window.Api.get("/Leave-GetHistory", { page, limit });
      const payload = res?.payload || {};

      $("#bal-casual").text(payload.casualLeave ?? 0);
      $("#bal-sick").text(payload.sickLeave ?? 0);
      $("#bal-compoff").text(payload.compoff ?? 0);
      $("#bal-unpaid").text(payload.unpaid ?? 0);

      const lm = payload.linemanager;
      const lmName = lm ? [lm.fName, lm.lName].filter(Boolean).join(" ") : "Not assigned";
      $("#line-manager-label").text(`Line Manager: ${lmName}`);

      const leaves = payload.leaves || [];
      const pagination = payload.pagination || { totalRecords: 0, totalPages: 1, currentPage: 1 };

      $("#leaves-total-badge").text(`${pagination.totalRecords} records`);
      $("#pagination-info").text(`Page ${pagination.currentPage} of ${pagination.totalPages}`);
      $("#btn-prev-page").prop("disabled", pagination.currentPage <= 1);
      $("#btn-next-page").prop("disabled", pagination.currentPage >= pagination.totalPages);

      const $tbody = $("#leaves-tbody").empty();
      if (leaves.length === 0) {
        $tbody.append('<tr><td colspan="7" class="px-6 py-8 text-center text-sm text-slate-400">No leave requests found.</td></tr>');
        return;
      }

      leaves.forEach((l) => {
        const $row = $(`
          <tr class="hover:bg-slate-50/70">
            <td class="px-6 py-3.5 text-xs font-semibold text-slate-800"></td>
            <td class="px-4 py-3.5 text-xs text-slate-600"></td>
            <td class="px-4 py-3.5 text-xs text-slate-600"></td>
            <td class="px-4 py-3.5 text-xs text-slate-600"></td>
            <td class="px-4 py-3.5 text-xs font-medium text-slate-800"></td>
            <td class="px-4 py-3.5 text-xs text-slate-600 max-w-xs truncate"></td>
            <td class="px-6 py-3.5 text-right">${statusBadge(l.status)}</td>
          </tr>
        `);
        $row.find("td").eq(0).text(l.type || "—");
        $row.find("td").eq(1).text(l.shift || "—");
        $row.find("td").eq(2).text(l.from || "—");
        $row.find("td").eq(3).text(l.to || "—");
        $row.find("td").eq(4).text(l.days ?? "—");
        $row.find("td").eq(5).text(l.reason || "—").attr("title", l.reason || "");
        $tbody.append($row);
      });
    } catch (err) {
      window.UI.toast(err.message || "Failed to load leaves.", "error");
    }
  }

  $("#btn-prev-page").on("click", () => {
    if (currentPage > 1) loadLeaves(currentPage - 1);
  });

  $("#btn-next-page").on("click", () => {
    loadLeaves(currentPage + 1);
  });

  // Modal controls
  function openModal() {
    $("#leave-form")[0].reset();
    $("#leave-modal").removeClass("hidden").addClass("flex");
  }

  function closeModal() {
    $("#leave-modal").addClass("hidden").removeClass("flex");
  }

  $("#btn-apply-leave").on("click", openModal);
  $("#leave-modal-close, #leave-cancel").on("click", closeModal);
  $(document).on("keydown.leaveModal", (e) => {
    if (e.key === "Escape") closeModal();
  });

  $("#leave-form").on("submit", async function (e) {
    e.preventDefault();
    const form = {
      type: $("#leave-type").val(),
      shift: $("#leave-shift").val(),
      from: $("#leave-from").val(),
      to: $("#leave-to").val(),
      reason: $("#leave-reason").val().trim()
    };

    if (!form.from || !form.to || !form.reason) {
      window.UI.toast("Please fill all required fields.", "warning");
      return;
    }

    $("#leave-submit").prop("disabled", true);
    try {
      await window.Api.post("/Leave-CreateRequest", { form }, { showLoader: true, loaderText: "Submitting..." });
      window.UI.toast("Leave request submitted!", "success");
      closeModal();
      await loadLeaves(1);
    } catch (err) {
      // Error toast already shown by Api
    } finally {
      $("#leave-submit").prop("disabled", false);
    }
  });

  await loadLeaves(1);
});
