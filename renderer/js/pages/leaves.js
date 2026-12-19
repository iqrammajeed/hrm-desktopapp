$(async function () {
  await window.Layout.init({ activePage: "leaves", title: "Leaves" });

  let currentPage = 1;
  const limit = 8;
  let balanceChart = null;
  let statusChart = null;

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
      <span class="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700">
        <span class="h-1.5 w-1.5 rounded-full bg-amber-500"></span>
        Pending
      </span>
    `;
  }

  function renderCharts(payload, leaves) {
    if (typeof Chart === "undefined") return;

    if (balanceChart) {
      balanceChart.destroy();
      balanceChart = null;
    }
    if (statusChart) {
      statusChart.destroy();
      statusChart = null;
    }

    const casual = payload.casualLeave ?? 0;
    const sick = payload.sickLeave ?? 0;
    const compoff = payload.compoff ?? 0;
    const unpaid = payload.unpaid ?? 0;

    balanceChart = new Chart(document.getElementById("chart-leave-balance").getContext("2d"), {
      type: "doughnut",
      data: {
        labels: ["Earned (Casual)", "Sick", "Comp Off", "Unpaid (LOP)"],
        datasets: [{
          data: [casual, sick, compoff, unpaid],
          backgroundColor: ["#4F46E5", "#10B981", "#F59E0B", "#F43F5E"],
          borderWidth: 2,
          borderColor: "#FFFFFF"
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "65%",
        plugins: {
          legend: {
            position: "bottom",
            labels: { boxWidth: 10, padding: 12, font: { size: 11 } }
          }
        }
      }
    });

    const approvedCount = leaves.filter((l) => (l.status || "").toLowerCase() === "approved").length;
    const pendingCount = leaves.filter((l) => !["approved", "rejected", "declined"].includes((l.status || "").toLowerCase())).length;
    const rejectedCount = leaves.filter((l) => ["rejected", "declined"].includes((l.status || "").toLowerCase())).length;

    $("#stat-approved").text(approvedCount);
    $("#stat-pending").text(pendingCount);

    statusChart = new Chart(document.getElementById("chart-leave-status").getContext("2d"), {
      type: "bar",
      data: {
        labels: ["Approved", "Pending", "Rejected"],
        datasets: [{
          label: "Requests",
          data: [approvedCount, pendingCount, rejectedCount],
          backgroundColor: ["#10B981", "#F59E0B", "#F43F5E"],
          borderRadius: 8,
          maxBarThickness: 48
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: {
            beginAtZero: true,
            ticks: { precision: 0, font: { size: 11 } },
            grid: { color: "#F1F5F9" }
          },
          x: {
            grid: { display: false },
            ticks: { font: { size: 11 } }
          }
        }
      }
    });
  }

  async function loadLeaves(page = 1) {
    currentPage = page;
    $("#leaves-content").addClass("hidden");
    $("#leaves-loading").removeClass("hidden");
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

      renderCharts(payload, leaves);
      $("#leaves-loading").addClass("hidden");
      $("#leaves-content").removeClass("hidden");

      const $tbody = $("#leaves-tbody").empty();
      if (leaves.length === 0) {
        $tbody.append('<tr><td colspan="6" class="px-6 py-10 text-center text-sm text-ink-subtle">No leave requests yet. Click "Apply for leave" to submit one.</td></tr>');
        return;
      }

      leaves.forEach((l, i) => {
        const zebra = i % 2 === 1 ? "bg-slate-50/40" : "bg-white";
        const dateRange = l.from === l.to ? (l.from || "—") : `${l.from || "—"} to ${l.to || "—"}`;
        const $row = $(`
          <tr class="${zebra} transition-colors hover:bg-indigo-50/30">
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
      $("#leaves-loading").addClass("hidden");
      $("#leaves-content").removeClass("hidden");
      window.UI.toast(err.message || "Failed to load leaves.", "error");
    }
  }

  $("#btn-prev-page").on("click", () => {
    if (currentPage > 1) loadLeaves(currentPage - 1);
  });

  $("#btn-next-page").on("click", () => {
    loadLeaves(currentPage + 1);
  });

  const TYPE_STYLES = {
    Earned: { active: "border-indigo-500 bg-indigo-50/60", icon: "bg-indigo-600 text-white" },
    Sick: { active: "border-emerald-500 bg-emerald-50/60", icon: "bg-emerald-600 text-white" },
    LOP: { active: "border-rose-500 bg-rose-50/60", icon: "bg-rose-600 text-white" }
  };

  function selectLeaveType(type) {
    $("#leave-type").val(type);
    $(".leave-type-card").each(function () {
      const t = $(this).data("leave-type");
      const $icon = $(this).find("span").first();
      if (t === type) {
        $(this).attr("class", `leave-type-card group relative flex flex-col items-start rounded-xl border-2 p-3.5 text-left transition-all ${TYPE_STYLES[t].active}`);
        $icon.attr("class", `flex h-8 w-8 items-center justify-center rounded-lg shadow-sm ${TYPE_STYLES[t].icon}`);
      } else {
        const defaultIcon = t === "Earned" ? "bg-indigo-100 text-indigo-700" : t === "Sick" ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700";
        $(this).attr("class", "leave-type-card group relative flex flex-col items-start rounded-xl border-2 border-slate-200 bg-white p-3.5 text-left transition-all hover:border-slate-300");
        $icon.attr("class", `flex h-8 w-8 items-center justify-center rounded-lg transition ${defaultIcon}`);
      }
    });
  }

  function selectShift(shift) {
    $("#leave-shift").val(shift);
    $(".shift-btn").each(function () {
      const active = $(this).data("shift") === shift;
      $(this).attr(
        "class",
        active
          ? "shift-btn rounded-lg bg-white py-2 text-xs font-semibold text-ink shadow-sm transition"
          : "shift-btn rounded-lg py-2 text-xs font-medium text-slate-500 transition hover:text-ink"
      );
    });
    updateDurationPreview();
  }

  function updateDurationPreview() {
    const fromVal = $("#leave-from").val();
    const toVal = $("#leave-to").val();
    if (!fromVal || !toVal) {
      $("#leave-duration-preview").addClass("hidden").removeClass("flex");
      return;
    }
    const start = new Date(fromVal);
    const end = new Date(toVal);
    if (end < start) {
      $("#leave-duration-preview").addClass("hidden").removeClass("flex");
      return;
    }
    let days = Math.round((end - start) / (1000 * 60 * 60 * 24)) + 1;
    if ($("#leave-shift").val() !== "Full Day") days *= 0.5;
    $("#leave-duration-value").text(`${days} ${days === 1 ? "day" : "days"}`);
    $("#leave-duration-preview").removeClass("hidden").addClass("flex");
  }

  $(document).on("click", ".leave-type-card", function () {
    selectLeaveType($(this).data("leave-type"));
  });
  $(document).on("click", ".shift-btn", function () {
    selectShift($(this).data("shift"));
  });
  $("#leave-from, #leave-to").on("change", updateDurationPreview);

  function openModal() {
    $("#leave-form")[0].reset();
    selectLeaveType("Earned");
    selectShift("Full Day");
    $("#leave-duration-preview").addClass("hidden").removeClass("flex");
    const $modal = $("#leave-modal");
    const $panel = $("#leave-modal-panel");
    $modal.removeClass("hidden").addClass("flex");
    requestAnimationFrame(() => {
      $panel.removeClass("scale-95 opacity-0").addClass("scale-100 opacity-100");
    });
  }

  function closeModal() {
    const $modal = $("#leave-modal");
    const $panel = $("#leave-modal-panel");
    $panel.removeClass("scale-100 opacity-100").addClass("scale-95 opacity-0");
    setTimeout(() => {
      $modal.addClass("hidden").removeClass("flex");
    }, 180);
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
