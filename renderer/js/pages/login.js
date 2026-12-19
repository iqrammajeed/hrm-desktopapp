$(async function () {
  await window.Auth.redirectIfAuthenticated("dashboard.html");

  const $form = $("#login-form");
  const $error = $("#login-error");
  const $submit = $("#login-submit");
  const $email = $("#email");
  const $validIcon = $("#email-valid-icon");
  const $invalidIcon = $("#email-invalid-icon");
  const $emailHint = $("#email-hint");
  const $suggestions = $("#email-suggestions");
  const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const SAVED_EMAILS_KEY = "hrm_saved_emails";

  function getSavedEmails() {
    try {
      const raw = localStorage.getItem(SAVED_EMAILS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveEmail(email) {
    if (!email) return;
    const list = getSavedEmails().filter((e) => e.toLowerCase() !== email.toLowerCase());
    list.unshift(email);
    localStorage.setItem(SAVED_EMAILS_KEY, JSON.stringify(list.slice(0, 5)));
  }

  function validateEmailLive() {
    const val = $email.val().trim();
    if (!val) {
      $email
        .removeClass("border-emerald-500 focus:border-emerald-500 focus:ring-emerald-500/15 border-rose-400 focus:border-rose-500 focus:ring-rose-500/15")
        .addClass("border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/15");
      $validIcon.addClass("hidden").removeClass("flex");
      $invalidIcon.addClass("hidden").removeClass("flex");
      $emailHint.addClass("hidden").removeClass("flex");
      return false;
    }

    const isValid = EMAIL_REGEX.test(val);
    if (isValid) {
      $email
        .removeClass("border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/15 border-rose-400 focus:border-rose-500 focus:ring-rose-500/15")
        .addClass("border-emerald-500 focus:border-emerald-500 focus:ring-emerald-500/15");
      $validIcon.removeClass("hidden").addClass("flex");
      $invalidIcon.addClass("hidden").removeClass("flex");
      $emailHint.addClass("hidden").removeClass("flex");
    } else {
      $email
        .removeClass("border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/15 border-emerald-500 focus:border-emerald-500 focus:ring-emerald-500/15")
        .addClass("border-rose-400 focus:border-rose-500 focus:ring-rose-500/15");
      $validIcon.addClass("hidden").removeClass("flex");
      $invalidIcon.removeClass("hidden").addClass("flex");
      $emailHint.removeClass("hidden").addClass("flex");
    }
    return isValid;
  }

  function renderSuggestions(query) {
    const q = query.trim().toLowerCase();
    if (q.length < 3) {
      $suggestions.addClass("hidden").empty();
      return;
    }
    const matches = getSavedEmails().filter(
      (e) => e.toLowerCase().includes(q) && e.toLowerCase() !== q
    );
    if (matches.length === 0) {
      $suggestions.addClass("hidden").empty();
      return;
    }

    $suggestions.empty();
    matches.forEach((m) => {
      const $item = $(`
        <button type="button" class="email-suggestion-item flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-xs font-medium text-slate-700 transition hover:bg-indigo-50 hover:text-indigo-700">
          <svg class="h-3.5 w-3.5 shrink-0 text-slate-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span class="truncate"></span>
        </button>
      `);
      $item.find("span").text(m);
      $item.on("click", () => {
        $email.val(m);
        $suggestions.addClass("hidden").empty();
        validateEmailLive();
        $("#password").focus();
      });
      $suggestions.append($item);
    });
    $suggestions.removeClass("hidden");
  }

  $email.on("input", function () {
    const val = $(this).val();
    validateEmailLive();
    renderSuggestions(val);
  });

  $(document).on("click.emailSuggestions", function (e) {
    if (!$(e.target).closest("#email, #email-suggestions").length) {
      $suggestions.addClass("hidden");
    }
  });

  // Show / Hide password toggle
  $("#toggle-password").on("click", function () {
    const $pwd = $("#password");
    const isHidden = $pwd.attr("type") === "password";
    $pwd.attr("type", isHidden ? "text" : "password");
    $("#eye-open").toggleClass("hidden", isHidden);
    $("#eye-closed").toggleClass("hidden", !isHidden);
  });

  $("#forgot-password-link").on("click", function (e) {
    e.preventDefault();
    window.UI.toast("Please contact HR or IT Support to reset your password.", "info");
  });

  // Pause SVG scene animations when tab is hidden
  $(document).on("visibilitychange", function () {
    $("#brand-panel").toggleClass("scene-paused", document.hidden);
  });

  // Subtle parallax on mouse move
  $("#brand-panel").on("mousemove", function (e) {
    const rect = this.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width - 0.5) * 8;
    const y = ((e.clientY - rect.top) / rect.height - 0.5) * 8;
    $("#scene-parallax").css("transform", `translate(${x}px, ${y}px)`);
  });
  $("#brand-panel").on("mouseleave", function () {
    $("#scene-parallax").css("transform", "translate(0px, 0px)");
  });

  $form.on("submit", async function (e) {
    e.preventDefault();
    $error.addClass("hidden").text("");

    const email = $("#email").val().trim();
    const pwd = $("#password").val();

    if (!email || !pwd) {
      $error.text("Please enter both email and password.").removeClass("hidden");
      return;
    }

    $submit.prop("disabled", true);
    $("#login-spinner").removeClass("hidden");
    $("#login-arrow").addClass("hidden");
    $("#login-btn-text").text("Signing in...");
    try {
      await window.Auth.login({ email, pwd, role: "employee" });
      saveEmail(email);
      window.UI.toast("Signed in successfully!", "success");
      await window.electronAPI.navigate("dashboard.html");
    } catch (err) {
      $error.text(err.message || "Invalid credentials.").removeClass("hidden");
    } finally {
      $submit.prop("disabled", false);
      $("#login-spinner").addClass("hidden");
      $("#login-arrow").removeClass("hidden");
      $("#login-btn-text").text("Sign In");
    }
  });
});
