function initMobileNav() {
  const toggleBtn = document.getElementById("mobileMenuToggle");
  const navLinks = document.getElementById("navLinks");
  if (!toggleBtn || !navLinks) return;

  function setMenuState(isOpen) {
    navLinks.classList.toggle("open", isOpen);
    toggleBtn.setAttribute("aria-expanded", String(isOpen));
    toggleBtn.textContent = isOpen ? "✕" : "☰";
  }

  toggleBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const nextState = !navLinks.classList.contains("open");
    setMenuState(nextState);
  });

  navLinks.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => setMenuState(false));
  });

  document.addEventListener("click", (e) => {
    if (!navLinks.classList.contains("open")) return;
    if (!navLinks.contains(e.target) && !toggleBtn.contains(e.target)) {
      setMenuState(false);
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && navLinks.classList.contains("open")) {
      setMenuState(false);
    }
  });
}

function initReservationSubmit() {
  const form = document.getElementById("reservationForm");
  if (!form || form.dataset.waBound === "true") return;
  form.dataset.waBound = "true";

  form.addEventListener("submit", (e) => {
    e.preventDefault();

    const dateInput = document.getElementById("resDate");
    const todayStr = new Date().toISOString().split("T")[0];
    if (dateInput && dateInput.value && dateInput.value < todayStr) {
      alert("اختر تاريخاً يبدأ من اليوم فصاعداً.");
      return;
    }

    const name = document.getElementById("resName")?.value.trim() || "";
    const phone = document.getElementById("resPhone")?.value.trim() || "";
    const date = dateInput?.value || "";
    const time = document.getElementById("resTime")?.value || "";
    const guests = document.getElementById("resGuests")?.value || "";
    const zone = document.getElementById("resZone")?.value || "";
    const notes = document.getElementById("resNotes")?.value.trim() || "";

    const lines = [
      "مرحباً نوار الذهبية، أود حجز طاولة بالتفاصيل التالية:",
      `الاسم: ${name}`,
      `رقم الهاتف: ${phone}`,
      `نوع الجلسة: ${zone}`,
      `التاريخ: ${date}`,
      `الوقت: ${time}`,
      `عدد الأفراد: ${guests}`,
    ];

    if (notes) {
      lines.push(`ملاحظات: ${notes}`);
    }

    const targetPhone =
      typeof WHATSAPP_NUMBER !== "undefined" ? WHATSAPP_NUMBER : "201000000000";
    const url = `https://wa.me/${targetPhone}?text=${encodeURIComponent(lines.join("\n"))}`;
    window.open(url, "_blank", "noopener");
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initMobileNav();
  initReservationSubmit();
});