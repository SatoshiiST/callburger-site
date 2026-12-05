(() => {
  const catalog = new Map((window.CALLBURGER_MENU ?? []).flatMap(category =>
    category.items.map(item => [item.orderPath, item])
  ));
  const storageKey = "callburger:cart:v1";
  const saiposHome = "https://callburger.saipos.com/home";
  const price = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const dialog = document.querySelector("#cart-dialog");
  const opener = document.querySelector("#cart-open");
  const menuOpener = document.querySelector("#menu-cart-open");
  const count = document.querySelector("#cart-count");
  const list = document.querySelector("#cart-items");
  const empty = document.querySelector("#cart-empty");
  const footer = document.querySelector("#cart-footer");
  const subtotal = document.querySelector("#cart-subtotal");
  const whatsappCheckout = document.querySelector("#cart-whatsapp");
  const whatsappContact = whatsappCheckout.getAttribute("href");
  const saiposCheckout = document.querySelector("#cart-checkout");
  const live = document.querySelector("#cart-live");
  const lineTemplate = document.querySelector("#cart-item-template");
  const feedbackTimers = new WeakMap();
  let cart = restoreCart();

  function restoreCart() {
    try {
      const saved = JSON.parse(window.localStorage.getItem(storageKey) ?? "{}");
      return new Map(Object.entries(saved ?? {}).filter(([path, quantity]) =>
        catalog.has(path) && Number.isSafeInteger(quantity) && quantity > 0
      ));
    } catch {
      return new Map();
    }
  }

  function saveCart() {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(Object.fromEntries(cart)));
    } catch {
      // Keep the current cart usable when storage is unavailable.
    }
  }

  function saiposProductUrl(path) {
    return `${saiposHome}/${path}`;
  }

  function makeLine(path, quantity) {
    const item = catalog.get(path);
    const row = lineTemplate.content.firstElementChild.cloneNode(true);
    const photo = row.querySelector("img");
    const fallback = row.querySelector(".cart-item-photo svg");
    const link = row.querySelector(".cart-item-name");
    row.dataset.path = path;
    link.textContent = item.name;
    link.href = saiposProductUrl(path);
    link.setAttribute("aria-label", `Abrir ${item.name} na Saipos`);
    row.querySelector(".cart-item-price").textContent = price.format(item.price);
    row.querySelector(".cart-quantity span").textContent = quantity;
    row.querySelector('[data-change="-1"]').setAttribute("aria-label", `Diminuir quantidade de ${item.name}`);
    row.querySelector('[data-change="1"]').setAttribute("aria-label", `Aumentar quantidade de ${item.name}`);
    row.querySelector('[data-change="remove"]').setAttribute("aria-label", `Remover ${item.name}`);

    function showFallback() {
      photo.hidden = true;
      fallback.hidden = false;
    }

    if (item.photo) {
      photo.addEventListener("error", showFallback, { once: true });
      photo.src = item.photo;
    } else {
      showFallback();
    }
    return row;
  }

  function renderCart() {
    const units = [...cart.values()].reduce((sum, quantity) => sum + quantity, 0);
    count.textContent = units;
    opener.setAttribute("aria-label", `Carrinho, ${units} ${units === 1 ? "item" : "itens"}`);
    const hasItems = cart.size > 0;
    empty.hidden = hasItems;
    list.hidden = !hasItems;
    footer.hidden = !hasItems;
    if (!dialog.open) return;

    const previousFocus = document.activeElement.closest("[data-change]");
    const previousRow = previousFocus?.closest(".cart-item");
    const previousIndex = previousRow ? [...list.children].indexOf(previousRow) : -1;
    const items = [...cart];
    const rows = items.map(([path, quantity]) => makeLine(path, quantity));
    list.replaceChildren(...rows);
    const cents = items.reduce((sum, [path, quantity]) =>
      sum + Math.round(catalog.get(path).price * 100) * quantity, 0
    );
    subtotal.textContent = price.format(cents / 100);

    const orderMessage = [
      "Olá, Callburger! Gostaria de fazer este pedido:",
      "",
      ...items.map(([path, quantity]) => `${quantity} × ${catalog.get(path).name}`),
      "",
      "Podem confirmar a disponibilidade e o valor final?"
    ].join("\n");
    whatsappCheckout.href = hasItems ? `${whatsappContact}?text=${encodeURIComponent(orderMessage)}` : whatsappContact;
    const singleProduct = items.length === 1;
    saiposCheckout.href = singleProduct ? saiposProductUrl(items[0][0]) : saiposHome;
    saiposCheckout.textContent = singleProduct ? "Abrir produto na Saipos" : "Abrir cardápio na Saipos";

    if (previousRow) {
      const sameItem = rows.find(row => row.dataset.path === previousRow.dataset.path);
      const action = sameItem?.querySelector(`[data-change="${previousFocus.dataset.change}"]`);
      const neighbor = rows[Math.min(previousIndex, rows.length - 1)]?.querySelector("button");
      (action ?? neighbor ?? document.querySelector("#cart-return")).focus({ preventScroll: true });
    }
  }

  function changeQuantity(path, delta) {
    const next = delta === "remove" ? 0 : (cart.get(path) ?? 0) + Number(delta);
    if (!catalog.has(path) || !Number.isSafeInteger(next)) return;
    if (next > 0) cart.set(path, next);
    else cart.delete(path);
    saveCart();
    renderCart();
  }

  function flyToCart(button, image) {
    if (motion.matches || typeof button.animate !== "function") return;
    const rect = image.getBoundingClientRect();
    const hasPhoto = image.complete && image.naturalWidth > 0;
    const photoVisible = hasPhoto && rect.bottom > opener.getBoundingClientRect().bottom && rect.top < window.innerHeight;
    const from = photoVisible ? rect : button.getBoundingClientRect();
    const target = opener.querySelector(".icon").getBoundingClientRect();
    const end = target.width ? target : count.getBoundingClientRect();
    const size = photoVisible ? Math.min(from.width, 106) : 52;
    const startX = from.left + from.width / 2;
    const startY = photoVisible ? Math.max(opener.getBoundingClientRect().bottom + size / 2, from.top + from.height / 2) : from.top + from.height / 2;
    const dx = end.left + end.width / 2 - startX;
    const dy = end.top + end.height / 2 - startY;

    const sheet = document.createElement("div");
    sheet.className = "cart-flight";
    sheet.setAttribute("aria-hidden", "true");
    sheet.style.left = `${startX - size / 2}px`;
    sheet.style.top = `${startY - size / 2}px`;
    sheet.style.width = sheet.style.height = `${size}px`;
    const visual = hasPhoto ? new Image() : button.querySelector("svg").cloneNode(true);
    if (hasPhoto) visual.src = image.currentSrc || image.src;
    sheet.append(visual);
    document.body.append(sheet);

    const transform = (x, y, scale, tilt) =>
      `translate(${x}px, ${y}px) rotate(${tilt}deg) scale(${scale})`;
    const flight = sheet.animate([
      { transform: transform(0, 0, 1, 0), clipPath: "polygon(0% 0%, 50% 0%, 100% 0%, 100% 100%, 50% 100%, 0% 100%)" },
      { transform: transform(dx * .17, dy * .15 - 24, .68, -13), clipPath: "polygon(11% 10%, 50% 35%, 92% 0%, 87% 90%, 50% 62%, 12% 100%)", offset: .28 },
      { transform: transform(dx * .63, dy * .7 - 22, .34, 15), clipPath: "polygon(23% 32%, 49% 16%, 82% 37%, 77% 74%, 54% 88%, 23% 72%)", offset: .67 },
      { transform: transform(dx, dy, .08, 36), clipPath: "polygon(34% 35%, 49% 29%, 70% 39%, 68% 65%, 53% 73%, 33% 62%)", opacity: .12 }
    ], { duration: 720, easing: "cubic-bezier(.25,.65,.25,1)" });
    flight.oncancel = () => sheet.remove();
    flight.onfinish = () => {
      sheet.remove();
      if (!motion.matches) {
        count.animate([{ scale: 1 }, { scale: 1.34 }, { scale: 1 }], { duration: 300 });
      }
    };
    button.animate([{ scale: 1 }, { scale: .94 }, { scale: 1.03 }, { scale: 1 }], { duration: 320 });
  }

  function add(path, button, image) {
    if (!catalog.has(path)) return;
    changeQuantity(path, 1);
    flyToCart(button, image);

    const label = button.querySelector("span");
    clearTimeout(feedbackTimers.get(button));
    label.textContent = "Adicionado";
    button.classList.add("is-added");
    feedbackTimers.set(button, setTimeout(() => {
      label.textContent = "Pedir";
      button.classList.remove("is-added");
    }, 1000));
    live.textContent = `${catalog.get(path).name} adicionado. ${cart.get(path)} no carrinho.`;
  }

  function openCart() {
    dialog.showModal();
    renderCart();
  }

  opener.addEventListener("click", openCart);
  menuOpener.addEventListener("click", openCart);
  document.querySelector("#cart-close").addEventListener("click", () => dialog.close());
  document.querySelector("#cart-return").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });
  list.addEventListener("click", event => {
    const button = event.target.closest("[data-change]");
    if (button) changeQuantity(button.closest(".cart-item").dataset.path, button.dataset.change);
  });
  window.addEventListener("storage", event => {
    if (event.key !== storageKey && event.key !== null) return;
    cart = restoreCart();
    renderCart();
  });

  window.CallburgerCart = { add };
  opener.hidden = false;
  menuOpener.hidden = false;
  renderCart();
})();
