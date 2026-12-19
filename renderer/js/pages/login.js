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
      const res = await window.Api.post("/Unified-Login", { form: { email, pwd, role: "employee" } }, { skipAuthRedirect: true, suppressErrorToast: true });
      if (res?.requiresTwoFactor && res?.tempToken) {
        saveEmail(email);
        showTwoFactorStep(res.tempToken);
        return;
      }
      if (res?.user) {
        await window.electronAPI.saveToken("cookie-session");
        localStorage.setItem("hrm_user", JSON.stringify(res.user));
      }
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

  // --- Passwordless Email + PIN Login Toggle ---
  $form.after(`
    <div id="login-pin-toggle-wrap" class="mt-4 text-center">
      <button id="btn-show-pin-login" type="button" class="text-xs font-semibold text-indigo-600 transition hover:text-indigo-700 hover:underline">
        Sign in with PIN instead &rarr;
      </button>
    </div>
    <form id="login-pin-form" class="mt-5 hidden space-y-4">
      <div class="rounded-2xl border border-indigo-200/70 bg-indigo-50/70 p-3.5 text-center">
        <p class="text-sm font-bold text-slate-900">Sign in with PIN</p>
        <p class="mt-0.5 text-xs text-slate-500">Enter your email and 6 or 8 digit PIN.</p>
      </div>
      <div id="login-pin-error" class="hidden rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600"></div>
      <div class="relative">
        <label for="pin-email" class="mb-1 block text-xs font-semibold text-slate-700">Work Email</label>
        <input id="pin-email" type="email" required autocomplete="off" placeholder="you@voctrum.com" class="block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20" />
        <div id="pin-email-suggestions" class="absolute left-0 right-0 z-30 mt-1 hidden overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg"></div>
      </div>
      <div>
        <label for="pin-code" class="mb-1 block text-xs font-semibold text-slate-700">PIN (6 or 8 digits)</label>
        <input id="pin-code" type="password" inputmode="numeric" maxlength="8" required placeholder="••••••" class="tabular-nums block w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-center text-xl font-extrabold tracking-[0.35em] text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20" />
      </div>
      <button id="login-pin-submit" type="submit" class="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-500/25 transition hover:opacity-95">Sign In with PIN</button>
      <button id="login-pin-back" type="button" class="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50">&larr; Back to password login</button>
    </form>
  `);

  // Reuse saved-email quick-add suggestions on PIN email field
  function renderPinSuggestions(query) {
    const $pinSug = $("#pin-email-suggestions");
    const q = (query || "").trim().toLowerCase();
    const matches = getSavedEmails().filter((e) => (!q || e.toLowerCase().includes(q)) && e.toLowerCase() !== q);
    if (matches.length === 0) {
      $pinSug.addClass("hidden").empty();
      return;
    }
    $pinSug.empty();
    matches.forEach((m) => {
      const $item = $(`
        <button type="button" class="pin-email-suggestion-item flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-xs font-medium text-slate-700 transition hover:bg-indigo-50 hover:text-indigo-700">
          <svg class="h-3.5 w-3.5 shrink-0 text-slate-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>
          <span class="truncate"></span>
        </button>
      `);
      $item.find("span").text(m);
      $item.on("mousedown", (e) => {
        e.preventDefault();
        $("#pin-email").val(m);
        $pinSug.addClass("hidden").empty();
        $("#pin-code").focus();
      });
      $pinSug.append($item);
    });
    $pinSug.removeClass("hidden");
  }

  $("#pin-email").on("focus input", function () {
    renderPinSuggestions($(this).val());
  });
  $("#pin-email").on("blur", () => {
    setTimeout(() => $("#pin-email-suggestions").addClass("hidden"), 150);
  });

  $("#btn-show-pin-login").on("click", () => {
    $("#pin-email").val($("#email").val().trim());
    $form.addClass("hidden");
    $("#login-pin-toggle-wrap").addClass("hidden");
    $("#login-pin-form").removeClass("hidden");
    ($("#pin-email").val() ? $("#pin-code") : $("#pin-email")).focus();
  });

  $("#login-pin-back").on("click", () => {
    $("#login-pin-form").addClass("hidden");
    $form.removeClass("hidden");
    $("#login-pin-toggle-wrap").removeClass("hidden");
  });

  $("#login-pin-form").on("submit", async function (e) {
    e.preventDefault();
    const email = $("#pin-email").val().trim();
    const pin = $("#pin-code").val().trim();
    const $err = $("#login-pin-error").addClass("hidden").text("");
    const $btn = $("#login-pin-submit").prop("disabled", true).text("Signing in...");

    try {
      const res = await window.Api.post("/Unified-Login-PIN", { email, pin, role: "employee" }, { skipAuthRedirect: true, suppressErrorToast: true });
      if (res?.requiresTwoFactor && res?.tempToken) {
        $("#login-pin-form").addClass("hidden");
        saveEmail(email);
        showTwoFactorStep(res.tempToken);
        return;
      }
      if (res?.user) {
        await window.electronAPI.saveToken("cookie-session");
        localStorage.setItem("hrm_user", JSON.stringify(res.user));
      }
      saveEmail(email);
      window.UI.toast("Signed in with PIN!", "success");
      await window.electronAPI.navigate("dashboard.html");
    } catch (err) {
      $err.text(err?.message || "Invalid email or PIN.").removeClass("hidden");
    } finally {
      $btn.prop("disabled", false).text("Sign In with PIN");
    }
  });

  function showTwoFactorStep(tempToken) {
    $form.addClass("hidden");
    if ($("#login-2fa-form").length === 0) {
      $form.after(`
        <form id="login-2fa-form" class="mt-6 space-y-4">
          <div class="rounded-2xl border border-indigo-200/70 bg-indigo-50/70 p-4 text-center">
            <p class="text-sm font-bold text-slate-900">Two-Step Verification</p>
            <p class="mt-1 text-xs text-slate-500">Enter the 6-digit code from your authenticator app.</p>
          </div>
          <div id="login-2fa-error" class="hidden rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600"></div>
          <input id="login-2fa-code" type="text" inputmode="numeric" maxlength="6" required autocomplete="one-time-code" placeholder="000000" class="tabular-nums block w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-center text-2xl font-extrabold tracking-[0.4em] text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20" />
          <button id="login-2fa-submit" type="submit" class="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-500/25 transition hover:opacity-95">Verify &amp; Sign In</button>
          <button id="login-2fa-back" type="button" class="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50">&larr; Back to login</button>
        </form>
      `);

      $("#login-2fa-back").on("click", () => {
        $("#login-2fa-form").remove();
        $form.removeClass("hidden");
        $("#password").val("").focus();
      });

      $("#login-2fa-form").on("submit", async function (e) {
        e.preventDefault();
        const code = $("#login-2fa-code").val().trim();
        const $err = $("#login-2fa-error").addClass("hidden").text("");
        const $btn = $("#login-2fa-submit").prop("disabled", true).text("Verifying...");
        try {
          const vRes = await window.Api.post("/Unified-Login-Verify2FA", { tempToken, code }, { skipAuthRedirect: true, suppressErrorToast: true });
          if (vRes?.user) {
            await window.electronAPI.saveToken("cookie-session");
            localStorage.setItem("hrm_user", JSON.stringify(vRes.user));
          }
          window.UI.toast("Signed in successfully!", "success");
          await window.electronAPI.navigate("dashboard.html");
        } catch (err) {
          $err.text(err?.message || "Invalid verification code.").removeClass("hidden");
        } finally {
          $btn.prop("disabled", false).text("Verify & Sign In");
        }
      });
    }
    $("#login-2fa-code").val("").focus();
  }
});
