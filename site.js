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
    const orderButton = card.querySelector(".product-order");
    orderButton.setAttribute("aria-label", `Adicionar ${item.name} ao carrinho`);
    orderButton.addEventListener("click", () => window.CallburgerCart.add(item.orderPath, orderButton, img));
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

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

function animateHeroBurgers() {
  if (!window.CSS?.supports("clip-path", "inset(0)")) return;
  const hero = document.querySelector(".hero");
  const art = hero.querySelector(".hero-art");
  const header = document.querySelector(".site-header");
  let prepared = false;
  let frame = 0;
  let previousSpread;

  function prepareSlices() {
    hero.querySelectorAll(".hero-food").forEach(burger => {
      const photo = burger.querySelector(".hero-food-original");
      const cuts = [0, ...burger.dataset.cuts.split(" ").map(Number), 100];
      const centerLayer = (cuts.length - 2) / 2;

      // The small overlap hides subpixel gaps while the slices come together.
      for (let i = 0; i < cuts.length - 1; i++) {
        const slice = document.createElement("span");
        slice.className = "hero-slice";
        slice.style.setProperty("--slice-top", Math.max(0, cuts[i] - .4) + "%");
        slice.style.setProperty("--slice-bottom", Math.max(0, 100 - cuts[i + 1] - .4) + "%");
        slice.style.setProperty("--slice-position", i - centerLayer);
        const copy = photo.cloneNode();
        copy.removeAttribute("class");
        copy.removeAttribute("fetchpriority");
        slice.append(copy);
        burger.append(slice);
      }
    });
    prepared = true;
  }

  function render() {
    frame = 0;
    let spread = 0;
    if (!reducedMotion.matches) {
      const bounds = hero.getBoundingClientRect();
      const headerHeight = header.getBoundingClientRect().height;
      const artOffset = art.getBoundingClientRect().top - bounds.top;
      const revealDelay = Math.max(0, headerHeight + artOffset - window.innerHeight * .82);
      const travel = Math.min(240, bounds.height * .42);
      const progress = Math.max(0, Math.min(1, (headerHeight - bounds.top - revealDelay) / travel));
      spread = 1 - progress * progress * (3 - 2 * progress);
    }

    if (spread === previousSpread) return;
    if (spread > 0 && !prepared) prepareSlices();
    hero.style.setProperty("--hero-spread", spread);
    hero.classList.toggle("is-exploded", spread > 0);
    previousSpread = spread;
  }

  function requestRender() {
    if (!frame) frame = requestAnimationFrame(render);
  }

  render();
  window.addEventListener("scroll", requestRender, { passive: true });
  window.addEventListener("resize", requestRender);
  window.addEventListener("pageshow", requestRender);
  reducedMotion.addEventListener("change", requestRender);
}

animateHeroBurgers();

if (typeof IntersectionObserver === "function") {
  const arrivals = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      arrivals.unobserve(entry.target);
      if (!reducedMotion.matches) entry.target.classList.add("motion-enter");
    }
  }, { threshold: .12 });

  document.querySelectorAll(".section-heading, .food-gallery, .house-gallery, .review")
    .forEach(section => arrivals.observe(section));
}
