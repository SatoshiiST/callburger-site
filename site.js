const nav = document.querySelector(".main-nav");
const menuToggle = document.querySelector(".menu-toggle");
const navIcon = menuToggle.querySelector("use");

function setNavigation(open) {
  nav.classList.toggle("is-open", open);
  menuToggle.setAttribute("aria-expanded", String(open));
  menuToggle.setAttribute("aria-label", open ? "Fechar navegação" : "Abrir navegação");
  navIcon.setAttribute("href", open ? "#i-close" : "#i-menu");
}

menuToggle.addEventListener("click", () => {
  setNavigation(menuToggle.getAttribute("aria-expanded") !== "true");
});
nav.querySelectorAll("a").forEach(link => {
  link.addEventListener("click", () => setNavigation(false));
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && menuToggle.getAttribute("aria-expanded") === "true") {
    setNavigation(false);
    menuToggle.focus();
  }
});

const catalog = window.CALLBURGER_MENU ?? [];
const controls = document.querySelector("#menu-controls");
const menuItems = document.querySelector("#menu-items");
const template = document.querySelector("#menu-card");
const moreButton = document.querySelector("#menu-more");
const status = document.querySelector("#menu-status");
const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const orderBaseUrl = "https://callburger.saipos.com/home/";
const itemsPerPage = 4;
let categoryIndex = 0;
let visibleCount = itemsPerPage;

function renderMenu() {
  const category = catalog[categoryIndex];
  const cards = category.items.slice(0, visibleCount).map(item => {
    const card = template.content.cloneNode(true);
    const photo = card.querySelector(".product-photo");
    const img = photo.querySelector("img");
    const description = card.querySelector(".product-description");

    if (item.photo) {
      img.src = item.photo;
      img.addEventListener("error", () => photo.remove(), { once: true });
    } else {
      photo.remove();
    }
    card.querySelector("h3").textContent = item.name;
    card.querySelector(".price").textContent = currency.format(item.price);
    description.textContent = item.description;
    description.hidden = !item.description;
    const orderLink = card.querySelector(".product-order");
    orderLink.href = new URL(item.orderPath, orderBaseUrl).href;
    orderLink.setAttribute("aria-label", `Pedir ${item.name} na Saipos`);
    return card;
  });
  menuItems.replaceChildren(...cards);

  Array.from(controls.children).forEach((button, index) => {
    button.setAttribute("aria-pressed", String(index === categoryIndex));
  });
  moreButton.hidden = category.items.length <= itemsPerPage;
  moreButton.setAttribute("aria-expanded", String(visibleCount > itemsPerPage));
  moreButton.textContent = visibleCount > itemsPerPage ? "Ver menos itens" : "Ver mais itens";
  status.textContent = `${category.name}. Exibindo ${cards.length} de ${category.items.length} itens.`;
}

if (catalog.length) {
  catalog.forEach((category, index) => {
    const button = document.createElement("button");
    button.className = "button category";
    button.type = "button";
    button.textContent = category.name;
    button.setAttribute("aria-controls", "menu-items");
    button.addEventListener("click", () => {
      categoryIndex = index;
      visibleCount = itemsPerPage;
      renderMenu();
    });
    controls.append(button);
  });
  controls.hidden = false;
  moreButton.setAttribute("aria-controls", "menu-items");
  moreButton.addEventListener("click", () => {
    const expanded = visibleCount > itemsPerPage;
    visibleCount = expanded ? itemsPerPage : catalog[categoryIndex].items.length;
    renderMenu();
    if (expanded) controls.children[categoryIndex].focus();
    else menuItems.querySelectorAll("h3")[itemsPerPage]?.scrollIntoView({ block: "center" });
  });
  renderMenu();
}

const photoDialog = document.querySelector("#photo-dialog");
const photoDialogImg = photoDialog.querySelector("img");
const photoDialogCaption = photoDialog.querySelector("figcaption");

if (typeof photoDialog.showModal === "function") {
  document.querySelectorAll(".photo-open").forEach(link => {
    link.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      photoDialogImg.src = link.href;
      photoDialogImg.alt = link.querySelector("img").alt;
      photoDialogCaption.textContent = link.closest("figure").querySelector("figcaption").textContent;
      photoDialog.showModal();
    });
  });
  photoDialog.querySelector("button").addEventListener("click", () => photoDialog.close());
  photoDialog.addEventListener("click", event => {
    if (event.target === photoDialog) photoDialog.close();
  });
}

const hero = document.querySelector(".hero");
const burgers = hero.querySelector(".hero-burgers");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const jumpThreshold = 24;
let hasJumped = window.scrollY >= jumpThreshold;
let burgerJump;

if (typeof burgers.animate === "function") {
  window.addEventListener("scroll", () => {
    const position = window.scrollY;
    if (position <= 4) hasJumped = false;
    if (hasJumped || position < jumpThreshold || reducedMotion.matches) return;

    hasJumped = true;
    if (hero.getBoundingClientRect().bottom <= 180) return;

    burgerJump?.cancel();
    burgerJump = burgers.animate([
      { transform: "translateY(0)", offset: 0, easing: "cubic-bezier(.16,.82,.34,1)" },
      { transform: "translateY(-34px)", offset: .36, easing: "ease-in" },
      { transform: "translateY(0)", offset: .76, easing: "ease-out" },
      { transform: "translateY(-5px)", offset: .87, easing: "ease-in" },
      { transform: "translateY(0)", offset: 1 }
    ], { duration: 660 });
  }, { passive: true });

  reducedMotion.addEventListener("change", () => {
    if (reducedMotion.matches) burgerJump?.cancel();
  });
}

if (typeof IntersectionObserver === "function") {
  const heroVisibility = new IntersectionObserver(([entry]) => {
    burgers.classList.toggle("is-outside", !entry.isIntersecting);
  });
  heroVisibility.observe(hero);

  const arrivals = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      arrivals.unobserve(entry.target);
      if (!reducedMotion.matches) entry.target.classList.add("motion-enter");
    }
  }, { threshold: .12 });

  document.querySelectorAll(".section-heading, .food-gallery, .house-gallery, .review-grid")
    .forEach(section => arrivals.observe(section));
}
