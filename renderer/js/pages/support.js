$(async function () {
  await window.Layout.init({ activePage: "support", title: "IT Support" });

  function statusBadge(status) {
    const s = (status || "open").toLowerCase();
    if (s === "resolved" || s === "closed") {
      return `<span class="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 capitalize">${s}</span>`;
    }
    if (s === "in-progress" || s === "pending") {
      return `<span class="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 capitalize">${s}</span>`;
    }
    return `<span class="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700 capitalize">${s}</span>`;
  }

  async function loadTickets() {
    try {
      const res = await window.Api.get("/Support-EmployeeTickets");
      const tickets = res?.data || res?.tickets || res?.payload || [];
      const $tbody = $("#support-tbody").empty();

      if (tickets.length === 0) {
        $tbody.append('<tr><td colspan="7" class="px-6 py-8 text-center text-sm text-slate-400">No support tickets found.</td></tr>');
        return;
      }

      tickets.forEach((t) => {
        const $row = $(`
          <tr class="hover:bg-slate-50/70">
            <td class="px-6 py-3.5 text-xs font-semibold text-slate-800"></td>
            <td class="px-6 py-3.5 text-xs font-semibold text-slate-800"></td>
            <td class="px-4 py-3.5 text-xs text-slate-600"></td>
            <td class="px-4 py-3.5 text-xs capitalize text-slate-600"></td>
            <td class="px-4 py-3.5 text-xs text-slate-500"></td>
            <td class="px-4 py-3.5 text-xs text-slate-500 max-w-xs truncate"></td>
            <td class="px-6 py-3.5 text-right">${statusBadge(t.status)}</td>
          </tr>
        `);
        $row.find("td").eq(0).text(t.ticketId || `TCK-${String(t._id).slice(-6).toUpperCase()}`);
        $row.find("td").eq(1).text(t.title || "—");
        $row.find("td").eq(2).text(t.category || "—");
        $row.find("td").eq(3).text(t.urgency || "—");
        $row.find("td").eq(4).text(t.date || "—");
        $row.find("td").eq(5).text(t.description || "—").attr("title", t.description || "");
        $tbody.append($row);
      });
    } catch (err) {
      $("#support-tbody").html(`<tr><td colspan="5" class="px-6 py-8 text-center text-sm text-rose-500">${err.message || "Failed to load tickets."}</td></tr>`);
    }
  }

  function openModal() {
    $("#ticket-form")[0].reset();
    const user = window.Auth.getUser();
    if (user?.email) $("#ticket-email").val(user.email);
    $("#ticket-modal").removeClass("hidden").addClass("flex");
  }

  function closeModal() {
    $("#ticket-modal").addClass("hidden").removeClass("flex");
  }

  $("#btn-raise-ticket").on("click", openModal);
  $("#ticket-modal-close, #ticket-cancel").on("click", closeModal);
  $(document).on("keydown.ticketModal", (e) => {
    if (e.key === "Escape") closeModal();
  });

  $("#ticket-form").on("submit", async function (e) {
    e.preventDefault();
    const body = {
      email: $("#ticket-email").val().trim(),
      title: $("#ticket-title").val().trim(),
      category: $("#ticket-category").val(),
      urgency: $("#ticket-urgency").val(),
      description: $("#ticket-desc").val().trim()
    };

    $("#ticket-submit").prop("disabled", true);
    try {
      await window.Api.post("/Support-RaiseTicket", body, { showLoader: true, loaderText: "Submitting ticket..." });
      window.UI.toast("Support ticket raised!", "success");
      closeModal();
      await loadTickets();
    } catch {
      // Error toast shown by Api
    } finally {
      $("#ticket-submit").prop("disabled", false);
    }
  });

  await loadTickets();
});
