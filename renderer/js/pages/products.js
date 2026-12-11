$(async function () {
  await window.Layout.init({ activePage: "products", title: "Products" });

  let allProducts = [];

  function renderProducts(filter = "") {
    const q = filter.trim().toLowerCase();
    const list = q
      ? allProducts.filter((p) => (p.name || "").toLowerCase().includes(q))
      : allProducts;

    const $tbody = $("#prod-tbody").empty();
    if (list.length === 0) {
      $tbody.append('<tr><td colspan="3" class="px-6 py-8 text-center text-sm text-slate-400">No products found.</td></tr>');
      return;
    }

    list.forEach((p) => {
      const catName = p.category?.name || p.category || "—";
      const $row = $(`
        <tr class="hover:bg-slate-50/70">
          <td class="px-6 py-3.5 text-xs font-semibold text-slate-800"></td>
          <td class="px-4 py-3.5 text-xs text-slate-600"></td>
          <td class="px-6 py-3.5 text-right text-xs font-mono text-slate-400"></td>
        </tr>
      `);
      $row.find("td").eq(0).text(p.name || "—");
      $row.find("td").eq(1).text(catName);
      $row.find("td").eq(2).text(p._id || "—");
      $tbody.append($row);
    });
  }

  async function loadCategories() {
    try {
      const res = await window.Api.get("/Product-CategoryList", null, { suppressErrorToast: true });
      const cats = res?.categories || res?.data || [];
      const $sel = $("#prod-category").empty().append('<option value="">Select category...</option>');
      cats.forEach((c) => {
        $sel.append($("<option>").val(c._id || c.id).text(c.name || c.title || "Category"));
      });
    } catch {
      // Admin permission may be required
    }
  }

  async function loadProducts() {
    try {
      const res = await window.Api.get("/Product-List");
      allProducts = res?.products || res?.data || [];
      renderProducts($("#prod-search").val());
    } catch (err) {
      $("#prod-tbody").html(`<tr><td colspan="3" class="px-6 py-8 text-center text-sm text-rose-500">${err.message || "Unable to load products (admin permission may be required)."}</td></tr>`);
    }
  }

  $("#prod-search").on("input", function () {
    renderProducts($(this).val());
  });

  // Category Modal
  $("#btn-add-category").on("click", () => {
    $("#cat-form")[0].reset();
    $("#cat-modal").removeClass("hidden").addClass("flex");
  });
  $("#cat-modal-close, #cat-cancel").on("click", () => $("#cat-modal").addClass("hidden").removeClass("flex"));

  $("#cat-form").on("submit", async function (e) {
    e.preventDefault();
    const name = $("#cat-name").val().trim();
    $("#cat-submit").prop("disabled", true);
    try {
      await window.Api.post("/Product-CategoryCreate", { name }, { showLoader: true });
      window.UI.toast("Category created!", "success");
      $("#cat-modal").addClass("hidden").removeClass("flex");
      await loadCategories();
    } catch {
      // Error toast shown by Api
    } finally {
      $("#cat-submit").prop("disabled", false);
    }
  });

  // Product Modal
  $("#btn-add-product").on("click", () => {
    $("#prod-form")[0].reset();
    $("#prod-modal").removeClass("hidden").addClass("flex");
  });
  $("#prod-modal-close, #prod-cancel").on("click", () => $("#prod-modal").addClass("hidden").removeClass("flex"));

  $("#prod-form").on("submit", async function (e) {
    e.preventDefault();
    const form = {
      name: $("#prod-name").val().trim(),
      category: $("#prod-category").val()
    };
    $("#prod-submit").prop("disabled", true);
    try {
      await window.Api.post("/Product-Add", { form }, { showLoader: true });
      window.UI.toast("Product added!", "success");
      $("#prod-modal").addClass("hidden").removeClass("flex");
      await loadProducts();
    } catch {
      // Error toast shown by Api
    } finally {
      $("#prod-submit").prop("disabled", false);
    }
  });

  await Promise.all([loadCategories(), loadProducts()]);
});
