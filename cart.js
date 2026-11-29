const CART_STORAGE_KEY = "nowar_gold_cart_v1";
const WHATSAPP_NUMBER = "201000000000"; // استبدل برقم الواتساب الخاص بالمطعم بالصيغة الدولية بدون +

function loadCart() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    return [];
  }
}

function saveCart(items) {
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  } catch (err) {
    // تجاهل خطأ التخزين إن وُجد
  }
  updateCartBadge(items);
  renderCartDrawer(items);
}

function updateCartBadge(items = loadCart()) {
  const totalQty = items.reduce((sum, item) => sum + (Number(item.qty) || 0), 0);
  document.querySelectorAll("[data-cart-count]").forEach((el) => {
    el.textContent = String(totalQty);
  });
}

function addToCart(product) {
  if (!product || !product.name) return;
  const items = loadCart();
  const itemId = String(product.id ?? product.name);
  const existing = items.find((i) => String(i.id) === itemId);

  if (existing) {
    existing.qty = (Number(existing.qty) || 1) + 1;
  } else {
    items.push({
      id: itemId,
      name: String(product.name),
      price: Number(product.price) || 0,
      qty: 1,
    });
  }

  saveCart(items);
  openCartDrawer();
}

function changeCartQty(itemId, delta) {
  const items = loadCart();
  const target = items.find((i) => String(i.id) === String(itemId));
  if (!target) return;

  const nextQty = (Number(target.qty) || 0) + delta;
  if (nextQty <= 0) {
    const filtered = items.filter((i) => String(i.id) !== String(itemId));
    saveCart(filtered);
  } else {
    target.qty = nextQty;
    saveCart(items);
  }
}

function removeCartItem(itemId) {
  const filtered = loadCart().filter((i) => String(i.id) !== String(itemId));
  saveCart(filtered);
}

function calculateCartTotal(items = loadCart()) {
  return items.reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.qty) || 1), 0);
}

function renderCartDrawer(items = loadCart()) {
  const container = document.getElementById("cartItemsContainer");
  const totalEl = document.getElementById("cartTotalPrice");

  if (totalEl) {
    totalEl.textContent = `${calculateCartTotal(items)} ج.م`;
  }

  if (!container) return;
  container.innerHTML = "";

  if (items.length === 0) {
    const empty = document.createElement("div");
    empty.className = "cart-empty";
    empty.textContent = "السلة فارغة حالياً. أضف أصنافاً من المنيو لبدء طلبك.";
    container.appendChild(empty);
    return;
  }

  items.forEach((item) => {
    const row = document.createElement("div");
    row.className = "cart-item";

    const info = document.createElement("div");
    const title = document.createElement("div");
    title.className = "cart-item-title";
    title.textContent = item.name;

    const sub = document.createElement("div");
    sub.className = "cart-item-sub";
    const lineTotal = (Number(item.price) || 0) * (Number(item.qty) || 1);
    sub.textContent = `${Number(item.price) || 0} ج.م × ${item.qty} = ${lineTotal} ج.م`;

    info.appendChild(title);
    info.appendChild(sub);

    const controls = document.createElement("div");
    controls.className = "qty-controls";

    const minusBtn = document.createElement("button");
    minusBtn.type = "button";
    minusBtn.className = "qty-btn";
    minusBtn.textContent = "−";
    minusBtn.setAttribute("aria-label", `تقليل كمية ${item.name}`);
    minusBtn.addEventListener("click", () => changeCartQty(item.id, -1));

    const qtySpan = document.createElement("span");
    qtySpan.style.fontWeight = "700";
    qtySpan.style.minWidth = "20px";
    qtySpan.style.textAlign = "center";
    qtySpan.textContent = String(item.qty);

    const plusBtn = document.createElement("button");
    plusBtn.type = "button";
    plusBtn.className = "qty-btn";
    plusBtn.textContent = "+";
    plusBtn.setAttribute("aria-label", `زيادة كمية ${item.name}`);
    plusBtn.addEventListener("click", () => changeCartQty(item.id, 1));

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "qty-btn";
    delBtn.textContent = "✕";
    delBtn.setAttribute("aria-label", `حذف ${item.name}`);
    delBtn.addEventListener("click", () => removeCartItem(item.id));

    controls.appendChild(minusBtn);
    controls.appendChild(qtySpan);
    controls.appendChild(plusBtn);
    controls.appendChild(delBtn);

    row.appendChild(info);
    row.appendChild(controls);
    container.appendChild(row);
  });
}

function openCartDrawer() {
  renderCartDrawer();
  document.getElementById("cartDrawer")?.classList.add("open");
  document.getElementById("cartBackdrop")?.classList.add("open");
}

function closeCartDrawer() {
  document.getElementById("cartDrawer")?.classList.remove("open");
  document.getElementById("cartBackdrop")?.classList.remove("open");
}

function initCartCheckout() {
  const form = document.getElementById("cartCheckoutForm");
  if (!form || form.dataset.bound === "true") return;
  form.dataset.bound = "true";

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const items = loadCart();
    if (items.length === 0) {
      alert("السلة فارغة، أضف صنفاً واحداً على الأقل قبل إرسال الطلب.");
      return;
    }

    const orderType = document.getElementById("cartOrderType")?.value || "توصيل للمنزل";
    const note = document.getElementById("cartCustomerNote")?.value.trim() || "";
    const total = calculateCartTotal(items);

    const lines = [
      "مرحباً نوار الذهبية، أود تأكيد الطلب التالي:",
      `نوع الطلب: ${orderType}`,
      "--- الأصناف ---",
      ...items.map(
        (i) =>
          `• ${i.name} (${i.qty} × ${Number(i.price) || 0} ج.م = ${(Number(i.price) || 0) * (Number(i.qty) || 1)} ج.م)`
      ),
      `الإجمالي: ${total} ج.م`,
    ];

    if (note) {
      lines.push(`العنوان / ملاحظات: ${note}`);
    }

    const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`;
    window.open(url, "_blank", "noopener");
  });
}

document.addEventListener("DOMContentLoaded", () => {
  updateCartBadge();
  renderCartDrawer();
  initCartCheckout();

  document.getElementById("cartCloseBtn")?.addEventListener("click", closeCartDrawer);
  document.getElementById("cartBackdrop")?.addEventListener("click", closeCartDrawer);

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeCartDrawer();
  });
});