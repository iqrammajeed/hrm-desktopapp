$(async function () {
  await window.Layout.init({ activePage: "linemanagers", title: "Line Managers" });

  let allManagers = [];

  function renderManagers(filter = "") {
    const q = filter.trim().toLowerCase();
    const list = q
      ? allManagers.filter((m) => {
          const name = `${m.fName || ""} ${m.lName || ""}`.toLowerCase();
          return name.includes(q) || (m.email || "").toLowerCase().includes(q);
        })
      : allManagers;

    const $tbody = $("#lm-tbody").empty();
    if (list.length === 0) {
      $tbody.append('<tr><td colspan="3" class="px-6 py-8 text-center text-sm text-slate-400">No line managers found.</td></tr>');
      return;
    }

    list.forEach((m) => {
      const $row = $(`
        <tr class="hover:bg-slate-50/70">
          <td class="px-6 py-3.5 text-xs font-semibold text-slate-800"></td>
          <td class="px-4 py-3.5 text-xs text-slate-600"></td>
          <td class="px-6 py-3.5 text-right text-xs font-mono text-slate-400"></td>
        </tr>
      `);
      $row.find("td").eq(0).text(`${m.fName || ""} ${m.lName || ""}`.trim() || "—");
      $row.find("td").eq(1).text(m.email || "—");
      $row.find("td").eq(2).text(m._id || "—");
      $tbody.append($row);
    });
  }

  async function loadManagers() {
    try {
      const res = await window.Api.get("/LineManager-List");
      allManagers = res?.lineManagers || res?.data || res?.payload || [];
      renderManagers($("#lm-search").val());
    } catch (err) {
      $("#lm-tbody").html(`<tr><td colspan="3" class="px-6 py-8 text-center text-sm text-rose-500">${err.message || "Unable to load line managers (admin permission may be required)."}</td></tr>`);
    }
  }

  $("#lm-search").on("input", function () {
    renderManagers($(this).val());
  });

  function openModal() {
    $("#lm-form")[0].reset();
    $("#lm-modal").removeClass("hidden").addClass("flex");
  }
  function closeModal() {
    $("#lm-modal").addClass("hidden").removeClass("flex");
  }

  $("#btn-add-lm").on("click", openModal);
  $("#lm-modal-close, #lm-cancel").on("click", closeModal);
  $(document).on("keydown.lmModal", (e) => {
    if (e.key === "Escape") closeModal();
  });

  $("#lm-form").on("submit", async function (e) {
    e.preventDefault();
    const form = {
      fName: $("#lm-fname").val().trim(),
      lName: $("#lm-lname").val().trim(),
      email: $("#lm-email").val().trim(),
      pwd: $("#lm-pwd").val()
    };

    $("#lm-submit").prop("disabled", true);
    try {
      await window.Api.post("/LineManager-Add", { form }, { showLoader: true });
      window.UI.toast("Line Manager added!", "success");
      closeModal();
      await loadManagers();
    } catch {
      // Error toast shown by Api
    } finally {
      $("#lm-submit").prop("disabled", false);
    }
  });

  await loadManagers();
});
