(function (window, $) {
  const BASE_URL = "https://api.voctrum.com/api";

  const Api = {
    BASE_URL,
    async request(method, endpoint, data = null, options = {}) {
      const {
        showLoader = false,
        loaderText = "Loading...",
        suppressErrorToast = false,
        skipAuthRedirect = false,
        headers = {}
      } = options;

      const token = await window.electronAPI.getToken();
      const requestHeaders = { ...headers };
      if (token) {
        requestHeaders["Authorization"] = `Bearer ${token}`;
      }

      if (showLoader && window.UI) {
        window.UI.showLoader(loaderText);
      }

      try {
        const ajaxConfig = {
          url: `${BASE_URL}${endpoint}`,
          method,
          headers: requestHeaders,
          dataType: "text",
          contentType: "application/json",
          xhrFields: { withCredentials: true }
        };

        if (data !== null) {
          ajaxConfig.data = method === "GET" ? data : JSON.stringify(data);
        }

        const rawText = await $.ajax(ajaxConfig);
        if (!rawText) return {};
        try {
          return JSON.parse(rawText);
        } catch {
          return rawText;
        }
      } catch (jqXHR) {
        const status = jqXHR.status;
        let parsedError = jqXHR.responseJSON || null;
        if (!parsedError && jqXHR.responseText) {
          try {
            parsedError = JSON.parse(jqXHR.responseText);
          } catch {
            parsedError = null;
          }
        }
        const serverMessage =
          parsedError?.message ||
          parsedError?.error ||
          parsedError?.err ||
          jqXHR.statusText ||
          "Network error";

        if (status === 401 && !skipAuthRedirect) {
          await window.electronAPI.clearToken();
          localStorage.removeItem("hrm_user");
          if (!window.location.pathname.endsWith("login.html")) {
            await window.electronAPI.navigate("login.html");
          }
        }

        if (!suppressErrorToast && window.UI) {
          const msg = status === 0 ? "Cannot reach server. Check your connection." : serverMessage;
          window.UI.toast(msg, "error");
        }

        throw { status, message: serverMessage, raw: jqXHR };
      } finally {
        if (showLoader && window.UI) {
          window.UI.hideLoader();
        }
      }
    },

    get(endpoint, params = null, options = {}) {
      return this.request("GET", endpoint, params, options);
    },

    post(endpoint, data = {}, options = {}) {
      return this.request("POST", endpoint, data, options);
    },

    put(endpoint, data = {}, options = {}) {
      return this.request("PUT", endpoint, data, options);
    },

    patch(endpoint, data = {}, options = {}) {
      return this.request("PATCH", endpoint, data, options);
    },

    delete(endpoint, data = null, options = {}) {
      return this.request("DELETE", endpoint, data, options);
    }
  };

  window.Api = Api;
})(window, jQuery);
