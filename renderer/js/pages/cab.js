$(async function () {
  await window.Layout.init({ activePage: "cab", title: "Cab Drivers" });

  let allDrivers = [];

  function renderDrivers(filter = "") {
    const q = filter.trim().toLowerCase();
    const list = q
      ? allDrivers.filter((d) => {
          const name = `${d.fName || ""} ${d.lName || ""}`.toLowerCase();
          return name.includes(q) || (d.plate || "").toLowerCase().includes(q) || (d.phone || "").toLowerCase().includes(q);
        })
      : allDrivers;

    const $tbody = $("#cab-tbody").empty();
    if (list.length === 0) {
      $tbody.append('<tr><td colspan="4" class="px-6 py-8 text-center text-sm text-slate-400">No cab drivers found.</td></tr>');
      return;
    }

    list.forEach((d) => {
      const $row = $(`
        <tr class="hover:bg-slate-50/70">
          <td class="px-6 py-3.5 text-xs font-semibold text-slate-800"></td>
          <td class="px-4 py-3.5 text-xs text-slate-600"></td>
          <td class="px-4 py-3.5 text-xs text-slate-600"></td>
          <td class="px-6 py-3.5 text-right">
            <span class="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">Active</span>
          </td>
        </tr>
      `);
      $row.find("td").eq(0).text(`${d.fName || ""} ${d.lName || ""}`.trim() || "—");
      $row.find("td").eq(1).text(d.plate || "—");
      $row.find("td").eq(2).text(d.phone || d.contact || "—");
      $tbody.append($row);
    });
  }

  async function loadDrivers() {
    try {
      const res = await window.Api.get("/Cab-GetAllDrivers", null, { suppressErrorToast: true });
      allDrivers = res.payload || [];
    } catch {
      try {
        const res = await window.Api.get("/Cab-List", null, { suppressErrorToast: true });
        allDrivers = res.drivers || [];
      } catch (err) {
        allDrivers = [];
      }
    }
    renderDrivers($("#cab-search").val());
  }

  $("#cab-search").on("input", function () {
    renderDrivers($(this).val());
  });

  function openModal() {
    $("#cab-form")[0].reset();
    $("#cab-modal").removeClass("hidden").addClass("flex");
  }
  function closeModal() {
    $("#cab-modal").addClass("hidden").removeClass("flex");
  }

  $("#btn-add-driver").on("click", openModal);
  $("#cab-modal-close, #cab-cancel").on("click", closeModal);
  $(document).on("keydown.cabModal", (e) => {
    if (e.key === "Escape") closeModal();
  });

  $("#cab-form").on("submit", async function (e) {
    e.preventDefault();
    const form = {
      fName: $("#cab-fname").val().trim(),
      lName: $("#cab-lname").val().trim(),
      plate: $("#cab-plate").val().trim(),
      phone: $("#cab-phone").val().trim()
    };

    $("#cab-submit").prop("disabled", true);
    try {
      await window.Api.post("/Cab-Add", { form }, { showLoader: true, loaderText: "Adding driver..." });
      window.UI.toast("Cab driver added!", "success");
      closeModal();
      await loadDrivers();
    } catch {
      // Error toast shown by Api
    } finally {
      $("#cab-submit").prop("disabled", false);
    }
  });

  await loadDrivers();
});
