$(async function () {
  await window.Auth.redirectIfAuthenticated("dashboard.html");

  const $form = $("#login-form");
  const $error = $("#login-error");
  const $submit = $("#login-submit");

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
