(function (window, $) {
  const SIDEBAR_COLLAPSED_KEY = "voctrum-sidebar-collapsed";

  // Employee-accessible pages only
  const NAV_ITEMS = [
    {
      id: "dashboard",
      label: "Dashboard",
      page: "dashboard.html",
      iconClass: "icon-anim-tilt",
      icon: `<svg class="h-[18px] w-[18px]" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24">
        <rect x="3" y="3" width="7" height="7" rx="2" />
        <rect x="14" y="3" width="7" height="7" rx="2" />
        <rect x="3" y="14" width="7" height="7" rx="2" />
        <rect x="14" y="14" width="7" height="7" rx="2" />
      </svg>`
    },
    {
      id: "daily-arrival",
      label: "Daily Arrival",
      page: "daily-arrival.html",
      iconClass: "icon-anim-nudge",
      icon: `<svg class="h-[18px] w-[18px]" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3.2 2" />
      </svg>`
    },
    {
      id: "attendance-register",
      label: "Attendance",
      page: "attendance-register.html",
      iconClass: "icon-anim-tilt",
      icon: `<svg class="h-[18px] w-[18px]" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24">
        <rect x="3" y="4" width="18" height="17" rx="3" />
        <path d="M8 2v4M16 2v4M3 9.5h18" />
        <path d="M8 14h2M12 14h2M16 14h0.01M8 17h2M12 17h2" />
      </svg>`
    },
    {
      id: "leaves",
      label: "Leaves",
      page: "leaves.html",
      badge: "2",
      badgeColor: "bg-indigo-500/15 text-indigo-600 dark:bg-indigo-400/20 dark:text-indigo-300",
      iconClass: "icon-anim-bounce",
      icon: `<svg class="h-[18px] w-[18px]" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24">
        <rect x="3" y="4" width="18" height="17" rx="3" />
        <path d="M8 2v4M16 2v4M3 9.5h18" />
        <path d="M9 14.5l2 2 4-4" />
      </svg>`
    },
    {
      id: "support",
      label: "IT Support",
      page: "support.html",
      badge: "1",
      badgeColor: "bg-amber-500/15 text-amber-700 dark:bg-amber-400/20 dark:text-amber-300",
      iconClass: "icon-anim-tilt",
      icon: `<svg class="h-[18px] w-[18px]" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="3.5" />
        <path d="M5.6 5.6l3.9 3.9M14.5 14.5l3.9 3.9M18.4 5.6l-3.9 3.9M9.5 14.5l-3.9 3.9" />
      </svg>`
    },
    {
      id: "efficiency",
      label: "Efficiency",
      page: "efficiency-dashboard.html",
      iconClass: "icon-anim-bounce",
      icon: `<svg class="h-[18px] w-[18px]" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24">
        <path d="M3 17l6-6 4 4 8-8" />
        <path d="M15 7h6v6" />
      </svg>`
    }
  ];

  const Layout = {
    async init({ activePage = "", title = "Modern HRM" } = {}) {
      const ok = await window.Auth.requireAuth();
      if (!ok) return;

      const user = window.Auth.getUser();
      const displayName =
        [user?.fName, user?.lName].filter(Boolean).join(" ") || user?.name || user?.email || "User";
      const userRole = user?.designation || user?.role || user?.department || "Employee";
      const initials = displayName
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0].toUpperCase())
        .join("") || "U";

      const isCollapsedInit = localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "1";

      const navLinksHtml = NAV_ITEMS.map((item, idx) => {
        const isActive = item.id === activePage;
        const textCls = isActive
          ? "is-active text-indigo-700 font-bold dark:text-indigo-200"
          : "text-slate-600 font-medium hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100";
        const iconBoxBg = isActive
          ? ""
          : "bg-slate-100/90 text-slate-500 group-hover:bg-indigo-50 group-hover:text-indigo-600 dark:bg-slate-800/80 dark:text-slate-400 dark:group-hover:bg-indigo-500/20 dark:group-hover:text-indigo-300";

        const badgeHtml = item.badge
          ? `<span class="relative inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[10px] font-bold ${item.badgeColor}">
               <span class="status-ping absolute inset-0 rounded-full opacity-35 ${item.id === "support" ? "bg-amber-400" : "bg-indigo-400"}"></span>
               <span class="relative">${item.badge}</span>
             </span>`
          : "";

        return `
          <a href="#"
             data-page="${item.page}"
             data-nav-id="${item.id}"
             title="${item.label}"
             aria-current="${isActive ? "page" : "false"}"
             style="animation-delay:${idx * 45}ms;"
             class="nav-link sidebar-item sidebar-item-enter group flex h-11 w-full items-center gap-3 rounded-[13px] px-2.5 text-[13.5px] leading-none ${textCls}">
            <span class="sidebar-icon-box flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] ${iconBoxBg}">
              <span class="${item.iconClass} inline-flex">${item.icon}</span>
            </span>
            <span class="sidebar-hide-collapsed truncate">${item.label}</span>
            <span class="sidebar-hide-collapsed ml-auto flex shrink-0 items-center gap-1.5">
              ${badgeHtml}
              <svg class="sidebar-chevron h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-500" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </span>
          </a>
        `;
      }).join("");

      const shellHtml = `
        <div class="flex h-screen w-screen overflow-hidden bg-slate-50 dark:bg-[#0b0f1a]">
          <!-- Mobile Backdrop -->
          <div id="sidebar-mobile-backdrop" class="fixed inset-0 z-40 hidden bg-slate-950/50 backdrop-blur-sm lg:hidden"></div>

          <!-- Premium Sidebar -->
          <aside id="app-sidebar" class="sidebar-shell relative flex h-full shrink-0 flex-col border-r border-slate-200/70 dark:border-slate-800/70 ${isCollapsedInit ? "is-collapsed" : ""}">
            <!-- Compact Branding Header -->
            <div class="sidebar-brand-row flex h-16 shrink-0 items-center justify-between gap-2 border-b border-slate-200/60 px-4 dark:border-slate-800/70">
              <div class="flex min-w-0 items-center gap-2.5">
                <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-violet-600 to-purple-600 text-white shadow-md shadow-indigo-500/30">
                  <svg class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24">
                    <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
                    <path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" />
                  </svg>
                </div>
                <div class="sidebar-hide-collapsed min-w-0">
                  <p class="truncate text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">Modern HRM</p>
                  <p class="truncate text-[10px] font-medium text-slate-400 dark:text-slate-500">Employee Portal</p>
                </div>
              </div>

              <!-- Collapse / Expand Rail Toggle (Desktop) -->
              <button id="btn-sidebar-collapse" type="button" title="Collapse sidebar" aria-label="Toggle sidebar width" class="sidebar-hide-collapsed hidden h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200/80 bg-white/70 text-slate-500 transition hover:bg-slate-100 hover:text-indigo-600 active:scale-90 lg:flex dark:border-slate-700/80 dark:bg-slate-800/70 dark:text-slate-400 dark:hover:text-indigo-300">
                <svg class="h-3.5 w-3.5" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" />
                </svg>
              </button>
            </div>

            <!-- Floating Expand Button when collapsed -->
            <button id="btn-sidebar-expand" type="button" title="Expand sidebar" aria-label="Expand sidebar" class="${isCollapsedInit ? "lg:flex" : "hidden"} absolute -right-3 top-[22px] z-30 hidden h-6 w-6 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:border-indigo-300 hover:text-indigo-600 active:scale-90 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
              <svg class="h-3 w-3" fill="none" stroke="currentColor" stroke-width="2.4" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </button>

            <!-- Navigation Links with Sliding Active Pill -->
            <nav id="sidebar-nav" class="flex-1 overflow-y-auto overflow-x-hidden px-3 py-4" aria-label="Main navigation">
              <div class="relative flex flex-col gap-1.5">
                <div id="sidebar-active-pill" class="sidebar-active-pill opacity-0"></div>
                ${navLinksHtml || '<p class="px-3 py-2 text-xs text-slate-400">No pages registered yet</p>'}
              </div>
            </nav>

            <!-- Bottom: Compact User Profile Card + Sign Out -->
            <div class="shrink-0 space-y-2.5 border-t border-slate-200/60 p-3 dark:border-slate-800/70">
              <div class="sidebar-user-card flex items-center gap-2.5 rounded-2xl border border-slate-200/60 bg-slate-50/75 p-2.5 dark:border-slate-800 dark:bg-slate-800/50">
                <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-600 text-xs font-bold text-white shadow-sm">
                  ${initials}
                </span>
                <div class="sidebar-hide-collapsed min-w-0 flex-1">
                  <p class="truncate text-xs font-bold text-slate-900 dark:text-white">${$("<div>").text(displayName).html()}</p>
                  <p class="truncate text-[10px] font-medium text-slate-500 dark:text-slate-400">${$("<div>").text(userRole).html()}</p>
                </div>
              </div>

              <button id="btn-logout" type="button" class="sidebar-signout flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-slate-200/80 bg-white/80 px-3 text-xs font-semibold text-slate-600 transition-all hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 active:scale-[0.97] dark:border-slate-700/80 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:border-rose-500/35 dark:hover:bg-rose-500/15 dark:hover:text-rose-300">
                <svg class="signout-icon h-4 w-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24">
                  <path d="M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4" />
                  <path d="M10 17l5-5-5-5M15 12H3" />
                </svg>
                <span class="sidebar-hide-collapsed">Sign Out</span>
              </button>
            </div>
          </aside>

          <!-- Main Content Area -->
          <div class="flex flex-1 flex-col overflow-hidden">
            <header class="relative z-40 flex h-16 shrink-0 items-center justify-between border-b border-slate-200/70 bg-white/80 px-6 backdrop-blur-md dark:border-slate-800/70 dark:bg-slate-900/80">
              <div class="flex items-center gap-3">
                <!-- Mobile Hamburger Toggle -->
                <button id="btn-mobile-menu" type="button" aria-label="Open navigation menu" class="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-600 transition hover:bg-slate-100 active:scale-95 lg:hidden dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  <svg class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" viewBox="0 0 24 24">
                    <path d="M4 7h16M4 12h16M4 17h12" />
                  </svg>
                </button>
                <h1 id="page-title" class="text-lg font-bold tracking-tight text-slate-900 dark:text-white"></h1>
              </div>

              <div class="relative">
                <button id="profile-menu-btn" type="button" aria-haspopup="true" aria-expanded="false" class="group flex items-center gap-2.5 rounded-full border border-slate-200/70 bg-white/80 py-1 pl-1 pr-2.5 shadow-sm transition-all hover:border-indigo-200 hover:bg-indigo-50/40 active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-indigo-500/30 dark:border-slate-700/80 dark:bg-slate-800/70 dark:hover:border-indigo-500/40 dark:hover:bg-slate-800" title="${$("<div>").text(displayName).html()}">
                  <span class="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 via-violet-500 to-purple-600 text-xs font-bold text-white shadow-sm">
                    <span id="topbar-avatar">${initials}</span>
                    <span class="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500 dark:border-slate-800"></span>
                  </span>
                  <span class="hidden max-w-[120px] truncate text-xs font-semibold text-slate-700 sm:block dark:text-slate-200">${$("<div>").text(displayName.split(" ")[0]).html()}</span>
                  <svg id="profile-chevron" class="h-3.5 w-3.5 text-slate-400 transition-transform duration-200 group-hover:text-indigo-500" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                <div id="profile-dropdown" class="absolute right-0 z-[100] mt-2.5 hidden w-64 origin-top-right overflow-hidden rounded-2xl border border-slate-200/80 bg-white/95 shadow-2xl shadow-slate-900/15 backdrop-blur-xl dark:border-slate-700/80 dark:bg-slate-900/95">
                  <!-- Profile Card Header -->
                  <div class="flex items-center gap-3 border-b border-slate-100 bg-gradient-to-br from-indigo-50/80 via-violet-50/40 to-transparent px-4 py-3.5 dark:border-slate-800 dark:from-indigo-500/15 dark:via-violet-500/5">
                    <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-purple-600 text-sm font-bold text-white shadow-md shadow-indigo-500/25">
                      ${initials}
                    </span>
                    <div class="min-w-0">
                      <p class="truncate text-xs font-bold text-slate-900 dark:text-white">${$("<div>").text(displayName).html()}</p>
                      <p id="dropdown-user-email" class="truncate text-[11px] text-slate-500 dark:text-slate-400"></p>
                      <span class="mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[9px] font-bold text-emerald-700 dark:text-emerald-300">
                        <span class="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
                        ${$("<div>").text(userRole).html()}
                      </span>
                    </div>
                  </div>

                  <!-- Menu Items with Icons -->
                  <div class="space-y-0.5 p-1.5">
                    <button type="button" id="menu-profile" class="group flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-700 transition hover:bg-indigo-50 hover:text-indigo-700 dark:text-slate-200 dark:hover:bg-indigo-500/15 dark:hover:text-indigo-300">
                      <span class="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-500 transition group-hover:bg-indigo-500/15 group-hover:text-indigo-600 dark:bg-slate-800 dark:text-slate-400 dark:group-hover:text-indigo-300">
                        <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24">
                          <path stroke-linecap="round" stroke-linejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                        </svg>
                      </span>
                      <span>My Profile</span>
                    </button>

                    <button type="button" id="menu-settings" class="group flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-700 transition hover:bg-indigo-50 hover:text-indigo-700 dark:text-slate-200 dark:hover:bg-indigo-500/15 dark:hover:text-indigo-300">
                      <span class="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-500 transition group-hover:bg-indigo-500/15 group-hover:text-indigo-600 dark:bg-slate-800 dark:text-slate-400 dark:group-hover:text-indigo-300">
                        <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24">
                          <path stroke-linecap="round" stroke-linejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      </span>
                      <span>Settings</span>
                    </button>

                    <button type="button" id="menu-theme-toggle" class="group flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-700 transition hover:bg-amber-50 hover:text-amber-700 dark:text-slate-200 dark:hover:bg-amber-500/15 dark:hover:text-amber-300">
                      <span class="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-500 transition group-hover:bg-amber-500/15 group-hover:text-amber-600 dark:bg-slate-800 dark:text-amber-300">
                        <svg class="h-4 w-4 dark:hidden" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/></svg>
                        <svg class="hidden h-4 w-4 dark:block" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path stroke-linecap="round" d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2"/></svg>
                      </span>
                      <span class="dark:hidden">Dark Mode</span>
                      <span class="hidden dark:inline">Light Mode</span>
                    </button>
                  </div>

                  <div class="border-t border-slate-100 p-1.5 dark:border-slate-800">
                    <button type="button" id="menu-signout" class="group flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/15">
                      <span class="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-50 text-rose-500 transition group-hover:bg-rose-500 group-hover:text-white dark:bg-rose-500/15">
                        <svg class="h-4 w-4 transition-transform group-hover:translate-x-0.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                          <path stroke-linecap="round" stroke-linejoin="round" d="M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4M10 17l5-5-5-5M15 12H3" />
                        </svg>
                      </span>
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              </div>
            </header>
            <main id="page-content" class="flex-1 overflow-y-auto p-6"></main>
          </div>
        </div>
      `;

      const $existingContent = $("#app-root").contents().detach();
      $("#app-root").html(shellHtml);
      $("#page-content").append($existingContent);
      $("#page-title").text(title);
      $("#topbar-user").text(displayName);
      $("#dropdown-user-email").text(user?.email || "—");

      // Position sliding active pill smoothly (same offsetParent as links)
      function positionActivePill() {
        const $active = $("#sidebar-nav .nav-link.is-active");
        const $pill = $("#sidebar-active-pill");
        if (!$active.length || !$active[0]) {
          $pill.css("opacity", 0);
          return;
        }
        $pill.css({
          transform: `translateY(${$active[0].offsetTop}px)`,
          height: `${$active[0].offsetHeight}px`,
          opacity: 1
        });
      }

      // Run after layout paints so offset is accurate
      requestAnimationFrame(() => requestAnimationFrame(positionActivePill));

      // Collapse / Expand Desktop Sidebar
      const setCollapsed = (collapsed) => {
        $("#app-sidebar").toggleClass("is-collapsed", collapsed);
        $("#btn-sidebar-expand").toggleClass("hidden", !collapsed).toggleClass("lg:flex", collapsed);
        localStorage.setItem(SIDEBAR_COLLAPSED_KEY, collapsed ? "1" : "0");
        setTimeout(positionActivePill, 180);
      };

      $("#btn-sidebar-collapse").on("click", () => setCollapsed(true));
      $("#btn-sidebar-expand").on("click", () => setCollapsed(false));

      // Mobile Drawer Toggle
      const openMobileDrawer = () => {
        $("#app-sidebar").addClass("is-mobile-open");
        $("#sidebar-mobile-backdrop").removeClass("hidden");
      };
      const closeMobileDrawer = () => {
        $("#app-sidebar").removeClass("is-mobile-open");
        $("#sidebar-mobile-backdrop").addClass("hidden");
      };

      $("#btn-mobile-menu").on("click", openMobileDrawer);
      $("#sidebar-mobile-backdrop").on("click", closeMobileDrawer);
      $(document).on("keydown.mobileSidebar", (e) => {
        if (e.key === "Escape") closeMobileDrawer();
      });

      // Profile Dropdown
      const closeProfileDropdown = () => {
        $("#profile-dropdown").addClass("hidden");
        $("#profile-menu-btn").attr("aria-expanded", "false");
        $("#profile-chevron").removeClass("rotate-180");
      };

      $("#profile-menu-btn").on("click", (e) => {
        e.stopPropagation();
        const isHidden = $("#profile-dropdown").hasClass("hidden");
        if (isHidden) {
          $("#profile-dropdown").removeClass("hidden");
          $("#profile-menu-btn").attr("aria-expanded", "true");
          $("#profile-chevron").addClass("rotate-180");
        } else {
          closeProfileDropdown();
        }
      });

      $(document).on("click.profileDropdown", closeProfileDropdown);
      $(document).on("keydown.profileDropdown", (e) => {
        if (e.key === "Escape") closeProfileDropdown();
      });

      $("#menu-profile").on("click", async () => {
        closeProfileDropdown();
        if (window.location.pathname.split("/").pop() !== "profile.html") {
          await window.electronAPI.navigate("profile.html");
        }
      });

      $("#menu-settings").on("click", async () => {
        closeProfileDropdown();
        if (window.location.pathname.split("/").pop() !== "settings.html") {
          await window.electronAPI.navigate("settings.html");
        }
      });

      $("#menu-theme-toggle").on("click", () => {
        const isDark = document.documentElement.classList.toggle("dark");
        localStorage.setItem("voctrum-theme", isDark ? "dark" : "light");
        closeProfileDropdown();
      });

      $("#menu-signout").on("click", () => {
        closeProfileDropdown();
        $("#btn-logout").trigger("click");
      });

      // Nav click: smoothly slide active pill before navigating
      $(".nav-link").on("click", async function (e) {
        e.preventDefault();
        const $link = $(this);
        const page = $link.data("page");

        $(".nav-link").removeClass("is-active text-indigo-700 font-bold dark:text-indigo-200")
          .addClass("text-slate-600 font-medium dark:text-slate-400")
          .attr("aria-current", "false");
        $link.addClass("is-active text-indigo-700 font-bold dark:text-indigo-200")
          .removeClass("text-slate-600 font-medium dark:text-slate-400")
          .attr("aria-current", "page");

        positionActivePill();
        closeMobileDrawer();

        if (page && page !== window.location.pathname.split("/").pop()) {
          setTimeout(async () => {
            await window.electronAPI.navigate(page);
          }, 140);
        }
      });

      // Sign Out with confirmation
      $("#btn-logout").on("click", async () => {
        const confirmed = await window.UI.confirm({
          title: "Sign Out",
          message: "Are you sure you want to sign out?",
          confirmText: "Sign Out"
        });
        if (confirmed) {
          await window.Auth.logout();
        }
      });

      // Auto-updater widget (preserved)
      if (window.electronAPI?.onUpdateStatus) {
        let updateVersion = "";
        const ensureWidget = () => {
          if ($("#update-progress-widget").length === 0) {
            $("body").append(`
              <div id="update-progress-widget" class="fixed bottom-4 left-4 z-50 w-72 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                <div class="flex items-center justify-between gap-2">
                  <div class="min-w-0">
                    <p id="update-widget-title" class="truncate text-xs font-bold text-slate-900 dark:text-white">Downloading update...</p>
                    <p id="update-widget-sub" class="text-[11px] text-slate-500 dark:text-slate-400">Please wait</p>
                  </div>
                  <span id="update-widget-percent" class="shrink-0 text-xs font-bold text-indigo-600 dark:text-indigo-400">0%</span>
                </div>
                <div class="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div id="update-widget-bar" class="h-full rounded-full bg-indigo-600 transition-all duration-200" style="width: 0%"></div>
                </div>
                <button id="update-widget-restart" type="button" class="btn-primary mt-3 hidden w-full py-1.5 text-xs">
                  Restart &amp; Install
                </button>
              </div>
            `);
            $("#update-widget-restart").on("click", async () => {
              await window.electronAPI.installUpdate();
            });
          }
        };

        window.electronAPI.onUpdateStatus(async (data) => {
          if (data.status === "available") {
            updateVersion = data.version || "";
            ensureWidget();
            $("#update-widget-title").text(`Update v${updateVersion} available`);
            $("#update-widget-sub").text("Starting download...");
          } else if (data.status === "downloading") {
            ensureWidget();
            const pct = Math.min(100, Math.max(0, data.percent || 0));
            $("#update-widget-title").text(
              updateVersion ? `Downloading v${updateVersion}` : "Downloading update"
            );
            $("#update-widget-sub").text("Downloading in background...");
            $("#update-widget-percent").text(`${pct}%`);
            $("#update-widget-bar").css("width", `${pct}%`);
          } else if (data.status === "downloaded") {
            updateVersion = data.version || updateVersion;
            ensureWidget();
            $("#update-widget-title").text(`Update v${updateVersion} ready`);
            $("#update-widget-sub").text("Restart to finish installing");
            $("#update-widget-percent").text("100%");
            $("#update-widget-bar").css("width", "100%").removeClass("bg-indigo-600").addClass("bg-emerald-500");
            $("#update-widget-restart").removeClass("hidden");

            const restart = await window.UI.confirm({
              title: "Update Ready",
              message: `Version ${updateVersion} has been downloaded. Restart now to install?`,
              confirmText: "Restart & Update"
            });
            if (restart) {
              await window.electronAPI.installUpdate();
            }
          } else if (data.status === "error") {
            $("#update-progress-widget").remove();
          }
        });
      }
    }
  };

  window.Layout = Layout;
})(window, jQuery);