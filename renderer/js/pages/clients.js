$(async function () {
  await window.Layout.init({ activePage: "clients", title: "Clients" });

  let allClients = [];

  function renderClients(filter = "") {
    const q = filter.trim().toLowerCase();
    const list = q
      ? allClients.filter(
          (c) =>
            (c.name || "").toLowerCase().includes(q) ||
            (c.email || "").toLowerCase().includes(q)
        )
      : allClients;

    const $tbody = $("#clients-tbody").empty();
    if (list.length === 0) {
      $tbody.append('<tr><td colspan="3" class="px-6 py-8 text-center text-sm text-slate-400">No clients found.</td></tr>');
      return;
    }

    list.forEach((c) => {
      const $row = $(`
        <tr class="hover:bg-slate-50/70">
          <td class="px-6 py-3.5 text-xs font-semibold text-slate-800"></td>
          <td class="px-4 py-3.5 text-xs text-slate-600"></td>
          <td class="px-6 py-3.5 text-right text-xs font-mono text-slate-400"></td>
        </tr>
      `);
      $row.find("td").eq(0).text(c.name || "—");
      $row.find("td").eq(1).text(c.email || "—");
      $row.find("td").eq(2).text(c._id || "—");
      $tbody.append($row);
    });
  }

  async function loadClients() {
    try {
      const res = await window.Api.get("/Client-List");
      allClients = res?.clients || res?.data || [];
      renderClients($("#client-search").val());
    } catch (err) {
      $("#clients-tbody").html(`<tr><td colspan="3" class="px-6 py-8 text-center text-sm text-rose-500">${err.message || "Failed to load clients."}</td></tr>`);
    }
  }

  $("#client-search").on("input", function () {
    renderClients($(this).val());
  });

  function openModal() {
    $("#client-form")[0].reset();
    $("#client-modal").removeClass("hidden").addClass("flex");
  }
  function closeModal() {
    $("#client-modal").addClass("hidden").removeClass("flex");
  }

  $("#btn-add-client").on("click", openModal);
  $("#client-modal-close, #client-cancel").on("click", closeModal);
  $(document).on("keydown.clientModal", (e) => {
    if (e.key === "Escape") closeModal();
  });

  $("#client-form").on("submit", async function (e) {
    e.preventDefault();
    const form = {
      name: $("#client-name").val().trim(),
      email: $("#client-email").val().trim()
    };

    $("#client-submit").prop("disabled", true);
    try {
      await window.Api.post("/Client-Add", { form }, { showLoader: true, loaderText: "Adding client..." });
      window.UI.toast("Client added!", "success");
      closeModal();
      await loadClients();
    } catch {
      // Error toast shown by Api
    } finally {
      $("#client-submit").prop("disabled", false);
    }
  });

  await loadClients();
});
