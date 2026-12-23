$(async function () {
  await window.Layout.init({ activePage: "leaves", title: "Leaves" });

  // Sync saved theme
  if (localStorage.getItem("voctrum-theme") === "dark") {
    document.documentElement.classList.add("dark");
  }

  // Exact sample data fallback matching brief
  const SAMPLE_PAYLOAD = {
    casualLeave: 5.5,
    sickLeave: 0,
    compoff: 0,
    unpaid: 4,
    linemanager: { fName: "Insha", lName: "Insha" },
    pagination: { totalRecords: 73, totalPages: 10, currentPage: 1 },
    leaves: [
      { type: "Sick", shift: "First Half", from: "2026-12-10", to: "2026-12-10", days: 0.5, reason: "Hi Afshan, From yesterday i had a stomach pain, and today as well i am unable to focus properly at work.", status: "Approved", createdAt: "2026-12-10" },
      { type: "Earned", shift: "Full Day", from: "2027-01-02", to: "2027-01-02", days: 1, reason: "Dear Afshan, I would like to request a day of leave to attend a family gathering out of station.", status: "Approved", createdAt: "2026-12-16" },
      { type: "Earned", shift: "Full Day", from: "2026-11-14", to: "2026-11-16", days: 3, reason: "just for testing purposes, just reject this leave request", status: "Rejected", createdAt: "2026-11-10" },
      { type: "Sick", shift: "First Half", from: "2026-10-28", to: "2026-10-28", days: 0.5, reason: "Hi Afshan, I am feeling cold due to which i will be able to come to office only in second half.", status: "Approved", createdAt: "2026-10-28" },
      { type: "Earned", shift: "Full Day", from: "2026-10-24", to: "2026-10-24", days: 1, reason: "Hi Afshan My mom is sick and her movement is restricted by the doctor so I need to assist her today.", status: "Approved", createdAt: "2026-10-23" },
      { type: "Sick", shift: "First Half", from: "2026-10-17", to: "2026-10-17", days: 0.5, reason: "Hi Afshan, I am feeling cold and have cough due to which i will not be able to join morning standup.", status: "Approved", createdAt: "2026-10-17" },
      { type: "Earned", shift: "First Half", from: "2026-10-09", to: "2026-10-09", days: 0.5, reason: "Hi Afshan, Yesterday due to continuous heavy rain i am feeling cold and slight fever.", status: "Rejected", createdAt: "2026-10-09" },
      { type: "Earned", shift: "First Half", from: "2026-10-21", to: "2026-10-21", days: 0.5, reason: "Hi Afshan, I have to attend the wedding of my friend and i will come to office by afternoon.", status: "Rejected", createdAt: "2026-10-18" }
    ]
  };

  let currentPage = 1;
  let totalPages = 1;
  const limit = 8;

  // Leave reason templates — each has a proper header, body, and footer.
  const LEAVE_TEMPLATES = [
    {
      id: "family-function",
      title: "Family Function",
      category: "Family",
      header: "Subject: Leave Request to Attend Family Function",
      body: "Dear {manager},\n\nI am writing to request leave on {date} to attend an important family function. My presence is required at the event, and I would be grateful if you could approve my leave for the day.\n\nI will ensure all my pending tasks are completed before I leave and will remain reachable for any urgent matters.\n\nThank you for your understanding.\n\nSincerely,\n{employee}",
      footer: "Regards\n{employee}\n{employeeId}\n{department}"
    },
    {
      id: "sick",
      title: "Sick Leave",
      category: "Health",
      header: "Subject: Sick Leave Application",
      body: "Dear {manager},\n\nI am writing to inform you that I am unwell and unable to come to work from {date} due to health reasons. I have been advised by my doctor to take rest and recover.\n\nI have attached the medical certificate for your reference. I will keep you updated on my recovery and expected return date.\n\nThank you for your kind consideration.\n\nSincerely,\n{employee}",
      footer: "Regards\n{employee}\n{employeeId}\n{department}"
    },
    {
      id: "family-gathering",
      title: "Family Gathering",
      category: "Family",
      header: "Subject: Leave Request for Family Gathering",
      body: "Dear {manager},\n\nI would like to request leave on {date} to attend a family gathering that requires my presence out of station. This is an important family event and I would appreciate your approval.\n\nI will hand over any urgent responsibilities to my teammate before my leave and will be available on email for critical issues.\n\nThank you for your understanding.\n\nSincerely,\n{employee}",
      footer: "Regards\n{employee}\n{employeeId}\n{department}"
    },
    {
      id: "medical-appointment",
      title: "Medical Appointment",
      category: "Health",
      header: "Subject: Leave for Medical Appointment",
      body: "Dear {manager},\n\nI have a scheduled medical appointment on {date} and kindly request leave for the day / half-day. I have tried to schedule it outside work hours but the available slot falls during office time.\n\nI will complete my pending work beforehand and ensure minimal disruption to the team.\n\nThank you for your approval.\n\nSincerely,\n{employee}",
      footer: "Regards\n{employee}\n{employeeId}\n{department}"
    },
    {
      id: "personal-work",
      title: "Personal Work",
      category: "Personal",
      header: "Subject: Leave Request for Personal Work",
      body: "Dear {manager},\n\nI need to attend to some urgent personal work on {date} and would like to request leave for the day. I assure you that all my deliverables will be completed on time.\n\nPlease let me know if you need any further information.\n\nThank you.\n\nSincerely,\n{employee}",
      footer: "Regards\n{employee}\n{employeeId}\n{department}"
    },
    {
      id: "wedding",
      title: "Wedding Attendance",
      category: "Family",
      header: "Subject: Leave to Attend Wedding",
      body: "Dear {manager},\n\nI am writing to request leave on {date} to attend the wedding of a close family member. My presence is required for the ceremonies and I would be grateful for your approval.\n\nI will ensure my responsibilities are covered before I am away and will remain reachable for emergencies.\n\nThank you for your kind consideration.\n\nSincerely,\n{employee}",
      footer: "Regards\n{employee}\n{employeeId}\n{department}"
    },
    {
      id: "bereavement",
      title: "Bereavement",
      category: "Family",
      header: "Subject: Bereavement Leave Request",
      body: "Dear {manager},\n\nIt is with deep sadness that I inform you of the passing of a close family member. I kindly request leave from {date} to be with my family and attend the final rites.\n\nI appreciate your support and understanding during this difficult time. I will keep you informed of my return date.\n\nSincerely,\n{employee}",
      footer: "Regards\n{employee}\n{employeeId}\n{department}"
    },
    {
      id: "child-care",
      title: "Child Care",
      category: "Family",
      header: "Subject: Leave Request for Child Care",
      body: "Dear {manager},\n\nI need to request leave on {date} to take care of my child who is unwell / has an important appointment. I would appreciate your approval for the day.\n\nI will complete my pending tasks and remain available by email for anything urgent.\n\nThank you for your understanding.\n\nSincerely,\n{employee}",
      footer: "Regards\n{employee}\n{employeeId}\n{department}"
    },
    {
      id: "elder-care",
      title: "Elder Care",
      category: "Family",
      header: "Subject: Leave for Elder Care",
      body: "Dear {manager},\n\nI need to take leave on {date} to attend to an elderly family member who requires assistance. I kindly request your approval for the day.\n\nI will ensure my work is up to date before I leave and will be reachable for urgent matters.\n\nThank you for your support.\n\nSincerely,\n{employee}",
      footer: "Regards\n{employee}\n{employeeId}\n{department}"
    },
    {
      id: "festival",
      title: "Festival Holiday",
      category: "Personal",
      header: "Subject: Leave Request for Festival",
      body: "Dear {manager},\n\nI would like to request leave on {date} to celebrate {festival} with my family. This is an important cultural occasion for us and I would appreciate your approval.\n\nI will wrap up my pending work before the leave and ensure a smooth handover.\n\nThank you.\n\nSincerely,\n{employee}",
      footer: "Regards\n{employee}\n{employeeId}\n{department}"
    },
    {
      id: "religious",
      title: "Religious Observance",
      category: "Personal",
      header: "Subject: Leave for Religious Observance",
      body: "Dear {manager},\n\nI kindly request leave on {date} for religious observance. This is an important spiritual commitment for me and my family.\n\nI will complete my deliverables ahead of time and remain reachable for emergencies.\n\nThank you for your understanding.\n\nSincerely,\n{employee}",
      footer: "Regards\n{employee}\n{employeeId}\n{department}"
    },
    {
      id: "house-moving",
      title: "House Moving",
      category: "Personal",
      header: "Subject: Leave for House Moving",
      body: "Dear {manager},\n\nI will be moving house on {date} and kindly request leave for the day to manage the move and settle in.\n\nI have planned my work around this date and will ensure all responsibilities are covered.\n\nThank you for your approval.\n\nSincerely,\n{employee}",
      footer: "Regards\n{employee}\n{employeeId}\n{department}"
    },
    {
      id: "car-breakdown",
      title: "Car Breakdown",
      category: "Personal",
      header: "Subject: Leave Due to Car Breakdown",
      body: "Dear {manager},\n\nMy vehicle has broken down and I am unable to commute to the office on {date}. I am arranging repairs but kindly request leave for the day.\n\nI will work remotely where possible and remain reachable by phone and email.\n\nThank you for your understanding.\n\nSincerely,\n{employee}",
      footer: "Regards\n{employee}\n{employeeId}\n{department}"
    },
    {
      id: "travel-delay",
      title: "Travel Delay",
      category: "Personal",
      header: "Subject: Leave Due to Travel Delay",
      body: "Dear {manager},\n\nDue to an unexpected travel delay, I am unable to report to work on {date}. I am making alternate arrangements and will join as soon as possible.\n\nKindly grant me leave for the day. I will keep you updated on my status.\n\nThank you.\n\nSincerely,\n{employee}",
      footer: "Regards\n{employee}\n{employeeId}\n{department}"
    },
    {
      id: "vaccination",
      title: "Vaccination",
      category: "Health",
      header: "Subject: Leave for Vaccination",
      body: "Dear {manager},\n\nI have a vaccination appointment scheduled on {date} and request leave for the day / half-day. I have attached the appointment proof for your reference.\n\nI will complete my pending work before the appointment and ensure no impact on the team.\n\nThank you for your approval.\n\nSincerely,\n{employee}",
      footer: "Regards\n{employee}\n{employeeId}\n{department}"
    },
    {
      id: "dental",
      title: "Dental Appointment",
      category: "Health",
      header: "Subject: Leave for Dental Appointment",
      body: "Dear {manager},\n\nI have a dental appointment on {date} and would like to request leave for the day / half-day. The appointment could not be scheduled outside office hours.\n\nI will ensure my tasks are completed and will be available for urgent matters.\n\nThank you for your kind consideration.\n\nSincerely,\n{employee}",
      footer: "Regards\n{employee}\n{employeeId}\n{department}"
    },
    {
      id: "eye-checkup",
      title: "Eye Checkup",
      category: "Health",
      header: "Subject: Leave for Eye Checkup",
      body: "Dear {manager},\n\nI have an eye checkup appointment on {date} and kindly request leave for the day / half-day.\n\nI will finish my pending work in advance and remain reachable for anything urgent.\n\nThank you for your understanding.\n\nSincerely,\n{employee}",
      footer: "Regards\n{employee}\n{employeeId}\n{department}"
    },
    {
      id: "parents-day",
      title: "Parents Day / School Event",
      category: "Family",
      header: "Subject: Leave for Child's School Event",
      body: "Dear {manager},\n\nI would like to request leave on {date} to attend my child's school event / parents day. My presence is important and I would appreciate your approval.\n\nI will complete my work ahead of time and stay reachable for emergencies.\n\nThank you.\n\nSincerely,\n{employee}",
      footer: "Regards\n{employee}\n{employeeId}\n{department}"
    },
    {
      id: "legal",
      title: "Legal Matter",
      category: "Personal",
      header: "Subject: Leave for Legal Matter",
      body: "Dear {manager},\n\nI need to attend to an urgent legal matter on {date} and kindly request leave for the day.\n\nI will ensure my responsibilities are covered and will be available by email for critical issues.\n\nThank you for your support.\n\nSincerely,\n{employee}",
      footer: "Regards\n{employee}\n{employeeId}\n{department}"
    },
    {
      id: "mental-health",
      title: "Mental Health Day",
      category: "Health",
      header: "Subject: Leave Request – Personal Well-being",
      body: "Dear {manager},\n\nI would like to request a personal day on {date} to attend to my well-being and recharge. I believe taking this time off will help me return refreshed and more productive.\n\nI have planned my work around this day and all urgent tasks are covered.\n\nThank you for your understanding.\n\nSincerely,\n{employee}",
      footer: "Regards\n{employee}\n{employeeId}\n{department}"
    }
  ];

  let balanceChart = null;
  let statusChart = null;
  let currentPayload = SAMPLE_PAYLOAD;
  let currentLeaves = [];
  let approverName = "Insha Insha";
  let statusFilter = "all";
  let typeFilter = "all";
  let searchQuery = "";
  const hiddenSegments = new Set();

  function esc(str) {
    return $("<div>").text(str ?? "").html();
  }

  function animateNumber($el, val, decimals = 0) {
    const end = Number(val) || 0;
    const t0 = performance.now();
    const step = (ts) => {
      const p = Math.min(1, (ts - t0) / 600);
      const eased = 1 - Math.pow(1 - p, 3);
      const cur = end * eased;
      $el.text(decimals > 0 ? cur.toFixed(decimals).replace(/\.0$/, "") : Math.round(cur));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function fmtDate(iso) {
    if (!iso) return "—";
    const d = new Date(`${iso}T00:00:00`);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  }

  function relDateLabel(iso) {
    if (!iso) return "";
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const d = new Date(`${iso}T00:00:00`);
    if (isNaN(d.getTime())) return "";
    const diff = Math.round((d - today) / 86400000);
    if (diff === 0) return "today";
    if (diff === 1) return "tomorrow";
    if (diff > 1) return `in ${diff} days`;
    const abs = Math.abs(diff);
    if (abs < 7) return `${abs}d ago`;
    return `${Math.round(abs / 7)}w ago`;
  }

  function typeChipHtml(type) {
    const t = (type || "").toLowerCase();
    if (t.includes("sick")) {
      return `<span class="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300">
        <svg class="h-3.5 w-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"/></svg>
        ${esc(type)}
      </span>`;
    }
    if (t.includes("lop") || t.includes("unpaid")) {
      return `<span class="inline-flex items-center gap-1.5 rounded-full bg-rose-500/12 px-2.5 py-1 text-xs font-bold text-rose-700 dark:bg-rose-400/15 dark:text-rose-300">
        <svg class="h-3.5 w-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
        ${esc(type)}
      </span>`;
    }
    return `<span class="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/12 px-2.5 py-1 text-xs font-bold text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300">
      <svg class="h-3.5 w-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path stroke-linecap="round" d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2"/></svg>
      ${esc(type || "Earned")}
    </span>`;
  }

  function shiftIndicatorHtml(shift) {
    const s = (shift || "Full Day").toLowerCase();
    const cls = s.includes("first") ? "dur-circle-first" : s.includes("second") ? "dur-circle-second" : "dur-circle-full";
    return `<span class="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
      <span class="h-3 w-3 shrink-0 rounded-full ring-1 ring-slate-300/60 dark:ring-slate-600 ${cls}"></span>
      ${esc(shift || "Full Day")}
    </span>`;
  }

  function statusBadge(status) {
    const s = (status || "Pending").toLowerCase();
    if (s === "approved") {
      return `<span class="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 px-2.5 py-1 text-xs font-bold text-emerald-700 ring-1 ring-inset ring-emerald-500/20 dark:bg-emerald-400/15 dark:text-emerald-300">
        <svg class="h-3.5 w-3.5" fill="none" stroke="currentColor" stroke-width="2.6" viewBox="0 0 24 24"><path class="da-check-draw" stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>
        Approved
      </span>`;
    }
    if (s === "rejected" || s === "declined") {
      return `<span class="animate-shake-once inline-flex items-center gap-1.5 rounded-full bg-rose-500/12 px-2.5 py-1 text-xs font-bold text-rose-700 ring-1 ring-inset ring-rose-500/20 dark:bg-rose-400/15 dark:text-rose-300">
        <span class="h-1.5 w-1.5 rounded-full bg-rose-500"></span>
        Rejected
      </span>`;
    }
    return `<span class="inline-flex items-center gap-1.5 rounded-full bg-amber-500/12 px-2.5 py-1 text-xs font-bold text-amber-700 ring-1 ring-inset ring-amber-500/20 dark:bg-amber-400/15 dark:text-amber-300">
      <span class="relative flex h-2 w-2">
        <span class="status-ping absolute inline-flex h-full w-full rounded-full bg-amber-400"></span>
        <span class="relative inline-flex h-2 w-2 rounded-full bg-amber-500"></span>
      </span>
      Pending
    </span>`;
  }

  function renderCharts(payload, leaves) {
    if (typeof Chart === "undefined") return;
    if (balanceChart) { balanceChart.destroy(); balanceChart = null; }
    if (statusChart) { statusChart.destroy(); statusChart = null; }

    const isDark = document.documentElement.classList.contains("dark");
    const gridColor = isDark ? "rgba(148,163,184,0.12)" : "#F1F5F9";
    const tickColor = isDark ? "#94A3B8" : "#64748B";

    const categories = [
      { key: "Earned", label: "Earned (Casual)", val: Number(payload.casualLeave ?? 0), color: "#4F46E5" },
      { key: "Sick", label: "Sick", val: Number(payload.sickLeave ?? 0), color: "#10B981" },
      { key: "CompOff", label: "Comp Off", val: Number(payload.compoff ?? 0), color: "#F59E0B" },
      { key: "LOP", label: "Unpaid (LOP)", val: Number(payload.unpaid ?? 0), color: "#F43F5E" }
    ];

    const visibleTotal = categories
      .filter((c) => !hiddenSegments.has(c.key))
      .reduce((acc, c) => acc + c.val, 0);
    $("#donut-center-total").text(visibleTotal % 1 === 0 ? visibleTotal : visibleTotal.toFixed(1));

    balanceChart = new Chart(document.getElementById("chart-leave-balance").getContext("2d"), {
      type: "doughnut",
      data: {
        labels: categories.map((c) => c.label),
        datasets: [{
          data: categories.map((c) => (hiddenSegments.has(c.key) ? 0 : c.val)),
          backgroundColor: categories.map((c) => c.color),
          borderWidth: 3,
          borderColor: isDark ? "#0F172A" : "#FFFFFF",
          borderRadius: 6,
          hoverOffset: 8
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "70%",
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const pct = visibleTotal > 0 ? Math.round((ctx.raw / visibleTotal) * 100) : 0;
                return ` ${ctx.label}: ${ctx.raw} days (${pct}%)`;
              }
            }
          }
        }
      }
    });

    // Interactive clickable legend
    const $legend = $("#donut-legend").empty();
    categories.forEach((c) => {
      const muted = hiddenSegments.has(c.key);
      $legend.append(`
        <button type="button" data-seg="${c.key}" class="donut-legend-btn inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${muted ? "border-slate-200 bg-slate-100 text-slate-400 line-through dark:border-slate-700 dark:bg-slate-800" : "border-slate-200/80 bg-white text-slate-700 hover:shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"}">
          <span class="h-2.5 w-2.5 rounded-full" style="background:${c.color}; opacity:${muted ? 0.35 : 1}"></span>
          <span>${c.label}</span>
        </button>
      `);
    });

    const approvedCount = leaves.filter((l) => (l.status || "").toLowerCase() === "approved").length;
    const pendingCount = leaves.filter((l) => !["approved", "rejected", "declined"].includes((l.status || "").toLowerCase())).length;
    const rejectedCount = leaves.filter((l) => ["rejected", "declined"].includes((l.status || "").toLowerCase())).length;

    animateNumber($("#stat-approved"), approvedCount);
    animateNumber($("#stat-pending"), pendingCount);
    $("#pending-empty-hint").toggleClass("hidden", pendingCount > 0);

    const barCtx = document.getElementById("chart-leave-status").getContext("2d");
    const makeGrad = (c1, c2) => {
      const g = barCtx.createLinearGradient(0, 0, 0, 220);
      g.addColorStop(0, c1);
      g.addColorStop(1, c2);
      return g;
    };

    statusChart = new Chart(barCtx, {
      type: "bar",
      data: {
        labels: ["Approved", "Pending", "Rejected"],
        datasets: [{
          label: "Requests",
          data: [approvedCount, pendingCount, rejectedCount],
          backgroundColor: [
            makeGrad("#10B981", "#059669"),
            makeGrad("#F59E0B", "#D97706"),
            makeGrad("#F43F5E", "#E11D48")
          ],
          borderRadius: 12,
          borderSkipped: false,
          maxBarThickness: 58
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: {
            beginAtZero: true,
            ticks: { precision: 0, color: tickColor, font: { size: 11 } },
            grid: { color: gridColor }
          },
          x: {
            grid: { display: false },
            ticks: { color: tickColor, font: { size: 12, weight: "600" } }
          }
        }
      }
    });
  }

  function renderUpcomingStrip(leaves) {
    const todayIso = new Date().toISOString().slice(0, 10);
    const upcoming = leaves.filter((l) => (l.status || "").toLowerCase() === "approved" && (l.from || "") >= todayIso);
    const $strip = $("#upcoming-leaves-strip");
    if (upcoming.length === 0) {
      $("#next-leave-chip").addClass("hidden");
      $strip.addClass("hidden");
      return;
    }

    const first = upcoming[0];
    $("#next-leave-chip").removeClass("hidden");
    $("#next-leave-text").text(`Next approved leave: ${fmtDate(first.from)}, ${relDateLabel(first.from)}`);

    $strip.removeClass("hidden").html(`
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-2.5">
          <span class="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-300">
            <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="17" rx="3"/><path d="M8 2v4M16 2v4M3 9.5h18"/></svg>
          </span>
          <div>
            <p class="text-xs font-bold text-slate-900 dark:text-white">Upcoming Approved Time Off</p>
            <p class="text-[11px] text-slate-500 dark:text-slate-400">Your scheduled leaves at a glance</p>
          </div>
        </div>
        <div class="flex flex-wrap gap-2">
          ${upcoming.map((l) => `
            <span class="inline-flex items-center gap-2 rounded-full border border-emerald-200/80 bg-emerald-50/70 px-3 py-1 text-[11px] font-semibold text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/12 dark:text-emerald-300">
              <span>${esc(l.type)}</span>
              <span class="tabular-nums opacity-75">${fmtDate(l.from)}</span>
              <span class="rounded-full bg-white/80 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-slate-800 dark:text-emerald-300">${relDateLabel(l.from)}</span>
            </span>
          `).join("")}
        </div>
      </div>
    `);
  }

  function renderTable() {
    const q = searchQuery.trim().toLowerCase();
    const filtered = currentLeaves.filter((l) => {
      const s = (l.status || "Pending").toLowerCase();
      const normStatus = s === "declined" ? "rejected" : s;
      if (statusFilter !== "all" && normStatus !== statusFilter) return false;
      if (typeFilter !== "all" && !(l.type || "").toLowerCase().includes(typeFilter)) return false;
      if (q && !(l.reason || "").toLowerCase().includes(q) && !(l.from || "").toLowerCase().includes(q) && !(l.type || "").toLowerCase().includes(q)) return false;
      return true;
    });

    const $tbody = $("#leaves-tbody").empty();
    const $mobile = $("#leaves-mobile-cards").empty();

    if (filtered.length === 0) {
      const empty = `
        <div class="flex flex-col items-center justify-center py-12 text-center">
          <svg class="animate-float h-11 w-11 text-slate-300 dark:text-slate-600" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24">
            <rect x="3" y="4" width="18" height="17" rx="3"/><path d="M8 2v4M16 2v4M3 9.5h18"/>
          </svg>
          <p class="mt-3 text-sm font-bold text-slate-700 dark:text-slate-200">No matching leave requests</p>
          <p class="mt-0.5 text-xs text-slate-400">Try clearing your search or status filter.</p>
        </div>`;
      $tbody.append(`<tr><td colspan="6">${empty}</td></tr>`);
      $mobile.html(empty);
      return;
    }

    const todayIso = new Date().toISOString().slice(0, 10);

    filtered.forEach((l, i) => {
      const s = (l.status || "Pending").toLowerCase();
      const accent = s === "approved" ? "#10B981" : (s === "rejected" || s === "declined") ? "#F43F5E" : "#F59E0B";
      const isUpcoming = (l.from || "") >= todayIso && s === "approved";
      const rangeHtml = l.from === l.to
        ? `<div class="tabular-nums font-semibold text-slate-800 dark:text-slate-100">${fmtDate(l.from)}</div>`
        : `<div class="tabular-nums font-semibold text-slate-800 dark:text-slate-100">${fmtDate(l.from)} <span class="text-slate-400">&rarr;</span> ${fmtDate(l.to)}</div>`;
      const relHtml = `<div class="mt-0.5 flex items-center gap-1.5 text-[10px] text-slate-400">
        <span>${relDateLabel(l.from)}</span>
        ${isUpcoming ? '<span class="rounded-full bg-emerald-500/15 px-1.5 py-0.5 font-bold text-emerald-700 dark:text-emerald-300">Upcoming</span>' : ""}
      </div>`;

      const finalStepLabel = s === "approved" ? "Approved" : (s === "rejected" || s === "declined") ? "Rejected" : "Awaiting";
      const finalStepColor = s === "approved" ? "bg-emerald-500" : (s === "rejected" || s === "declined") ? "bg-rose-500" : "bg-amber-400";

      $tbody.append(`
        <tr class="leave-main-row da-ledger-row modal-stagger-item cursor-pointer hover:bg-slate-50/80 dark:hover:bg-slate-800/45" data-row-idx="${i}" style="--row-accent:${accent}; animation-delay:${i * 35}ms;">
          <td class="whitespace-nowrap px-6 py-4">${typeChipHtml(l.type)}</td>
          <td class="whitespace-nowrap px-4 py-4">${shiftIndicatorHtml(l.shift)}</td>
          <td class="whitespace-nowrap px-4 py-4 text-xs">${rangeHtml}${relHtml}</td>
          <td class="whitespace-nowrap px-4 py-4">
            <span class="tabular-nums inline-flex h-7 min-w-[34px] items-center justify-center rounded-lg bg-slate-100 px-2 text-xs font-extrabold text-slate-800 dark:bg-slate-800 dark:text-white">${esc(l.days ?? "—")}</span>
          </td>
          <td class="max-w-xs truncate px-4 py-4 text-xs text-slate-600 dark:text-slate-300" title="${esc(l.reason || "")}">${esc(l.reason || "—")}</td>
          <td class="whitespace-nowrap px-6 py-4 text-right">${statusBadge(l.status)}</td>
        </tr>
        <tr id="leave-detail-${i}" class="leave-detail-row hidden">
          <td colspan="6" class="px-6 py-4">
            <div class="grid grid-cols-1 gap-4 md:grid-cols-12">
              <div class="md:col-span-7">
                <p class="text-[11px] font-bold text-slate-500 dark:text-slate-400">Full Reason</p>
                <p class="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-200">${esc(l.reason || "No reason provided.")}</p>
              </div>
              <div class="md:col-span-5">
                <p class="text-[11px] font-bold text-slate-500 dark:text-slate-400">Approval Timeline</p>
                <div class="mt-2 flex items-center gap-2 text-[10px] font-semibold">
                  <span class="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300"><span class="h-2 w-2 rounded-full bg-emerald-500"></span>Applied</span>
                  <span class="h-0.5 flex-1 rounded bg-slate-200 dark:bg-slate-700"></span>
                  <span class="inline-flex items-center gap-1 text-indigo-700 dark:text-indigo-300"><span class="h-2 w-2 rounded-full bg-indigo-500"></span>Reviewed</span>
                  <span class="h-0.5 flex-1 rounded bg-slate-200 dark:bg-slate-700"></span>
                  <span class="inline-flex items-center gap-1 text-slate-700 dark:text-slate-200"><span class="h-2 w-2 rounded-full ${finalStepColor}"></span>${finalStepLabel}</span>
                </div>
                <p class="mt-2 text-[10px] text-slate-400">Approver: <strong class="text-slate-600 dark:text-slate-300">${esc(approverName)}</strong>${l.createdAt ? ` · Applied ${fmtDate(String(l.createdAt).slice(0, 10))}` : ""}</p>
              </div>
            </div>
          </td>
        </tr>
      `);

      $mobile.append(`
        <div class="modal-stagger-item rounded-2xl border border-slate-200/70 bg-white/85 p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/70" style="animation-delay:${i * 35}ms;">
          <div class="flex items-center justify-between gap-2">
            ${typeChipHtml(l.type)}
            ${statusBadge(l.status)}
          </div>
          <div class="mt-2.5 flex items-center justify-between text-xs">
            ${rangeHtml}
            <span class="tabular-nums font-bold text-slate-700 dark:text-slate-200">${esc(l.days)} day(s)</span>
          </div>
          <p class="mt-2 text-xs text-slate-500 dark:text-slate-400">${esc(l.reason || "—")}</p>
        </div>
      `);
    });
  }

  function renderPaginationNumbers(curr, total) {
    const $wrap = $("#pagination-numbers").empty();
    const pages = [];
    for (let p = Math.max(1, curr - 1); p <= Math.min(total, curr + 1); p++) pages.push(p);
    pages.forEach((p) => {
      const active = p === curr;
      $wrap.append(`
        <button type="button" data-page="${p}" class="page-num-btn tabular-nums h-8 w-8 rounded-full text-xs font-bold transition ${active ? "bg-indigo-600 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"}">${p}</button>
      `);
    });
  }

  async function loadLeaves(page = 1) {
    currentPage = page;
    $("#leaves-content").addClass("hidden");
    $("#leaves-loading").removeClass("hidden");

    try {
      const res = await window.Api.get("/Leave-GetHistory", { page, limit });
      const payload = res?.payload || {
        leaves: [],
        casualLeave: 0,
        sickLeave: 0,
        compoff: 0,
        unpaid: 0,
        linemanager: null,
        pagination: { totalRecords: 0, totalPages: 1, currentPage: page, limit }
      };
      currentPayload = payload;
      currentLeaves = Array.isArray(payload.leaves) ? payload.leaves : [];
    } catch (err) {
      currentPayload = {
        leaves: [],
        casualLeave: 0,
        sickLeave: 0,
        compoff: 0,
        unpaid: 0,
        linemanager: null,
        pagination: { totalRecords: 0, totalPages: 1, currentPage: page, limit }
      };
      currentLeaves = [];
      if (window.UI?.toast) {
        window.UI.toast(err?.message || "Failed to load leave history.", "error");
      }
    }

    const casual = Number(currentPayload.casualLeave ?? 0);
    const sick = Number(currentPayload.sickLeave ?? 0);
    const compoff = Number(currentPayload.compoff ?? 0);
    const unpaid = Number(currentPayload.unpaid ?? 0);

    animateNumber($("#bal-casual"), casual, casual % 1 ? 1 : 0);
    animateNumber($("#bal-sick"), sick, sick % 1 ? 1 : 0);
    animateNumber($("#bal-compoff"), compoff, compoff % 1 ? 1 : 0);
    animateNumber($("#bal-unpaid"), unpaid, unpaid % 1 ? 1 : 0);

    $("#bar-casual").css("width", `${Math.min(100, Math.round((casual / 12) * 100))}%`);
    $("#bar-sick").css("width", `${Math.min(100, Math.round((sick / 12) * 100))}%`);
    $("#bar-compoff").css("width", `${Math.min(100, Math.round((compoff / 6) * 100))}%`);
    $("#bar-unpaid").css("width", `${Math.min(100, Math.round((unpaid / 12) * 100))}%`);

    $("#hint-casual").text(casual > 0 ? "Days available · of 12" : "No balance left");
    $("#hint-sick").text(sick > 0 ? "Days available · of 12" : "No balance left");
    $("#hint-compoff").text(compoff > 0 ? "Days available" : "No balance left");
    $("#modal-bal-earned").text(`${casual} days left`);
    $("#modal-bal-sick").text(`${sick} days left`);

    const lm = currentPayload.linemanager;
    approverName = lm ? [lm.fName, lm.lName].filter(Boolean).join(" ") : "Not assigned";
    const lmInit = approverName.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "LM";
    $("#approver-avatar").text(lmInit);
    // $("#line-manager-label").text(`Approver: ${approverName}`);

    const pagination = currentPayload.pagination || { totalRecords: currentLeaves.length, totalPages: 1, currentPage: 1 };
    totalPages = pagination.totalPages || 1;
    $("#leaves-total-badge").text(`${pagination.totalRecords} ${pagination.totalRecords === 1 ? "record" : "records"}`);
    $("#pagination-info").text(`Page ${pagination.currentPage} of ${totalPages}`);
    $("#btn-prev-page").prop("disabled", pagination.currentPage <= 1);
    $("#btn-next-page").prop("disabled", pagination.currentPage >= totalPages);
    renderPaginationNumbers(pagination.currentPage, totalPages);

    $("#leaves-loading").addClass("hidden");
    $("#leaves-content").removeClass("hidden");

    renderCharts(currentPayload, currentLeaves);
    renderUpcomingStrip(currentLeaves);
    renderTable();
  }

  // --- Filters & Expand Row ---
  $(document).on("click", ".leave-main-row", function () {
    const idx = $(this).data("row-idx");
    $(`#leave-detail-${idx}`).toggleClass("hidden");
  });

  $(document).on("click", ".donut-legend-btn", function () {
    const seg = $(this).data("seg");
    if (hiddenSegments.has(seg)) hiddenSegments.delete(seg);
    else hiddenSegments.add(seg);
    renderCharts(currentPayload, currentLeaves);
  });

  $(".chart-scope-btn").on("click", function () {
    $(".chart-scope-btn").removeClass("bg-indigo-600 text-white").addClass("text-slate-500 dark:text-slate-300");
    $(this).addClass("bg-indigo-600 text-white").removeClass("text-slate-500 dark:text-slate-300");
    renderCharts(currentPayload, currentLeaves);
  });

  $(".leave-status-chip").on("click", function () {
    statusFilter = $(this).data("status-filter");
    $(".leave-status-chip")
      .removeClass("bg-indigo-600 text-white shadow-sm")
      .addClass("border border-slate-200 bg-white/70 text-slate-600 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300");
    $(this)
      .addClass("bg-indigo-600 text-white shadow-sm")
      .removeClass("border border-slate-200 bg-white/70 text-slate-600 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300");
    renderTable();
  });

  $("#leaves-type-filter").on("change", function () {
    typeFilter = $(this).val();
    renderTable();
  });
  $("#leaves-search").on("input", function () {
    searchQuery = $(this).val();
    renderTable();
  });

  $("#btn-prev-page").on("click", () => currentPage > 1 && loadLeaves(currentPage - 1));
  $("#btn-next-page").on("click", () => currentPage < totalPages && loadLeaves(currentPage + 1));
  $(document).on("click", ".page-num-btn", function () {
    const p = parseInt($(this).data("page"), 10);
    if (p && p !== currentPage) loadLeaves(p);
  });

  // --- Enhanced Apply Leave Modal ---
  const TYPE_ACTIVE = {
    Earned: "border-indigo-500 bg-indigo-50/70 shadow-sm dark:bg-indigo-500/15",
    Sick: "border-emerald-500 bg-emerald-50/70 shadow-sm dark:bg-emerald-500/15",
    LOP: "border-rose-500 bg-rose-50/70 shadow-sm dark:bg-rose-500/15"
  };

  function selectLeaveType(type) {
    $("#leave-type").val(type);
    $("#leave-type-warning").toggleClass("hidden", type !== "LOP");
    $(".leave-type-card").each(function () {
      const t = $(this).data("leave-type");
      const active = t === type;
      $(this).toggleClass("is-selected", active);
      $(this).find(".type-check").toggleClass("hidden", !active).toggleClass("flex", active);
      if (active) {
        $(this).attr("class", `leave-type-card is-selected group relative flex flex-col items-start rounded-2xl border-2 p-3.5 text-left transition-all ${TYPE_ACTIVE[t]}`);
      } else {
        $(this).attr("class", "leave-type-card group relative flex flex-col items-start rounded-2xl border-2 border-slate-200 bg-white p-3.5 text-left transition-all hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800/60");
      }
    });
    updateDurationPreview();
  }

  function positionShiftPill() {
    const $active = $(".shift-btn.is-active");
    if (!$active.length || !$active[0]) return;
    $("#shift-pill").css({
      width: `${$active[0].offsetWidth}px`,
      transform: `translateX(${$active[0].offsetLeft - 4}px)`
    });
  }

  function selectShift(shift) {
    $("#leave-shift").val(shift);
    $(".shift-btn").each(function () {
      const active = $(this).data("shift") === shift;
      $(this).toggleClass("is-active font-bold text-slate-900 dark:text-white", active)
             .toggleClass("font-medium text-slate-500 dark:text-slate-400", !active);
    });
    requestAnimationFrame(positionShiftPill);
    updateDurationPreview();
  }

  function updateDurationPreview() {
    const fromVal = $("#leave-from").val();
    const toVal = $("#leave-to").val();
    const $preview = $("#leave-duration-preview");
    if (!fromVal || !toVal) {
      $preview.addClass("hidden").removeClass("flex");
      return;
    }
    const start = new Date(`${fromVal}T00:00:00`);
    const end = new Date(`${toVal}T00:00:00`);
    if (end < start) {
      $preview.addClass("hidden").removeClass("flex");
      return;
    }
    let days = Math.round((end - start) / 86400000) + 1;
    if ($("#leave-shift").val() !== "Full Day") days *= 0.5;

    $("#leave-duration-value").text(`${days} ${days === 1 ? "day" : "days"}`);

    const type = $("#leave-type").val();
    const avail = type === "Earned" ? Number(currentPayload.casualLeave ?? 0)
                : type === "Sick" ? Number(currentPayload.sickLeave ?? 0)
                : null;

    if (avail === null) {
      $("#leave-balance-after").text("Unpaid leave — does not deduct from paid balance.");
      $("#leave-balance-after-bar").css("width", "100%").attr("class", "h-full rounded-full bg-rose-500 transition-all duration-500");
    } else {
      const after = avail - days;
      const pct = avail > 0 ? Math.max(0, Math.min(100, Math.round((Math.max(0, after) / avail) * 100))) : 0;
      if (after < 0) {
        $("#leave-balance-after").html(`<span class="font-bold text-rose-600">Exceeds balance by ${Math.abs(after)} day(s)</span>`);
        $("#leave-balance-after-bar").css("width", "100%").attr("class", "h-full rounded-full bg-rose-500 transition-all duration-500");
      } else {
        $("#leave-balance-after").text(`Balance after this request: ${after} ${after === 1 ? "day" : "days"}`);
        $("#leave-balance-after-bar").css("width", `${pct}%`).attr("class", "h-full rounded-full bg-indigo-500 transition-all duration-500");
      }
    }

    $preview.removeClass("hidden").addClass("flex");
  }

  $(document).on("click", ".leave-type-card", function () { selectLeaveType($(this).data("leave-type")); });
  $(document).on("click", ".shift-btn", function () { selectShift($(this).data("shift")); });
  $("#leave-from, #leave-to").on("change", updateDurationPreview);

  $("#leave-reason").on("input", function () {
    $("#reason-char-count").text(`${$(this).val().length} / 300`);
    $("#leave-form-error").addClass("hidden");
  });

  $(".reason-quick-chip").on("click", function () {
    const text = $(this).text();
    $("#leave-reason").val(text).trigger("input").focus();
  });

  let templateSearchQuery = "";
  let templateCategoryFilter = "all";

  function getTemplateCategoryMeta(cat) {
    const c = (cat || "").toLowerCase();
    if (c === "health") {
      return {
        pill: "bg-emerald-500/12 text-emerald-700 ring-emerald-500/20 dark:bg-emerald-400/15 dark:text-emerald-300",
        hover: "hover:border-emerald-300 hover:shadow-emerald-500/10",
        icon: `<svg class="h-3 w-3" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"/></svg>`
      };
    }
    if (c === "family") {
      return {
        pill: "bg-indigo-500/12 text-indigo-700 ring-indigo-500/20 dark:bg-indigo-400/15 dark:text-indigo-300",
        hover: "hover:border-indigo-300 hover:shadow-indigo-500/10",
        icon: `<svg class="h-3 w-3" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M17 20h5v-2a4 4 0 00-3-3.87M9 20H4v-2a4 4 0 013-3.87m6-4a4 4 0 11-8 0 4 4 0 018 0zm6 0a3 3 0 11-6 0"/></svg>`
      };
    }
    return {
      pill: "bg-violet-500/12 text-violet-700 ring-violet-500/20 dark:bg-violet-400/15 dark:text-violet-300",
      hover: "hover:border-violet-300 hover:shadow-violet-500/10",
      icon: `<svg class="h-3 w-3" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path stroke-linecap="round" d="M6 20v-1a6 6 0 0112 0v1"/></svg>`
    };
  }

  function renderTemplateCategories() {
    const uniqueCats = [...new Set(LEAVE_TEMPLATES.map((t) => t.category).filter(Boolean))];
    const cats = ["all", ...uniqueCats];
    const $wrap = $("#leave-template-categories").empty();
    cats.forEach((cat) => {
      const active = templateCategoryFilter === cat;
      const label = cat === "all" ? "All" : cat;
      $wrap.append(`
        <button type="button" data-tpl-cat="${esc(cat)}" class="tpl-cat-chip rounded-full px-3 py-1.5 text-[11px] font-semibold transition active:scale-95 ${active ? "bg-indigo-600 text-white shadow-sm" : "border border-slate-200/90 bg-white/90 text-slate-600 hover:border-indigo-200 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"}">
          ${esc(label)}
        </button>
      `);
    });
  }

  function renderTemplates() {
    const $list = $("#leave-template-list").empty();
    const q = templateSearchQuery.trim().toLowerCase();

    const filtered = LEAVE_TEMPLATES.filter((t) => {
      if (templateCategoryFilter !== "all" && t.category !== templateCategoryFilter) return false;
      if (q) {
        const hay = `${t.title} ${t.category} ${t.header || ""} ${t.body || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    $("#leave-template-count").text(`${filtered.length} ${filtered.length === 1 ? "template" : "templates"}`);
    $("#leave-template-search-clear").toggleClass("hidden", !q).toggleClass("flex", !!q);

    if (filtered.length === 0) {
      $list.append(`
        <div class="col-span-full flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 py-12 text-center dark:border-slate-700 dark:bg-slate-800/40">
          <svg class="h-10 w-10 text-slate-300 dark:text-slate-600" fill="none" stroke="currentColor" stroke-width="1.6" viewBox="0 0 24 24">
            <circle cx="11" cy="11" r="7" />
            <path stroke-linecap="round" d="M20 20l-3.5-3.5" />
          </svg>
          <p class="mt-3 text-sm font-bold text-slate-700 dark:text-slate-200">No templates match "${esc(templateSearchQuery)}"</p>
          <p class="mt-0.5 text-xs text-slate-400">Try a different keyword or switch the category filter.</p>
          <button type="button" id="leave-template-reset-filters" class="mt-3 rounded-full bg-indigo-50 px-3.5 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-600 hover:text-white dark:bg-indigo-500/15 dark:text-indigo-300">Clear filters</button>
        </div>
      `);
      return;
    }

    filtered.forEach((t, idx) => {
      const meta = getTemplateCategoryMeta(t.category);
      const filledBody = t.body
        .replace(/{manager}/g, approverName)
        .replace(/{employee}/g, "Afshan")
        .replace(/{employeeId}/g, "EMP-001")
        .replace(/{department}/g, "Human Resources")
        .replace(/{date}/g, $("#leave-from").val() || "____")
        .replace(/{festival}/g, "the festival");

      const previewLine = filledBody.replace(/\s*\n+\s*/g, " ").trim();

      $list.append(`
        <button type="button" data-template-id="${t.id}" style="animation-delay:${Math.min(idx * 30, 240)}ms" class="template-card modal-stagger-item group relative flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-slate-50/60 hover:shadow-md ${meta.hover} active:scale-[0.99] dark:border-slate-700/80 dark:bg-slate-800/60 dark:hover:bg-slate-800">
          <div>
            <div class="flex items-center justify-between gap-2">
              <span class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ring-inset ${meta.pill}">
                ${meta.icon}
                ${esc(t.category)}
              </span>
              <span class="text-[11px] font-semibold text-indigo-600 opacity-0 transition-all duration-200 group-hover:translate-x-0.5 group-hover:opacity-100 dark:text-indigo-400">
                Use &rarr;
              </span>
            </div>
            <h4 class="mt-2.5 text-sm font-bold text-slate-900 transition-colors group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-300">${esc(t.title)}</h4>
            <p class="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400" style="display:-webkit-box; -webkit-line-clamp:3; -webkit-box-orient:vertical; overflow:hidden;">
              ${esc(previewLine)}
            </p>
          </div>
          <div class="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[10px] font-medium text-slate-400 dark:border-slate-700/60">
            <span class="truncate pr-2">${esc((t.header || "").replace(/^Subject:\s*/i, ""))}</span>
            <span class="shrink-0 font-semibold text-slate-500 dark:text-slate-300">Insert</span>
          </div>
        </button>
      `);
    });
  }

  function openTemplateView() {
    templateSearchQuery = "";
    templateCategoryFilter = "all";
    $("#leave-template-search").val("");
    renderTemplateCategories();
    renderTemplates();
    $("#leave-modal-panel").removeClass("max-w-xl").addClass("max-w-4xl");
    $("#leave-form-view").addClass("hidden");
    $("#leave-success-view").addClass("hidden").removeClass("flex");
    $("#leave-template-view").removeClass("hidden").addClass("flex");
    setTimeout(() => $("#leave-template-search").focus(), 120);
  }

  function closeTemplateView() {
    $("#leave-template-view").addClass("hidden").removeClass("flex");
    $("#leave-modal-panel").removeClass("max-w-4xl").addClass("max-w-xl");
    $("#leave-form-view").removeClass("hidden");
  }

  function openModal() {
    $("#leave-form")[0].reset();
    $("#reason-char-count").text("0 / 300");
    $("#leave-form-error").addClass("hidden");
    $("#leave-modal-panel").removeClass("max-w-4xl").addClass("max-w-xl");
    $("#leave-template-view").addClass("hidden").removeClass("flex");
    $("#leave-form-view").removeClass("hidden");
    $("#leave-success-view").addClass("hidden").removeClass("flex");
    selectLeaveType("Earned");
    selectShift("Full Day");
    $("#leave-duration-preview").addClass("hidden").removeClass("flex");

    const $modal = $("#leave-modal");
    const $panel = $("#leave-modal-panel");
    $modal.removeClass("hidden").addClass("flex");
    requestAnimationFrame(() => {
      $panel.addClass("is-open");
      setTimeout(positionShiftPill, 80);
    });
  }

  function closeModal() {
    const $panel = $("#leave-modal-panel");
    $panel.removeClass("is-open");
    setTimeout(() => {
      $("#leave-modal").addClass("hidden").removeClass("flex");
      $("#leave-modal-panel").removeClass("max-w-4xl").addClass("max-w-xl");
    }, 200);
  }

  $("#btn-apply-leave").on("click", openModal);
  $("#leave-modal-close, #leave-cancel, #leave-template-close, #leave-template-cancel").on("click", closeModal);
  $("#leave-modal").on("click", function (e) { if (e.target === this) closeModal(); });
  $("#leave-template-link").on("click", function (e) { e.preventDefault(); openTemplateView(); });
  $("#leave-template-back, #leave-template-back-footer").on("click", closeTemplateView);

  $("#leave-template-search").on("input", function () {
    templateSearchQuery = $(this).val();
    renderTemplates();
  });
  $("#leave-template-search-clear").on("click", function () {
    templateSearchQuery = "";
    $("#leave-template-search").val("").focus();
    renderTemplates();
  });
  $(document).on("click", ".tpl-cat-chip", function () {
    templateCategoryFilter = $(this).data("tpl-cat");
    renderTemplateCategories();
    renderTemplates();
  });
  $(document).on("click", "#leave-template-reset-filters", function () {
    templateSearchQuery = "";
    templateCategoryFilter = "all";
    $("#leave-template-search").val("").focus();
    renderTemplateCategories();
    renderTemplates();
  });

  $(document).on("click", "[data-template-id]", function () {
    const tpl = LEAVE_TEMPLATES.find((t) => t.id === $(this).data("template-id"));
    if (!tpl) return;
    const currentUser = window.Auth?.getUser?.() || {};
    const currentUserEmail = currentUser.email || "Employee";
    const body = tpl.body
      .replace(/{manager}/g, "Afshan")
      .replace(/{employee}/g, currentUserEmail)
      .replace(/{employeeId}/g, "EMP-001")
      .replace(/{department}/g, "Human Resources")
      .replace(/{date}/g, $("#leave-from").val() || "____")
      .replace(/{festival}/g, "the festival");
    $("#leave-reason").val(body).trigger("input").focus();
    closeTemplateView();
    window.UI?.toast?.(`Inserted "${tpl.title}" template`, "success");
  });
  $(document).on("keydown.leaveModal", (e) => {
    if (e.key === "Escape" && !$("#leave-modal").hasClass("hidden")) {
      if (!$("#leave-template-view").hasClass("hidden")) {
        closeTemplateView();
      } else {
        closeModal();
      }
    }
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
      $("#leave-form-error").text("Please select dates and provide a brief reason.").removeClass("hidden");
      $("#leave-modal-panel").removeClass("animate-shake-once");
      void $("#leave-modal-panel")[0].offsetWidth;
      $("#leave-modal-panel").addClass("animate-shake-once");
      return;
    }

    if (new Date(form.to) < new Date(form.from)) {
      $("#leave-form-error").text("To date cannot be earlier than From date.").removeClass("hidden");
      $("#leave-modal-panel").removeClass("animate-shake-once");
      void $("#leave-modal-panel")[0].offsetWidth;
      $("#leave-modal-panel").addClass("animate-shake-once");
      return;
    }

    $("#leave-submit").prop("disabled", true);
    $("#leave-submit-text").text("Submitting...");

    try {
      const res = await window.Api.post("/Leave-CreateRequest", { form }, { showLoader: true, loaderText: "Submitting request..." });
      const successMsg = res?.message || `Request sent to ${approverName} for approval.`;
      $("#leave-form-view").addClass("hidden");
      $("#leave-success-msg").text(successMsg);
      $("#leave-success-view").removeClass("hidden").addClass("flex");
      window.UI.toast(successMsg, "success");
      setTimeout(async () => {
        closeModal();
        // --- Custom Animated Calendar Popover ---
  const DP_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  let dpActiveTarget = null;
  let dpYear = new Date().getFullYear();
  let dpMonth = new Date().getMonth();

  function toIsoDate(y, m, d) {
    return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }

  function renderDp() {
    $("#dp-month-label").text(`${DP_MONTHS[dpMonth]} ${dpYear}`);
    const $days = $("#dp-days").empty();
    const firstDow = new Date(dpYear, dpMonth, 1).getDay();
    const daysInMonth = new Date(dpYear, dpMonth + 1, 0).getDate();
    const fromVal = $("#leave-from").val();
    const toVal = $("#leave-to").val();
    const todayIso = toIsoDate(new Date().getFullYear(), new Date().getMonth(), new Date().getDate());

    for (let i = 0; i < firstDow; i++) {
      $days.append('<div class="h-8"></div>');
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = toIsoDate(dpYear, dpMonth, d);
      const isFrom = iso === fromVal;
      const isTo = iso === toVal;
      const inRange = fromVal && toVal && iso > fromVal && iso < toVal;
      const isToday = iso === todayIso;

      let cls = "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800";
      if (isFrom) cls = "bg-indigo-600 text-white font-bold shadow-sm";
      else if (isTo) cls = "bg-emerald-600 text-white font-bold shadow-sm";
      else if (inRange) cls = "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200";
      else if (isToday) cls += " ring-1 ring-indigo-400";

      $days.append(`<button type="button" data-dp-date="${iso}" class="tabular-nums flex h-8 w-full items-center justify-center rounded-lg text-xs transition-transform duration-150 hover:scale-105 ${cls}">${d}</button>`);
    }
  }

  function openDp(targetId) {
    dpActiveTarget = targetId;
    const existing = $(`#${targetId}`).val();
    if (existing && /^\d{4}-\d{2}-\d{2}$/.test(existing)) {
      const [y, m] = existing.split("-").map(Number);
      dpYear = y;
      dpMonth = m - 1;
    }
    const $dp = $("#custom-dp");
    $dp.toggleClass("sm:left-0 sm:right-auto", targetId === "leave-from");
    $dp.toggleClass("sm:left-auto sm:right-0", targetId === "leave-to");
    renderDp();
    $dp.removeClass("hidden");
    requestAnimationFrame(() => $dp.removeClass("scale-95 opacity-0").addClass("scale-100 opacity-100"));
  }

  function closeDp() {
    const $dp = $("#custom-dp");
    $dp.removeClass("scale-100 opacity-100").addClass("scale-95 opacity-0");
    setTimeout(() => $dp.addClass("hidden"), 150);
  }

  $(document).on("click", ".dp-trigger", function (e) {
    e.stopPropagation();
    openDp($(this).data("dp-target"));
  });
  $("#dp-prev").on("click", (e) => { e.stopPropagation(); dpMonth--; if (dpMonth < 0) { dpMonth = 11; dpYear--; } renderDp(); });
  $("#dp-next").on("click", (e) => { e.stopPropagation(); dpMonth++; if (dpMonth > 11) { dpMonth = 0; dpYear++; } renderDp(); });
  $("#dp-close").on("click", (e) => { e.stopPropagation(); closeDp(); });
  $("#dp-today").on("click", (e) => {
    e.stopPropagation();
    if (!dpActiveTarget) return;
    const t = new Date();
    $(`#${dpActiveTarget}`).val(toIsoDate(t.getFullYear(), t.getMonth(), t.getDate())).trigger("change");
    closeDp();
  });
  $(document).on("click", "[data-dp-date]", function (e) {
    e.stopPropagation();
    if (!dpActiveTarget) return;
    const iso = $(this).data("dp-date");
    $(`#${dpActiveTarget}`).val(iso).trigger("change");
    closeDp();
  });
  $(document).on("click.customDp", function (e) {
    if (!$(e.target).closest("#custom-dp, .dp-trigger").length) closeDp();
  });

  await loadLeaves(1);
      }, 1500);
    } catch {
      // Api already shows error toast
    } finally {
      $("#leave-submit").prop("disabled", false);
      $("#leave-submit-text").text("Submit request");
    }
  });

  // --- Custom Animated Calendar Popover ---
  const DP_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  let dpActiveTarget = null;
  let dpYear = new Date().getFullYear();
  let dpMonth = new Date().getMonth();

  function toIsoDate(y, m, d) {
    return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }

  function renderDp() {
    $("#dp-month-label").text(`${DP_MONTHS[dpMonth]} ${dpYear}`);
    const $days = $("#dp-days").empty();
    const firstDow = new Date(dpYear, dpMonth, 1).getDay();
    const daysInMonth = new Date(dpYear, dpMonth + 1, 0).getDate();
    const fromVal = $("#leave-from").val();
    const toVal = $("#leave-to").val();
    const todayIso = toIsoDate(new Date().getFullYear(), new Date().getMonth(), new Date().getDate());

    for (let i = 0; i < firstDow; i++) {
      $days.append('<div class="h-8"></div>');
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = toIsoDate(dpYear, dpMonth, d);
      const isFrom = iso === fromVal;
      const isTo = iso === toVal;
      const inRange = fromVal && toVal && iso > fromVal && iso < toVal;
      const isToday = iso === todayIso;

      let cls = "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800";
      if (isFrom) cls = "bg-indigo-600 text-white font-bold shadow-sm";
      else if (isTo) cls = "bg-emerald-600 text-white font-bold shadow-sm";
      else if (inRange) cls = "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200";
      else if (isToday) cls += " ring-1 ring-indigo-400";

      $days.append(`<button type="button" data-dp-date="${iso}" class="tabular-nums flex h-8 w-full items-center justify-center rounded-lg text-xs transition-transform duration-150 hover:scale-105 ${cls}">${d}</button>`);
    }
  }

  function openDp(targetId) {
    dpActiveTarget = targetId;
    const existing = $(`#${targetId}`).val();
    if (existing && /^\d{4}-\d{2}-\d{2}$/.test(existing)) {
      const [y, m] = existing.split("-").map(Number);
      dpYear = y;
      dpMonth = m - 1;
    }
    const $dp = $("#custom-dp");
    $dp.toggleClass("sm:left-0 sm:right-auto", targetId === "leave-from");
    $dp.toggleClass("sm:left-auto sm:right-0", targetId === "leave-to");
    renderDp();
    $dp.removeClass("hidden");
    requestAnimationFrame(() => $dp.removeClass("scale-95 opacity-0").addClass("scale-100 opacity-100"));
  }

  function closeDp() {
    const $dp = $("#custom-dp");
    $dp.removeClass("scale-100 opacity-100").addClass("scale-95 opacity-0");
    setTimeout(() => $dp.addClass("hidden"), 150);
  }

  $(document).on("click", ".dp-trigger", function (e) {
    e.stopPropagation();
    openDp($(this).data("dp-target"));
  });
  $("#dp-prev").on("click", (e) => { e.stopPropagation(); dpMonth--; if (dpMonth < 0) { dpMonth = 11; dpYear--; } renderDp(); });
  $("#dp-next").on("click", (e) => { e.stopPropagation(); dpMonth++; if (dpMonth > 11) { dpMonth = 0; dpYear++; } renderDp(); });
  $("#dp-close").on("click", (e) => { e.stopPropagation(); closeDp(); });
  $("#dp-today").on("click", (e) => {
    e.stopPropagation();
    if (!dpActiveTarget) return;
    const t = new Date();
    $(`#${dpActiveTarget}`).val(toIsoDate(t.getFullYear(), t.getMonth(), t.getDate())).trigger("change");
    closeDp();
  });
  $(document).on("click", "[data-dp-date]", function (e) {
    e.stopPropagation();
    if (!dpActiveTarget) return;
    const iso = $(this).data("dp-date");
    $(`#${dpActiveTarget}`).val(iso).trigger("change");
    closeDp();
  });
  $(document).on("click.customDp", function (e) {
    if (!$(e.target).closest("#custom-dp, .dp-trigger").length) closeDp();
  });

  await loadLeaves(1);
});