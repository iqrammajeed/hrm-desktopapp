$(async function () {
  await window.Layout.init({ activePage: "leaves", title: "Leaves" });

  let currentPage = 1;
  const limit = 8;

  function statusBadge(status) {
    const s = (status || "Pending").toLowerCase();
    if (s === "approved") {
      return `
        <span class="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
          <span class="h-1.5 w-1.5 rounded-full bg-emerald-600"></span>
          Approved
        </span>
      `;
    }
    if (s === "rejected" || s === "declined") {
      return `
        <span class="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700">
          <span class="h-1.5 w-1.5 rounded-full bg-rose-600"></span>
          Rejected
        </span>
      `;
    }
    return `
      <span class="inline-flex items-center gap-1.5 rounded-full bg-accent-50 px-2.5 py-0.5 text-xs font-medium text-accent-700">
        <span class="h-1.5 w-1.5 rounded-full bg-accent-500"></span>
        Pending
      </span>
    `;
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
      $("#line-manager-label").text(`Approver: ${lmName}`);

      const leaves = payload.leaves || [];
      const pagination = payload.pagination || { totalRecords: 0, totalPages: 1, currentPage: 1 };

      $("#leaves-total-badge").text(`${pagination.totalRecords} ${pagination.totalRecords === 1 ? "record" : "records"}`);
      $("#pagination-info").text(`Page ${pagination.currentPage} of ${pagination.totalPages}`);
      $("#btn-prev-page").prop("disabled", pagination.currentPage <= 1);
      $("#btn-next-page").prop("disabled", pagination.currentPage >= pagination.totalPages);

      const $tbody = $("#leaves-tbody").empty();
      if (leaves.length === 0) {
        $tbody.append('<tr><td colspan="6" class="px-6 py-10 text-center text-sm text-ink-subtle">No leave requests yet. Click "Apply for leave" to submit one.</td></tr>');
        return;
      }

      leaves.forEach((l) => {
        const dateRange = l.from === l.to ? (l.from || "—") : `${l.from || "—"} to ${l.to || "—"}`;
        const $row = $(`
          <tr class="transition-colors hover:bg-slate-50/70">
            <td class="px-6 py-3.5 text-sm font-medium text-ink"></td>
            <td class="px-4 py-3.5 text-xs text-ink-muted"></td>
            <td class="tabular-nums px-4 py-3.5 text-xs text-ink-muted whitespace-nowrap"></td>
            <td class="tabular-nums px-4 py-3.5 text-xs font-medium text-ink"></td>
            <td class="max-w-xs truncate px-4 py-3.5 text-xs text-ink-muted"></td>
            <td class="px-6 py-3.5 text-right whitespace-nowrap">${statusBadge(l.status)}</td>
          </tr>
        `);
        $row.find("td").eq(0).text(l.type || "—");
        $row.find("td").eq(1).text(l.shift || "—");
        $row.find("td").eq(2).text(dateRange);
        $row.find("td").eq(3).text(l.days ?? "—");
        $row.find("td").eq(4).text(l.reason || "—").attr("title", l.reason || "");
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

  function openModal() {
    $("#leave-form")[0].reset();
    $("#leave-modal").removeClass("hidden").addClass("flex");
    $("#leave-type").focus();
  }

  function closeModal() {
    $("#leave-modal").addClass("hidden").removeClass("flex");
  }

  $("#btn-apply-leave").on("click", openModal);
  $("#leave-modal-close, #leave-cancel").on("click", closeModal);
  $("#leave-modal").on("click", function (e) {
    if (e.target === this) closeModal();
  });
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
      await window.Api.post("/Leave-CreateRequest", { form }, { showLoader: true, loaderText: "Submitting request..." });
      window.UI.toast("Leave request submitted", "success");
      closeModal();
      await loadLeaves(1);
    } catch {
      // Error toast already shown by Api
    } finally {
      $("#leave-submit").prop("disabled", false);
    }
  });

  await loadLeaves(1);
});
