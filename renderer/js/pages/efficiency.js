$(async function () {
  await window.Layout.init({ activePage: "efficiency", title: "Efficiency" });

  const user = window.Auth.getUser();
  const employeeEmail = user?.email || "";

  const now = new Date();
  $("#eff-month").val(now.getMonth() + 1);
  $("#eff-year").val(now.getFullYear());

  function renderEfficiency(data) {
    const $container = $("#eff-results").empty();
    if (!data || (typeof data === "object" && Object.keys(data).length === 0)) {
      $container.append(
        '<div class="col-span-full rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-400">No efficiency data found for this period.</div>'
      );
      return;
    }

    if (typeof data !== "object") {
      $container.append(`
        <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p class="text-xs font-semibold uppercase tracking-wider text-slate-400">Efficiency Rate</p>
          <p class="mt-2 text-2xl font-bold text-brand-600">${data}</p>
        </div>
      `);
      return;
    }

    Object.entries(data).forEach(([key, value]) => {
      const label = key.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase());
      const displayVal = typeof value === "object" && value !== null ? JSON.stringify(value) : String(value ?? "—");
      const $card = $(`
        <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p class="text-xs font-semibold uppercase tracking-wider text-slate-400 eff-key"></p>
          <p class="mt-2 text-2xl font-bold text-slate-900 eff-val"></p>
        </div>
      `);
      $card.find(".eff-key").text(label);
      $card.find(".eff-val").text(displayVal);
      $container.append($card);
    });
  }

  async function loadEfficiency() {
    const email = employeeEmail;
    const month = parseInt($("#eff-month").val(), 10);
    const year = parseInt($("#eff-year").val(), 10);

    if (!email) {
      $("#eff-results").html(
        '<div class="col-span-full rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-400">Unable to determine your account email. Please sign in again.</div>'
      );
      return;
    }

    try {
      const res = await window.Api.post(
        "/Employee-EfficiencyRate",
        { form: { email, month, year } },
        { showLoader: true, suppressErrorToast: true }
      );
      renderEfficiency(res?.efficiencyData);
    } catch (err) {
      const msg =
        err.status === 404
          ? "No efficiency data available for the selected month and year."
          : err.message || "Failed to load efficiency data.";
      $("#eff-results").html(
        `<div class="col-span-full rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">${msg}</div>`
      );
    }
    const monthNames = [
      "Jan", "Feb", "Mar", "Apr", "May", "Jun",
      "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
    ];

    try {
      const wdRes = await window.Api.post(
        "/Employee-WorkingDays",
        { form: { email, month, year } },
        { suppressErrorToast: true }
      );
      const wd = wdRes?.workingDays || {};
      $("#wd-period-badge").text(`${monthNames[month - 1]} ${year}`);
      $("#wd-total-days").text(wd.totalDaysInMonth ?? "—");
      $("#wd-sundays").text(wd.sundays ?? "—");
      $("#wd-holidays").text(wd.holidays ?? "—");
      $("#wd-working").text(wd.totalWorkingDays ?? "—");
      $("#wd-leaves").text(wd.leavesTaken ?? "—");
      $("#wd-net").text(wd.netWorkingDays ?? "—");
    } catch {
      $("#wd-period-badge").text("Unavailable");
    }
  }

  $("#eff-form").on("submit", async function (e) {
    e.preventDefault();
    await loadEfficiency();
  });

  await loadEfficiency();
});
