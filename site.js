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
const navigationLinks = nav.querySelectorAll("a");
navigationLinks.forEach(link => {
  link.addEventListener("click", () => setNavigation(false));
});

function markNavigationSection() {
  navigationLinks.forEach(link => {
    if (link.hash === window.location.hash) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  });
}

window.addEventListener("hashchange", markNavigationSection);
markNavigationSection();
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
      photo.setAttribute("aria-label", "Zoom na foto de " + item.name);
      photo.addEventListener("click", () => {
        const zoomed = photo.getAttribute("aria-pressed") === "true";
        photo.setAttribute("aria-pressed", String(!zoomed));
      });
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
