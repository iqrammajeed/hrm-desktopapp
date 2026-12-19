(function (window, $) {
  // Employee-accessible pages only
  const NAV_ITEMS = [
    { id: "dashboard", label: "Dashboard", page: "dashboard.html" },
    { id: "daily-arrival", label: "Daily Arrival", page: "daily-arrival.html" },
    { id: "leaves", label: "Leaves", page: "leaves.html" },
    { id: "support", label: "IT Support", page: "support.html" },
    { id: "efficiency", label: "Efficiency", page: "efficiency-dashboard.html" }
  ];

  const Layout = {
    async init({ activePage = "", title = "Modern HRM" } = {}) {
      const ok = await window.Auth.requireAuth();
      if (!ok) return;

      const user = window.Auth.getUser();
      const displayName =
        [user?.fName, user?.lName].filter(Boolean).join(" ") || user?.name || user?.email || "User";
      const initials = displayName
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0].toUpperCase())
        .join("") || "U";

      const navLinksHtml = NAV_ITEMS.map((item) => {
        const isActive = item.id === activePage;
        const cls = isActive
          ? "bg-brand-50 text-brand-700 font-semibold"
          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900";
        return `
          <a href="#" data-page="${item.page}" class="nav-link flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${cls}">
            <span>${item.label}</span>
          </a>
        `;
      }).join("");

      const shellHtml = `
        <div class="flex h-screen w-screen overflow-hidden bg-slate-50">
          <aside class="flex w-64 shrink-0 flex-col border-r border-slate-200 bg-white">
            <div class="flex h-16 items-center justify-center border-b border-slate-200 px-4 py-2">
              <img src="../../assets/logo.png" alt="Logo" class="h-[34px] w-full object-contain" />
            </div>
            <nav class="flex-1 space-y-1 overflow-y-auto p-3">
              ${navLinksHtml || '<p class="px-3 py-2 text-xs text-slate-400">No pages registered yet</p>'}
            </nav>
            <div class="border-t border-slate-200 p-3">
              <button id="btn-logout" type="button" class="flex w-full items-center justify-center rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100">
                Sign Out
              </button>
            </div>
          </aside>
          <div class="flex flex-1 flex-col overflow-hidden">
            <header class="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-6">
              <h1 id="page-title" class="text-lg font-semibold text-slate-900"></h1>
              <div class="relative">
                <button id="profile-menu-btn" type="button" class="flex items-center gap-2 rounded-full p-1 transition hover:bg-slate-100 focus:outline-none" title="${displayName}">
                  <span id="topbar-avatar" class="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 via-indigo-500 to-purple-600 text-xs font-bold text-white shadow-sm">${initials}</span>
                </button>
                <div id="profile-dropdown" class="absolute right-0 z-40 mt-2 hidden w-56 rounded-xl border border-slate-200 bg-white py-1.5 shadow-lg">
                  <div class="border-b border-slate-100 px-4 py-2">
                    <p class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Signed in as</p>
                    <p id="dropdown-user-email" class="truncate text-xs font-medium text-slate-700"></p>
                  </div>
                  <button type="button" id="menu-profile" class="flex w-full items-center px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50">
                    Profile
                  </button>
                  <button type="button" id="menu-settings" class="flex w-full items-center px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50">
                    Settings
                  </button>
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

      $("#profile-menu-btn").on("click", (e) => {
        e.stopPropagation();
        $("#profile-dropdown").toggleClass("hidden");
      });

      $(document).on("click.profileDropdown", () => {
        $("#profile-dropdown").addClass("hidden");
      });

      $(document).on("keydown.profileDropdown", (e) => {
        if (e.key === "Escape") $("#profile-dropdown").addClass("hidden");
      });

      $("#menu-profile").on("click", () => {
        $("#profile-dropdown").addClass("hidden");
        window.UI.toast(`Profile: ${displayName} (${user?.email || "—"})`, "info");
      });

      $("#menu-settings").on("click", () => {
        $("#profile-dropdown").addClass("hidden");
        window.UI.toast("Settings page coming soon.", "info");
      });

      $(".nav-link").on("click", async function (e) {
        e.preventDefault();
        const page = $(this).data("page");
        if (page) await window.electronAPI.navigate(page);
      });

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

      if (window.electronAPI?.onUpdateStatus) {
        let updateVersion = "";
        const ensureWidget = () => {
          if ($("#update-progress-widget").length === 0) {
            $("body").append(`
              <div id="update-progress-widget" class="fixed bottom-4 left-4 z-50 w-72 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl">
                <div class="flex items-center justify-between gap-2">
                  <div class="min-w-0">
                    <p id="update-widget-title" class="truncate text-xs font-bold text-slate-900">Downloading update...</p>
                    <p id="update-widget-sub" class="text-[11px] text-slate-500">Please wait</p>
                  </div>
                  <span id="update-widget-percent" class="shrink-0 text-xs font-bold text-brand-600">0%</span>
                </div>
                <div class="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div id="update-widget-bar" class="h-full rounded-full bg-brand-600 transition-all duration-200" style="width: 0%"></div>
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
            $("#update-widget-bar").css("width", "100%").removeClass("bg-brand-600").addClass("bg-emerald-500");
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
