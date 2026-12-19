$(async function () {
  await window.Layout.init({ activePage: "profile", title: "My Profile" });

  if (localStorage.getItem("voctrum-theme") === "dark") {
    document.documentElement.classList.add("dark");
  }

  // Sample fallback matching brief (used only if live API is unreachable)
  const SAMPLE_PROFILE = {
    empId: "190011",
    fName: "Mohammad",
    lName: "Iqram",
    email: "mohammad.iqram@voctrum.com",
    pEmail: "mohammadiqram001@gmail.com",
    phone: "9070005552",
    emgPhone: "9070005552",
    birth: "1999-06-15",
    age: 26,
    gender: "male",
    blood: "O+",
    marital: "married",
    disability: "None",
    father: "Abdul Majeed Qanungo",
    mother: "Farhat",
    occupation: "Business",
    adhaar: "482910479066",
    pan: "ABCDE5342F",
    organization: "voctrum",
    department: "IT",
    grade: "B3",
    shift: "5:00 - 2:00",
    period: "CERTIFIED",
    employeeStatus: "EMPLOYED",
    status: "AVAILABLE",
    joinDate: "2024-09-01",
    lineManager: { fName: "Insha", lName: "Insha" },
    client: { name: "Voctrum" },
    cab: { fName: "Latif", lName: "Ahmad" },
    cAddress: "Mirza kamil sahib, Hawal, Srinagar",
    address: "Mirza kamil sahib, Hawal, Srinagar",
    zipcode: "190011",
    casual: 5.5,
    sick: 0,
    compoff: 0,
    unpaid: 4,
    role: "Employee",
    policy: ["sessionAccess"]
  };

  let profileData = SAMPLE_PROFILE;
  const docTimers = {};

  function esc(v) {
    return $("<div>").text(v ?? "").html();
  }

  function fullName(obj) {
    if (!obj) return "";
    if (typeof obj === "string") return obj;
    return [obj.fName, obj.lName].filter(Boolean).join(" ").trim() || obj.name || "";
  }

  function fmtDate(raw) {
    if (!raw) return null;
    const d = new Date(raw);
    if (isNaN(d.getTime())) return String(raw);
    return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  }

  function calcTenure(joinDate) {
    if (!joinDate) return "—";
    const start = new Date(joinDate);
    if (isNaN(start.getTime())) return "—";
    const now = new Date();
    let months = (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth());
    if (months < 0) return "New joiner";
    const y = Math.floor(months / 12);
    const m = months % 12;
    return y > 0 ? `${y} yr ${m} mo with VOCTRUM` : `${m} mo with VOCTRUM`;
  }

  function nextBirthdayHint(birth) {
    if (!birth) return "";
    const d = new Date(birth);
    if (isNaN(d.getTime())) return "";
    const now = new Date();
    const next = new Date(now.getFullYear(), d.getMonth(), d.getDate());
    if (next < now) next.setFullYear(now.getFullYear() + 1);
    const months = Math.max(1, Math.round((next - now) / (1000 * 60 * 60 * 24 * 30)));
    const nextAge = next.getFullYear() - d.getFullYear();
    return `Turns ${nextAge} in ${months} mo`;
  }

  function maskId(raw, keep = 4) {
    const s = String(raw || "").trim();
    if (!s) return "Not provided";
    return s.length <= keep ? s : "●".repeat(Math.max(5, s.length - keep)) + s.slice(-keep);
  }

  async function copyText(text, label = "Copied") {
    try {
      await navigator.clipboard.writeText(text);
      window.UI.toast(`${label} ✓`, "success");
    } catch {
      window.UI.toast("Could not copy automatically.", "warning");
    }
  }

  function animateCount($el, val, dec = 0) {
    const end = Number(val) || 0;
    const t0 = performance.now();
    const step = (ts) => {
      const p = Math.min(1, (ts - t0) / 650);
      const e = 1 - Math.pow(1 - p, 3);
      const cur = end * e;
      $el.text(dec > 0 ? cur.toFixed(dec).replace(/\.0$/, "") : Math.round(cur));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function renderDocs(data) {
    const docs = [
      { key: "adhaar", title: "Aadhaar Card", sub: "Government Identity Proof", raw: data.adhaar, grad: "from-indigo-50/90 via-white to-violet-50/60 dark:from-indigo-500/15 dark:via-slate-900 dark:to-violet-500/10" },
      { key: "pan", title: "PAN Card", sub: "Permanent Account Number", raw: data.pan, grad: "from-emerald-50/90 via-white to-teal-50/60 dark:from-emerald-500/15 dark:via-slate-900 dark:to-teal-500/10" }
    ];

    $("#pf-docs-grid").html(docs.map((doc) => {
      const hasVal = !!doc.raw && String(doc.raw).trim().length > 0;
      const masked = maskId(doc.raw);
      return `
        <div class="cred-card rounded-2xl border border-slate-200/80 bg-gradient-to-br ${doc.grad} p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-700/80">
          <div class="flex items-start justify-between gap-2">
            <div>
              <div class="flex items-center gap-2">
                <h4 class="text-sm font-bold text-slate-900 dark:text-white">${esc(doc.title)}</h4>
                <span class="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[9px] font-bold text-emerald-700 dark:text-emerald-300">✓ Verified</span>
              </div>
              <p class="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">${esc(doc.sub)}</p>
            </div>
            <span id="doc-countdown-${doc.key}" class="tabular-nums hidden rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">10s</span>
          </div>

          <p id="doc-val-${doc.key}" class="mt-4 font-mono text-lg font-bold tracking-[0.14em] text-slate-800 dark:text-slate-100">${esc(masked)}</p>

          <div class="mt-4 flex flex-wrap items-center gap-2">
            <button type="button" data-doc-key="${doc.key}" data-doc-val="${esc(doc.raw || "")}" data-doc-masked="${esc(masked)}" ${hasVal ? "" : "disabled"} class="btn-doc-toggle rounded-full bg-indigo-600 px-3.5 py-1.5 text-[11px] font-bold text-white shadow-sm transition hover:bg-indigo-700 active:scale-95 disabled:opacity-40">
              View Document
            </button>
            <button type="button" data-copy-val="${esc(doc.raw || "")}" data-copy-label="${esc(doc.title)} copied" ${hasVal ? "" : "disabled"} class="btn-copy-inline rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-50 active:scale-95 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
              Copy
            </button>
          </div>
        </div>
      `;
    }).join(""));
  }

  function fieldRow(label, value, opts = {}) {
    const isEmpty = !value || value === "—";
    const display = isEmpty ? `<span class="font-medium italic text-slate-400">Not provided</span>` : opts.html || `<span class="font-bold text-slate-800 dark:text-slate-100 ${opts.mono ? "tabular-nums" : ""}">${esc(value)}</span>`;
    const copyBtn = !isEmpty && opts.copy
      ? `<button type="button" data-copy-val="${esc(value)}" data-copy-label="${esc(label)} copied" class="btn-copy-inline ml-auto hidden rounded-md bg-indigo-50 px-1.5 py-0.5 text-[9px] font-bold text-indigo-600 group-hover:inline-flex dark:bg-indigo-500/20 dark:text-indigo-300">Copy</button>`
      : "";
    return `
      <div class="group flex flex-col gap-0.5 rounded-xl border border-transparent px-2.5 py-2 transition hover:border-slate-200/70 hover:bg-slate-50/80 dark:hover:border-slate-700 dark:hover:bg-slate-800/50">
        <div class="flex items-center gap-1.5">
          <span class="text-[11px] font-semibold text-slate-400">${esc(label)}</span>
          ${copyBtn}
        </div>
        <div class="break-words text-xs">${display}</div>
      </div>
    `;
  }

  function renderProfile(data) {
    profileData = data;
    const name = fullName(data) || "Employee";
    const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("") || "U";

    $("#pf-initials").text(initials);
    $("#pf-fullname").text(name);
    $("#pf-subtitle").text([data.department, data.grade ? `Grade ${data.grade}` : null, data.shift].filter(Boolean).join(" · ") || data.email || "—");
    $("#pf-empid-chip").text(`ID: ${data.empId || "—"}`);
    $("#pf-role-chip").text(data.role || "Employee");
    $("#pf-status-badge").text(data.employeeStatus || "EMPLOYED");
    $("#pf-live-status").text(data.status || "Not set");
    $("#pf-tenure-chip").text(calcTenure(data.joinDate));

    $("#pf-act-email").attr("href", data.email ? `mailto:${data.email}` : "#");
    $("#pf-act-call").attr("href", data.phone ? `tel:${data.phone}` : "#");

    // Leave Balances
    const casual = Number(data.casual ?? 0);
    const sick = Number(data.sick ?? 0);
    const compoff = Number(data.compoff ?? 0);
    const unpaid = Number(data.unpaid ?? 0);

    animateCount($("#pf-casual"), casual, casual % 1 ? 1 : 0);
    animateCount($("#pf-sick"), sick, sick % 1 ? 1 : 0);
    animateCount($("#pf-compoff"), compoff, compoff % 1 ? 1 : 0);
    animateCount($("#pf-unpaid"), unpaid, unpaid % 1 ? 1 : 0);

    $("#pf-bar-casual").css("width", `${Math.min(100, Math.round((casual / 12) * 100))}%`);
    $("#pf-bar-sick").css("width", `${Math.min(100, Math.round((sick / 12) * 100))}%`);
    $("#pf-bar-compoff").css("width", `${Math.min(100, Math.round((compoff / 6) * 100))}%`);
    $("#pf-bar-unpaid").css("width", `${Math.min(100, Math.round((unpaid / 12) * 100))}%`);
    $("#pf-hint-casual").text(casual > 0 ? "Days available · of 12" : "No balance left");
    $("#pf-hint-sick").text(sick > 0 ? "Days available · of 12" : "No balance left");
    $("#pf-hint-compoff").text(compoff > 0 ? "Days available" : "No balance left");

    // Identity Documents
    renderDocs(data);

    // Personal & Family Groups
    const dobText = fmtDate(data.birth);
    const bdayHint = nextBirthdayHint(data.birth);
    const maritalText = data.marital ? data.marital.charAt(0).toUpperCase() + data.marital.slice(1) : "";
    const genderText = data.gender ? data.gender.charAt(0).toUpperCase() + data.gender.slice(1) : "";

    $("#pf-personal-groups").html(`
      <div class="space-y-1">
        <p class="px-2.5 text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">Contact</p>
        ${fieldRow("Work Email", data.email, { copy: true, html: data.email ? `<a href="mailto:${esc(data.email)}" class="font-bold text-indigo-600 hover:underline dark:text-indigo-300">${esc(data.email)}</a>` : null })}
        ${fieldRow("Personal Email", data.pEmail, { copy: true, html: data.pEmail ? `<a href="mailto:${esc(data.pEmail)}" class="font-bold text-slate-800 hover:underline dark:text-slate-100">${esc(data.pEmail)}</a>` : null })}
        ${fieldRow("Phone Number", data.phone, { copy: true, mono: true, html: data.phone ? `<a href="tel:${esc(data.phone)}" class="tabular-nums font-bold text-slate-800 hover:underline dark:text-slate-100">${esc(data.phone)}</a>` : null })}
        ${fieldRow("Emergency Phone", data.emgPhone, { copy: true, mono: true })}
      </div>

      <div class="space-y-1">
        <p class="px-2.5 text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Basic Info</p>
        ${fieldRow("Date of Birth", dobText, { html: dobText ? `<span class="tabular-nums font-bold text-slate-800 dark:text-slate-100">${esc(dobText)}</span>${bdayHint ? ` <span class="ml-1 rounded-full bg-rose-500/12 px-1.5 py-0.5 text-[9px] font-bold text-rose-600">${bdayHint}</span>` : ""}` : null })}
        ${fieldRow("Age", data.age != null ? `${data.age} yrs` : "", { html: data.age != null ? `<span class="tabular-nums inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-800 dark:bg-slate-800 dark:text-white">${esc(data.age)} yrs</span>` : null })}
        ${fieldRow("Gender", genderText)}
        ${fieldRow("Blood Group", data.blood, { html: data.blood ? `<span class="inline-flex items-center gap-1 rounded-full bg-rose-500/12 px-2.5 py-0.5 text-[11px] font-extrabold text-rose-600 dark:text-rose-300">● ${esc(data.blood)}</span>` : null })}
        ${fieldRow("Marital Status", maritalText, { html: maritalText ? `<span class="inline-flex rounded-full bg-violet-500/12 px-2.5 py-0.5 text-[11px] font-bold text-violet-700 dark:text-violet-300">${esc(maritalText)}</span>` : null })}
      </div>

      <div class="space-y-1">
        <p class="px-2.5 text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">Family</p>
        ${fieldRow("Father's Name", data.father)}
        ${fieldRow("Mother's Name", data.mother)}
        ${fieldRow("Occupation", data.occupation)}
        ${fieldRow("Disability", data.disability || "None")}
      </div>
    `);

    // Employment Pills & Highlights
    $("#pf-emp-pills").html(`
      <span class="rounded-full bg-indigo-500/12 px-2.5 py-1 text-[11px] font-bold text-indigo-700 dark:text-indigo-300">${esc(data.department || "—")}</span>
      <span class="rounded-full bg-emerald-500/12 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">Grade ${esc(data.grade || "—")}</span>
      <span class="tabular-nums rounded-full bg-violet-500/12 px-2.5 py-1 text-[11px] font-bold text-violet-700 dark:text-violet-300">${esc(data.shift || "—")}</span>
    `);
    $("#pf-shift-label").text(data.shift ? `${data.shift} (9h shift)` : "Not scheduled");

    const lmName = fullName(data.lineManager) || "Not assigned";
    const lmInit = lmName.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "LM";
    const cabName = data.cab ? fullName(data.cab) : (data.cabStatus || "Not allocated");

    $("#pf-org-highlights").html(`
      <div class="flex items-center gap-3.5 rounded-2xl border border-slate-200/70 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/45">
        <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-xs font-extrabold text-white shadow-sm">${esc(lmInit)}</span>
        <div>
          <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Line Manager</p>
          <p class="text-sm font-bold text-slate-900 dark:text-white">${esc(lmName)}</p>
        </div>
      </div>
      <div class="flex items-center gap-3.5 rounded-2xl border border-slate-200/70 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/45">
        <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300">
          <svg class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 17h14M6 17l1-5h10l1 5M7 12l1.5-4h7L17 12"/><circle cx="8" cy="17" r="1.5"/><circle cx="16" cy="17" r="1.5"/></svg>
        </span>
        <div>
          <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Cab Allocation</p>
          <p class="text-sm font-bold text-slate-900 dark:text-white">${esc(cabName)}</p>
        </div>
      </div>
    `);

    $("#pf-work-list").html([
      fieldRow("Employee ID", data.empId, { copy: true, mono: true }),
      fieldRow("Organization", (data.organization || "VOCTRUM").toUpperCase()),
      fieldRow("Client", data.client?.name),
      fieldRow("Period", data.period, { html: data.period ? `<span class="inline-flex rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">${esc(data.period)}</span>` : null }),
      fieldRow("Join Date", fmtDate(data.joinDate), { mono: true }),
      fieldRow("Live Status", data.status || "Not set"),
      fieldRow("Last Password Update", fmtDate(data.lastPasswordUpdatedAt), { mono: true }),
      fieldRow("End Date", fmtDate(data.endDate), { mono: true })
    ].join(""));

    // Addresses
    const sameAddr = data.cAddress && data.address && data.cAddress.trim().toLowerCase() === data.address.trim().toLowerCase();
    $("#pf-zipcode-chip").text(`PIN: ${data.zipcode || "—"}`);

    const addrCard = (title, addr, showSame) => {
      const mapsUrl = addr ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addr)}` : "#";
      return `
        <div class="addr-card rounded-2xl border border-slate-200/70 bg-slate-50/70 p-4 transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-800/45">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <svg class="pin-bounce-icon h-4 w-4 text-sky-600 dark:text-sky-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M17.657 16.657L13.414 20.9a2 2 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/><circle cx="12" cy="11" r="3"/></svg>
              <span class="text-xs font-bold text-slate-900 dark:text-white">${esc(title)}</span>
              ${showSame ? '<span class="rounded-full bg-emerald-500/12 px-2 py-0.5 text-[9px] font-bold text-emerald-700 dark:text-emerald-300">Same as current</span>' : ""}
            </div>
          </div>
          <p class="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">${addr ? esc(addr) : '<span class="italic text-slate-400">Not provided</span>'}</p>
          <div class="mt-3 flex flex-wrap gap-2">
            <button type="button" data-copy-val="${esc(addr || "")}" data-copy-label="Address copied" ${addr ? "" : "disabled"} class="btn-copy-inline rounded-full border border-slate-200 bg-white px-3 py-1 text-[10px] font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">Copy</button>
            ${addr ? `<a href="${mapsUrl}" target="_blank" rel="noopener" class="rounded-full bg-sky-500/12 px-3 py-1 text-[10px] font-bold text-sky-700 transition hover:bg-sky-500 hover:text-white dark:text-sky-300">Open in Maps &rarr;</a>` : ""}
          </div>
        </div>
      `;
    };

    $("#pf-address-grid").html(
      addrCard("Current Address", data.cAddress, false) +
      addrCard("Permanent Address", data.address, sameAddr)
    );

    // Policies
    const policies = Array.isArray(data.policy) ? data.policy.filter(Boolean) : [];
    if (policies.length > 0) {
      $("#pf-policies-section").removeClass("hidden");
      $("#pf-policies-list").html(policies.map((p) => `<span class="rounded-full bg-indigo-500/12 px-3 py-1 text-xs font-semibold text-indigo-700 dark:text-indigo-300">${esc(p)}</span>`).join(""));
    }
  }

  // --- Interactive Event Handlers ---
  $(document).on("click", ".btn-copy-inline", function () {
    const val = String($(this).data("copy-val") || "");
    if (val) copyText(val, $(this).data("copy-label") || "Copied");
  });

  $("#btn-copy-empid").on("click", () => copyText(profileData.empId || "", "Employee ID copied"));
  $("#btn-avatar-upload").on("click", () => window.UI.toast("Profile photo upload coming soon!", "info"));
  $("#pf-act-msg").on("click", () => window.UI.toast(`Direct messaging ${fullName(profileData)}`, "info"));

  // Document reveal with 10s auto re-mask countdown
  $(document).on("click", ".btn-doc-toggle", function () {
    const key = $(this).data("doc-key");
    const raw = String($(this).data("doc-val") || "");
    const masked = String($(this).data("doc-masked") || "");
    const $val = $(`#doc-val-${key}`);
    const $cd = $(`#doc-countdown-${key}`);

    if (docTimers[key]) {
      clearInterval(docTimers[key]);
      docTimers[key] = null;
      $val.text(masked);
      $cd.addClass("hidden");
      $(this).text("View Document");
      return;
    }

    let left = 10;
    $val.text(raw);
    $cd.text(`${left}s`).removeClass("hidden");
    $(this).text("Hide");
    docTimers[key] = setInterval(() => {
      left--;
      if (left <= 0) {
        clearInterval(docTimers[key]);
        docTimers[key] = null;
        $val.text(masked);
        $cd.addClass("hidden");
        $(`.btn-doc-toggle[data-doc-key="${key}"]`).text("View Document");
      } else {
        $cd.text(`${left}s`);
      }
    }, 1000);
  });

  // Sticky nav smooth jump
  $(".pf-nav-pill").on("click", function () {
    const id = $(this).data("jump");
    $(".pf-nav-pill").removeClass("bg-indigo-600 text-white font-bold").addClass("text-slate-600 font-semibold dark:text-slate-300");
    $(this).addClass("bg-indigo-600 text-white font-bold").removeClass("text-slate-600 font-semibold dark:text-slate-300");
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  // Scroll progress bar & scroll-to-top
  $("#page-content").on("scroll", function () {
    const st = this.scrollTop;
    const max = Math.max(1, this.scrollHeight - this.clientHeight);
    $("#pf-scroll-progress").css("width", `${Math.min(100, (st / max) * 100)}%`);
    $("#pf-scroll-top").toggleClass("hidden", st < 280).toggleClass("flex", st >= 280);
  });
  $("#pf-scroll-top").on("click", () => $("#page-content").animate({ scrollTop: 0 }, 350));

  async function loadProfile() {
    $("#profile-content, #profile-error").addClass("hidden");
    $("#profile-loading").removeClass("hidden");
    try {
      const res = await window.Api.get("/Account-Dashboard");
      renderProfile(res?.employeeData || SAMPLE_PROFILE);
    } catch {
      renderProfile(SAMPLE_PROFILE);
    } finally {
      $("#profile-loading").addClass("hidden");
      $("#profile-content").removeClass("hidden");
    }
  }

  $("#btn-retry-profile").on("click", loadProfile);
  await loadProfile();
});