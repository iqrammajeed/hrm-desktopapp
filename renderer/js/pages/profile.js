$(async function () {
  await window.Layout.init({ activePage: "profile", title: "My Profile" });

  // Sync saved theme
  if (localStorage.getItem("voctrum-theme") === "dark") {
    document.documentElement.classList.add("dark");
  }

  let activeDocValue = "";

  function esc(val) {
    return $("<div>").text(val ?? "—").html();
  }

  function fmtDate(raw) {
    if (!raw) return "—";
    const d = new Date(raw);
    if (isNaN(d.getTime())) return String(raw);
    return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  }

  function fullName(obj) {
    if (!obj) return "—";
    if (typeof obj === "string") return obj;
    const joined = [obj.fName, obj.lName].filter(Boolean).join(" ").trim();
    return joined || obj.name || "—";
  }

  function maskValue(raw, visibleEnd = 4) {
    const str = String(raw || "").trim();
    if (!str) return "Not provided";
    if (str.length <= visibleEnd) return str;
    return "•".repeat(Math.max(4, str.length - visibleEnd)) + str.slice(-visibleEnd);
  }

  function infoTile(label, value, isMono = false) {
    return `
      <div class="rounded-2xl border border-slate-200/70 bg-slate-50/70 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/45">
        <dt class="text-[11px] font-semibold text-slate-400 dark:text-slate-500">${esc(label)}</dt>
        <dd class="mt-1 break-words text-xs font-bold text-slate-800 dark:text-slate-100 ${isMono ? "tabular-nums" : ""}" title="${esc(value)}">${esc(value)}</dd>
      </div>
    `;
  }

  function renderDocs(data) {
    const docs = [
      { key: "adhaar", title: "Aadhaar Card", sub: "Government identity proof", raw: data.adhaar, iconBg: "bg-indigo-500/12 text-indigo-600 dark:text-indigo-300" },
      { key: "pan", title: "PAN Card", sub: "Permanent Account Number", raw: data.pan, iconBg: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-300" }
    ];

    $("#pf-docs-grid").html(docs.map((doc) => {
      const hasVal = !!doc.raw && String(doc.raw).trim().length > 0;
      const masked = hasVal ? maskValue(doc.raw) : "Not uploaded";
      return `
        <div class="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/70 bg-slate-50/70 p-4 transition hover:border-indigo-200/80 dark:border-slate-800 dark:bg-slate-800/45">
          <div class="flex min-w-0 items-center gap-3">
            <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${doc.iconBg}">
              <svg class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <path d="M7 10h4M7 14h6" />
              </svg>
            </span>
            <div class="min-w-0">
              <p class="text-xs font-bold text-slate-900 dark:text-white">${esc(doc.title)}</p>
              <p class="tabular-nums mt-0.5 text-[11px] font-semibold tracking-wider text-slate-500 dark:text-slate-400">${esc(masked)}</p>
            </div>
          </div>
          <button type="button"
            data-doc-title="${esc(doc.title)}"
            data-doc-value="${esc(doc.raw || "")}"
            ${hasVal ? "" : "disabled"}
            class="btn-view-doc shrink-0 rounded-full bg-indigo-50 px-3.5 py-1.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200/80 transition hover:bg-indigo-600 hover:text-white active:scale-95 disabled:cursor-not-allowed disabled:opacity-45 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-400/30">
            ${hasVal ? "View Document" : "Unavailable"}
          </button>
        </div>
      `;
    }).join(""));
  }

  function renderProfile(data) {
    const name = fullName(data);
    const initials = name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0].toUpperCase())
      .join("") || "U";

    $("#pf-initials").text(initials);
    $("#pf-fullname").text(name);
    $("#pf-subtitle").text([data.department, data.grade ? `Grade ${data.grade}` : null, data.shift].filter(Boolean).join(" · ") || data.email || "—");
    $("#pf-empid-chip").text(`ID: ${data.empId || "—"}`);
    $("#pf-role-chip").text(data.role || "Employee");
    $("#pf-status-badge").text(data.employeeStatus || "EMPLOYED");
    $("#pf-live-status").text(data.status || "AVAILABLE");

    // Leave balances
    $("#pf-casual").text(data.casual ?? 0);
    $("#pf-sick").text(data.sick ?? 0);
    $("#pf-compoff").text(data.compoff ?? 0);
    $("#pf-unpaid").text(data.unpaid ?? 0);

    // Documents (with View Prompt)
    renderDocs(data);

    // Personal & Family Information (matches Employee.js schema)
    const personal = [
      ["Full Name", name],
      ["Work Email", data.email || "—"],
      ["Personal Email", data.pEmail || "—"],
      ["Phone Number", data.phone || "—", true],
      ["Emergency Phone", data.emgPhone || "—", true],
      ["Date of Birth", fmtDate(data.birth), true],
      ["Age", data.age != null ? `${data.age} yrs` : "—", true],
      ["Gender", data.gender ? data.gender.charAt(0).toUpperCase() + data.gender.slice(1) : "—"],
      ["Blood Group", data.blood || "—"],
      ["Marital Status", data.marital || "—"],
      ["Disability", data.disability || "None"],
      ["Father's Name", data.father || "—"],
      ["Mother's Name", data.mother || "—"],
      ["Occupation", data.occupation || "—"]
    ];
    $("#pf-personal-list").html(personal.map(([l, v, m]) => infoTile(l, v, m)).join(""));

    // Employment & Organization (matches Employee.js schema)
    const cabText = data.cab ? fullName(data.cab) : (data.cabStatus || "NONE");
    const work = [
      ["Employee ID", data.empId || "—", true],
      ["Organization", (data.organization || "voctrum").toUpperCase()],
      ["Department", data.department || "—"],
      ["Grade", data.grade || "—"],
      ["Shift", data.shift || "—"],
      ["Period", data.period || "—"],
      ["Employment Status", data.employeeStatus || "—"],
      ["Live Status", data.status || "—"],
      ["Join Date", fmtDate(data.joinDate), true],
      ["Line Manager", fullName(data.lineManager)],
      ["Client", data.client?.name || "—"],
      ["Cab Allocation", cabText],
      ["Last Password Update", fmtDate(data.lastPasswordUpdatedAt), true],
      ["End Date", fmtDate(data.endDate), true]
    ];
    $("#pf-work-list").html(work.map(([l, v, m]) => infoTile(l, v, m)).join(""));

    // Addresses
    const addresses = [
      ["Current Address", data.cAddress || "—"],
      ["Permanent Address", data.address || "—"],
      ["Zipcode", data.zipcode || "—", true]
    ];
    $("#pf-address-list").html(addresses.map(([l, v, m]) => infoTile(l, v, m)).join(""));

    // Policies
    const policies = Array.isArray(data.policy) ? data.policy.filter(Boolean) : [];
    if (policies.length > 0) {
      $("#pf-policies-section").removeClass("hidden");
      $("#pf-policies-list").html(
        policies.map((p) => `
          <span class="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/12 px-3 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-500/20 dark:bg-indigo-400/15 dark:text-indigo-300">
            <span class="h-1.5 w-1.5 rounded-full bg-indigo-500"></span>
            ${esc(p)}
          </span>
        `).join("")
      );
    } else {
      $("#pf-policies-section").addClass("hidden");
    }
  }

  // --- Sensitive Document View Prompt ---
  function openDocPrompt(title, value) {
    activeDocValue = value;
    $("#doc-prompt-title").text(`View ${title}`);
    $("#doc-prompt-desc").text(`Confirm you want to reveal your ${title} number on screen. Make sure nobody is looking over your shoulder.`);
    $("#doc-revealed-box, #doc-revealed-actions").addClass("hidden");
    $("#doc-prompt-actions").removeClass("hidden");
    $("#doc-revealed-value").text("—");

    const $modal = $("#doc-prompt-modal");
    $modal.removeClass("hidden").addClass("flex");
    requestAnimationFrame(() => $("#doc-prompt-panel").addClass("is-open"));
  }

  function closeDocPrompt() {
    activeDocValue = "";
    $("#doc-prompt-panel").removeClass("is-open");
    setTimeout(() => $("#doc-prompt-modal").addClass("hidden").removeClass("flex"), 180);
  }

  $(document).on("click", ".btn-view-doc", function () {
    const title = $(this).data("doc-title");
    const value = String($(this).data("doc-value") || "");
    if (!value) return;
    openDocPrompt(title, value);
  });

  $("#doc-prompt-confirm").on("click", () => {
    $("#doc-revealed-value").text(activeDocValue);
    $("#doc-prompt-desc").text("Sensitive information revealed. Close this prompt when finished.");
    $("#doc-prompt-actions").addClass("hidden");
    $("#doc-revealed-box, #doc-revealed-actions").removeClass("hidden");
  });

  $("#btn-copy-doc").on("click", async function () {
    if (!activeDocValue) return;
    try {
      await navigator.clipboard.writeText(activeDocValue);
      window.UI.toast("Document number copied!", "success");
    } catch {
      window.UI.toast("Could not copy automatically.", "warning");
    }
  });

  $("#doc-prompt-cancel, #doc-prompt-done").on("click", closeDocPrompt);
  $("#doc-prompt-modal").on("click", function (e) { if (e.target === this) closeDocPrompt(); });
  $(document).on("keydown.docPrompt", (e) => {
    if (e.key === "Escape" && !$("#doc-prompt-modal").hasClass("hidden")) closeDocPrompt();
  });

  async function loadProfile() {
    $("#profile-content").addClass("hidden");
    $("#profile-error").addClass("hidden");
    $("#profile-loading").removeClass("hidden");

    try {
      const res = await window.Api.get("/Account-Dashboard");
      if (!res?.employeeData) {
        throw new Error(res?.message || "Profile data unavailable.");
      }
      renderProfile(res.employeeData);
      $("#profile-loading").addClass("hidden");
      $("#profile-content").removeClass("hidden");
    } catch (err) {
      $("#profile-loading").addClass("hidden");
      $("#profile-error-msg").text(err?.message || "Unable to fetch profile details from server.");
      $("#profile-error").removeClass("hidden");
    }
  }

  $("#btn-retry-profile").on("click", loadProfile);
  await loadProfile();
});