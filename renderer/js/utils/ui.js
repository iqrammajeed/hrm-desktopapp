(function (window, $) {
  const UI = {};

  function ensureToastContainer() {
    if ($("#toast-container").length === 0) {
      $("body").append(
        '<div id="toast-container" class="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none"></div>'
      );
    }
  }

  UI.toast = function (message, type = "info", duration = 3500) {
    ensureToastContainer();
    const styles = {
      success: "bg-emerald-600 text-white",
      error: "bg-red-600 text-white",
      warning: "bg-amber-500 text-white",
      info: "bg-slate-800 text-white"
    };
    const cls = styles[type] || styles.info;
    const $toast = $(`
      <div class="pointer-events-auto flex items-center justify-between gap-3 rounded-lg px-4 py-3 text-sm font-medium shadow-lg transition-all duration-200 ${cls}">
        <span></span>
        <button type="button" class="opacity-80 hover:opacity-100 focus:outline-none" aria-label="Close">&times;</button>
      </div>
    `);
    $toast.find("span").text(message);
    $toast.find("button").on("click", () => $toast.remove());
    $("#toast-container").append($toast);

    if (duration > 0) {
      setTimeout(() => $toast.fadeOut(200, () => $toast.remove()), duration);
    }
  };

  UI.showLoader = function (text = "Loading...") {
    if ($("#global-loader").length === 0) {
      $("body").append(`
        <div id="global-loader" class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 backdrop-blur-[1px]">
          <div class="flex items-center gap-3 rounded-xl bg-white px-5 py-3.5 shadow-xl">
            <div class="h-5 w-5 animate-spin rounded-full border-2 border-brand-600 border-t-transparent"></div>
            <span id="global-loader-text" class="text-sm font-medium text-slate-700"></span>
          </div>
        </div>
      `);
    }
    $("#global-loader-text").text(text);
    $("#global-loader").removeClass("hidden");
  };

  UI.hideLoader = function () {
    $("#global-loader").addClass("hidden");
  };

  UI.confirm = function ({ title = "Confirm Action", message = "Are you sure?", confirmText = "Confirm", danger = false } = {}) {
    return new Promise((resolve) => {
      $("#confirm-modal").remove();
      const btnClass = danger ? "btn-danger" : "btn-primary";
      const $modal = $(`
        <div id="confirm-modal" class="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/40 p-4">
          <div class="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl" role="dialog" aria-modal="true">
            <h3 class="text-base font-semibold text-slate-900"></h3>
            <p class="mt-2 text-sm text-slate-600"></p>
            <div class="mt-6 flex justify-end gap-3">
              <button type="button" id="confirm-cancel" class="btn-secondary">Cancel</button>
              <button type="button" id="confirm-ok" class="${btnClass}"></button>
            </div>
          </div>
        </div>
      `);
      $modal.find("h3").text(title);
      $modal.find("p").text(message);
      $modal.find("#confirm-ok").text(confirmText);

      const cleanup = (result) => {
        $(document).off("keydown.confirmModal");
        $modal.remove();
        resolve(result);
      };

      $modal.find("#confirm-cancel").on("click", () => cleanup(false));
      $modal.find("#confirm-ok").on("click", () => cleanup(true));
      $(document).on("keydown.confirmModal", (e) => {
        if (e.key === "Escape") cleanup(false);
      });

      $("body").append($modal);
      $modal.find("#confirm-ok").focus();
    });
  };

  window.UI = UI;
})(window, jQuery);
