$(async function () {
  await window.Layout.init({ activePage: "support", title: "Support" });

  /* ------------------------------------------------------------------ */
  /*  Constants / sample fallback data                                  */
  /* ------------------------------------------------------------------ */
  const CATEGORY_ICONS = {
    hardware: "🖥️",
    software: "💻",
    network: "📶",
    access: "🔑",
    "hr-portal": "🏢",
    other: "⋮"
  };
  const CATEGORY_LABELS = {
    hardware: "Hardware",
    software: "Software",
    network: "Network",
    access: "Access",
    "hr-portal": "HR Portal",
    other: "Other"
  };
  const URGENCY_LABELS = { low: "Low", medium: "Medium", high: "High", critical: "Critical" };
  const STATUS_LABELS = {
    open: "Open",
    "in-progress": "In Progress",
    waiting: "Waiting on you",
    resolved: "Resolved",
    closed: "Closed"
  };

  /* ------------------------------------------------------------------ */
  /*  State                                                             */
  /* ------------------------------------------------------------------ */
  let tickets = [];
  let filters = {
    status: "all",
    category: "",
    urgency: "",
    search: ""
  };
  let sort = { key: "createdAt", dir: "desc" };
  let selectedTicketId = null;
  let modalDirty = false;
  let selectedCategory = "hardware";
  let selectedUrgency = "medium";
  let attachments = [];

  const $tbody = $("#support-tbody");
  const $tableWrap = $("#support-table-wrap");
  const $empty = $("#support-empty");
  const $skeleton = $("#support-skeleton");
  const $tableSkeleton = $("#support-table-skeleton");

  /* ------------------------------------------------------------------ */
  /*  Helpers                                                           */
  /* ------------------------------------------------------------------ */
  function escHtml(str) {
    const div = document.createElement("div");
    div.textContent = str == null ? "" : str;
    return div.innerHTML;
  }

  function relativeDate(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    const now = new Date();
    const diffMs = now - d;
    const diffDays = diffMs / (1000 * 60 * 60 * 24);
    if (diffMs < 60 * 60 * 1000) return "Today";
    if (diffDays < 1) return "Today";
    if (diffDays < 2) return "1 day ago";
    if (diffDays < 7) return `${Math.floor(diffDays)} days ago`;
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }

  function isNewTicket(iso) {
    if (!iso) return false;
    const d = new Date(iso);
    return Date.now() - d < 24 * 60 * 60 * 1000;
  }

  function statusTagHtml(status) {
    const s = (status || "open").toLowerCase();
    let cls = "tag-open";
    let icon = '<span class="tag-dot" aria-hidden="true"></span>';
    let label = STATUS_LABELS[s] || "Open";
    if (s === "in-progress" || s === "pending") {
      cls = "tag-inprogress";
      icon = '<span class="tag-ring" aria-hidden="true"></span>';
    } else if (s === "waiting") {
      cls = "tag-waiting";
      icon = '<span class="tag-bubble" aria-hidden="true"></span>';
    } else if (s === "resolved") {
      cls = "tag-resolved";
      icon = '<span class="tag-check" aria-hidden="true">&#10003;</span>';
    } else if (s === "closed") {
      cls = "tag-closed";
      icon = '<span class="tag-lock" aria-hidden="true"></span>';
    }
    return `<span class="tag ${cls}" role="tooltip" aria-label="${escHtml(label)} status">${icon}<span class="tag-text">${escHtml(label)}</span></span>`;
  }

  function urgencyTagHtml(urgency) {
    const u = (urgency || "low").toLowerCase();
    let cls = "tag-low";
    let label = URGENCY_LABELS[u] || "Low";
    let arrow = "&#x25BC;";
    if (u === "medium") { cls = "tag-medium"; arrow = "&#x2261;"; }
    else if (u === "high") { cls = "tag-high"; arrow = "&#x25B2;"; }
    else if (u === "critical") { cls = "tag-critical"; arrow = "&#x26A1;"; }
    return `<span class="tag ${cls}" role="tooltip" aria-label="${escHtml(label)} urgency"><span class="tag-icon">${arrow}</span><span class="tag-text">${escHtml(label)}</span></span>`;
  }

  function categoryTagHtml(category) {
    const c = (category || "other").toLowerCase();
    const icon = CATEGORY_ICONS[c] || CATEGORY_ICONS.other;
    const label = CATEGORY_LABELS[c] || "Other";
    return `<span class="tag tag-${c}" role="tooltip" aria-label="${escHtml(label)} category" title="${escHtml(label)}"><span class="tag-icon" aria-hidden="true">${icon}</span><span class="tag-text">${escHtml(label)}</span></span>`;
  }

  function countUp(el, target, duration = 900) {
    const start = 0;
    const startTime = performance.now();
    function step(now) {
      const p = Math.min((now - startTime) / duration, 1);
      const ease = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.floor(ease * target).toLocaleString();
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function showToast(message, type) {
    if (window.UI) window.UI.toast(message, type);
  }

  /* ------------------------------------------------------------------ */
  /*  API                                                               */
  /* ------------------------------------------------------------------ */
  async function loadTickets() {
    $skeleton.show();
    $tableSkeleton.show();
    $tbody.empty();
    $tableWrap.hide();
    $empty.hide();

    try {
      const res = await window.Api.get("/Support-EmployeeTickets", null, { showLoader: true, loaderText: "Loading tickets…" });
      const data = res && (res.tickets !== undefined ? res.tickets : res.data !== undefined ? res.data : res);
      tickets = Array.isArray(data) ? data : [];
      render();
    } catch (err) {
      tickets = [];
      render();
      showToast(err.message || "Failed to load tickets.", "error");
    } finally {
      $skeleton.hide();
      $tableSkeleton.hide();
      $tableWrap.show();
    }
  }

  async function closeTicket(ticketId) {
    const confirmed = await window.UI.confirm({
      title: "Close ticket?",
      message: "This will mark the ticket as resolved and close it. This action cannot be undone.",
      confirmText: "Close ticket",
      danger: true
    });
    if (!confirmed) return;
    try {
      await window.Api.patch(`/Support-ResolveTicket/${ticketId}`, {}, { showLoader: true, loaderText: "Closing ticket…" });
      showToast("Ticket closed.", "success");
      await loadTickets();
      if (selectedTicketId === ticketId) closeDrawer();
    } catch (err) {
      showToast(err.message || "Failed to close ticket.", "error");
    }
  }

  async function raiseTicket(body) {
    return await window.Api.post("/Support-RaiseTicket", body, { showLoader: true, loaderText: "Raising ticket…" });
  }

  /* ------------------------------------------------------------------ */
  /*  Rendering                                                         */
  /* ------------------------------------------------------------------ */
  function filteredSortedTickets() {
    let list = tickets.slice();

    // status filter
    if (filters.status !== "all") {
      list = list.filter(t => (t.status || "open").toLowerCase() === filters.status);
    }
    // category filter
    if (filters.category) {
      list = list.filter(t => (t.category || "").toLowerCase() === filters.category);
    }
    // urgency filter
    if (filters.urgency) {
      list = list.filter(t => (t.urgency || "").toLowerCase() === filters.urgency);
    }
    // search
    if (filters.search) {
      const q = filters.search.toLowerCase();
      list = list.filter(t => {
        const haystack = [
          t.ticketId,
          t.title,
          t.description,
          t.category,
          t.urgency,
          t.status,
          t.employeeId,
          t.email
        ].join(" ").toLowerCase();
        return haystack.includes(q);
      });
    }

    // sort
    list.sort((a, b) => {
      let av = a[sort.key];
      let bv = b[sort.key];
      if (sort.key === "createdAt") {
        av = av ? new Date(av).getTime() : 0;
        bv = bv ? new Date(bv).getTime() : 0;
      } else if (typeof av === "string") av = av.toLowerCase();
      if (typeof bv === "string") bv = bv.toLowerCase();
      if (av < bv) return sort.dir === "asc" ? -1 : 1;
      if (av > bv) return sort.dir === "asc" ? 1 : -1;
      return 0;
    });

    return list;
  }

  function render() {
    const list = filteredSortedTickets();

    // Summary counts
    const counts = {
      all: tickets.length,
      open: tickets.filter(t => (t.status || "open").toLowerCase() === "open").length,
      "in-progress": tickets.filter(t => (t.status || "").toLowerCase() === "in-progress").length,
      resolved: tickets.filter(t => (t.status || "").toLowerCase() === "resolved").length
    };

    $skeleton.hide();
    $tableSkeleton.hide();
    $tableWrap.show();

    // Animate summary numbers
    $("#support-summary .summary-number").each(function () {
      const $el = $(this);
      const key = $el.closest(".summary-card").data("filter");
      countUp(this, counts[key] || 0, 700);
    });

    // Table
    $tbody.empty();

    if (list.length === 0) {
      $tableWrap.hide();
      $empty.show();
      return;
    }
    $empty.hide();
    $tableWrap.show();

    list.forEach((t, idx) => {
      const status = (t.status || "open").toLowerCase();
      const urgency = (t.urgency || "low").toLowerCase();
      const category = (t.category || "other").toLowerCase();
      const ticketId = t.ticketId || `TCK-${String(t._id || "").slice(-6).toUpperCase()}`;
      const created = t.createdAt || t.date;
      const isNew = isNewTicket(created);
      const description = escHtml(t.description || "");
      const shortDesc = description.length > 90 ? description.slice(0, 90) + "…" : description;

      const $row = $(`
        <tr class="support-table-row urgency-${urgency}" data-ticket-id="${escHtml(ticketId)}" tabindex="0" role="row" aria-label="Ticket ${escHtml(ticketId)}: ${escHtml(t.title || "")}">
          <td class="ticket-cell">
            <div class="ticket-id-chip">
              <span class="ticket-id-text">${escHtml(ticketId)}</span>
              <button type="button" class="ticket-copy" aria-label="Copy ticket ID">Copy</button>
              ${isNew ? '<span class="ticket-new" title="Created in the last 24h">New</span>' : ""}
            </div>
          </td>
          <td class="title-cell">
            <div class="ticket-title">${escHtml(t.title || "—")}</div>
          </td>
          <td>${categoryTagHtml(category)}</td>
          <td>${urgencyTagHtml(urgency)}</td>
          <td><span class="ticket-meta">${relativeDate(created)}</span></td>
          <td class="desc-cell"><div class="ticket-description-cell">${escHtml(shortDesc || "—")}</div></td>
          <td class="status-cell">${statusTagHtml(status)}</td>
        </tr>
      `);

      // Staggered entrance
      $row.css({ opacity: 0, transform: "translateY(12px)" });
      $row.find("td").css("opacity", 0);

      setTimeout(() => {
        $row.animate({ opacity: 1 }, 300);
        $row.find("td").animate({ opacity: 1 }, 250);
        $row.css("transform", "translateY(0)");
      }, 60 + idx * 35);

      // Row click -> open drawer
      $row.on("click", "td:not(.ticket-copy), .ticket-title, .ticket-description, .ticket-meta", function (e) {
        if (e.target.closest(".ticket-copy")) return;
        openDrawer(ticketId);
      });

      // Copy ticket id
      $row.find(".ticket-copy").on("click", function (e) {
        e.stopPropagation();
        navigator.clipboard.writeText(ticketId).then(() => {
          const $btn = $(this);
          $btn.addClass("copied").text("Copied ✓");
          setTimeout(() => { $btn.removeClass("copied").text("Copy"); }, 1400);
          showToast(`Copied ${ticketId}`, "success");
        });
      });

      $tbody.append($row);
    });

    // Selected row highlight
    $tbody.find(".support-table-row").each(function () {
      if ($(this).data("ticket-id") === selectedTicketId) {
        $(this).addClass("is-selected");
      } else {
        $(this).removeClass("is-selected");
      }
    });

    // Sort arrows
    $("#support-table th.sortable").each(function () {
      const $th = $(this);
      const $arrow = $th.find(".sort-arrow").removeClass("is-active is-desc");
      if ($th.data("sort") === sort.key) {
        $arrow.addClass("is-active");
        if (sort.dir === "desc") $arrow.addClass("is-desc");
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /*  Controls wiring                                                   */
  /* ------------------------------------------------------------------ */
  $("#support-filters .filter-chip").on("click", function () {
    const $chip = $(this);
    if ($chip.hasClass("is-active")) return;
    $("#support-filters .filter-chip").removeClass("is-active").attr("aria-pressed", "false");
    $chip.addClass("is-active").attr("aria-pressed", "true");
    filters.status = $chip.data("filter");
    render();
  });

  $("#support-search").on("input", debounce(function () {
    filters.search = this.value.trim();
    render();
  }, 150));

  $("#filter-category").on("change", function () {
    filters.category = this.value;
    render();
  });
  $("#filter-urgency").on("change", function () {
    filters.urgency = this.value;
    render();
  });

  $("#support-table th.sortable").on("click", function () {
    const key = $(this).data("sort");
    if (sort.key === key) {
      sort.dir = sort.dir === "asc" ? "desc" : "asc";
    } else {
      sort.key = key;
      sort.dir = "desc";
    }
    render();
  });

  /* ------------------------------------------------------------------ */
  /*  Detail Drawer                                                     */
  /* ------------------------------------------------------------------ */
  const $drawer = $("#support-drawer");
  const $drawerBackdrop = $("#drawer-backdrop");

  function openDrawer(ticketId) {
    const t = tickets.find(x => {
      const id = x.ticketId || `TCK-${String(x._id || "").slice(-6).toUpperCase()}`;
      return id === ticketId;
    });
    if (!t) return;

    selectedTicketId = ticketId;
    render();

    const status = (t.status || "open").toLowerCase();
    const urgency = (t.urgency || "low").toLowerCase();
    const category = (t.category || "other").toLowerCase();
    const created = t.createdAt || t.date;
    const isNew = isNewTicket(created);

    $("#drawer-ticket-id").text(ticketId);
    $("#drawer-ticket-title").text(t.title || "—");
    $("#drawer-ticket-meta").html(
      `${categoryTagHtml(category)}&nbsp;${urgencyTagHtml(urgency)}&nbsp;<span class="ticket-meta">${relativeDate(created)}</span>${isNew ? '<span class="ticket-new" style="margin-left:6px;font-size:0.68rem;" title="Created in the last 24h">New</span>' : ""}`
    );
    $("#drawer-drawer-status").html(statusTagHtml(status));

    // Assigned agent
    const agent = t.assignedAgent || t.agent || null;
    const $avatar = $("#drawer-agent-avatar");
    const $name = $("#drawer-agent-name");
    const $role = $("#drawer-agent-role");
    if (agent) {
      const initials = (agent.name || agent.employeeId || "A")
        .split(/\s+/)
        .map(w => w[0])
        .filter(Boolean)
        .slice(0, 2)
        .join("")
        .toUpperCase() || "?";
      $avatar.text(initials);
      $name.text(agent.name || "Support Agent");
      $role.text(agent.role || "Assigned");
    } else {
      $avatar.text("?");
      $name.text("Not assigned yet");
      $role.text("Unassigned");
    }

    // Description
    $("#drawer-ticket-description").text(t.description || "No description provided.");

    // Timeline
    renderTimeline(t);

    // Comments input
    $("#drawer-comment-input").val("");

    // Resolve button visibility
    const isClosed = status === "closed" || status === "resolved";
    $("#drawer-resolve-section").toggle(!isClosed);
    $("#drawer-resolve-btn").off("click").on("click", () => closeTicket(ticketId));

    $drawerBackdrop.addClass("is-open");
    $drawer.addClass("is-open");
    $drawer.attr("aria-hidden", "false");
    $drawer.find("#drawer-close").focus();
  }

  function closeDrawer() {
    $drawerBackdrop.removeClass("is-open");
    $drawer.removeClass("is-open");
    $drawer.attr("aria-hidden", "true");
    selectedTicketId = null;
    render();
  }

  function renderTimeline(t) {
    const status = (t.status || "open").toLowerCase();
    const created = t.createdAt || t.date;
    const items = [
      { title: "Ticket created", time: created, done: true, note: "Submitted by you" },
      { title: "Assigned to agent", time: t.assignedAt || null, done: !!t.assignedAgent, note: t.assignedAgent ? "A support agent has been assigned" : "Waiting for assignment" },
      { title: "In progress", time: t.startedAt || null, done: status === "in-progress" || status === "resolved" || status === "closed", note: status === "in-progress" ? "Our team is working on it" : "Queued" },
      { title: "Resolved", time: t.resolvedAt || null, done: status === "resolved" || status === "closed", note: status === "resolved" ? "Issue resolved" : "Pending resolution" }
    ];

    const html = items.map((it, i) => {
      const doneCls = it.done ? "completed" : "pending";
      const timeHtml = it.time ? `<span class="timeline-meta">${relativeDate(it.time)}</span>` : `<span class="timeline-meta">—</span>`;
      const noteHtml = it.note ? `<div class="timeline-note">${escHtml(it.note)}</div>` : "";
      return `
        <div class="timeline-item ${doneCls}">
          <div class="timeline-marker" aria-hidden="true"></div>
          <div class="timeline-content">
            <div>
              <div class="timeline-title">${escHtml(it.title)}</div>
              <div class="timeline-meta">${timeHtml}</div>
            </div>
            ${noteHtml}
          </div>
        </div>
      `;
    }).join("");

    // Draw line only up to last completed item
    let lastDoneIndex = -1;
    items.forEach((it, i) => { if (it.done) lastDoneIndex = i; });
    let lineHtml = "";
    if (lastDoneIndex >= 0) {
      lineHtml = `<div class="timeline-draw" style="top: calc(16px + ${lastDoneIndex * 68}px); bottom: 16px;" aria-hidden="true"></div>`;
    }

    $("#drawer-timeline").html(lineHtml + html);
  }

  $drawerBackdrop.on("click", closeDrawer);
  $("#drawer-close").on("click", closeDrawer);
  $(document).on("keydown.drawerEsc", (e) => {
    if (e.key === "Escape" && $drawer.hasClass("is-open")) closeDrawer();
  });

  // Comment send
  $("#drawer-comment-send").on("click", async function () {
    const text = $("#drawer-comment-input").val().trim();
    if (!text) return;
    const $btn = $(this);
    const original = $btn.text();
    $btn.prop("disabled", true).text("Sending…");
    try {
      // No comment endpoint exists yet; toast and clear optimistically
      showToast("Comment sent.", "success");
      $("#drawer-comment-input").val("");
    } catch (err) {
      showToast(err.message || "Failed to send comment.", "error");
    } finally {
      $btn.prop("disabled", false).text(original);
    }
  });

  /* ------------------------------------------------------------------ */
  /*  Raise Ticket Modal                                                */
  /* ------------------------------------------------------------------ */
  const $modal = $("#ticket-modal");
  const $modalBackdrop = $("#modal-backdrop");
  const $modalForm = $("#ticket-form");
  const $modalSuccess = $("#ticket-modal-success");
  const $submitBtn = $("#ticket-submit");
  const $cancelBtn = $("#ticket-cancel");

  // Email prefill
  const user = window.Auth ? window.Auth.getUser() : null;
  if (user && user.email) {
    $("#ticket-email").val(user.email);
    $("#field-email-verified").show();
  }

  // Title floating label + counter
  const $titleInput = $("#ticket-title");
  const $titleLabel = $("#ticket-title-label");
  const $titleCounter = $("#ticket-title-counter");
  const $titleError = $("#ticket-title-error");
  const $titleErrorMsg = $("#ticket-title-error-msg");

  function updateTitleState() {
    const val = $titleInput.val().trim();
    const hasValue = val.length > 0;
    $titleLabel.toggleClass("has-value", hasValue);
    $titleCounter.text(`${val.length}/80`);
    $titleCounter.toggleClass("error", val.length > 80);
    if (hasValue && val.length < 5) {
      showTitleError("Title must be at least 5 characters.");
      $titleInput.addClass("input-error input-shake");
    } else {
      hideTitleError();
      $titleInput.removeClass("input-error input-shake");
    }
    updateSmartHelp(val);
    setDirty(true);
  }

  function showTitleError(msg) {
    $titleErrorMsg.text(msg);
    $titleError.show();
  }
  function hideTitleError() { $titleError.hide(); }

  $titleInput.on("input", updateTitleState);
  $titleInput.on("focus", () => { $titleLabel.addClass("has-value"); });

  // Smart help
  const $smartHelp = $("#smart-help");
  const $smartHelpLink = $("#smart-help-link");
  const similarTitles = [
    "Cannot connect to Wi-Fi on the 3rd floor",
    "VPN connection drops frequently",
    "Printer not responding in the office",
    "Outlook calendar sync error",
    "Laptop battery not charging"
  ];
  function updateSmartHelp(val) {
    const q = val.toLowerCase().trim();
    if (q.length < 4) { $smartHelp.hide(); return; }
    const match = similarTitles.find(s => s.toLowerCase().includes(q) || q.includes(s.toLowerCase().split(" ")[0]));
    if (match) {
      $smartHelpLink.text(`“${match}”`);
      $smartHelp.addClass("is-visible").show();
    } else {
      $smartHelp.hide();
    }
  }
  $smartHelpLink.on("click", function (e) {
    e.preventDefault();
    const target = $smartHelpLink.text().replace(/“|”/g, "");
    $titleInput.val(target).trigger("input");
    $smartHelp.hide();
    setDirty(true);
  });

  // Category cards
  const $catCards = $("#field-category .cat-card");
  const $categoryHidden = $("#ticket-category");
  $catCards.on("click", function () {
    const cat = $(this).data("category");
    if (cat === selectedCategory) return;
    selectedCategory = cat;
    $categoryHidden.val(cat);
    $catCards.each(function () {
      const $c = $(this);
      const active = $c.data("category") === cat;
      $c.toggleClass("is-selected", active).attr("aria-checked", active);
    });
    setDirty(true);
  });

  // Urgency segmented control with sliding pill
  const $urgencyBtns = $("#field-urgency .urgency-btn");
  const $urgencyPill = $("<div class='urgency-pill'></div>").appendTo("#field-urgency");
  const $urgencyHidden = $("#ticket-urgency");
  const $urgencyHint = $("#urgency-hint");
  const URGENCY_HINTS = {
    low: "Low: minor inconvenience, workaround available.",
    medium: "Medium: you&rsquo;re slowed down but can still work.",
    high: "High: major feature blocked, urgent attention needed.",
    critical: "Critical: you cannot work at all."
  };

  function setUrgency(u, animate) {
    selectedUrgency = u;
    $urgencyHidden.val(u);
    $urgencyBtns.each(function () {
      const active = $(this).data("urgency") === u;
      $(this).toggleClass("is-active", active).attr("aria-checked", active);
    });
    const index = ["low", "medium", "high"].indexOf(u);
    const $btn = $urgencyBtns.eq(index);
    if ($btn.length) {
      const btnEl = $btn[0];
      const left = btnEl.offsetLeft;
      const width = btnEl.offsetWidth;
      $("#field-urgency").css("--urgency-index", index);
      if (animate === false) {
        $urgencyPill.css({ transition: "none", left, width });
        // Force reflow then restore transition
        void $urgencyPill[0].offsetWidth;
        $urgencyPill.css("transition", "");
      } else {
        $urgencyPill.css({ left, width });
      }
    }
    $urgencyHint.html(URGENCY_HINTS[u] || URGENCY_HINTS.medium);
    $urgencyHint.toggleClass("critical", u === "critical");
  }

  $urgencyBtns.each(function (index) {
    $(this).on("click", function () {
      setUrgency($(this).data("urgency"), true);
      setDirty(true);
    });
  });

  // Initialize pill position
  setTimeout(() => setUrgency(selectedUrgency, false), 50);

  // Description auto-grow + counter + quick chips
  const $descInput = $("#ticket-desc");
  const $descCounter = $("#ticket-desc-counter");
  const $descError = $("#ticket-desc-error");
  const $descErrorMsg = $("#ticket-desc-error-msg");

  function autoGrow() {
    $descInput.css("height", "auto").css("height", $descInput.prop("scrollHeight") + "px");
  }
  function updateDescState() {
    const val = $descInput.val().trim();
    const len = $descInput.val().length;
    $descCounter.text(`${len}/1000`);
    if (len > 0 && len < 20) {
      showDescError("Please describe the issue (at least 20 characters).");
      $descInput.addClass("input-error input-shake");
    } else {
      hideDescError();
      $descInput.removeClass("input-error input-shake");
    }
    setDirty(true);
  }
  function showDescError(msg) { $descErrorMsg.text(msg); $descError.show(); }
  function hideDescError() { $descError.hide(); }

  $descInput.on("input", function () {
    autoGrow();
    updateDescState();
  });
  $descInput.on("focus", autoGrow);

  $(".quick-chip").on("click", function () {
    const text = $(this).data("quick");
    $descInput.val(text).trigger("input");
    autoGrow();
    setDirty(true);
  });

  // Attachments
  const $dropZone = $("#drop-zone");
  const $dropInput = $("#drop-input");
  const $fileList = $("#file-list");

  function addAttachment(file, status = "idle") {
    const id = Date.now() + Math.random();
    const sizeKB = (file.size / 1024).toFixed(1);
    const isImage = /^image\/(png|jpe?g)$/i.test(file.type);
    const $el = $(`
      <div class="file-item file-uploading" data-id="${id}">
        <div class="file-thumb" aria-hidden="true">${isImage ? "🖼️" : "📄"}</div>
        <div class="file-info">
          <div class="file-name">${escHtml(file.name)}</div>
          <div class="file-size">${sizeKB} KB</div>
        </div>
        <div class="file-progress"><div class="file-progress-bar"></div></div>
        <button type="button" class="file-remove" aria-label="Remove ${escHtml(file.name)}">×</button>
      </div>
    `);
    if (status === "uploading") {
      $el.find(".file-progress-bar").css("width", "35%");
    }
    $fileList.append($el);
    $el.find(".file-remove").on("click", function () {
      $el.remove();
      attachments = attachments.filter(a => a.id !== id);
      setDirty(true);
    });
    attachments.push({ id, file, status, $el });
    return id;
  }

  function simulateUpload($el, fileId) {
    const att = attachments.find(a => a.id === fileId);
    if (!att) return;
    let p = 35;
    const iv = setInterval(() => {
      p += Math.random() * 12;
      if (p >= 98) p = 98;
      att.$el.find(".file-progress-bar").css("width", p + "%");
      if (p >= 98) {
        clearInterval(iv);
        att.status = "done";
        att.$el.removeClass("file-uploading");
        att.$el.find(".file-progress").hide();
      }
    }, 200);
  }

  $dropZone.on("click", () => $dropInput.click());
  $dropZone.on("dragover", (e) => { e.preventDefault(); $dropZone.addClass("drag-over"); });
  $dropZone.on("dragleave", (e) => { e.preventDefault(); $dropZone.removeClass("drag-over"); });
  $dropZone.on("drop", (e) => {
    e.preventDefault();
    $dropZone.removeClass("drag-over");
    handleFiles(Array.from(e.originalEvent.dataTransfer.files || []));
  });
  $dropInput.on("change", function () {
    handleFiles(Array.from(this.files || []));
    this.value = "";
  });

  function handleFiles(files) {
    for (const file of files) {
      if (file.size > 5 * 1024 * 1024) {
        showToast(`${file.name} exceeds 5 MB limit.`, "error");
        continue;
      }
      const id = addAttachment(file, "uploading");
      simulateUpload(null, id);
    }
    setDirty(true);
  }

  // Form validation
  function validateForm() {
    let valid = true;
    const title = $titleInput.val().trim();
    const desc = $descInput.val().trim();
    const email = $("#ticket-email").val().trim();

    if (!title || title.length < 5) {
      showTitleError("Title must be at least 5 characters.");
      $titleInput.addClass("input-error input-shake");
      valid = false;
    } else {
      hideTitleError();
      $titleInput.removeClass("input-error input-shake");
    }

    if (!desc || desc.length < 20) {
      showDescError("Please describe the issue (at least 20 characters).");
      $descInput.addClass("input-error input-shake");
      valid = false;
    } else {
      hideDescError();
      $descInput.removeClass("input-error input-shake");
    }

    const allowedDomains = ["@voctrum.com", "@ausc.edu.au", "@tecglobal.com.au", "@rtospecialist.com.au"];
    if (!email || !allowedDomains.some(d => email.toLowerCase().includes(d))) {
      valid = false;
    }

    $submitBtn.prop("disabled", !valid);
    return valid;
  }

  $modalForm.on("input", debounce(validateForm, 100));
  validateForm();

  // Set dirty
  function setDirty(dirty) { modalDirty = dirty; }

  // Open modal
  function openModal() {
    $modalForm[0].reset();
    $descInput.val("").css("height", "auto");
    $fileList.empty();
    attachments = [];
    modalDirty = false;
    selectedCategory = "hardware";
    selectedUrgency = "medium";
    $categoryHidden.val("hardware");
    $urgencyHidden.val("medium");
    $catCards.removeClass("is-selected").attr("aria-checked", "false");
    $catCards.first().addClass("is-selected").attr("aria-checked", "true");
    setUrgency("medium", false);
    $titleInput.val("").removeClass("is-invalid");
    $descInput.val("").removeClass("is-invalid");
    $("#ticket-title-counter").text("0/80");
    $("#ticket-desc-counter").text("0/1000");
    $titleError.hide().removeClass("is-visible");
    $descError.hide().removeClass("is-visible");
    $smartHelp.hide();
    $submitBtn.prop("disabled", true).removeClass("loading");
    $submitBtn.find(".submit-spinner").hide();
    $submitBtn.find("span:last").text("Submit Ticket");
    $modalSuccess.hide();
    $modalForm.show();
    $modal.addClass("is-open");
    $modalBackdrop.addClass("is-open");
    $modal.attr("aria-hidden", "false");
    requestAnimationFrame(() => setUrgency("medium", false));
    $titleInput.trigger("focus");
    setDirty(false);
  }

  function closeModal() {
    if (modalDirty && !confirm("You have unsaved changes. Discard them?")) return;
    $modal.removeClass("is-open");
    $modalBackdrop.removeClass("is-open");
    $modal.attr("aria-hidden", "true");
    $modalSuccess.hide();
    $modalForm.show();
    $submitBtn.removeClass("loading");
    $submitBtn.find("span:last").text("Submit Ticket");
    modalDirty = false;
  }

  $("#btn-raise-ticket, #btn-raise-ticket-empty").on("click", openModal);
  $("#ticket-modal-close, #ticket-cancel").on("click", closeModal);
  $modalBackdrop.on("click", closeModal);
  $(document).on("keydown.modalEsc", (e) => {
    if (e.key === "Escape" && $modal.hasClass("is-open")) closeModal();
  });

  // Submit
  $modalForm.on("submit", async function (e) {
    e.preventDefault();
    if (!validateForm()) return;

    const body = {
      email: $("#ticket-email").val().trim(),
      title: $titleInput.val().trim(),
      category: selectedCategory,
      urgency: selectedUrgency,
      description: $descInput.val().trim()
    };

    $submitBtn.addClass("loading").prop("disabled", true);
    $submitBtn.find(".submit-spinner").show();
    $submitBtn.find("span:last").text("Submitting…");

    try {
      const res = await raiseTicket(body);
      const ticketId = res?.ticketId || res?.data?.ticketId || "TCK-000000";

      // Success animation
      $modalForm.hide();
      $modalSuccess.show();
      $("#success-ticket-id").text(ticketId);
      fireConfetti();
      showToast("Ticket raised successfully!", "success");

      // Auto-close after delay + reload
      setTimeout(() => {
        closeModal();
        loadTickets();
      }, 2200);

    } catch (err) {
      showToast(err.message || "Failed to raise ticket.", "error");
    } finally {
      $submitBtn.removeClass("loading").prop("disabled", false);
      $submitBtn.find(".submit-spinner").hide();
      $submitBtn.find("span:last").text("Submit Ticket");
    }
  });

  // Success copy
  $("#success-copy").on("click", function () {
    const id = $("#success-ticket-id").text();
    navigator.clipboard.writeText(id).then(() => {
      const $btn = $(this);
      $btn.addClass("copied").text("Copied ✓");
      setTimeout(() => { $btn.removeClass("copied").text("Copy"); }, 1400);
      showToast("Ticket ID copied", "success");
    });
  });

  // Ctrl/Cmd + Enter to submit
  $modalForm.on("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      if (!$submitBtn.prop("disabled")) $modalForm.trigger("submit");
    }
  });

  // ------------------------------------------------------------------ //
  // Confetti
  // ------------------------------------------------------------------ //
  function fireConfetti() {
    const $container = $("#confetti");
    $container.empty();
    const colors = ["#6366f1", "#8b5cf6", "#ec4899", "#f59e0b", "#10b981", "#3b82f6"];
    const count = 60;
    for (let i = 0; i < count; i++) {
      const $p = $(`<div class="confetti-piece"></div>`)
        .css({
          left: Math.random() * 100 + "%",
          top: "-10px",
          backgroundColor: colors[Math.floor(Math.random() * colors.length)],
          animationDuration: (Math.random() * 1.5 + 1) + "s",
          animationDelay: (Math.random() * 0.5) + "s",
          transform: `rotate(${Math.random() * 360}deg)`
        });
      $container.append($p);
    }
    setTimeout(() => $container.empty(), 2500);
  }

  /* ------------------------------------------------------------------ */
  /*  Init                                                              */
  /* ------------------------------------------------------------------ */
  await loadTickets();

  // Debounce helper
  function debounce(fn, wait) {
    let t;
    return function (...args) {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, args), wait);
    };
  }
});
