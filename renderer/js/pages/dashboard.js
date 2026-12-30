$(async function () {
  await window.Layout.init({ activePage: "dashboard", title: "Dashboard" });

  // --- Theme (Light / Dark) ---
  const THEME_KEY = "voctrum-theme";
  function applyTheme(mode) {
    const isDark = mode === "dark";
    document.documentElement.classList.toggle("dark", isDark);
    localStorage.setItem(THEME_KEY, isDark ? "dark" : "light");
  }
  const savedTheme = localStorage.getItem(THEME_KEY);
  if (savedTheme === "dark" || (!savedTheme && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches)) {
    applyTheme("dark");
  }
  $("#btn-theme-toggle").on("click", () => {
    const isDark = document.documentElement.classList.contains("dark");
    applyTheme(isDark ? "light" : "dark");
  });

  // --- Constants ---
  const SHIFT_TARGET_SECONDS = 8 * 3600; // 8-hour shift target
  const RING_CIRCUMFERENCE = 2 * Math.PI * 92; // r = 92 -> 578.05

  const TIME_SLOTS = [
    { label: "5:30 AM - 6:30 AM", startMin: 5 * 60 + 30, endMin: 6 * 60 + 30 },
    { label: "6:30 AM - 7:00 AM", startMin: 6 * 60 + 30, endMin: 7 * 60 },
    { label: "8:00 AM - 9:00 AM", startMin: 8 * 60, endMin: 9 * 60 },
    { label: "9:00 AM - 10:00 AM", startMin: 9 * 60, endMin: 10 * 60 },
    { label: "10:00 AM - 11:00 AM", startMin: 10 * 60, endMin: 11 * 60 },
    { label: "11:00 AM - 12:00 PM", startMin: 11 * 60, endMin: 12 * 60 },
    { label: "1:00 PM - 2:00 PM", startMin: 13 * 60, endMin: 14 * 60 }
  ];

  // --- State ---
  let sessionData = null;
  let baseWorkSeconds = 0;
  let lastFetchTs = Date.now();
  let breakStartedAt = null; // timestamp ms when active break began
  let pendingBreak = null;   // { kind: 'meal'|'bio', isEnding: boolean, liveMode?: boolean }
  let activeModalKind = null;

  // --- Helpers ---
  function pad2(n) {
    return String(Math.max(0, Math.floor(n))).padStart(2, "0");
  }

  function formatHMS(totalSec) {
    const s = Math.max(0, Math.floor(totalSec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return `${pad2(h)}:${pad2(m)}:${pad2(sec)}`;
  }

  function formatMS(totalSec) {
    const s = Math.max(0, Math.floor(totalSec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return h > 0 ? `${pad2(h)}:${pad2(m)}:${pad2(sec)}` : `${pad2(m)}:${pad2(sec)}`;
  }

  function parseHMSToSeconds(str) {
    if (!str || typeof str !== "string") return 0;
    const match = str.match(/(\d+):(\d+)(?::(\d+))?/);
    if (!match) return 0;
    const h = parseInt(match[1], 10) || 0;
    const m = parseInt(match[2], 10) || 0;
    const s = parseInt(match[3], 10) || 0;
    return h * 3600 + m * 60 + s;
  }

  function getActiveBreakType(data) {
    if (!data) return null;
    const bt = data.breakType;
    if (bt === "REGULAR" || bt === "breakOne" || bt === "breakTwo") return "meal";
    if (bt === "BIO" || bt === "bioBreak") return "bio";
    return null;
  }

  function detectBreakStartTimestamp(data, kind) {
    if (!data || !kind) return null;
    const candidates = [];
    if (kind === "meal") {
      if (data.breakTwo && !(data.breakTwo.end || data.breakTwo.out)) {
        candidates.push(data.breakTwo.start || data.breakTwo.in);
      }
      if (data.breakOne && !(data.breakOne.end || data.breakOne.out)) {
        candidates.push(data.breakOne.start || data.breakOne.in);
      }
    } else if (kind === "bio" && Array.isArray(data.bioBreaks)) {
      const open = [...data.bioBreaks].reverse().find((b) => !(b.end || b.out || b.bioOut));
      if (open) candidates.push(open.start || open.in || open.bioIn);
    }
    for (const raw of candidates) {
      if (!raw) continue;
      const d = new Date(raw);
      if (!isNaN(d.getTime())) return d.getTime();
    }
    return Date.now();
  }

  function getCurrentWorkSeconds() {
    if (!sessionData || sessionData.isNoSession) return 0;
    if (sessionData.logoutTime) return baseWorkSeconds;
    if (getActiveBreakType(sessionData)) return baseWorkSeconds; // pause while on break
    const delta = Math.max(0, (Date.now() - lastFetchTs) / 1000);
    return baseWorkSeconds + delta;
  }

  function updateRingAndTimers() {
    const now = new Date();
    const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const months = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December"
    ];
    const dayNum = now.getDate();
    const suffix =
      dayNum % 10 === 1 && dayNum !== 11 ? "st" :
      dayNum % 10 === 2 && dayNum !== 12 ? "nd" :
      dayNum % 10 === 3 && dayNum !== 13 ? "rd" : "th";

    $("#current-date-label").text(`${days[now.getDay()]}, ${dayNum}${suffix} ${months[now.getMonth()]}`);
    $("#live-clock").text(now.toTimeString().slice(0, 8));

    // Update hero timer & circular progress ring
    const workSec = getCurrentWorkSeconds();
    const formatted = formatHMS(workSec);
    $("#hero-timer").text(formatted);
    $("#metric-hours").text(formatted);

    const pct = Math.min(1, workSec / SHIFT_TARGET_SECONDS);
    const offset = RING_CIRCUMFERENCE * (1 - pct);
    $("#shift-ring-progress").css("stroke-dashoffset", offset);

    // Update active break timers
    const activeBreak = getActiveBreakType(sessionData);
    if (activeBreak && breakStartedAt) {
      const elapsedSec = Math.max(0, (Date.now() - breakStartedAt) / 1000);
      const elapsedText = formatMS(elapsedSec);
      if (activeBreak === "meal") {
        $("#meal-break-timer").text(elapsedText);
      } else {
        $("#bio-break-timer").text(elapsedText);
      }
      if (activeModalKind === activeBreak && !$("#break-modal").hasClass("hidden")) {
        $("#break-modal-elapsed").text(elapsedText);
      }
    }

    // Also tick Timeclock & Break Logs modal live total if open
    if (!$("#logs-modal").hasClass("hidden")) {
      const miniCirc = 2 * Math.PI * 30;
      const miniOffset = miniCirc * (1 - pct);
      $("#logs-hero-total").text(formatted);
      $("#logs-mini-ring").css("stroke-dashoffset", miniOffset);
      $(".ongoing-break-live").each(function () {
        const startMs = parseInt($(this).data("start-ms"), 10);
        if (!isNaN(startMs)) {
          $(this).text(formatDuration(Math.max(0, (Date.now() - startMs) / 1000)));
        }
      });
    }
  }

  // --- Shared formatting / palette helpers for Upgraded Modals ---
  let allBirthdaysCache = [];
  const wishedBirthdays = new Set();
  let logsViewMode = "list";
  const collapsedSections = { meal: false, bio: false };

  function escapeHtml(str) {
    return $("<div>").text(str ?? "").html();
  }

  function formatDuration(totalSec) {
    const s = Math.max(0, Math.floor(totalSec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    if (h > 0) return `${h}h ${m}m ${sec}s`;
    if (m > 0) return `${m}m ${sec}s`;
    return `${sec}s`;
  }

  function parseTimeToMsToday(val) {
    if (!val) return null;
    const d = new Date(val);
    if (!isNaN(d.getTime())) return d.getTime();
    const m = String(val).match(/(\d{1,2}):(\d{2})(?::(\d{2}))?/);
    if (!m) return null;
    const now = new Date();
    now.setHours(parseInt(m[1], 10), parseInt(m[2], 10), parseInt(m[3] || "0", 10), 0);
    return now.getTime();
  }

  const AVATAR_GRADIENTS = [
    "from-indigo-500 to-violet-600",
    "from-rose-500 to-pink-600",
    "from-emerald-500 to-teal-600",
    "from-amber-500 to-orange-500",
    "from-sky-500 to-blue-600",
    "from-fuchsia-500 to-purple-600",
    "from-teal-500 to-cyan-600"
  ];

  function getAvatarGradient(name) {
    let hash = 0;
    for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
    return AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length];
  }

  function getDeptBadgeClasses(dept) {
    const d = String(dept || "").toUpperCase();
    if (d.includes("ADMIN")) {
      return "bg-rose-500/12 text-rose-700 ring-rose-500/20 dark:bg-rose-400/15 dark:text-rose-300";
    }
    if (d.includes("IT") || d.includes("TECH") || d.includes("ENG")) {
      return "bg-indigo-500/12 text-indigo-700 ring-indigo-500/20 dark:bg-indigo-400/15 dark:text-indigo-300";
    }
    if (d.includes("ACADEM")) {
      return "bg-emerald-500/12 text-emerald-700 ring-emerald-500/20 dark:bg-emerald-400/15 dark:text-emerald-300";
    }
    if (d.includes("HR") || d.includes("PEOPLE")) {
      return "bg-amber-500/12 text-amber-700 ring-amber-500/20 dark:bg-amber-400/15 dark:text-amber-300";
    }
    return "bg-slate-500/10 text-slate-600 ring-slate-500/20 dark:bg-slate-400/15 dark:text-slate-300";
  }

  function parseBirthdayDayOffset(rawDate, idx) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (rawDate) {
      const parsed = new Date(rawDate);
      if (!isNaN(parsed.getTime())) {
        const candidate = new Date(today.getFullYear(), parsed.getMonth(), parsed.getDate());
        const diff = Math.round((candidate - today) / 86400000);
        return {
          diff,
          label: candidate.toLocaleDateString("en-GB", { day: "numeric", month: "short" })
        };
      }
      const m = String(rawDate).match(/(\d{1,2})\s*([A-Za-z]{3,})/);
      if (m) {
        const candidate = new Date(`${m[2]} ${m[1]}, ${today.getFullYear()}`);
        if (!isNaN(candidate.getTime())) {
          const diff = Math.round((candidate - today) / 86400000);
          return {
            diff,
            label: `${m[1]} ${m[2].slice(0, 3)}`
          };
        }
      }
    }
    // Graceful display fallback when API omits day
    const fallbackOffsets = [0, 2, 3, 5, 8, 11, 12];
    const diff = idx < fallbackOffsets.length ? fallbackOffsets[idx] : 10 + idx;
    const d = new Date(today.getTime() + diff * 86400000);
    return {
      diff,
      label: d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })
    };
  }

  const SAMPLE_BIRTHDAYS = [
    { fName: "MOHSIN AHMED", lName: "Mir", department: "ADMIN", dob: "19 Dec" },
    { fName: "Arsalan", lName: "Majeed", department: "IT", dob: "21 Dec" },
    { fName: "Ubaid", lName: "Ali", department: "ACADEMICS", dob: "22 Dec" },
    { fName: "Mudasir Sadiq", lName: "Khan", department: "IT", dob: "24 Dec" },
    { fName: "Uzair", lName: "Bashir", department: "IT", dob: "27 Dec" },
    { fName: "Sana", lName: "Farooq", department: "HR", dob: "29 Dec" },
    { fName: "Danish", lName: "Lone", department: "ACADEMICS", dob: "31 Dec" }
  ];

  function renderBirthdaysList(filterQuery = "") {
    const $list = $("#birthdays-list").empty();
    const q = filterQuery.trim().toLowerCase();

    const enriched = allBirthdaysCache
      .map((b, idx) => {
        const name = [b.fName, b.lName].filter(Boolean).join(" ") || b.name || "Employee";
        const dept = b.department || b.dept || "Team";
        const dateInfo = parseBirthdayDayOffset(b.dob || b.date, idx);
        return { raw: b, name, dept, diff: dateInfo.diff, dateLabel: dateInfo.label, key: `${name}-${dept}` };
      })
      .filter((item) => !q || item.name.toLowerCase().includes(q) || item.dept.toLowerCase().includes(q))
      .sort((a, b) => a.diff - b.diff);

    $("#bday-modal-count-badge").text(`${allBirthdaysCache.length} ${allBirthdaysCache.length === 1 ? "birthday" : "birthdays"}`);

    if (enriched.length === 0) {
      $list.append(`
        <div class="flex flex-col items-center justify-center py-10 text-center">
          <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-400 dark:bg-rose-500/15">
            <svg class="h-6 w-6" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
              <circle cx="11" cy="11" r="7" />
              <path stroke-linecap="round" d="M20 20l-3.5-3.5" />
            </svg>
          </div>
          <p class="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-200">No matching birthdays</p>
          <p class="mt-0.5 text-xs text-slate-400">Try a different name or department.</p>
        </div>
      `);
      return;
    }

    const groups = [
      { label: "Today", items: enriched.filter((i) => i.diff === 0) },
      { label: "This week", items: enriched.filter((i) => i.diff > 0 && i.diff <= 7) },
      { label: "Later this month", items: enriched.filter((i) => i.diff > 7 || i.diff < 0) }
    ].filter((g) => g.items.length > 0);

    let animIdx = 0;
    groups.forEach((group) => {
      $list.append(`
        <div class="modal-stagger-item px-1 pb-1.5 pt-2 text-[11px] font-bold text-slate-400 dark:text-slate-500" style="animation-delay:${animIdx * 35}ms;">
          ${group.label}
        </div>
      `);
      animIdx++;

      group.items.forEach((item) => {
        const isToday = item.diff === 0;
        const isTomorrow = item.diff === 1;
        const isSent = wishedBirthdays.has(item.key);
        const initials = item.name
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((p) => p[0].toUpperCase())
          .join("") || "B";

        const avatarGrad = isToday ? "from-rose-500 via-pink-500 to-fuchsia-600 avatar-today-glow" : getAvatarGradient(item.name);
        const rowBg = isToday
          ? "bg-gradient-to-r from-rose-50/90 via-pink-50/50 to-transparent ring-1 ring-inset ring-rose-200/70 dark:from-rose-500/15 dark:via-pink-500/5 dark:to-transparent dark:ring-rose-500/25"
          : "hover:bg-slate-50/90 dark:hover:bg-slate-800/55";

        const countdownText = isToday
          ? "🎉 Today"
          : isTomorrow
          ? "Tomorrow"
          : item.diff > 1
          ? `in ${item.diff} days`
          : "This month";

        const countdownCls = isToday
          ? "bg-rose-500 text-white shadow-sm shadow-rose-500/30"
          : isTomorrow
          ? "bg-amber-500/15 text-amber-700 ring-1 ring-inset ring-amber-500/25 dark:bg-amber-400/15 dark:text-amber-300"
          : "bg-indigo-500/10 text-indigo-700 ring-1 ring-inset ring-indigo-500/20 dark:bg-indigo-400/15 dark:text-indigo-300";

        const wishBtnCls = isSent
          ? "opacity-100 bg-emerald-500/15 text-emerald-700 ring-1 ring-inset ring-emerald-500/25 dark:text-emerald-300"
          : "opacity-0 group-hover:opacity-100 focus:opacity-100 bg-rose-50 text-rose-600 ring-1 ring-inset ring-rose-200/80 hover:bg-rose-500 hover:text-white dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/30";

        $list.append(`
          <div class="bday-row modal-stagger-item group flex items-center justify-between gap-3 rounded-2xl px-3 py-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:shadow-slate-900/5 ${rowBg}" style="animation-delay:${animIdx * 40}ms;">
            <div class="flex min-w-0 items-center gap-3">
              <div class="bday-avatar flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${avatarGrad} text-xs font-bold text-white shadow-sm">
                ${escapeHtml(initials)}
              </div>
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-1.5">
                  <p class="truncate text-sm font-bold text-slate-900 dark:text-white">${escapeHtml(item.name)}</p>
                </div>
                <div class="mt-0.5 flex items-center gap-2">
                  <span class="inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold ring-1 ring-inset ${getDeptBadgeClasses(item.dept)}">${escapeHtml(item.dept)}</span>
                  <button type="button" data-wish-key="${escapeHtml(item.key)}" class="btn-send-wish inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold transition-all duration-200 active:scale-95 ${wishBtnCls}">
                    ${isSent ? "Sent &#10003;" : "&#9829; Send Wishes"}
                  </button>
                </div>
              </div>
            </div>

            <div class="flex shrink-0 flex-col items-end gap-1">
              <span class="rounded-full border border-slate-200/80 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">${escapeHtml(item.dateLabel)}</span>
              <span class="rounded-full px-2 py-0.5 text-[10px] font-bold ${countdownCls}">${countdownText}</span>
            </div>
          </div>
        `);
        animIdx++;
      });
    });
  }

  function renderBirthdays(birthdays = []) {
    allBirthdaysCache = birthdays.length > 0 ? birthdays : SAMPLE_BIRTHDAYS;
    $("#birthday-count").text(allBirthdaysCache.length);

    if (allBirthdaysCache.length > 0) {
      const first = allBirthdaysCache[0];
      const fullName = [first.fName, first.lName].filter(Boolean).join(" ") || first.name || "—";
      $("#birthday-name").text(fullName);
      $("#birthday-date").text(first.dob || first.date || "This month");
      $("#birthday-dept").text(first.department || first.dept || "Team");
    }

    renderBirthdaysList($("#bday-search-input").val() || "");
  }

  function getCurrentSlotIndex() {
    const now = new Date();
    const mins = now.getHours() * 60 + now.getMinutes();
    return TIME_SLOTS.findIndex((s) => mins >= s.startMin && mins < s.endMin);
  }

  function renderTimeSheet(tasks = []) {
    const filledCount = Math.min(tasks.filter((t) => t && t.trim() !== "").length, TIME_SLOTS.length);
    const pct = Math.round((filledCount / TIME_SLOTS.length) * 100);
    $("#slots-filled-badge").text(`${filledCount}/${TIME_SLOTS.length} Slots Filled`);
    $("#slots-progress-bar").css("width", `${pct}%`);

    const currentSlotIdx = getCurrentSlotIndex();
    const $tbody = $("#timesheet-body").empty();

    TIME_SLOTS.forEach((slot, idx) => {
      const taskText = tasks[idx] || "";
      const isFilled = taskText.trim().length > 0;
      const isNow = idx === currentSlotIdx;

      const rowHighlight = isNow
        ? "bg-indigo-50/55 hover:bg-indigo-50/80 dark:bg-indigo-500/[0.08] dark:hover:bg-indigo-500/[0.12]"
        : "hover:bg-slate-50/80 dark:hover:bg-slate-800/45";

      const nowChip = isNow
        ? `<span class="ml-2 inline-flex items-center gap-1 rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm shadow-indigo-500/35">
             <span class="relative flex h-1.5 w-1.5">
               <span class="status-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-80"></span>
               <span class="relative inline-flex h-1.5 w-1.5 rounded-full bg-white"></span>
             </span>
             Now
           </span>`
        : "";

      const statusBadge = isFilled
        ? `<span class="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-500/20 dark:bg-emerald-400/15 dark:text-emerald-300">
             <span class="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
             Filled
           </span>`
        : `<span class="inline-flex items-center gap-1.5 rounded-full bg-amber-500/12 px-2.5 py-1 text-[11px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-500/20 dark:bg-amber-400/15 dark:text-amber-300">
             <span class="h-1.5 w-1.5 rounded-full bg-amber-500"></span>
             Not Filled
           </span>`;

      const workHtml = isFilled
        ? `<span class="font-medium text-slate-800 dark:text-slate-100 task-text"></span>`
        : `<span class="inline-flex items-center gap-1.5 text-xs text-slate-400 dark:text-slate-500">
             <svg class="h-3.5 w-3.5 opacity-70" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
               <path stroke-linecap="round" stroke-linejoin="round" d="M12 6v6l4 2m6-2a10 10 0 11-20 0 10 10 0 0120 0z" />
             </svg>
             Ready for your update
           </span>`;

      const actionBtn = isFilled
        ? `<button type="button" class="btn-task-action task-pill-btn inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 shadow-sm hover:border-indigo-300 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-indigo-500/50 dark:hover:text-indigo-300" data-index="${idx}" data-mode="edit">
             <svg class="h-3 w-3" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M15.232 5.232l3.536 3.536M9 13l6-6 3 3-6 6H9v-3z" /></svg>
             Edit
           </button>`
        : `<button type="button" class="btn-task-action task-pill-btn inline-flex items-center gap-1 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200/80 hover:bg-indigo-600 hover:text-white hover:ring-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-400/30 dark:hover:bg-indigo-500 dark:hover:text-white" data-index="${idx}" data-mode="add">
             + Add Task
           </button>`;

      const $row = $(`
        <tr class="timesheet-row transition-colors duration-150 ${rowHighlight}" style="animation-delay: ${idx * 45}ms;">
          <td class="tabular-nums px-6 py-4 text-xs font-semibold text-slate-400 dark:text-slate-500">${idx + 1}</td>
          <td class="whitespace-nowrap px-4 py-4">
            <span class="tabular-nums text-xs font-semibold text-slate-800 dark:text-slate-100">${slot.label}</span>
            ${nowChip}
          </td>
          <td class="whitespace-nowrap px-4 py-4">${statusBadge}</td>
          <td class="px-4 py-4 text-xs work-cell">${workHtml}</td>
          <td class="whitespace-nowrap px-6 py-4 text-right">${actionBtn}</td>
        </tr>
      `);

      if (isFilled) {
        $row.find(".task-text").text(taskText);
      }
      $tbody.append($row);
    });
  }

  function applyRingState(state) {
    // state: 'working' | 'meal' | 'bio' | 'idle'
    const $svg = $("#shift-ring-svg");
    const $arc = $("#shift-ring-progress");
    const $pill = $("#shift-status-pill");
    const $ping = $("#shift-status-ping");
    const $dot = $("#shift-status-dot");
    const $tint = $("#hero-ambient-tint");

    $svg.removeClass("ring-glow-working ring-glow-meal ring-glow-bio ring-glow-idle");

    if (state === "meal") {
      $svg.addClass("ring-glow-meal");
      $arc.attr("stroke", "url(#ring-grad-meal)");
      $pill.attr("class", "mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-amber-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-500/25 dark:bg-amber-400/15 dark:text-amber-300");
      $ping.attr("class", "status-ping absolute inline-flex h-full w-full rounded-full bg-amber-400");
      $dot.attr("class", "relative inline-flex h-2 w-2 rounded-full bg-amber-500");
      $tint.attr("class", "pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-amber-500/[0.08] to-transparent dark:from-amber-400/[0.08]");
    } else if (state === "bio") {
      $svg.addClass("ring-glow-bio");
      $arc.attr("stroke", "url(#ring-grad-bio)");
      $pill.attr("class", "mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-teal-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-teal-700 ring-1 ring-inset ring-teal-500/25 dark:bg-teal-400/15 dark:text-teal-300");
      $ping.attr("class", "status-ping absolute inline-flex h-full w-full rounded-full bg-teal-400");
      $dot.attr("class", "relative inline-flex h-2 w-2 rounded-full bg-teal-500");
      $tint.attr("class", "pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-teal-500/[0.08] to-transparent dark:from-teal-400/[0.08]");
    } else if (state === "working") {
      $svg.addClass("ring-glow-working");
      $arc.attr("stroke", "url(#ring-grad-working)");
      $pill.attr("class", "mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-500/20 dark:bg-emerald-400/15 dark:text-emerald-300");
      $ping.attr("class", "status-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400");
      $dot.attr("class", "relative inline-flex h-2 w-2 rounded-full bg-emerald-500");
      $tint.attr("class", "pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-emerald-500/[0.07] to-transparent dark:from-emerald-400/[0.07]");
    } else {
      $svg.addClass("ring-glow-idle");
      $arc.attr("stroke", "url(#ring-grad-idle)");
      $pill.attr("class", "mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-slate-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-inset ring-slate-500/20 dark:bg-slate-400/15 dark:text-slate-300");
      $ping.attr("class", "hidden");
      $dot.attr("class", "relative inline-flex h-2 w-2 rounded-full bg-slate-400");
      $tint.attr("class", "pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-slate-500/[0.05] to-transparent");
    }
  }

  function renderSession(data) {
    sessionData = data;
    baseWorkSeconds = parseHMSToSeconds(data.totalTime);
    lastFetchTs = Date.now();

    const isNoSession = !!data.isNoSession;
    const isLoggedOut = !!data.logoutTime;
    const isActive = !isNoSession && !isLoggedOut;
    const activeBreak = getActiveBreakType(data);

    breakStartedAt = activeBreak ? detectBreakStartTimestamp(data, activeBreak) : null;

    // Hide inline punch confirm bar on fresh render
    $("#punch-confirm-bar").addClass("hidden").removeClass("flex");

    // Metrics
    $("#metric-checkin").text(data.logTime || "--:--:--");
    $("#ring-checkin").text(data.logTime || "--:--:--");

    const checkoutText = data.logoutTime || (isActive ? "Active" : "--:--:--");
    $("#metric-checkout").text(checkoutText);
    $("#ring-checkout")
      .text(checkoutText)
      .toggleClass("text-emerald-600 dark:text-emerald-400", isActive)
      .toggleClass("text-slate-600 dark:text-slate-300", !isActive);

    // Attendance hero & CTA
    const $punchBtn = $("#btn-punch");
    const $punchLabel = $("#btn-punch-label");

    if (isNoSession) {
      applyRingState("idle");
      $("#shift-status-badge").text("Not Started");
      $("#attendance-subtext").text("Ready to punch in");
      $punchLabel.text("Punch In");
      $punchBtn
        .prop("disabled", false)
        .attr("class", "btn-break-apply mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-500/25 disabled:cursor-not-allowed disabled:opacity-50");
    } else if (isLoggedOut) {
      applyRingState("idle");
      $("#shift-status-badge").text("Punched Out");
      $("#attendance-subtext").text(`Ended at ${data.logoutTime}`);
      $punchLabel.text("Punched Out");
      $punchBtn
        .prop("disabled", true)
        .attr("class", "mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-200 px-5 py-3 text-sm font-bold text-slate-500 cursor-not-allowed dark:bg-slate-800 dark:text-slate-500");
    } else if (activeBreak === "meal") {
      applyRingState("meal");
      $("#shift-status-badge").text("On Break");
      $("#attendance-subtext").text("Meal Break");
      $punchLabel.text("Punch Out");
      $punchBtn
        .prop("disabled", false)
        .attr("class", "btn-break-apply mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-pink-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-rose-500/25 disabled:cursor-not-allowed disabled:opacity-50");
    } else if (activeBreak === "bio") {
      applyRingState("bio");
      $("#shift-status-badge").text("On Break");
      $("#attendance-subtext").text("Bio Break");
      $punchLabel.text("Punch Out");
      $punchBtn
        .prop("disabled", false)
        .attr("class", "btn-break-apply mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-pink-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-rose-500/25 disabled:cursor-not-allowed disabled:opacity-50");
    } else {
      applyRingState("working");
      $("#shift-status-badge").text("Shift Active");
      $("#attendance-subtext").text("Working");
      $punchLabel.text("Punch Out");
      $punchBtn
        .prop("disabled", false)
        .attr("class", "btn-break-apply mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-pink-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-rose-500/25 disabled:cursor-not-allowed disabled:opacity-50");
    }

    // Break tiles
    const onMeal = activeBreak === "meal";
    const onBio = activeBreak === "bio";

    const $mealTile = $("#btn-meal-break");
    $mealTile.toggleClass("break-tile-active-amber border-amber-400 dark:border-amber-400", onMeal);
    $("#meal-break-status")
      .text(onMeal ? "On Break" : "Ready")
      .attr("class", onMeal
        ? "rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm"
        : "rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-400");
    $("#meal-break-label").text(onMeal ? "End Meal" : "Meal Break");
    if (!onMeal) $("#meal-break-timer").text(isActive ? "Tap to start" : "Unavailable");

    const $bioTile = $("#btn-bio-break");
    $bioTile.toggleClass("break-tile-active-teal border-teal-400 dark:border-teal-400", onBio);
    $("#bio-break-status")
      .text(onBio ? "On Break" : "Ready")
      .attr("class", onBio
        ? "rounded-full bg-teal-500 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm"
        : "rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-400");
    $("#bio-break-label").text(onBio ? "End Bio" : "Bio Break");
    if (!onBio) $("#bio-break-timer").text(isActive ? "Tap to start" : "Unavailable");

    $mealTile.prop("disabled", !isActive || onBio);
    $bioTile.prop("disabled", !isActive || onMeal);
    $("#btn-resume-session").prop("disabled", !isLoggedOut);

    renderTimeSheet(data.tasks || []);
    renderBirthdays(data.birthdays || []);
    updateRingAndTimers();
  }

  // --- Trigger B: Client Heartbeat (30s +/- 10% jitter while eligible) ---
  let heartbeatTimer = null;
  let trackerSessionId = localStorage.getItem("hrm_tracker_session_id");
  if (!trackerSessionId) {
    trackerSessionId = `sess-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem("hrm_tracker_session_id", trackerSessionId);
  }

  function stopHeartbeat() {
    if (heartbeatTimer) {
      clearTimeout(heartbeatTimer);
      heartbeatTimer = null;
    }
  }

  async function sendHeartbeat() {
    try {
      await window.Api.post(
        "/Activity-Heartbeat",
        { sessionId: trackerSessionId },
        { suppressErrorToast: true, skipAuthRedirect: true }
      );
    } catch {
      // Never block UI on heartbeat failure
    }
  }

  function scheduleHeartbeat() {
    stopHeartbeat();
    const jitter = 0.9 + Math.random() * 0.2; // +/- 10%
    const delayMs = Math.round(30000 * jitter);
    heartbeatTimer = setTimeout(async () => {
      await sendHeartbeat();
      if (heartbeatTimer !== null) scheduleHeartbeat();
    }, delayMs);
  }

  function syncHeartbeatForState(eligState) {
    const isEligible =
      eligState.isLoggedIn &&
      eligState.hasCheckedIn &&
      !eligState.hasCheckedOut &&
      !eligState.onBioBreak &&
      !eligState.onBreakOne &&
      !eligState.onBreakTwo &&
      !eligState.inMeeting;

    if (isEligible) {
      sendHeartbeat();
      if (!heartbeatTimer) scheduleHeartbeat();
    } else {
      stopHeartbeat();
    }
  }

  window.addEventListener("online", () => {
    if (heartbeatTimer) sendHeartbeat();
  });

  window.addEventListener("beforeunload", () => {
    stopHeartbeat();
    try {
      const apiBase = window.Api?.BASE_URL || "https://api.voctrum.com/api";
      navigator.sendBeacon?.(
        `${apiBase}/Activity-AppClosing`,
        new Blob([JSON.stringify({ sessionId: trackerSessionId })], { type: "application/json" })
      );
    } catch {
      // Ignore on unload
    }
  });

  async function loadDashboard() {
    try {
      const data = await window.Api.get("/Session-Show");
      renderSession(data);
      const bt = data?.breakType;
      const eligState = {
        isLoggedIn: true,
        hasCheckedIn: !data?.isNoSession,
        hasCheckedOut: !!data?.logoutTime,
        onBioBreak: bt === "BIO" || bt === "bioBreak",
        onBreakOne: bt === "REGULAR" || bt === "breakOne" || bt === "breakTwo",
        onBreakTwo: false,
        inMeeting: !!(data?.inMeeting || data?.call)
      };
      window.electronAPI?.updateTrackingState?.(eligState);
      syncHeartbeatForState(eligState);
    } catch (err) {
      window.UI.toast(err.message || "Failed to load dashboard.", "error");
    }
  }

  // --- Punch In / Out (with inline confirmation state) ---
  $("#btn-punch").on("click", async function () {
    if (!sessionData) return;
    if (sessionData.isNoSession) {
      await window.Api.post("/Session-Start", {}, { showLoader: true, loaderText: "Punching in..." });
      window.UI.toast("Punched in!", "success");
      await loadDashboard();
    } else if (!sessionData.logoutTime) {
      $("#punch-confirm-bar").removeClass("hidden").addClass("flex");
    }
  });

  $("#punch-confirm-no").on("click", () => {
    $("#punch-confirm-bar").addClass("hidden").removeClass("flex");
  });

  $("#punch-confirm-yes").on("click", async () => {
    $("#punch-confirm-bar").addClass("hidden").removeClass("flex");
    await window.Api.post("/Session-Out", {}, { showLoader: true, loaderText: "Punching out..." });
    window.UI.toast("Punched out!", "success");
    await loadDashboard();
  });

  // --- Animated Break Modal (Meal & Bio) ---
  const MEAL_SVG = `
    <div class="animate-float relative flex h-24 w-24 items-center justify-center">
      <svg class="h-24 w-24" viewBox="0 0 96 96" fill="none" xmlns="http://www.w3.org/2000/svg">
        <!-- Sparkles -->
        <path class="animate-sparkle-1" d="M20 26L22 21L24 26L29 28L24 30L22 35L20 30L15 28L20 26Z" fill="#FBBF24" />
        <path class="animate-sparkle-2" d="M74 22L75.5 18L77 22L81 23.5L77 25L75.5 29L74 25L70 23.5L74 22Z" fill="#F59E0B" />
        <circle class="animate-sparkle-3" cx="72" cy="54" r="2.5" fill="#FDE68A" />
        <!-- Rising Steam -->
        <path class="animate-steam-1" d="M36 30C33 22 39 18 36 10" stroke="#D97706" stroke-width="2.8" stroke-linecap="round" />
        <path class="animate-steam-2" d="M47 28C44 20 50 16 47 8" stroke="#F59E0B" stroke-width="2.8" stroke-linecap="round" />
        <path class="animate-steam-3" d="M58 30C55 22 61 18 58 10" stroke="#D97706" stroke-width="2.8" stroke-linecap="round" />
        <!-- Cup -->
        <rect x="24" y="38" width="44" height="36" rx="10" fill="url(#cupGrad)" />
        <rect x="24" y="38" width="44" height="10" rx="5" fill="#FDE68A" opacity="0.65" />
        <path d="M68 46C79 46 79 64 68 64" stroke="#D97706" stroke-width="4.5" stroke-linecap="round" fill="none" />
        <!-- Saucer -->
        <rect x="16" y="76" width="60" height="6" rx="3" fill="#B45309" opacity="0.28" />
        <defs>
          <linearGradient id="cupGrad" x1="24" y1="38" x2="68" y2="74" gradientUnits="userSpaceOnUse">
            <stop stop-color="#FBBF24" />
            <stop offset="1" stop-color="#D97706" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  `;

  const BIO_SVG = `
    <div class="relative flex h-24 w-24 items-center justify-center">
      <span class="animate-pulse-ring absolute inset-0 rounded-full bg-teal-400/35"></span>
      <span class="animate-pulse-ring absolute inset-2.5 rounded-full bg-teal-400/25" style="animation-delay: 0.6s;"></span>
      <div class="animate-breath relative flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-teal-400 to-emerald-600 text-white shadow-xl shadow-teal-500/30">
        <svg class="h-8 w-8" viewBox="0 0 24 24" fill="none">
          <path d="M12 2.7C12 2.7 6 9.3 6 14a6 6 0 1012 0c0-4.7-6-11.3-6-11.3z" fill="rgba(255,255,255,0.28)" stroke="white" stroke-width="1.9" stroke-linejoin="round" />
          <path d="M9.5 14.5a2.5 2.5 0 002.5 2.5" stroke="white" stroke-width="1.8" stroke-linecap="round" />
        </svg>
      </div>
    </div>
  `;

  function openBreakModal(kind, isEnding) {
    activeModalKind = kind;
    pendingBreak = { kind, isEnding };
    const isMeal = kind === "meal";

    $("#break-modal-header")
      .attr(
        "class",
        isMeal
          ? "relative flex flex-col items-center justify-center px-6 pb-6 pt-9 bg-gradient-to-b from-amber-100/90 via-amber-50/70 to-white dark:from-amber-500/20 dark:via-amber-500/10 dark:to-slate-900"
          : "relative flex flex-col items-center justify-center px-6 pb-6 pt-9 bg-gradient-to-b from-teal-100/90 via-emerald-50/70 to-white dark:from-teal-500/20 dark:via-emerald-500/10 dark:to-slate-900"
      );

    $("#break-modal-anim").html(isMeal ? MEAL_SVG : BIO_SVG);

    const title = isMeal
      ? (isEnding ? "Meal Break Active" : "Start Meal Break")
      : (isEnding ? "Bio Break Active" : "Start Bio Break");
    const desc = isMeal
      ? (isEnding ? "Enjoy your meal — tap End Break when you're ready to jump back in." : "Enjoy your meal, your timer starts once applied.")
      : (isEnding ? "Take your time — tap End Break whenever you're refreshed." : "Step away, breathe, and recharge for a few minutes.");

    $("#break-modal-title").text(title);
    $("#break-modal-desc").text(desc);

    const $timerWrap = $("#break-live-timer-wrap");
    const $liveRing = $("#break-live-ring");
    const $elapsed = $("#break-modal-elapsed");

    if (isEnding) {
      $timerWrap.removeClass("hidden").addClass("flex");
      $liveRing.attr(
        "class",
        isMeal
          ? "animate-breath flex h-24 w-24 items-center justify-center rounded-full border-4 border-amber-400/70 bg-white/80 shadow-inner dark:bg-slate-900/70"
          : "animate-breath flex h-24 w-24 items-center justify-center rounded-full border-4 border-teal-400/70 bg-white/80 shadow-inner dark:bg-slate-900/70"
      );
      $elapsed.attr(
        "class",
        isMeal
          ? "tabular-nums text-lg font-extrabold text-amber-700 dark:text-amber-300"
          : "tabular-nums text-lg font-extrabold text-teal-700 dark:text-teal-300"
      );
      const sec = breakStartedAt ? Math.max(0, (Date.now() - breakStartedAt) / 1000) : 0;
      $elapsed.text(formatMS(sec));
    } else {
      $timerWrap.addClass("hidden").removeClass("flex");
    }

    const btnText = isEnding ? "End Break" : "Apply Break";
    const btnCls = isMeal
      ? "btn-break-apply flex-1 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-amber-500/25"
      : "btn-break-apply flex-1 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-teal-500/25";

    $("#break-modal-cancel").text(isEnding ? "Keep Going" : "Cancel");
    $("#break-modal-apply").text(btnText).attr("class", btnCls).prop("disabled", false);

    const $modal = $("#break-modal");
    const $panel = $("#break-modal-panel");
    $modal.removeClass("hidden").addClass("flex");
    requestAnimationFrame(() => $panel.addClass("is-open"));
  }

  function closeBreakModal() {
    const $modal = $("#break-modal");
    const $panel = $("#break-modal-panel");
    $panel.removeClass("is-open");
    setTimeout(() => {
      $modal.addClass("hidden").removeClass("flex");
      pendingBreak = null;
      activeModalKind = null;
    }, 220);
  }

  $("#break-modal-cancel").on("click", closeBreakModal);
  $("#break-modal").on("click", function (e) {
    if (e.target === this) closeBreakModal();
  });
  $(document).on("keydown.breakModal", (e) => {
    if (e.key === "Escape" && !$("#break-modal").hasClass("hidden")) closeBreakModal();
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
      if (kind === "bio" && !isEnding && window.electronAPI?.showNotification) {
        window.electronAPI.showNotification(
          "Voctrum — Bio Break Started",
          "Your bio break is now active. Remember to end it when you return."
        );
      }
      await loadDashboard();
      if (!isEnding) {
        // Transition seamlessly into active live timer view inside the modal!
        openBreakModal(kind, true);
      } else {
        closeBreakModal();
      }
    } catch (err) {
      $(this).prop("disabled", false);
      if (err?.message && /already/i.test(err.message)) {
        closeBreakModal();
        await loadDashboard();
      }
    }
  });

  $("#btn-meal-break").on("click", function () {
    if (!sessionData) return;
    openBreakModal("meal", getActiveBreakType(sessionData) === "meal");
  });

  $("#btn-bio-break").on("click", function () {
    if (!sessionData) return;
    openBreakModal("bio", getActiveBreakType(sessionData) === "bio");
  });

  // --- Resume Session ---
  $("#btn-resume-session").on("click", async function () {
    await window.Api.post("/Session-CheckBackIn", {}, { showLoader: true, loaderText: "Resuming session..." });
    window.UI.toast("Session resumed!", "success");
    await loadDashboard();
  });

  // --- Slide-in Task Drawer ---
  function openTaskDrawer(idx, mode) {
    const slot = TIME_SLOTS[idx];
    const existing = (sessionData?.tasks || [])[idx] || "";
    $("#task-slot-index").val(idx);
    $("#task-mode").val(mode);
    $("#task-modal-title").text(mode === "edit" ? "Edit Work Log" : "Add Task");
    $("#task-modal-slot").text(slot ? slot.label : "");
    $("#task-input").val(existing);
    $("#task-save").prop("disabled", false).text(mode === "edit" ? "Update Task" : "Save Task");

    const $backdrop = $("#task-drawer-backdrop");
    const $panel = $("#task-drawer-panel");
    $backdrop.removeClass("hidden");
    requestAnimationFrame(() => {
      $panel.addClass("is-open");
      setTimeout(() => $("#task-input").focus(), 180);
    });
  }

  function closeTaskDrawer() {
    const $backdrop = $("#task-drawer-backdrop");
    const $panel = $("#task-drawer-panel");
    $panel.removeClass("is-open");
    setTimeout(() => $backdrop.addClass("hidden"), 260);
  }

  $(document).on("click", ".btn-task-action", function () {
    const idx = parseInt($(this).data("index"), 10);
    const mode = $(this).data("mode");
    openTaskDrawer(idx, mode);
  });

  $("#task-drawer-close, #task-cancel").on("click", closeTaskDrawer);
  $("#task-drawer-backdrop").on("click", function (e) {
    if (e.target === this) closeTaskDrawer();
  });
  $(document).on("keydown.taskDrawer", (e) => {
    if (e.key === "Escape" && !$("#task-drawer-backdrop").hasClass("hidden")) closeTaskDrawer();
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !$("#task-drawer-backdrop").hasClass("hidden")) {
      $("#task-form").trigger("submit");
    }
  });

  $("#task-form").on("submit", async function (e) {
    e.preventDefault();
    const idx = parseInt($("#task-slot-index").val(), 10);
    const mode = $("#task-mode").val();
    const task = $("#task-input").val().trim();
    if (!task) {
      $("#task-input").focus();
      return;
    }

    $("#task-save").prop("disabled", true);
    try {
      if (mode === "edit") {
        await window.Api.post("/Session-EditDailySheet", { form: { id: idx, task } }, { showLoader: true });
      } else {
        await window.Api.post("/Session-AddDailySheet", { task }, { showLoader: true });
      }
      window.UI.toast("Time sheet updated!", "success");
      closeTaskDrawer();
      await loadDashboard();
    } catch {
      $("#task-save").prop("disabled", false);
    }
  });

  // --- Birthdays Modal (Upgraded) ---
  function triggerBirthdayBurst() {
    const $burst = $("#bday-burst-container");
    $burst.removeClass("bday-burst-active");
    void $burst[0]?.offsetWidth; // restart CSS animation
    $burst.addClass("bday-burst-active");
    setTimeout(() => $burst.removeClass("bday-burst-active"), 1300);
  }

  function openBirthdaysModal() {
    if (allBirthdaysCache.length === 0) {
      renderBirthdays([]);
    } else {
      renderBirthdaysList($("#bday-search-input").val() || "");
    }
    const $modal = $("#birthdays-modal");
    const $panel = $("#birthdays-panel");
    $modal.removeClass("hidden").addClass("flex");
    requestAnimationFrame(() => {
      $panel.addClass("is-open");
      setTimeout(triggerBirthdayBurst, 160);
    });
  }

  function closeBirthdaysModal() {
    const $modal = $("#birthdays-modal");
    const $panel = $("#birthdays-panel");
    $panel.removeClass("is-open");
    setTimeout(() => $modal.addClass("hidden").removeClass("flex"), 200);
  }

  $("#btn-all-birthdays").on("click", openBirthdaysModal);
  $("#birthdays-close").on("click", closeBirthdaysModal);
  $("#birthdays-modal").on("click", function (e) {
    if (e.target === this) closeBirthdaysModal();
  });
  $(document).on("keydown.birthdaysModal", (e) => {
    if (e.key === "Escape" && !$("#birthdays-modal").hasClass("hidden")) closeBirthdaysModal();
  });

  $("#bday-search-input").on("input", function () {
    renderBirthdaysList($(this).val());
  });

  $(document).on("click", ".btn-send-wish", function (e) {
    e.stopPropagation();
    const key = String($(this).data("wish-key"));
    if (wishedBirthdays.has(key)) return;
    wishedBirthdays.add(key);
    const $btn = $(this);
    $btn
      .html("Sent &#10003;")
      .removeClass("opacity-0 group-hover:opacity-100 bg-rose-50 text-rose-600 ring-rose-200/80 hover:bg-rose-500 hover:text-white dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/30")
      .addClass("opacity-100 wish-pop bg-emerald-500/15 text-emerald-700 ring-emerald-500/25 dark:text-emerald-300");
    triggerBirthdayBurst();
    window.UI.toast("Birthday wishes sent!", "success");
  });

  // --- View Logs Modal (Upgraded) ---
  function formatLogTime(val) {
    if (!val) return "Ongoing";
    const d = new Date(val);
    if (!isNaN(d.getTime())) {
      return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
    }
    return String(val);
  }

  function buildLogsSnapshot() {
    const hasRealSession = sessionData && !sessionData.isNoSession;
    const src = hasRealSession
      ? sessionData
      : {
          logTime: "05:26:38",
          logoutTime: null,
          totalTime: "13:14:20",
          breakOne: { start: "07:55:34", end: "08:38:18" },
          breakTwo: { start: "13:52:23", end: "13:52:25" },
          bioBreaks: [
            { start: "05:38:15", end: "05:41:48" },
            { start: "05:46:15", end: "06:01:00" },
            { start: "06:16:15", end: "06:17:35" }
          ],
          isSample: true
        };

    const mealBreaks = [];
    if (src.breakOne && (src.breakOne.start || src.breakOne.in)) {
      mealBreaks.push({ label: "Meal Break 1", start: src.breakOne.start || src.breakOne.in, end: src.breakOne.end || src.breakOne.out });
    }
    if (src.breakTwo && (src.breakTwo.start || src.breakTwo.in)) {
      mealBreaks.push({ label: "Meal Break 2", start: src.breakTwo.start || src.breakTwo.in, end: src.breakTwo.end || src.breakTwo.out });
    }

    const bioBreaks = (src.bioBreaks || []).map((b, i) => ({
      label: `Bio Break #${i + 1}`,
      start: b.start || b.in || b.bioIn,
      end: b.end || b.out || b.bioOut
    }));

    const computeDur = (b) => {
      const sMs = parseTimeToMsToday(b.start);
      const eMs = b.end ? parseTimeToMsToday(b.end) : Date.now();
      const ongoing = !b.end;
      const durSec = sMs != null && eMs != null ? Math.max(0, (eMs - sMs) / 1000) : 0;
      return { ...b, startMs: sMs || Date.now(), durSec, ongoing };
    };

    const enrichedMeal = mealBreaks.map(computeDur);
    const enrichedBio = bioBreaks.map(computeDur);
    const totalMealSec = enrichedMeal.reduce((acc, b) => acc + b.durSec, 0);
    const totalBioSec = enrichedBio.reduce((acc, b) => acc + b.durSec, 0);

    // Limits: Meal Break 1 & 2 = 30 min each, Bio Breaks total = 20 min
    const MEAL_BREAK_LIMIT_SEC = 30 * 60;
    const BIO_TOTAL_LIMIT_SEC = 20 * 60;

    return {
      src,
      meal: enrichedMeal,
      bio: enrichedBio,
      totalMealSec,
      totalBioSec,
      mealLimitSec: MEAL_BREAK_LIMIT_SEC,
      bioTotalLimitSec: BIO_TOTAL_LIMIT_SEC
    };
  }

  function renderLogsSummaryHero(snap) {
    const isActive = !snap.src.logoutTime;
    const workSec = snap.src.isSample ? parseHMSToSeconds(snap.src.totalTime) : getCurrentWorkSeconds();
    const miniCirc = 2 * Math.PI * 30;
    const pct = Math.min(1, workSec / SHIFT_TARGET_SECONDS);
    const offset = miniCirc * (1 - pct);

    const anyMealOver = snap.meal.some((b) => b.durSec > snap.mealLimitSec);
    const mealChipCls = anyMealOver
      ? "bg-rose-500/12 text-rose-700 ring-rose-500/25 dark:bg-rose-400/15 dark:text-rose-300"
      : "bg-amber-500/12 text-amber-700 ring-amber-500/20 dark:bg-amber-400/15 dark:text-amber-300";
    const mealDotCls = anyMealOver ? "bg-rose-500" : "bg-amber-500";

    const bioOver = snap.totalBioSec > snap.bioTotalLimitSec;
    const bioWarn = !bioOver && snap.totalBioSec >= snap.bioTotalLimitSec * 0.8;
    const bioChipCls = bioOver
      ? "bg-rose-500/12 text-rose-700 ring-rose-500/25 dark:bg-rose-400/15 dark:text-rose-300"
      : bioWarn
      ? "bg-amber-500/12 text-amber-700 ring-amber-500/25 dark:bg-amber-400/15 dark:text-amber-300"
      : "bg-teal-500/12 text-teal-700 ring-teal-500/20 dark:bg-teal-400/15 dark:text-teal-300";
    const bioDotCls = bioOver ? "bg-rose-500" : bioWarn ? "bg-amber-500" : "bg-teal-500";

    $("#logs-status-text").text(isActive ? "Shift Active" : "Completed");
    $("#logs-status-pill").attr(
      "class",
      isActive
        ? "inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-inset ring-emerald-500/25 dark:bg-emerald-400/15 dark:text-emerald-300"
        : "inline-flex items-center gap-1.5 rounded-full bg-slate-500/12 px-2.5 py-0.5 text-[10px] font-bold text-slate-600 ring-1 ring-inset ring-slate-500/20 dark:bg-slate-400/15 dark:text-slate-300"
    );

    const checkOutBadge = isActive
      ? `<span class="inline-flex items-center gap-1.5 font-bold text-emerald-600 dark:text-emerald-400">
           <span class="relative flex h-2 w-2">
             <span class="status-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400"></span>
             <span class="relative inline-flex h-2 w-2 rounded-full bg-emerald-500"></span>
           </span>
           Active
         </span>`
      : `<span class="tabular-nums font-bold text-slate-800 dark:text-white">${escapeHtml(snap.src.logoutTime)}</span>`;

    const totalBreaksCount = snap.meal.length + snap.bio.length;

    $("#logs-summary-hero").html(`
      <div class="rounded-2xl border border-indigo-200/60 bg-gradient-to-br from-indigo-50/90 via-white to-violet-50/70 p-4 shadow-sm dark:border-indigo-500/20 dark:from-indigo-500/15 dark:via-slate-900/60 dark:to-violet-500/10">
        <div class="flex items-center gap-4">
          <!-- Mini circular progress ring -->
          <div class="relative flex h-[74px] w-[74px] shrink-0 items-center justify-center">
            <svg class="h-full w-full -rotate-90" viewBox="0 0 74 74">
              <defs>
                <linearGradient id="logsRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stop-color="#10B981" />
                  <stop offset="100%" stop-color="#4F46E5" />
                </linearGradient>
              </defs>
              <circle cx="37" cy="37" r="30" fill="none" class="stroke-slate-200/80 dark:stroke-slate-700/80" stroke-width="6" />
              <circle id="logs-mini-ring" cx="37" cy="37" r="30" fill="none" stroke="url(#logsRingGrad)" stroke-width="6" stroke-linecap="round" stroke-dasharray="${miniCirc.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" class="progress-ring-stroke" />
            </svg>
            <div class="absolute inset-0 flex flex-col items-center justify-center">
              <span id="logs-hero-total" class="tabular-nums text-[11px] font-extrabold text-slate-900 dark:text-white">${formatHMS(workSec)}</span>
              <span class="text-[9px] font-medium text-slate-400">of 8h</span>
            </div>
          </div>

          <div class="grid flex-1 grid-cols-2 gap-3 text-xs">
            <div class="rounded-xl border border-emerald-200/60 bg-white/80 px-3 py-2 dark:border-emerald-500/20 dark:bg-slate-800/70">
              <div class="flex items-center gap-1 text-[10px] font-semibold text-slate-400">
                <svg class="h-3 w-3 text-emerald-500" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M11 16l-4-4m0 0l4-4m-4 4h14" /></svg>
                Check-In
              </div>
              <p class="tabular-nums mt-0.5 text-sm font-bold text-slate-900 dark:text-white">${escapeHtml(snap.src.logTime || "—")}</p>
            </div>

            <div class="rounded-xl border border-rose-200/60 bg-white/80 px-3 py-2 dark:border-rose-500/20 dark:bg-slate-800/70">
              <div class="flex items-center gap-1 text-[10px] font-semibold text-slate-400">
                <svg class="h-3 w-3 text-rose-500" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7" /></svg>
                Check-Out
              </div>
              <p class="mt-0.5 text-sm">${checkOutBadge}</p>
            </div>
          </div>
        </div>

        <!-- Break Summary Chips -->
        <div class="mt-3 flex flex-wrap items-center gap-2">
          <span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${mealChipCls}">
            <span class="h-1.5 w-1.5 rounded-full ${mealDotCls}"></span>
            Meal: <strong class="tabular-nums">${formatDuration(snap.totalMealSec)}</strong> <span class="opacity-70">/ 60m</span>
          </span>
          <span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${bioChipCls}">
            <span class="h-1.5 w-1.5 rounded-full ${bioDotCls}"></span>
            Bio: <strong class="tabular-nums">${formatDuration(snap.totalBioSec)}</strong> <span class="opacity-70">/ 20m</span>
          </span>
          <span class="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/10 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-500/20 dark:bg-indigo-400/15 dark:text-indigo-300">
            ${totalBreaksCount} ${totalBreaksCount === 1 ? "break" : "breaks"} logged
          </span>
          ${snap.src.isSample ? '<span class="ml-auto text-[10px] font-medium text-slate-400">Sample preview</span>' : ""}
        </div>
      </div>
    `);
  }

  function buildBreakCardHtml(b, kind, limitSec, delayMs) {
    const isMeal = kind === "meal";
    const ratio = b.durSec / limitSec;
    const isOver = isMeal && b.durSec > limitSec;
    const isWarn = isMeal && !isOver && ratio >= 0.8;

    let cardCls = isMeal
      ? "meal-break-card border-amber-200/70 bg-amber-50/40 dark:border-amber-500/20 dark:bg-amber-500/[0.06]"
      : "bio-break-card border-teal-200/70 bg-teal-50/40 dark:border-teal-500/20 dark:bg-teal-500/[0.06]";
    let barBg = isMeal ? "bg-amber-500" : "bg-teal-500";
    let badgeCls = isMeal
      ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
      : "bg-teal-500/15 text-teal-700 dark:text-teal-300";

    if (isOver) {
      cardCls = "meal-break-card border-rose-300/80 bg-rose-50/60 dark:border-rose-500/35 dark:bg-rose-500/[0.08]";
      barBg = "bg-rose-500";
      badgeCls = "bg-rose-500/15 text-rose-700 ring-1 ring-inset ring-rose-500/25 dark:text-rose-300";
    } else if (isWarn) {
      barBg = "bg-orange-500";
    }

    const barPct = b.durSec > 0 ? Math.max(3, Math.min(100, Math.round(ratio * 100))) : 0;

    const rightBadge = b.ongoing
      ? `<span class="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
           <span class="relative flex h-1.5 w-1.5">
             <span class="status-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400"></span>
             <span class="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
           </span>
           Ongoing &bull; <span class="ongoing-break-live tabular-nums" data-start-ms="${b.startMs}">${formatDuration(b.durSec)}</span>
         </span>`
      : `<span class="tabular-nums rounded-full px-2.5 py-0.5 text-[11px] font-bold ${badgeCls}">${formatDuration(b.durSec)}</span>`;

    const limitMeta = isMeal
      ? isOver
        ? `<span class="font-semibold text-rose-600 dark:text-rose-400">Over limit (+${formatDuration(b.durSec - limitSec)})</span><span class="tabular-nums text-slate-400">${formatDuration(b.durSec)} / 30m</span>`
        : `<span class="text-slate-500 dark:text-slate-400">${Math.round(ratio * 100)}% of 30m limit</span><span class="tabular-nums text-slate-400">${formatDuration(Math.max(0, limitSec - b.durSec))} left</span>`
      : `<span class="text-slate-500 dark:text-slate-400">${Math.round(ratio * 100)}% of 20m total budget</span><span class="tabular-nums text-slate-400">Max 20m total</span>`;

    return `
      <div class="modal-stagger-item rounded-2xl border p-3.5 transition-all duration-200 ${cardCls}" style="animation-delay:${delayMs}ms;">
        <div class="flex items-center justify-between gap-2">
          <div>
            <div class="flex items-center gap-2">
              <p class="text-xs font-bold text-slate-900 dark:text-white">${escapeHtml(b.label)}</p>
              ${isMeal ? '<span class="rounded-full bg-slate-200/70 px-1.5 py-0.5 text-[9px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-400">30m max</span>' : ""}
            </div>
            <p class="tabular-nums mt-0.5 flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
              <span>${escapeHtml(formatLogTime(b.start))}</span>
              <span class="break-arrow-anim text-slate-400">&rarr;</span>
              <span>${escapeHtml(b.ongoing ? "Now" : formatLogTime(b.end))}</span>
            </p>
          </div>
          ${rightBadge}
        </div>
        <div class="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/75 dark:bg-slate-800">
          <div class="h-full rounded-full ${barBg} transition-all duration-700 ease-out" style="width:${barPct}%;"></div>
        </div>
        <div class="mt-1.5 flex items-center justify-between text-[10px] font-medium">
          ${limitMeta}
        </div>
      </div>
    `;
  }

  function renderEmptyBreaksHtml(text) {
    return `
      <div class="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 py-6 text-center dark:border-slate-700 dark:bg-slate-800/30">
        <svg class="animate-float h-8 w-8 text-slate-300 dark:text-slate-600" fill="none" stroke="currentColor" stroke-width="1.6" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="9" />
          <path stroke-linecap="round" d="M12 8v4l2.5 2.5" />
        </svg>
        <p class="mt-2 text-xs font-medium text-slate-400">${text}</p>
      </div>
    `;
  }

  function renderLogsContent() {
    const snap = buildLogsSnapshot();
    renderLogsSummaryHero(snap);

    const $content = $("#logs-content").empty();

    if (logsViewMode === "timeline") {
      const events = [
        { time: snap.src.logTime || "—", sortMs: parseTimeToMsToday(snap.src.logTime) || 0, title: "Shift Started (Check-In)", sub: "Attendance recorded", color: "bg-indigo-500 ring-indigo-500/20" }
      ];
      snap.meal.forEach((b) => {
        events.push({
          time: `${formatLogTime(b.start)} → ${b.ongoing ? "Now" : formatLogTime(b.end)}`,
          sortMs: b.startMs,
          title: b.label,
          sub: b.ongoing ? "In progress" : `Duration: ${formatDuration(b.durSec)}`,
          color: "bg-amber-500 ring-amber-500/25"
        });
      });
      snap.bio.forEach((b) => {
        events.push({
          time: `${formatLogTime(b.start)} → ${b.ongoing ? "Now" : formatLogTime(b.end)}`,
          sortMs: b.startMs,
          title: b.label,
          sub: b.ongoing ? "In progress" : `Duration: ${formatDuration(b.durSec)}`,
          color: "bg-teal-500 ring-teal-500/25"
        });
      });
      if (snap.src.logoutTime) {
        events.push({
          time: snap.src.logoutTime,
          sortMs: parseTimeToMsToday(snap.src.logoutTime) || Date.now(),
          title: "Shift Ended (Check-Out)",
          sub: `Total: ${snap.src.totalTime || "—"}`,
          color: "bg-rose-500 ring-rose-500/25"
        });
      }
      events.sort((a, b) => a.sortMs - b.sortMs);

      let html = '<div class="relative pl-7"><div class="timeline-line absolute bottom-2 left-[11px] top-2 w-0.5 rounded-full bg-gradient-to-b from-indigo-400 via-amber-400 to-teal-400"></div><div class="space-y-4">';
      events.forEach((ev, idx) => {
        html += `
          <div class="modal-stagger-item relative" style="animation-delay:${idx * 55}ms;">
            <span class="absolute -left-[22px] top-1.5 h-3 w-3 rounded-full ring-4 ${ev.color}"></span>
            <div class="rounded-2xl border border-slate-200/70 bg-white/80 px-4 py-3 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-800/55">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <p class="text-xs font-bold text-slate-900 dark:text-white">${escapeHtml(ev.title)}</p>
                <span class="tabular-nums text-[11px] font-semibold text-slate-500 dark:text-slate-400">${escapeHtml(ev.time)}</span>
              </div>
              <p class="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">${escapeHtml(ev.sub)}</p>
            </div>
          </div>
        `;
      });
      html += "</div></div>";
      $content.html(html);
      return;
    }

    // List View with Collapsible Meal & Bio Sections
    const mealCollapsed = collapsedSections.meal;
    const bioCollapsed = collapsedSections.bio;

    const mealBody = snap.meal.length
      ? snap.meal.map((b, i) => buildBreakCardHtml(b, "meal", snap.mealLimitSec, i * 50)).join("")
      : renderEmptyBreaksHtml("No meal breaks taken yet");

    const bioBody = snap.bio.length
      ? snap.bio.map((b, i) => buildBreakCardHtml(b, "bio", snap.bioTotalLimitSec, (i + 2) * 50)).join("")
      : renderEmptyBreaksHtml("No bio breaks taken yet");

    const bioTotalRatio = snap.totalBioSec / snap.bioTotalLimitSec;
    const bioTotalOver = snap.totalBioSec > snap.bioTotalLimitSec;
    const bioTotalWarn = !bioTotalOver && bioTotalRatio >= 0.8;
    const bioTotalPct = snap.totalBioSec > 0 ? Math.max(2, Math.min(100, Math.round(bioTotalRatio * 100))) : 0;
    const bioTotalBarCls = bioTotalOver ? "bg-rose-500" : bioTotalWarn ? "bg-amber-500" : "bg-teal-500";
    const bioTotalTextCls = bioTotalOver
      ? "text-rose-600 dark:text-rose-400"
      : bioTotalWarn
      ? "text-amber-600 dark:text-amber-400"
      : "text-teal-700 dark:text-teal-300";
    const bioTotalStatus = bioTotalOver
      ? `Over by ${formatDuration(snap.totalBioSec - snap.bioTotalLimitSec)}`
      : `${formatDuration(Math.max(0, snap.bioTotalLimitSec - snap.totalBioSec))} remaining`;

    $content.html(`
      <!-- Meal Breaks Section -->
      <section>
        <button type="button" data-section="meal" class="logs-section-toggle flex w-full items-center justify-between rounded-xl bg-amber-50/80 px-3.5 py-2.5 text-left transition hover:bg-amber-100/70 dark:bg-amber-500/20 dark:hover:bg-amber-500/30 dark:border dark:border-amber-500/25">
          <div class="flex items-center gap-2.5">
            <span class="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/20 text-amber-700 dark:text-amber-300">
              <svg class="h-4 w-4" viewBox="0 0 28 28" fill="none">
                <path class="animate-steam-1" d="M9 8c-1-2 1-3 0-5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
                <path class="animate-steam-2" d="M14 7c-1-2 1-3 0-5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
                <rect x="6" y="11" width="13" height="10" rx="3" stroke="currentColor" stroke-width="2" />
                <path d="M19 13.5h1.5a2.5 2.5 0 010 5H19" stroke="currentColor" stroke-width="2" />
              </svg>
            </span>
            <span class="text-xs font-bold text-amber-900 dark:text-amber-200">Meal Breaks</span>
            <span class="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">${snap.meal.length}</span>
            <span class="text-[10px] font-medium text-amber-700/70 dark:text-amber-300/70">30m max each</span>
          </div>
          <svg class="collapsible-chevron h-4 w-4 text-amber-600 dark:text-amber-300 ${mealCollapsed ? "is-collapsed" : ""}" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" /></svg>
        </button>
        <div class="collapsible-content ${mealCollapsed ? "is-collapsed" : ""}">
          <div><div class="mt-2.5 space-y-2.5 pb-1">${mealBody}</div></div>
        </div>
      </section>

      <!-- Bio Breaks Section -->
      <section>
        <button type="button" data-section="bio" class="logs-section-toggle flex w-full items-center justify-between rounded-xl bg-teal-50/80 px-3.5 py-2.5 text-left transition hover:bg-teal-100/70 dark:bg-teal-500/20 dark:hover:bg-teal-500/30 dark:border dark:border-teal-500/25">
          <div class="flex items-center gap-2.5">
            <span class="flex h-7 w-7 items-center justify-center rounded-lg bg-teal-500/20 text-teal-700 dark:text-teal-300">
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none">
                <path d="M12 2.7C12 2.7 6 9.3 6 14a6 6 0 1012 0c0-4.7-6-11.3-6-11.3z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
              </svg>
            </span>
            <span class="text-xs font-bold text-teal-900 dark:text-teal-200">Bio Breaks</span>
            <span class="rounded-full bg-teal-500/15 px-2 py-0.5 text-[10px] font-bold text-teal-700 dark:text-teal-300">${snap.bio.length}</span>
            <span class="text-[10px] font-medium text-teal-700/70 dark:text-teal-300/70">20m total max</span>
          </div>
          <svg class="collapsible-chevron h-4 w-4 text-teal-600 dark:text-teal-300 ${bioCollapsed ? "is-collapsed" : ""}" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" /></svg>
        </button>
        <div class="collapsible-content ${bioCollapsed ? "is-collapsed" : ""}">
          <div>
            <!-- Total Bio Break Budget Bar -->
            <div class="mt-2.5 rounded-xl border border-slate-200/70 bg-white/80 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/50">
              <div class="flex items-center justify-between text-[11px] font-semibold">
                <span class="text-slate-600 dark:text-slate-300">Total Bio Time: <strong class="tabular-nums ${bioTotalTextCls}">${formatDuration(snap.totalBioSec)}</strong> / 20m</span>
                <span class="${bioTotalTextCls}">${bioTotalStatus}</span>
              </div>
              <div class="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-700">
                <div class="h-full rounded-full ${bioTotalBarCls} transition-all duration-700 ease-out" style="width:${bioTotalPct}%;"></div>
              </div>
            </div>
            <div class="mt-2.5 space-y-2.5 pb-1">${bioBody}</div>
          </div>
        </div>
      </section>
    `);
  }

  function openLogsModal() {
    renderLogsContent();
    const $modal = $("#logs-modal");
    const $panel = $("#logs-panel");
    $modal.removeClass("hidden").addClass("flex");
    requestAnimationFrame(() => $panel.addClass("is-open"));
  }

  function closeLogsModal() {
    const $modal = $("#logs-modal");
    const $panel = $("#logs-panel");
    $panel.removeClass("is-open");
    setTimeout(() => $modal.addClass("hidden").removeClass("flex"), 200);
  }

  $("#btn-view-logs").on("click", openLogsModal);

  $(document).on("click", ".logs-view-btn", function () {
    logsViewMode = $(this).data("view");
    $(".logs-view-btn")
      .removeClass("bg-indigo-600 text-white")
      .addClass("text-slate-600 dark:text-slate-300");
    $(this)
      .addClass("bg-indigo-600 text-white")
      .removeClass("text-slate-600 dark:text-slate-300");
    renderLogsContent();
  });

  $(document).on("click", ".logs-section-toggle", function () {
    const key = $(this).data("section");
    collapsedSections[key] = !collapsedSections[key];
    $(this).find(".collapsible-chevron").toggleClass("is-collapsed", collapsedSections[key]);
    $(this).next(".collapsible-content").toggleClass("is-collapsed", collapsedSections[key]);
  });

  $("#logs-close").on("click", closeLogsModal);
  $("#logs-modal").on("click", function (e) {
    if (e.target === this) closeLogsModal();
  });
  $(document).on("keydown.logsModal", (e) => {
    if (e.key === "Escape" && !$("#logs-modal").hasClass("hidden")) closeLogsModal();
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

  function updateUpcomingHolidayCard() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayIso = today.toISOString().slice(0, 10);
    const upcoming =
      VOCTRUM_HOLIDAYS_2026.find((h) => h.date && h.date >= todayIso && h.type !== "none") ||
      VOCTRUM_HOLIDAYS_2026.find((h) => h.name === "Christmas Day");

    if (upcoming) {
      $("#holiday-name").text(upcoming.name);
      $("#holiday-date").text(upcoming.displayDate);
      $("#holiday-type").text(upcoming.label);

      if (upcoming.date) {
        const target = new Date(`${upcoming.date}T00:00:00`);
        const diffDays = Math.round((target - today) / (1000 * 60 * 60 * 24));
        const chipText = diffDays === 0 ? "today" : diffDays === 1 ? "tomorrow" : `in ${diffDays} days`;
        $("#holiday-countdown").text(chipText);
      }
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

        let cls = "bg-slate-50 text-slate-700 hover:bg-slate-100 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800";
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
            cls = "bg-rose-50 text-rose-600 font-semibold border border-rose-200 hover:bg-rose-100 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30";
            dotHtml = '<span class="mt-0.5 h-1 w-1 rounded-full bg-rose-400"></span>';
          }
        }

        if (isToday) {
          cls += " ring-2 ring-emerald-500 ring-offset-1 dark:ring-offset-slate-900";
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
      let badgeCls = "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30";
      let dotCls = "bg-indigo-600";
      if (h.type === "flex") {
        badgeCls = "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30";
        dotCls = "bg-amber-500";
      } else if (h.type === "none") {
        badgeCls = "bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30";
        dotCls = "bg-rose-400";
      }

      const activeRing = h.month === calMonth
        ? "ring-2 ring-indigo-400/50 bg-indigo-50/50 dark:bg-indigo-500/10"
        : "hover:bg-slate-50 dark:hover:bg-slate-800/60";

      $list.append(`
        <button type="button" data-month="${h.month}" class="holiday-list-item flex w-full items-center justify-between rounded-xl border border-slate-100 px-3 py-2.5 text-left transition dark:border-slate-800 ${activeRing}">
          <div class="flex min-w-0 items-center gap-2.5">
            <span class="h-2.5 w-2.5 shrink-0 rounded-full ${dotCls}"></span>
            <div class="min-w-0">
              <p class="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">${h.name}</p>
              <p class="text-[11px] text-slate-500 dark:text-slate-400">${h.displayDate}</p>
            </div>
          </div>
          <span class="ml-2 shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badgeCls}">${h.type === "public" ? "Public" : h.type === "flex" ? "Flex" : "No Holiday"}</span>
        </button>
      `);
    });
  }

  function openHolidayModal() {
    renderCalendarGrid(calMonth);
    renderHolidayList();
    const $modal = $("#holiday-calendar-modal");
    const $panel = $("#holiday-calendar-panel");
    $modal.removeClass("hidden").addClass("flex");
    requestAnimationFrame(() => $panel.addClass("is-open"));
  }

  function closeHolidayModal() {
    const $modal = $("#holiday-calendar-modal");
    const $panel = $("#holiday-calendar-panel");
    $panel.removeClass("is-open");
    setTimeout(() => $modal.addClass("hidden").removeClass("flex"), 200);
  }

  $("#btn-full-calendar").on("click", openHolidayModal);
  $("#holiday-calendar-close").on("click", closeHolidayModal);
  $("#holiday-calendar-modal").on("click", function (e) {
    if (e.target === this) closeHolidayModal();
  });
  $(document).on("keydown.holidayModal", (e) => {
    if (e.key === "Escape" && !$("#holiday-calendar-modal").hasClass("hidden")) closeHolidayModal();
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

  // Refresh dashboard & tracker whenever meeting/call status changes from navbar
  $(window).on("session-status:changed", () => {
    loadDashboard();
  });

  // Listen to MouseIdleTracker events from main process
  window.electronAPI?.onTrackerWarning?.(({ remainingSec }) => {
    window.UI.toast(`No mouse activity. Bio break starts in ${remainingSec}s. Move your mouse to cancel.`, "warning", 2500);
  });

  function playAlertChime() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      // Bold, loud 3-tone alert chime
      [
        { freq: 880, start: 0, dur: 0.22 },
        { freq: 1174.66, start: 0.2, dur: 0.22 },
        { freq: 880, start: 0.42, dur: 0.35 }
      ].forEach(({ freq, start, dur }) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.85, ctx.currentTime + start);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + start);
        osc.stop(ctx.currentTime + start + dur + 0.02);
      });
    } catch {
      // Ignore audio errors
    }
  }

  window.electronAPI?.onTrackerTriggerBioBreak?.(async (payload) => {
    try {
      await window.Api.post("/Session-BreakBioIn", payload, { suppressErrorToast: true });
      playAlertChime();
      window.UI.toast("Bio break started automatically: no mouse activity.", "info", 5000);
      await loadDashboard();
    } catch {
      await loadDashboard();
    }
  });

  // --- Boot ---
  updateUpcomingHolidayCard();
  updateRingAndTimers();
  setInterval(updateRingAndTimers, 1000);
  await loadDashboard();
  // Initial eligibility sync once dashboard loads
  if (sessionData) {
    const bt = sessionData.breakType;
    window.electronAPI?.updateTrackingState?.({
      isLoggedIn: true,
      hasCheckedIn: !sessionData.isNoSession,
      hasCheckedOut: !!sessionData.logoutTime,
      onBioBreak: bt === "BIO" || bt === "bioBreak",
      onBreakOne: bt === "REGULAR" || bt === "breakOne" || bt === "breakTwo",
      onBreakTwo: false,
      inMeeting: !!sessionData.inMeeting
    });
  }
});