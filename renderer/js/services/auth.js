(function (window) {
  const Auth = {
    async login({ email, pwd, role }) {
      const response = await window.Api.post(
        "/Unified-Login",
        { form: { email, pwd, role } },
        {
          showLoader: true,
          loaderText: "Signing in..."
        }
      );
      const user = response?.user || null;

      if (!user) {
        throw new Error("Invalid login response from server.");
      }

      // Backend uses HTTP-only cookie; store a session marker in safeStorage
      await window.electronAPI.saveToken("cookie-session");
      localStorage.setItem("hrm_user", JSON.stringify(user));
      return response;
    },

    async logout() {
      try {
        await window.Api.post("/Activity-Logout", {}, { suppressErrorToast: true, skipAuthRedirect: true });
      } catch {
        // Never block logout
      }
      await window.electronAPI.clearToken();
      localStorage.removeItem("hrm_user");
      await window.electronAPI.navigate("login.html");
    },

    getUser() {
      try {
        const raw = localStorage.getItem("hrm_user");
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    },

    async requireAuth() {
      const token = await window.electronAPI.getToken();
      if (!token) {
        await window.electronAPI.navigate("login.html");
        return false;
      }
      return true;
    },

    async redirectIfAuthenticated(targetPage = "dashboard.html") {
      const token = await window.electronAPI.getToken();
      if (token) {
        await window.electronAPI.navigate(targetPage);
        return true;
      }
      return false;
    }
  };

  window.Auth = Auth;
})(window);
