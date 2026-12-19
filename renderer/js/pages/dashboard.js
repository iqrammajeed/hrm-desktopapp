$(async function () {
  await window.Layout.init({ activePage: "dashboard", title: "Dashboard" });

  const TIME_SLOTS = [
    "5:30 AM - 6:30 AM",
    "6:30 AM - 7:00 AM",
    "8:00 AM - 9:00 AM",
    "9:00 AM - 10:00 AM",
    "10:00 AM - 11:00 AM",
    "11:00 AM - 12:00 PM",
    "1:00 PM - 2:00 PM"
  ];

  let sessionData = null;

  function updateClock() {
    const now = new Date();
    const days = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
    const months = [
      "JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE",
      "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"
    ];
    const dayNum = now.getDate();
    const suffix =
      dayNum % 10 === 1 && dayNum !== 11 ? "ST" :
      dayNum % 10 === 2 && dayNum !== 12 ? "ND" :
      dayNum % 10 === 3 && dayNum !== 13 ? "RD" : "TH";

    $("#current-date-label").text(`${days[now.getDay()]}, ${dayNum}${suffix} ${months[now.getMonth()]}`);
    $("#live-clock").text(now.toTimeString().slice(0, 8));
  }

  function renderBirthdays(birthdays = []) {
    $("#birthday-count").text(birthdays.length);
    if (birthdays.length > 0) {
      const first = birthdays[0];
      const fullName = [first.fName, first.lName].filter(Boolean).join(" ") || first.name || "—";
      $("#birthday-name").text(fullName);
      $("#birthday-date").text(first.dob || first.date || "This month");
      $("#birthday-dept").text(first.department || first.dept || "Team");
    } else {
      $("#birthday-name").text("No upcoming birthdays");
      $("#birthday-date").text("—");
      $("#birthday-dept").text("—");
    }

    const $list = $("#birthdays-list").empty();
    if (birthdays.length === 0) {
      $list.append('<p class="py-8 text-center text-sm text-slate-400">No birthdays this month.</p>');
    } else {
      birthdays.forEach((b, idx) => {
        const name = [b.fName, b.lName].filter(Boolean).join(" ") || b.name || "Employee";
        const initials = name
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((p) => p[0].toUpperCase())
          .join("") || "B";
        const isNext = idx === 0;
        const avatarBg = isNext ? "bg-rose-500 text-white" : "bg-slate-100 text-slate-600";
        const pulseDot = isNext
          ? '<span class="animate-heartbeat inline-block h-2 w-2 rounded-full bg-rose-500" title="Upcoming next"></span>'
          : "";
        const dateCls = isNext
          ? "bg-rose-50 text-rose-600 border-rose-200"
          : "bg-slate-50 text-slate-600 border-slate-200";

        $list.append(`
          <div class="flex items-center justify-between gap-3 py-3">
            <div class="flex items-center gap-3 min-w-0">
              <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${avatarBg} ${isNext ? "animate-heartbeat" : ""}">
                ${initials}
              </div>
              <div class="min-w-0">
                <div class="flex items-center gap-2">
                  <p class="truncate text-sm font-semibold text-slate-800">${name}</p>
                  ${pulseDot}
                </div>
                <p class="text-xs text-slate-500">${b.department || b.dept || "Team"}</p>
              </div>
            </div>
            <span class="shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${dateCls}">${b.dob || b.date || ""}</span>
          </div>
        `);
      });
    }
  }

  function renderTimeSheet(tasks = []) {
    const filledCount = tasks.filter((t) => t && t.trim() !== "").length;
    $("#slots-filled-badge").text(`${Math.min(filledCount, TIME_SLOTS.length)} / ${TIME_SLOTS.length} Slots Filled`);

    const $tbody = $("#timesheet-body").empty();
    TIME_SLOTS.forEach((slot, idx) => {
      const taskText = tasks[idx] || "";
      const isFilled = taskText.trim().length > 0;
      const statusBadge = isFilled
        ? '<span class="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">Filled</span>'
        : '<span class="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-500">Not Filled</span>';
      const workCell = isFilled
        ? `<span class="text-slate-800"></span>`
        : `<span class="italic text-slate-400">No activity logged</span>`;
      const actionBtn = isFilled
        ? `<button type="button" class="btn-task-action text-xs font-semibold text-slate-600 hover:text-brand-600" data-index="${idx}" data-mode="edit">✎ Edit</button>`
        : `<button type="button" class="btn-task-action text-xs font-semibold text-slate-600 hover:text-brand-600" data-index="${idx}" data-mode="add">+ Add Task</button>`;

      const $row = $(`
        <tr class="hover:bg-slate-50/70">
          <td class="px-6 py-3.5 text-xs font-medium text-slate-500">${idx + 1}</td>
          <td class="px-4 py-3.5 text-xs font-semibold text-slate-800">${slot}</td>
          <td class="px-4 py-3.5">${statusBadge}</td>
          <td class="px-4 py-3.5 text-xs work-cell">${workCell}</td>
          <td class="px-6 py-3.5 text-right">${actionBtn}</td>
        </tr>
      `);
      if (isFilled) {
        $row.find(".work-cell span").text(taskText);
      }
      $tbody.append($row);
    });
  }

  function renderSession(data) {
    sessionData = data;
    const isNoSession = !!data.isNoSession;
    const isLoggedOut = !!data.logoutTime;
    const isActive = !isNoSession && !isLoggedOut;
    const breakType = data.breakType;

    // Metrics
    $("#metric-checkin").text(data.logTime || "--:--:--");
    $("#metric-checkout").text(data.logoutTime || (isActive ? "ACTIVE" : "--:--:--"));
    $("#metric-hours").text(data.totalTime || "00:00:00");

    // Attendance card
    const $punchBtn = $("#btn-punch");
    if (isNoSession) {
      $("#shift-status-badge").text("Not Started").attr("class", "rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600");
      $("#attendance-subtext").text("Ready to punch in");
      $punchBtn.text("Punch In").attr("class", "rounded-lg bg-brand-600 px-4 py-2 text-xs font-bold uppercase tracking-wide text-white shadow-sm hover:bg-brand-700");
    } else if (isLoggedOut) {
      $("#shift-status-badge").text("Completed").attr("class", "rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600");
      $("#attendance-subtext").text(`Checked out at ${data.logoutTime}`);
      $punchBtn.text("Punched Out").prop("disabled", true).attr("class", "rounded-lg bg-slate-300 px-4 py-2 text-xs font-bold uppercase tracking-wide text-slate-600 cursor-not-allowed");
    } else {
      $("#shift-status-badge").text("Shift Active").attr("class", "rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700");
      $("#attendance-subtext").text(breakType ? `On ${breakType}` : "Working");
      $punchBtn.prop("disabled", false).text("Punch Out").attr("class", "rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold uppercase tracking-wide text-white shadow-sm hover:bg-rose-700");
    }

    // Break buttons (backend returns breakType: 'REGULAR' or 'BIO')
    const onMealBreak = breakType === "REGULAR" || breakType === "breakOne" || breakType === "breakTwo";
    const onBioBreak = breakType === "BIO" || breakType === "bioBreak";

    $("#meal-break-status").text(onMealBreak ? "ACTIVE" : "READY");
    $("#bio-break-status").text(onBioBreak ? "ACTIVE" : "READY");
    $("#bio-break-label").text(onBioBreak ? "End Bio" : "Bio Break");

    if (onMealBreak) {
      $("#attendance-subtext").text("On Meal Break");
      $("#btn-meal-break").addClass("bg-amber-500 text-white border-amber-500").removeClass("bg-white border-slate-200");
      $("#btn-meal-break p").first().text("ACTIVE").addClass("text-amber-100").removeClass("text-slate-400");
      $("#btn-meal-break p").last().text("End Break").addClass("text-white").removeClass("text-slate-800");
    } else {
      $("#btn-meal-break").removeClass("bg-amber-500 text-white border-amber-500").addClass("bg-white border-slate-200");
      $("#btn-meal-break p").first().text("READY").removeClass("text-amber-100").addClass("text-slate-400");
      $("#btn-meal-break p").last().text("Meal Break").removeClass("text-white").addClass("text-slate-800");
    }

    if (onBioBreak) {
      $("#attendance-subtext").text("On Bio Break");
      $("#btn-bio-break").addClass("bg-emerald-600 text-white border-emerald-600").removeClass("bg-white border-slate-200");
      $("#bio-break-status").addClass("text-emerald-100").removeClass("text-slate-400");
      $("#bio-break-label").addClass("text-white").removeClass("text-slate-800");
    } else {
      $("#btn-bio-break").removeClass("bg-emerald-600 text-white border-emerald-600").addClass("bg-white border-slate-200");
      $("#bio-break-status").removeClass("text-emerald-100").addClass("text-slate-400");
      $("#bio-break-label").removeClass("text-white").addClass("text-slate-800");
    }

    $("#btn-meal-break, #btn-bio-break").prop("disabled", !isActive);
    $("#btn-resume-session").prop("disabled", !isLoggedOut);

    renderTimeSheet(data.tasks || []);
    renderBirthdays(data.birthdays || []);
  }

  async function loadDashboard() {
    try {
      const data = await window.Api.get("/Session-Show");
      renderSession(data);
    } catch (err) {
      window.UI.toast(err.message || "Failed to load dashboard.", "error");
    }
  }

  // Punch In / Out
  $("#btn-punch").on("click", async function () {
    if (!sessionData) return;
    if (sessionData.isNoSession) {
      await window.Api.post("/Session-Start", {}, { showLoader: true, loaderText: "Punching in..." });
      window.UI.toast("Punched in!", "success");
    } else if (!sessionData.logoutTime) {
      const ok = await window.UI.confirm({
        title: "Punch Out",
        message: "Are you sure you want to punch out for today?",
        confirmText: "Punch Out",
        danger: true
      });
      if (!ok) return;
      await window.Api.post("/Session-Out", {}, { showLoader: true, loaderText: "Punching out..." });
      window.UI.toast("Punched out!", "success");
    }
    await loadDashboard();
  });

  // --- Animated Break Modal (Meal & Bio) ---
  let pendingBreak = null;

  const MEAL_SVG = `
    <svg class="h-20 w-20 text-amber-600" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path class="animate-steam-1" d="M28 24 C25 17, 31 14, 28 8" stroke="#D97706" stroke-width="2.5" stroke-linecap="round" />
      <path class="animate-steam-2" d="M38 22 C35 15, 41 12, 38 6" stroke="#F59E0B" stroke-width="2.5" stroke-linecap="round" />
      <path class="animate-steam-3" d="M48 24 C45 17, 51 14, 48 8" stroke="#D97706" stroke-width="2.5" stroke-linecap="round" />
      <rect x="20" y="30" width="36" height="32" rx="8" fill="#F59E0B" />
      <rect x="20" y="30" width="36" height="8" rx="4" fill="#FBBF24" />
      <path d="M56 38 C66 38, 66 54, 56 54" stroke="#D97706" stroke-width="4" stroke-linecap="round" fill="none" />
      <rect x="14" y="64" width="48" height="5" rx="2.5" fill="#D97706" opacity="0.35" />
    </svg>
  `;

  const BIO_SVG = `
    <div class="relative flex h-20 w-20 items-center justify-center">
      <span class="animate-pulse-ring absolute inset-0 rounded-full bg-emerald-400/40"></span>
      <span class="animate-pulse-ring absolute inset-2 rounded-full bg-emerald-400/30" style="animation-delay: 0.4s"></span>
      <div class="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-lg">
        <svg class="h-7 w-7" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      </div>
    </div>
  `;

  function openBreakModal(kind, isEnding) {
    pendingBreak = { kind, isEnding };
    const isMeal = kind === "meal";

    $("#break-modal-header")
      .toggleClass("bg-amber-50/70", isMeal)
      .toggleClass("bg-emerald-50/70", !isMeal);
    $("#break-modal-anim").html(isMeal ? MEAL_SVG : BIO_SVG);

    const title = isMeal
      ? (isEnding ? "End Meal Break" : "Start Meal Break")
      : (isEnding ? "End Bio Break" : "Start Bio Break");
    const desc = isMeal
      ? (isEnding ? "Ready to jump back into your shift?" : "Enjoy your meal — your timer starts once applied.")
      : (isEnding ? "Welcome back! Ready to resume work?" : "Step away for a quick break and resume when ready.");
    const btnText = isEnding ? "End Break" : "Apply Break";
    const btnCls = isMeal
      ? "btn-break-apply flex-1 rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-amber-700"
      : "btn-break-apply flex-1 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700";

    $("#break-modal-title").text(title);
    $("#break-modal-desc").text(desc);
    $("#break-modal-apply").text(btnText).attr("class", btnCls).prop("disabled", false);

    const $modal = $("#break-modal");
    const $panel = $("#break-modal-panel");
    $modal.removeClass("hidden").addClass("flex");
    requestAnimationFrame(() => {
      $panel.removeClass("scale-95 opacity-0").addClass("scale-100 opacity-100");
    });
  }

  function closeBreakModal() {
    const $modal = $("#break-modal");
    const $panel = $("#break-modal-panel");
    $panel.removeClass("scale-100 opacity-100").addClass("scale-95 opacity-0");
    setTimeout(() => {
      $modal.addClass("hidden").removeClass("flex");
      pendingBreak = null;
    }, 180);
  }

  $("#break-modal-cancel").on("click", closeBreakModal);
  $("#break-modal").on("click", function (e) {
    if (e.target === this) closeBreakModal();
  });
  $(document).on("keydown.breakModal", (e) => {
    if (e.key === "Escape" && !$("#break-modal").hasClass("hidden")) {
      closeBreakModal();
    }
  });

  $("#break-modal-apply").on("click", async function () {
    if (!pendingBreak) return;
    const { kind, isEnding } = pendingBreak;
    const endpoint =
      kind === "meal"
        ? (isEnding ? "/Session-BreakEnd" : "/Session-BreakStart")
        : (isEnding ? "/Session-BreakBioOut" : "/Session-BreakBioIn");

    $(this).prop("disabled", true);
    try {
      await window.Api.post(endpoint, {}, { showLoader: true });
      window.UI.toast(
        kind === "meal"
          ? (isEnding ? "Meal break ended" : "Meal break started")
          : (isEnding ? "Bio break ended" : "Bio break started"),
        "success"
      );
      closeBreakModal();
      await loadDashboard();
    } catch (err) {
      $(this).prop("disabled", false);
      if (err?.message && /already/i.test(err.message)) {
        closeBreakModal();
        await loadDashboard();
      }
    }
  });

  // Meal Break
  $("#btn-meal-break").on("click", function () {
    if (!sessionData) return;
    const bt = sessionData.breakType;
    const onMeal = bt === "REGULAR" || bt === "breakOne" || bt === "breakTwo";
    openBreakModal("meal", onMeal);
  });

  // Bio Break
  $("#btn-bio-break").on("click", function () {
    if (!sessionData) return;
    const bt = sessionData.breakType;
    const onBio = bt === "BIO" || bt === "bioBreak";
    openBreakModal("bio", onBio);
  });

  // Resume Session
  $("#btn-resume-session").on("click", async function () {
    await window.Api.post("/Session-CheckBackIn", {}, { showLoader: true, loaderText: "Resuming session..." });
    window.UI.toast("Session resumed!", "success");
    await loadDashboard();
  });

  // Inline Task Edit / Add on the row itself
  $(document).on("click", ".btn-task-action", function () {
    const $btn = $(this);
    const $row = $btn.closest("tr");
    const idx = parseInt($btn.data("index"), 10);
    const mode = $btn.data("mode");
    const existing = (sessionData?.tasks || [])[idx] || "";

    // Cancel any other currently open inline editor first
    if ($("#inline-task-input").length) {
      renderTimeSheet(sessionData?.tasks || []);
      // Re-find the clicked row after re-render
      const $freshBtn = $(`.btn-task-action[data-index="${idx}"]`);
      $freshBtn.trigger("click");
      return;
    }

    const $workCell = $row.find(".work-cell");
    const $actionCell = $row.find("td").last();

    $workCell.html(`
      <input
        id="inline-task-input"
        type="text"
        class="w-full rounded-lg border border-brand-400 bg-white px-2.5 py-1.5 text-xs text-slate-900 shadow-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
        placeholder="Describe what you worked on..."
      />
    `);
    const $input = $("#inline-task-input").val(existing);

    $actionCell.html(`
      <div class="inline-flex items-center justify-end gap-1.5">
        <button type="button" id="inline-task-save" class="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-sm transition hover:bg-emerald-700" title="Save (Enter)">
          <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </button>
        <button type="button" id="inline-task-cancel" class="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600" title="Cancel (Esc)">
          <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    `);

    const saveTask = async () => {
      const task = $input.val().trim();
      if (!task) {
        $input.focus();
        return;
      }
      $("#inline-task-save, #inline-task-cancel").prop("disabled", true);
      try {
        if (mode === "edit") {
          await window.Api.post("/Session-EditDailySheet", { form: { id: idx, task } }, { showLoader: true });
        } else {
          await window.Api.post("/Session-AddDailySheet", { task }, { showLoader: true });
        }
        window.UI.toast("Time sheet updated!", "success");
        await loadDashboard();
      } catch {
        $("#inline-task-save, #inline-task-cancel").prop("disabled", false);
      }
    };

    const cancelTask = () => renderTimeSheet(sessionData?.tasks || []);

    $("#inline-task-save").on("click", saveTask);
    $("#inline-task-cancel").on("click", cancelTask);
    $input.on("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        saveTask();
      } else if (e.key === "Escape") {
        e.preventDefault();
        cancelTask();
      }
    });

    $input.focus().select();
  });

  // Birthdays Modal
  function openBirthdaysModal() {
    const $modal = $("#birthdays-modal");
    const $panel = $("#birthdays-panel");
    $modal.removeClass("hidden").addClass("flex");
    requestAnimationFrame(() => {
      $panel.removeClass("scale-95 opacity-0").addClass("scale-100 opacity-100");
    });
  }

  function closeBirthdaysModal() {
    const $modal = $("#birthdays-modal");
    const $panel = $("#birthdays-panel");
    $panel.removeClass("scale-100 opacity-100").addClass("scale-95 opacity-0");
    setTimeout(() => {
      $modal.addClass("hidden").removeClass("flex");
    }, 180);
  }

  $("#btn-all-birthdays").on("click", openBirthdaysModal);
  $("#birthdays-close").on("click", closeBirthdaysModal);
  $("#birthdays-modal").on("click", function (e) {
    if (e.target === this) closeBirthdaysModal();
  });
  $(document).on("keydown.birthdaysModal", (e) => {
    if (e.key === "Escape" && !$("#birthdays-modal").hasClass("hidden")) {
      closeBirthdaysModal();
    }
  });

  // View Logs Modal
  function formatLogTime(val) {
    if (!val) return "Active / —";
    const d = new Date(val);
    return isNaN(d.getTime()) ? String(val) : d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  }

  $("#btn-view-logs").on("click", () => {
    const $content = $("#logs-content").empty();
    if (!sessionData || sessionData.isNoSession) {
      $content.append('<p class="text-center text-slate-400 py-4">No active session for today.</p>');
      $("#logs-modal").removeClass("hidden").addClass("flex");
      return;
    }

    // Timeclock summary
    $content.append(`
      <div class="rounded-xl border border-slate-100 bg-slate-50 p-3">
        <p class="text-xs font-semibold uppercase tracking-wider text-slate-400">Timeclock</p>
        <div class="mt-2 grid grid-cols-3 gap-2 text-xs">
          <div><span class="text-slate-500">Check-In:</span> <strong class="text-slate-800">${sessionData.logTime || "—"}</strong></div>
          <div><span class="text-slate-500">Check-Out:</span> <strong class="text-slate-800">${sessionData.logoutTime || "Active"}</strong></div>
          <div><span class="text-slate-500">Total:</span> <strong class="text-slate-800">${sessionData.totalTime || "00:00:00"}</strong></div>
        </div>
      </div>
    `);

    // Meal Breaks
    const mealBreaks = [];
    if (sessionData.breakOne && (sessionData.breakOne.start || sessionData.breakOne.in)) {
      mealBreaks.push({ label: "Meal Break 1", ...sessionData.breakOne });
    }
    if (sessionData.breakTwo && (sessionData.breakTwo.start || sessionData.breakTwo.in)) {
      mealBreaks.push({ label: "Meal Break 2", ...sessionData.breakTwo });
    }

    let mealHtml = '<div class="space-y-2"><p class="text-xs font-semibold uppercase tracking-wider text-slate-400">Meal Breaks</p>';
    if (mealBreaks.length === 0) {
      mealHtml += '<p class="text-xs text-slate-400">No meal breaks taken today.</p>';
    } else {
      mealBreaks.forEach((b) => {
        mealHtml += `
          <div class="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-xs">
            <span class="font-medium text-slate-700">${b.label}</span>
            <span class="text-slate-600">${formatLogTime(b.start || b.in)} → ${formatLogTime(b.end || b.out)}</span>
          </div>
        `;
      });
    }
    mealHtml += "</div>";
    $content.append(mealHtml);

    // Bio Breaks
    const bioBreaks = sessionData.bioBreaks || [];
    let bioHtml = '<div class="space-y-2"><p class="text-xs font-semibold uppercase tracking-wider text-slate-400">Bio Breaks</p>';
    if (bioBreaks.length === 0) {
      bioHtml += '<p class="text-xs text-slate-400">No bio breaks taken today.</p>';
    } else {
      bioBreaks.forEach((b, i) => {
        bioHtml += `
          <div class="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-xs">
            <span class="font-medium text-slate-700">Bio Break #${i + 1}</span>
            <span class="text-slate-600">${formatLogTime(b.start || b.in || b.bioIn)} → ${formatLogTime(b.end || b.out || b.bioOut)}</span>
          </div>
        `;
      });
    }
    bioHtml += "</div>";
    $content.append(bioHtml);

    $("#logs-modal").removeClass("hidden").addClass("flex");
  });

  $("#logs-close").on("click", () => $("#logs-modal").addClass("hidden").removeClass("flex"));
  $(document).on("keydown.logsModal", (e) => {
    if (e.key === "Escape") $("#logs-modal").addClass("hidden").removeClass("flex");
  });

  // --- Voctrum Holiday Calendar 2026 ---
  const VOCTRUM_HOLIDAYS_2026 = [
    { name: "New Year's Day", date: "2026-01-01", displayDate: "Thu, 1 Jan", month: 0, day: 1, type: "public", label: "Public Holiday" },
    { name: "Australia Day", date: "2026-01-26", displayDate: "Mon, 26 Jan", month: 0, day: 26, type: "public", label: "Public Holiday" },
    { name: "Labour Day", date: "2026-03-09", displayDate: "Mon, 9 Mar", month: 2, day: 9, type: "public", label: "Public Holiday" },
    { name: "Good Friday", date: "2026-04-03", displayDate: "Fri, 3 Apr", month: 3, day: 3, type: "public", label: "Public Holiday" },
    { name: "Flex Day", date: "2026-04-04", displayDate: "Sat, 4 Apr", month: 3, day: 4, type: "flex", label: "Flex Day (AFL Swap)" },
    { name: "Easter Monday", date: "2026-04-06", displayDate: "Mon, 6 Apr", month: 3, day: 6, type: "public", label: "Public Holiday" },
    { name: "ANZAC Day", date: "2026-04-25", displayDate: "Sat, 25 Apr", month: 3, day: 25, type: "public", label: "Public Holiday" },
    { name: "King's Birthday", date: "2026-06-08", displayDate: "Mon, 8 Jun", month: 5, day: 8, type: "public", label: "Public Holiday" },
    { name: "Friday before the AFL Grand Final", date: null, displayDate: "Subject to AFL schedule", month: 8, day: null, type: "none", label: "No Holiday" },
    { name: "Melbourne Cup", date: "2026-11-03", displayDate: "Tue, 3 Nov", month: 10, day: 3, type: "none", label: "No Holiday" },
    { name: "Christmas Day", date: "2026-12-25", displayDate: "Fri, 25 Dec", month: 11, day: 25, type: "public", label: "Public Holiday" },
    { name: "Flex Day", date: "2026-12-26", displayDate: "Sat, 26 Dec", month: 11, day: 26, type: "flex", label: "Flex Day (Cup Swap)" },
    { name: "Boxing Day", date: "2026-12-28", displayDate: "Mon, 28 Dec", month: 11, day: 28, type: "public", label: "Public Holiday" }
  ];

  const MONTH_NAMES = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  let calMonth = new Date().getFullYear() === 2026 ? new Date().getMonth() : 11;

  // Update the Upcoming Holiday card on the dashboard
  function updateUpcomingHolidayCard() {
    const todayIso = new Date().toISOString().slice(0, 10);
    const upcoming = VOCTRUM_HOLIDAYS_2026.find(
      (h) => h.date && h.date >= todayIso && h.type !== "none"
    ) || VOCTRUM_HOLIDAYS_2026.find((h) => h.name === "Christmas Day");
    if (upcoming) {
      $("#holiday-name").text(upcoming.name);
      $("#holiday-date").text(upcoming.displayDate);
      $("#holiday-type").text(upcoming.label);
    }
  }

  function renderCalendarGrid(monthIdx) {
    const $grid = $("#cal-grid");
    $grid.addClass("opacity-0");
    setTimeout(() => {
      $("#cal-month-label").text(`${MONTH_NAMES[monthIdx]} 2026`);
      $grid.empty();

      const firstDay = new Date(2026, monthIdx, 1).getDay();
      const daysInMonth = new Date(2026, monthIdx + 1, 0).getDate();
      const today = new Date();
      const isCurrentMonth = today.getFullYear() === 2026 && today.getMonth() === monthIdx;

      for (let i = 0; i < firstDay; i++) {
        $grid.append('<div class="h-11 rounded-xl"></div>');
      }

      for (let d = 1; d <= daysInMonth; d++) {
        const holiday = VOCTRUM_HOLIDAYS_2026.find((h) => h.month === monthIdx && h.day === d);
        const isToday = isCurrentMonth && today.getDate() === d;

        let cls = "bg-slate-50 text-slate-700 hover:bg-slate-100";
        let titleAttr = "";
        let dotHtml = "";

        if (holiday) {
          titleAttr = `${holiday.name} (${holiday.label})`;
          if (holiday.type === "public") {
            cls = "bg-indigo-600 text-white font-bold shadow-sm hover:bg-indigo-700 hover:scale-105";
            dotHtml = '<span class="mt-0.5 h-1 w-1 rounded-full bg-indigo-200"></span>';
          } else if (holiday.type === "flex") {
            cls = "bg-amber-500 text-white font-bold shadow-sm hover:bg-amber-600 hover:scale-105";
            dotHtml = '<span class="mt-0.5 h-1 w-1 rounded-full bg-amber-100"></span>';
          } else {
            cls = "bg-rose-50 text-rose-600 font-semibold border border-rose-200 hover:bg-rose-100";
            dotHtml = '<span class="mt-0.5 h-1 w-1 rounded-full bg-rose-400"></span>';
          }
        }

        if (isToday) {
          cls += " ring-2 ring-emerald-500 ring-offset-1";
        }

        $grid.append(
          `<div class="flex h-11 cursor-default flex-col items-center justify-center rounded-xl text-xs transition-all duration-150 ${cls}" title="${titleAttr}">
            <span>${d}</span>
            ${dotHtml}
          </div>`
        );
      }

      $grid.removeClass("opacity-0");
    }, 80);
  }

  function renderHolidayList() {
    const $list = $("#holiday-list").empty();
    VOCTRUM_HOLIDAYS_2026.forEach((h) => {
      let badgeCls = "bg-indigo-50 text-indigo-700 border-indigo-200";
      let dotCls = "bg-indigo-600";
      if (h.type === "flex") {
        badgeCls = "bg-amber-50 text-amber-700 border-amber-200";
        dotCls = "bg-amber-500";
      } else if (h.type === "none") {
        badgeCls = "bg-rose-50 text-rose-600 border-rose-200";
        dotCls = "bg-rose-400";
      }

      const activeRing = h.month === calMonth ? "ring-2 ring-indigo-300 bg-indigo-50/40" : "hover:bg-slate-50";
      const $item = $(`
        <button type="button" data-month="${h.month}" class="holiday-list-item flex w-full items-center justify-between rounded-xl border border-slate-100 px-3 py-2.5 text-left transition ${activeRing}">
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="h-2.5 w-2.5 shrink-0 rounded-full ${dotCls}"></span>
            <div class="min-w-0">
              <p class="truncate text-xs font-semibold text-slate-800">${h.name}</p>
              <p class="text-[11px] text-slate-500">${h.displayDate}</p>
            </div>
          </div>
          <span class="ml-2 shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badgeCls}">${h.type === "public" ? "Public" : h.type === "flex" ? "Flex" : "No Holiday"}</span>
        </button>
      `);
      $list.append($item);
    });
  }

  function openHolidayModal() {
    renderCalendarGrid(calMonth);
    renderHolidayList();
    const $modal = $("#holiday-calendar-modal");
    const $panel = $("#holiday-calendar-panel");
    $modal.removeClass("hidden").addClass("flex");
    requestAnimationFrame(() => {
      $panel.removeClass("scale-95 opacity-0").addClass("scale-100 opacity-100");
    });
  }

  function closeHolidayModal() {
    const $modal = $("#holiday-calendar-modal");
    const $panel = $("#holiday-calendar-panel");
    $panel.removeClass("scale-100 opacity-100").addClass("scale-95 opacity-0");
    setTimeout(() => {
      $modal.addClass("hidden").removeClass("flex");
    }, 180);
  }

  $("#btn-full-calendar").on("click", openHolidayModal);
  $("#holiday-calendar-close").on("click", closeHolidayModal);
  $("#holiday-calendar-modal").on("click", function (e) {
    if (e.target === this) closeHolidayModal();
  });
  $(document).on("keydown.holidayModal", (e) => {
    if (e.key === "Escape" && !$("#holiday-calendar-modal").hasClass("hidden")) {
      closeHolidayModal();
    }
  });

  $("#cal-prev-month").on("click", () => {
    calMonth = (calMonth + 11) % 12;
    renderCalendarGrid(calMonth);
    renderHolidayList();
  });

  $("#cal-next-month").on("click", () => {
    calMonth = (calMonth + 1) % 12;
    renderCalendarGrid(calMonth);
    renderHolidayList();
  });

  $(document).on("click", ".holiday-list-item", function () {
    calMonth = parseInt($(this).data("month"), 10);
    renderCalendarGrid(calMonth);
    renderHolidayList();
  });

  updateUpcomingHolidayCard();

  updateClock();
  setInterval(updateClock, 1000);
  await loadDashboard();
});
