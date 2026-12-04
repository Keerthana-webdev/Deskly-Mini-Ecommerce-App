const CONFIG = {
  locale: "en-IN",
  currency: "INR",
  deliveryFee: 49, // charged when the subtotal is below freeDeliveryFrom
  freeDeliveryFrom: 999,
  discountFrom: 5000, // 10% off when the subtotal reaches this amount
  discountRate: 0.1,
  maxQty: 10, // per product
};
const STORAGE_KEY = "deskly:cart";

// ---------- State (one place) ----------
let cart = loadCart(); // keyed by product id: { "3": 2, "7": 1 }
let activeCategory = "All";
let sortMode = "featured";

// ---------- DOM references ----------
const grid = document.getElementById("grid");
const filtersEl = document.getElementById("filters");
const sortEl = document.getElementById("sort");
const resultCount = document.getElementById("result-count");
const cartBody = document.getElementById("cart-body");
const cartSummary = document.getElementById("cart-summary");
const cartCount = document.getElementById("cart-count");
const cartLink = document.getElementById("cart-link");
const hintEl = document.getElementById("hint");
const checkoutBtn = document.getElementById("checkout-btn");
const clearBtn = document.getElementById("clear-btn");
const dialog = document.getElementById("checkout");
const reviewView = document.getElementById("review");
const doneView = document.getElementById("done");
const orderList = document.getElementById("order-list");
const orderRef = document.getElementById("order-ref");
const toastEl = document.getElementById("toast");

// ---------- Helpers ----------
function formatMoney(n) {
  return n.toLocaleString(CONFIG.locale, {
    style: "currency",
    currency: CONFIG.currency,
    maximumFractionDigits: 0,
  });
}

function findProduct(id) {
  return products.find(function (p) {
    return p.id === id;
  }); // by id, never by array position
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text; // textContent only
  return node;
}

let toastTimer;
function toast(message) {
  toastEl.textContent = message;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () {
    toastEl.classList.remove("show");
  }, 2200);
}

// ---------- Storage ----------
function loadCart() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    const clean = {};
    Object.keys(raw).forEach(function (id) {
      const qty = Number(raw[id]);
      // keep only real products with sensible quantities
      if (findProduct(Number(id)) && Number.isInteger(qty) && qty > 0) {
        clean[id] = Math.min(qty, CONFIG.maxQty);
      }
    });
    return clean;
  } catch (e) {
    return {};
  }
}

function saveCart() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
  } catch (e) {
    /* storage blocked: the cart still works for this visit */
  }
}

// ---------- Cart actions ----------
function addToCart(id) {
  const p = findProduct(id);
  if (!p) return;
  if ((cart[id] || 0) >= CONFIG.maxQty) {
    toast("You can add up to " + CONFIG.maxQty + " of each item.");
    return;
  }
  cart[id] = (cart[id] || 0) + 1;
  saveCart();
  renderCart();
  toast("Added " + p.name + " to your cart.");
}

function changeQuantity(id, delta) {
  const next = (cart[id] || 0) + delta;
  if (next <= 0) {
    removeItem(id);
    return;
  }
  if (next > CONFIG.maxQty) return;
  cart[id] = next;
  saveCart();
  renderCart();
}

function removeItem(id) {
  const p = findProduct(id);
  delete cart[id];
  saveCart();
  renderCart();
  if (p) toast("Removed " + p.name + ".");
}

function clearCart() {
  cart = {};
  saveCart();
  renderCart();
}

// ---------- Totals ----------
function cartLines() {
  return Object.keys(cart)
    .map(function (id) {
      return { product: findProduct(Number(id)), qty: cart[id] };
    })
    .filter(function (line) {
      return line.product;
    });
}

function totals(lines) {
  const subtotal = lines.reduce(function (sum, l) {
    return sum + l.product.price * l.qty;
  }, 0);
  const discount =
    subtotal >= CONFIG.discountFrom
      ? Math.round(subtotal * CONFIG.discountRate)
      : 0;
  const delivery =
    subtotal > 0 && subtotal < CONFIG.freeDeliveryFrom ? CONFIG.deliveryFee : 0;
  return {
    subtotal: subtotal,
    discount: discount,
    delivery: delivery,
    total: subtotal - discount + delivery,
  };
}

function setTotals(t) {
  const values = {
    subtotal: formatMoney(t.subtotal),
    discount: "\u2212" + formatMoney(t.discount),
    delivery: t.delivery === 0 ? "Free" : formatMoney(t.delivery),
    total: formatMoney(t.total),
  };
  document.querySelectorAll("[data-sum]").forEach(function (node) {
    node.textContent = values[node.dataset.sum];
  });
  document.querySelectorAll("[data-discount-row]").forEach(function (row) {
    row.hidden = t.discount === 0;
  });
}

function hintFor(subtotal) {
  if (subtotal < CONFIG.freeDeliveryFrom) {
    return (
      "Add " +
      formatMoney(CONFIG.freeDeliveryFrom - subtotal) +
      " more for free delivery."
    );
  }
  if (subtotal < CONFIG.discountFrom) {
    return (
      "Free delivery unlocked. Add " +
      formatMoney(CONFIG.discountFrom - subtotal) +
      " more for " +
      CONFIG.discountRate * 100 +
      "% off."
    );
  }
  return CONFIG.discountRate * 100 + "% discount applied.";
}

// ---------- Render: catalogue ----------
function visibleProducts() {
  let list = products.filter(function (p) {
    return activeCategory === "All" || p.category === activeCategory;
  });
  list = list.slice(); // copy so sorting never changes the original array
  if (sortMode === "price-asc")
    list.sort(function (a, b) {
      return a.price - b.price;
    });
  if (sortMode === "price-desc")
    list.sort(function (a, b) {
      return b.price - a.price;
    });
  if (sortMode === "name")
    list.sort(function (a, b) {
      return a.name.localeCompare(b.name);
    });
  return list;
}

function buildCard(p) {
  const card = el("article", "product");

  const thumb = el("div", "thumb");
  thumb.dataset.category = p.category;
  const thumbText = el("span", "thumb-text", p.imageText);
  thumbText.setAttribute("aria-hidden", "true");
  thumb.append(thumbText);

  const body = el("div", "product-body");
  const btn = el("button", "btn add", "Add to cart");
  btn.type = "button";
  btn.dataset.id = p.id;
  btn.setAttribute("aria-label", "Add " + p.name + " to cart");

  body.append(
    el("p", "category", p.category),
    el("h3", "product-name", p.name),
    el("p", "description", p.description),
    el("p", "price", formatMoney(p.price)),
    btn,
  );

  card.append(thumb, body);
  return card;
}

function renderCatalogue() {
  const list = visibleProducts();
  grid.replaceChildren.apply(grid, list.map(buildCard));
  resultCount.textContent =
    "Showing " + list.length + (list.length === 1 ? " product" : " products");
}

function renderFilters() {
  const categories = ["All"].concat(
    Array.from(
      new Set(
        products.map(function (p) {
          return p.category;
        }),
      ),
    ),
  );
  filtersEl.replaceChildren.apply(
    filtersEl,
    categories.map(function (name) {
      const chip = el(
        "button",
        "chip" + (name === activeCategory ? " is-active" : ""),
        name,
      );
      chip.type = "button";
      chip.dataset.category = name;
      chip.setAttribute("aria-pressed", String(name === activeCategory));
      return chip;
    }),
  );
}

// ---------- Render: cart ----------
function buildCartTable(lines) {
  const table = el("table", "cart-table");
  table.append(el("caption", "visually-hidden", "Items in your cart"));

  const headRow = el("tr");
  ["Item", "Qty", "Total"].forEach(function (label) {
    const th = el("th", label === "Total" ? "num" : "", label);
    th.scope = "col";
    headRow.append(th);
  });
  const thead = el("thead");
  thead.append(headRow);

  const tbody = el("tbody");
  lines.forEach(function (l) {
    const p = l.product;
    const row = el("tr");

    const itemCell = el("td", "cell-item");
    itemCell.append(
      el("span", "line-name", p.name),
      el("span", "line-unit", formatMoney(p.price) + " each"),
    );

    const qtyCell = el("td", "cell-qty");
    const controls = el("div", "qty");
    const minus = el("button", "qty-btn", "\u2212");
    minus.type = "button";
    minus.dataset.action = "decrease";
    minus.dataset.id = p.id;
    minus.setAttribute("aria-label", "Decrease quantity of " + p.name);
    const plus = el("button", "qty-btn", "+");
    plus.type = "button";
    plus.dataset.action = "increase";
    plus.dataset.id = p.id;
    plus.disabled = l.qty >= CONFIG.maxQty;
    plus.setAttribute("aria-label", "Increase quantity of " + p.name);
    controls.append(minus, el("span", "qty-value", String(l.qty)), plus);
    qtyCell.append(controls);

    const totalCell = el("td", "cell-total num");
    const remove = el("button", "link-btn remove", "Remove");
    remove.type = "button";
    remove.dataset.action = "remove";
    remove.dataset.id = p.id;
    remove.setAttribute("aria-label", "Remove " + p.name + " from cart");
    totalCell.append(
      el("span", "line-total", formatMoney(p.price * l.qty)),
      remove,
    );

    row.append(itemCell, qtyCell, totalCell);
    tbody.append(row);
  });

  table.append(thead, tbody);
  return table;
}

function renderCart() {
  const lines = cartLines();
  const t = totals(lines);
  const itemCount = lines.reduce(function (sum, l) {
    return sum + l.qty;
  }, 0);

  // Header badge
  cartCount.textContent = String(itemCount);
  cartLink.setAttribute(
    "aria-label",
    "Cart, " + itemCount + (itemCount === 1 ? " item" : " items"),
  );

  if (lines.length === 0) {
    // Friendly empty state
    const empty = el("div", "empty");
    empty.append(
      el("p", "empty-title", "Your cart is empty"),
      el(
        "p",
        "empty-text",
        "Add something from the shop and it will show up here.",
      ),
    );
    cartBody.replaceChildren(empty);
    cartSummary.hidden = true;
  } else {
    cartBody.replaceChildren(buildCartTable(lines));
    cartSummary.hidden = false;
    hintEl.textContent = hintFor(t.subtotal);
    setTotals(t);
  }

  checkoutBtn.disabled = lines.length === 0;
  clearBtn.hidden = lines.length === 0;
}

// ---------- Checkout preview (dialog) ----------
function openCheckout() {
  const lines = cartLines();
  if (lines.length === 0) return;

  orderList.replaceChildren.apply(
    orderList,
    lines.map(function (l) {
      const li = el("li", "order-item");
      li.append(
        el("span", "", l.product.name + " \u00D7 " + l.qty),
        el("span", "", formatMoney(l.product.price * l.qty)),
      );
      return li;
    }),
  );
  setTotals(totals(lines));

  reviewView.hidden = false;
  doneView.hidden = true;

  if (typeof dialog.showModal === "function") dialog.showModal();
  else dialog.setAttribute("open", "");
}

function placeDemoOrder() {
  orderRef.textContent = "DEMO-" + Date.now().toString(36).toUpperCase();
  reviewView.hidden = true;
  doneView.hidden = false;
  clearCart(); // the demo order empties the cart
}

// ---------- Events ----------

// Add to cart (event delegation on the product grid)
grid.addEventListener("click", function (e) {
  const btn = e.target.closest("button[data-id]");
  if (btn) addToCart(Number(btn.dataset.id));
});

// Cart buttons (event delegation on the cart body)
cartBody.addEventListener("click", function (e) {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;
  const id = Number(btn.dataset.id);
  if (btn.dataset.action === "increase") changeQuantity(id, 1);
  if (btn.dataset.action === "decrease") changeQuantity(id, -1);
  if (btn.dataset.action === "remove") removeItem(id);
});

// Category filter
filtersEl.addEventListener("click", function (e) {
  const chip = e.target.closest("button[data-category]");
  if (!chip) return;
  activeCategory = chip.dataset.category;
  renderFilters();
  renderCatalogue();
});

// Sort
sortEl.addEventListener("change", function () {
  sortMode = sortEl.value;
  renderCatalogue();
});

// Checkout
checkoutBtn.addEventListener("click", openCheckout);
clearBtn.addEventListener("click", clearCart);
document.getElementById("place-btn").addEventListener("click", placeDemoOrder);
document.getElementById("back-btn").addEventListener("click", function () {
  dialog.close();
});
document.getElementById("done-btn").addEventListener("click", function () {
  dialog.close();
});

// Click on the backdrop closes the dialog
dialog.addEventListener("click", function (e) {
  if (e.target === dialog) dialog.close();
});

// ---------- Start ----------
renderFilters();
renderCatalogue();
renderCart();
