$(async function () {
  await window.Auth.redirectIfAuthenticated("dashboard.html");

  const $form = $("#login-form");
  const $error = $("#login-error");
  const $submit = $("#login-submit");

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
    try {
      await window.Auth.login({ email, pwd, role: "employee" });
      window.UI.toast("Signed in successfully!", "success");
      await window.electronAPI.navigate("dashboard.html");
    } catch (err) {
      $error.text(err.message || "Invalid credentials.").removeClass("hidden");
    } finally {
      $submit.prop("disabled", false);
    }
  });
});
