(function (window, $) {
  // Employee-accessible pages only
  const NAV_ITEMS = [
    { id: "dashboard", label: "Dashboard", page: "dashboard.html" },
    { id: "daily-arrival", label: "Daily Arrival", page: "daily-arrival.html" },
    { id: "leaves", label: "Leaves", page: "leaves.html" },
    { id: "support", label: "IT Support", page: "support.html" },
    { id: "efficiency", label: "Efficiency", page: "efficiency.html" }
  ];

  const Layout = {
    async init({ activePage = "", title = "Modern HRM" } = {}) {
      const ok = await window.Auth.requireAuth();
      if (!ok) return;

      const user = window.Auth.getUser();
      const displayName = user?.name || user?.email || "User";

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
            <div class="flex h-16 items-center gap-2 border-b border-slate-200 px-5">
              <div class="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-sm font-bold text-white">H</div>
              <span class="text-base font-semibold tracking-tight text-slate-900">Modern HRM</span>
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
              <div class="flex items-center gap-3 text-sm text-slate-600">
                <span id="topbar-user" class="font-medium text-slate-800"></span>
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
        window.electronAPI.onUpdateStatus(async (data) => {
          if (data.status === "available") {
            window.UI.toast(`Update v${data.version} found. Downloading...`, "info");
          } else if (data.status === "downloaded") {
            const restart = await window.UI.confirm({
              title: "Update Ready",
              message: `Version ${data.version} has been downloaded. Restart now to install?`,
              confirmText: "Restart & Update"
            });
            if (restart) {
              await window.electronAPI.installUpdate();
            }
          }
        });
      }
    }
  };

  window.Layout = Layout;
})(window, jQuery);
