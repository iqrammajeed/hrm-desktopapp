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
      iconClass: "icon-anim-bounce",
      icon: `<svg class="h-[18px] w-[18px]" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24">
        <rect x="3" y="4" width="18" height="17" rx="3" />
        <path d="M8 2v4M16 2v4M3 9.5h18" />
        <path d="M9 14.5l2 2 4-4" />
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
    },
    {
      id: "support",
      label: "IT Support",
      page: "support.html",
      iconClass: "icon-anim-tilt",
      icon: `<svg class="h-[18px] w-[18px]" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="3.5" />
        <path d="M5.6 5.6l3.9 3.9M14.5 14.5l3.9 3.9M18.4 5.6l-3.9 3.9M9.5 14.5l-3.9 3.9" />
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
                    <p class="px-3 pt-1 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">Status</p>
                    <button type="button" id="menu-meeting" class="group flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-700 transition hover:bg-indigo-50 hover:text-indigo-700 dark:text-slate-200 dark:hover:bg-indigo-500/15 dark:hover:text-indigo-300">
                      <span class="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-500 transition group-hover:bg-indigo-500/15 group-hover:text-indigo-600 dark:bg-slate-800 dark:text-slate-400 dark:group-hover:text-indigo-300">
                        <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24">
                          <path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      </span>
                      <span id="menu-meeting-label">In meeting</span>
                    </button>

                    <button type="button" id="menu-call" class="group flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-700 transition hover:bg-emerald-50 hover:text-emerald-700 dark:text-slate-200 dark:hover:bg-emerald-500/15 dark:hover:text-emerald-300">
                      <span class="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-500 transition group-hover:bg-emerald-500/15 group-hover:text-emerald-600 dark:bg-slate-800 dark:text-slate-400 dark:group-hover:text-emerald-300">
                        <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.9" viewBox="0 0 24 24">
                          <path stroke-linecap="round" stroke-linejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                        </svg>
                      </span>
                      <span id="menu-call-label">On call</span>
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

      // Inject meeting-status modal HTML (singleton; guards against double load)
      if ($("#meeting-status-modal").length === 0) {
        $("body").append(`
        <div id="meeting-status-modal" class="hidden fixed inset-0 z-[60] flex items-center justify-center" role="dialog" aria-modal="true" aria-labelledby="meeting-modal-title">
          <!-- Backdrop -->
          <div class="absolute inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity duration-300 ease-out" id="meeting-modal-backdrop"></div>
          <!-- Modal panel -->
          <div class="relative z-10 w-full max-w-md mx-4 transform transition-all duration-300 ease-out opacity-0 scale-95 translate-y-4" id="meeting-modal-panel">
            <div class="rounded-2xl border border-slate-200/80 bg-white shadow-2xl shadow-slate-900/20 dark:border-slate-700 dark:bg-slate-900 p-6">
              <div class="flex items-center justify-between mb-5">
                <h3 id="meeting-modal-title" class="text-base font-bold text-slate-900 dark:text-white">Set meeting status</h3>
                <button type="button" id="meeting-modal-close" aria-label="Close meeting status modal" class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-white transition">
                  <svg class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>
                </button>
              </div>

              <form id="meeting-status-form" class="space-y-4">
                <!-- Meeting Type -->
                <div>
                  <label for="meeting-type" class="block text-xs font-semibold text-slate-700 mb-1.5 dark:text-slate-200">Meeting type <span class="text-red-500">*</span></label>
                  <select id="meeting-type" name="meetingType" aria-required="true" aria-describedby="meeting-type-error" class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder-slate-500">
                    <option value="">Select meeting type</option>
                    <option value="internal">Internal</option>
                    <option value="client">Client call</option>
                    <option value="interview">Interview</option>
                    <option value="training">Training</option>
                    <option value="oneonone">One-on-one</option>
                    <option value="other">Other</option>
                  </select>
                  <p id="meeting-type-error" class="mt-1 text-[10px] text-red-500 hidden" role="alert">Meeting type is required.</p>
                </div>

                <!-- Description -->
                <div>
                  <label for="meeting-description" class="block text-xs font-semibold text-slate-700 mb-1.5 dark:text-slate-200">Description <span class="text-red-500">*</span></label>
                  <textarea id="meeting-description" name="description" rows="3" aria-required="true" aria-describedby="meeting-desc-error" class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 placeholder-slate-400 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder-slate-500" placeholder="What is this meeting about?"></textarea>
                  <div class="flex justify-end mt-1">
                    <span id="meeting-desc-counter" class="text-[10px] text-slate-400">0/200</span>
                  </div>
                  <p id="meeting-desc-error" class="mt-1 text-[10px] text-red-500 hidden" role="alert">Description is required.</p>
                </div>

                <!-- Invitees / email chip input -->
                <div>
                  <label class="block text-xs font-semibold text-slate-700 mb-1.5 dark:text-slate-200">Invite members <span class="text-slate-400 font-normal">(optional)</span></label>
                  <p class="text-[10px] text-slate-400 mb-2">Comma-separated email addresses (max 20).</p>
                  <div class="relative">
                    <div id="meeting-invitees-input" aria-describedby="meeting-invitees-error" class="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 min-h-[44px] items-center focus-within:ring-2 focus-within:ring-indigo-500 focus-within:border-indigo-500 transition dark:border-slate-700 dark:bg-slate-800">
                      <input id="meeting-invitees-text" type="text" name="invitees" placeholder="Search name or email..." class="flex-1 bg-transparent border-none outline-none px-2 text-sm text-slate-700 placeholder-slate-400 dark:text-slate-100 dark:placeholder-slate-500" autocomplete="off" spellcheck="false">
                    </div>
                    <div id="meeting-search-results" class="absolute left-0 right-0 top-full z-30 mt-1.5 hidden max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900"></div>
                  </div>
                  <span id="meeting-invitees-count" class="text-[10px] text-slate-400">0 invited</span>
                  <p id="meeting-invitees-error" class="mt-1 text-[10px] text-red-500 hidden" role="alert">Please fix invalid email addresses.</p>
                </div>

                <!-- Submit -->
                <div class="mt-6 flex justify-end gap-2">
                  <button type="button" id="meeting-modal-cancel" class="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">Cancel</button>
                  <button type="submit" id="meeting-modal-submit" class="px-4 py-2 rounded-xl bg-indigo-600 text-xs font-bold text-white shadow-sm shadow-indigo-500/25 transition hover:bg-indigo-700 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed">Create meeting</button>
                </div>

                <!-- Inline submit error -->
                <p id="meeting-submit-error" class="mt-3 text-[10px] text-red-500 text-center hidden" role="alert"></p>
              </form>
            </div>
          </div>
        </div>
        `);
      }

      // ---------- Meeting Status Modal JS (single-init guard) ----------
      if (window.__meetingStatusInit) return;
      window.__meetingStatusInit = true;

      const meetingTypes = [
        { value: "internal", label: "Internal" },
        { value: "client", label: "Client call" },
        { value: "interview", label: "Interview" },
        { value: "training", label: "Training" },
        { value: "oneonone", label: "One-on-one" },
        { value: "other", label: "Other" }
      ];

      // DOM refs
      const $modal = $("#meeting-status-modal");
      const $panel = $("#meeting-modal-panel");
      const $backdrop = $("#meeting-modal-backdrop");
      const $form = $("#meeting-status-form");
      const $typeSel = $("#meeting-type");
      const $desc = $("#meeting-description");
      const $descCounter = $("#meeting-desc-counter");
      const $inviteesBox = $("#meeting-invitees-input");
      const $inviteesText = $("#meeting-invitees-text");
      const $inviteesCount = $("#meeting-invitees-count");
      const $submitBtn = $("#meeting-modal-submit");
      const $cancelBtn = $("#meeting-modal-cancel");
      const $closeBtn = $("#meeting-modal-close");
      const $submitError = $("#meeting-submit-error");

      // Field error refs
      const $typeError = $("#meeting-type-error");
      const $descError = $("#meeting-desc-error");
      const $invError = $("#meeting-invitees-error");

      // State
      let invitees = [];        // array of {email, id}
      let dirty = false;
      let submitting = false;
      let returnFocus = null;

      // ---------- helpers ----------
      function escHtml(str) {
        return $("<div>").text(str == null ? "" : str).html();
      }

      function isValidEmail(email) {
        // simple but reasonable email check
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
      }

      function normalizeEmails(raw) {
        if (!raw) return [];
        return String(raw)
          .split(/[,\s;]+/)
          .map((e) => e.trim().toLowerCase())
          .filter(Boolean);
      }

      function chipId(email) {
        return "chip-" + email.replace(/[^a-z0-9]/gi, "");
      }

      function renderChips() {
        $inviteesBox.children(".meeting-chip").remove();
        invitees.forEach((inv) => {
          const $chip = $(`
            <span class="meeting-chip inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold text-slate-700 bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200" data-email="${escHtml(inv.email)}">
              ${escHtml(inv.email)}
              <button type="button" class="remove-chip ml-0.5 -mr-1 h-3 w-3 rounded-full border border-slate-400/60 bg-white text-slate-500 text-[8px] leading-none hover:bg-slate-200 dark:bg-slate-700 dark:text-white dark:hover:bg-slate-600 focus:outline-none" aria-label="Remove ${escHtml(inv.email)}">
                &times;
              </button>
            </span>
          `);
          $inviteesText.before($chip);
        });
        $inviteesCount.text(`${invitees.length} invited`);
      }

      function addInvitee(email) {
        email = String(email).trim().toLowerCase();
        if (!email) return false;
        if (!isValidEmail(email)) return "invalid";
        if (invitees.some((i) => i.email === email)) return "duplicate";
        if (invitees.length >= 20) return "cap";
        invitees.push({ email, id: chipId(email) });
        renderChips();
        dirty = true;
        updateSubmitState();
        return true;
      }

      function removeInvitee(email) {
        invitees = invitees.filter((i) => i.email !== email);
        renderChips();
        dirty = true;
        updateSubmitState();
      }

      function updateSubmitState() {
        const valid =
          $typeSel.val() &&
          $desc.val().trim().length > 0 &&
          !invitees.some((i) => !isValidEmail(i.email));
        $submitBtn.prop("disabled", !valid || submitting);
      }

      function clearErrors() {
        $typeSel.removeClass("border-red-500 ring-1 ring-red-500").attr("aria-invalid", "false");
        $desc.removeClass("border-red-500 ring-1 ring-red-500").attr("aria-invalid", "false");
        $inviteesBox.removeClass("border-red-500 ring-1 ring-red-500").attr("aria-invalid", "false");
        $typeError.addClass("hidden");
        $descError.addClass("hidden");
        $invError.addClass("hidden");
        $submitError.addClass("hidden");
        $inviteesBox.children(".meeting-chip").removeClass("border-red-500 bg-red-50 text-red-800 dark:bg-red-900/30 dark:text-red-300");
      }

      function validateInline() {
        let ok = true;
        clearErrors();
        if (!$typeSel.val()) {
          $typeSel.addClass("border-red-500 ring-1 ring-red-500").attr("aria-invalid", "true");
          $typeError.removeClass("hidden");
          ok = false;
        }
        if (!$desc.val().trim().length) {
          $desc.addClass("border-red-500 ring-1 ring-red-500").attr("aria-invalid", "true");
          $descError.removeClass("hidden");
          ok = false;
        }
        const invalidEmails = invitees.filter((i) => !isValidEmail(i.email));
        if (invalidEmails.length) {
          $inviteesBox.addClass("border-red-500 ring-1 ring-red-500").attr("aria-invalid", "true");
          $invError.removeClass("hidden");
          $inviteesBox.children(".meeting-chip").each(function () {
            const email = $(this).data("email");
            if (invalidEmails.includes(email)) {
              $(this).addClass("border-red-500 bg-red-50 text-red-800 dark:bg-red-900/30 dark:text-red-300");
            }
          });
          ok = false;
        }
        return ok;
      }

      function setMeetingIndicator(active) {
        const $dot = $("#topbar-meeting-dot");
        if (active) {
          if ($dot.length === 0) {
            $("#topbar-avatar").after(`<span id="topbar-meeting-dot" class="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500 dark:border-slate-800 animate-pulse" title="In meeting"></span>`);
          }
          $dot.removeClass("hidden");
        } else {
          $dot.remove();
        }
      }

      // ---------- open / close ----------
      const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      function openMeetingModal() {
        returnFocus = document.activeElement;
        $modal.removeClass("hidden");
        if (reducedMotion) {
          $backdrop.removeClass("opacity-0");
          $panel.removeClass("opacity-0 scale-95 translate-y-4");
        } else {
          // small delay to let display:block apply before opacity transition
          requestAnimationFrame(() => {
            $backdrop.removeClass("opacity-0");
            $panel.removeClass("opacity-0 scale-95 translate-y-4");
          });
        }
        $typeSel.val("");
        $desc.val("");
        $descCounter.text("0/200");
        invitees = [];
        renderChips();
        dirty = false;
        submitting = false;
        $submitBtn.prop("disabled", true);
        clearErrors();
        $modal.attr("aria-hidden", "false");
        document.addEventListener("keydown", trapMeetingKeydown);
        $desc.trigger("focus");
      }

      function closeMeetingModal() {
        if (reducedMotion) {
          $modal.addClass("hidden");
          $modal.attr("aria-hidden", "true");
        } else {
          $backdrop.addClass("opacity-0");
          $panel.addClass("opacity-0 scale-95 translate-y-4");
          setTimeout(() => {
            $modal.addClass("hidden");
            $modal.attr("aria-hidden", "true");
          }, 300);
        }
        document.removeEventListener("keydown", trapMeetingKeydown);
        dirty = false;
        submitting = false;
        $submitBtn.prop("disabled", true);
        clearErrors();
        if (returnFocus) {
          returnFocus.focus();
          returnFocus = null;
        }
        setMeetingIndicator(false);
      }

      function trapMeetingKeydown(e) {
        if (e.key === "Escape") {
          e.stopPropagation();
          (async () => {
            if (!(await confirmDiscard())) return;
            closeMeetingModal();
          })();
          return;
        }
        if (e.key !== "Tab") return;
        const focusables = $panel.find("input, select, textarea, button, [tabindex]:not([tabindex='-1'])").filter(":visible");
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }

      function confirmDiscard() {
        if (!dirty) return true;
        return window.UI.confirm({
          title: "Discard changes?",
          message: "You have unsaved changes. Are you sure you want to discard them?",
          confirmText: "Discard"
        });
      }

      // ---------- event wiring ----------
      $typeSel.on("change", () => { dirty = true; updateSubmitState(); });
      $desc.on("input", () => {
        const len = $desc.val().length;
        $descCounter.text(`${len}/200`);
        dirty = true;
        updateSubmitState();
      });

      // Chip text input: Enter/comma/Tab/paste add emails
      $inviteesText.on("keydown", (e) => {
        const val = $inviteesText.val();
        if (e.key === "Enter" || e.key === ",") {
          e.preventDefault();
          const res = addInvitee(val);
          if (res === "invalid" || res === "cap") {
            $inviteesText.val("");
            updateSubmitState();
            return;
          }
          $inviteesText.val("");
        } else if (e.key === "Backspace" && !val && invitees.length) {
          e.preventDefault();
          removeInvitee(invitees[invitees.length - 1].email);
        }
      });

      $inviteesText.on("paste", (e) => {
        e.preventDefault();
        const paste = (e.originalEvent.clipboardData || window.clipboardData).getData("text");
        normalizeEmails(paste).forEach((em) => addInvitee(em));
        updateSubmitState();
      });

      // Remove chip on click
      $inviteesBox.on("click", ".remove-chip", function (e) {
        e.stopPropagation();
        const email = $(this).closest(".meeting-chip").data("email");
        removeInvitee(email);
      });

      $cancelBtn.on("click", async () => {
        if (!(await confirmDiscard())) return;
        closeMeetingModal();
      });

      $closeBtn.on("click", async () => {
        if (!(await confirmDiscard())) return;
        closeMeetingModal();
      });

      // backdrop click
      $backdrop.on("click", async () => {
        if (!(await confirmDiscard())) return;
        closeMeetingModal();
      });

      // ---------- submit ----------
      $form.on("submit", async (e) => {
        e.preventDefault();
        if (submitting) return;
        if (!validateInline()) {
          updateSubmitState();
          return;
        }

        submitting = true;
        $submitBtn.prop("disabled", true);
        const origHtml = $submitBtn.html();
        $submitBtn.html(`<svg class="h-4 w-4 mr-1 animate-spin" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/><path stroke-linecap="round" stroke-linejoin="round" d="M12 6v6m0 0v6M12 18l-6-6"/></svg> Creating...`);
        clearErrors();

        const payload = {
          action: 1,
          title: $typeSel.val(),
          description: $desc.val().trim(),
          members: invitees.map((i) => i.email)
        };

        try {
          const res = await window.Api.post("/Session-Status", payload, { suppressErrorToast: true });
          if (res && res.success === false) {
            throw new Error(res.message || "Failed to create meeting");
          }
          // success
          $modal.addClass("hidden");
          window.UI.toast("Meeting created", "success");
          $(window).trigger("session-status:changed");
          setMeetingIndicator(true);
          isInMeeting = true;
          $("#menu-meeting-label").text("End meeting");
          window.electronAPI?.updateTrackingState?.({ inMeeting: true });
          $form.trigger("reset");
          invitees = [];
          renderChips();
          dirty = false;
          submitting = false;
          $submitBtn.html(origHtml);
        } catch (err) {
          submitting = false;
          $submitBtn.prop("disabled", false);
          $submitBtn.html(origHtml);
          const msg = err && err.message ? err.message : "Could not create meeting. Try again.";
          $submitError.text(msg).removeClass("hidden");
          // keep modal open with user input intact
        }
      });

      // ---------- real-time employee search for invite members ----------
      const $searchResults = $("#meeting-search-results");
      let meetingSearchTimer = null;

      function hideSearchResults() {
        $searchResults.addClass("hidden").empty();
      }

      $inviteesText.on("input.meetingSearch", function () {
        const q = $(this).val().trim();
        clearTimeout(meetingSearchTimer);
        if (!q || q.length < 2) {
          hideSearchResults();
          return;
        }
        meetingSearchTimer = setTimeout(async () => {
          try {
            const res = await window.Api.post("/Employee-Search", { form: q }, { suppressErrorToast: true, skipAuthRedirect: true });
            const users = Array.isArray(res?.users) ? res.users : [];
            const selectedEmails = new Set(invitees.map((inv) => (inv.email || "").toLowerCase()));
            const filtered = users.filter((u) => !selectedEmails.has((u.email || "").toLowerCase()));

            $searchResults.empty();
            if (filtered.length === 0) {
              $searchResults.append('<p class="px-3 py-2 text-xs text-slate-400">No matching employees found.</p>');
              $searchResults.removeClass("hidden");
              return;
            }

            filtered.forEach((u) => {
              const fullName = `${u.fName || ""} ${u.lName || ""}`.trim() || u.email;
              const initials = fullName
                .split(/\s+/)
                .filter(Boolean)
                .slice(0, 2)
                .map((p) => p[0].toUpperCase())
                .join("") || "U";
              const bg = u.color || "#4F46E5";
              const $item = $(`
                <button type="button" class="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition hover:bg-indigo-50 dark:hover:bg-slate-800">
                  <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white shadow-sm" style="background:${bg}">${initials}</span>
                  <div class="min-w-0 flex-1">
                    <p class="truncate text-xs font-semibold text-slate-800 dark:text-slate-100 emp-s-name"></p>
                    <p class="truncate text-[11px] text-slate-500 dark:text-slate-400 emp-s-email"></p>
                  </div>
                  <span class="shrink-0 text-[10px] font-semibold text-indigo-600 dark:text-indigo-400">+ Add</span>
                </button>
              `);
              $item.find(".emp-s-name").text(fullName);
              $item.find(".emp-s-email").text(u.email || "");
              $item.on("click", (e) => {
                e.preventDefault();
                e.stopPropagation();
                if (!selectedEmails.has((u.email || "").toLowerCase())) {
                  invitees.push({ email: u.email, id: u._id || Date.now() });
                  if (typeof renderChips === "function") renderChips();
                }
                $inviteesText.val("").focus();
                hideSearchResults();
              });
              $searchResults.append($item);
            });
            $searchResults.removeClass("hidden");
          } catch {
            hideSearchResults();
          }
        }, 200);
      });

      $(document).on("click.meetingSearchClose", (e) => {
        if (!$(e.target).closest("#meeting-invitees-input, #meeting-search-results").length) {
          hideSearchResults();
        }
      });

      // ---------- menu wiring ----------
      let isInMeeting = false;
      $("#menu-meeting").on("click", async (e) => {
        e.stopPropagation();
        closeProfileDropdown();
        if (isInMeeting) {
          try {
            await window.Api.post("/Session-StatusRevert", { action: "1" });
            isInMeeting = false;
            $("#menu-meeting-label").text("In meeting");
            if (typeof setMeetingIndicator === "function") setMeetingIndicator(false);
            window.electronAPI?.updateTrackingState?.({ inMeeting: !!isOnCall });
            window.UI.toast("Meeting ended", "info");
            $(window).trigger("session-status:changed");
          } catch {
            // Api shows error toast
          }
          return;
        }
        openMeetingModal();
      });

      let isOnCall = false;

      // Persist active Meeting / Call status across page reloads
      (async function syncStatusLabels() {
        try {
          const s = await window.Api.get("/Session-Show", null, { suppressErrorToast: true, skipAuthRedirect: true });
          if (s?.inMeeting) {
            isInMeeting = true;
            $("#menu-meeting-label").text("End meeting");
            if (typeof setMeetingIndicator === "function") setMeetingIndicator(true);
          } else {
            isInMeeting = false;
            $("#menu-meeting-label").text("In meeting");
          }
          if (s?.call) {
            isOnCall = true;
            $("#menu-call-label").text("End call");
          } else {
            isOnCall = false;
            $("#menu-call-label").text("On call");
          }
          const isEligible = !!(s && !s.isNoSession && !s.logoutTime && !s.breakType && !s.inMeeting && !s.call);
          window.electronAPI?.updateTrackingState?.({
            isLoggedIn: true,
            hasCheckedIn: !!(s && !s.isNoSession),
            hasCheckedOut: !!s?.logoutTime,
            onBioBreak: s?.breakType === "BIO" || s?.breakType === "bioBreak",
            onBreakOne: s?.breakType === "REGULAR" || s?.breakType === "breakOne" || s?.breakType === "breakTwo",
            onBreakTwo: false,
            inMeeting: !!(s?.inMeeting || s?.call)
          });

          // Global heartbeat on EVERY page (prevents false offline Bio Breaks when leaving Dashboard)
          if (isEligible && !window.__hrmGlobalHeartbeat) {
            const getSid = () => {
              let sid = localStorage.getItem("hrm_tracker_session_id");
              if (!sid) {
                sid = `sess-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
                localStorage.setItem("hrm_tracker_session_id", sid);
              }
              return sid;
            };
            const beat = () => window.Api.post("/Activity-Heartbeat", { sessionId: getSid() }, { suppressErrorToast: true, skipAuthRedirect: true }).catch(() => {});
            beat();
            window.__hrmGlobalHeartbeat = setInterval(beat, 30000);
          }
        } catch {
          // Non-fatal
        }
      })();

      $("#menu-call").on("click", async (e) => {
        e.stopPropagation();
        closeProfileDropdown();
        try {
          if (!isOnCall) {
            await window.Api.post("/Activity-CallStart", {});
            isOnCall = true;
            $("#menu-call-label").text("End call");
            window.electronAPI?.updateTrackingState?.({ inMeeting: true });
            window.UI.toast("Status updated: On call", "success");
          } else {
            await window.Api.post("/Activity-CallEnd", {});
            isOnCall = false;
            $("#menu-call-label").text("On call");
            window.electronAPI?.updateTrackingState?.({ inMeeting: !!isInMeeting });
            window.UI.toast("Call ended", "info");
          }
          $(window).trigger("session-status:changed");
        } catch {
          // Api already shows error toast
        }
      });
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