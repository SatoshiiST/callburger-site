import { animate, inView, scroll, stagger } from "https://cdn.jsdelivr.net/npm/motion@11/+esm";

const softEase = [.2, .75, .3, 1];
const photoSpring = { type: "spring", stiffness: 295, damping: 24, mass: .72 };
const buttonSpring = { type: "spring", stiffness: 415, damping: 22, mass: .64 };
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");

function splitBurgerPhotos(photos) {
  photos.forEach(burger => {
    if (burger.querySelector(".hero-slice")) return;
    const photo = burger.querySelector(".hero-food-original");
    const cuts = [0, ...burger.dataset.cuts.split(" ").map(Number), 100];
    const center = (cuts.length - 2) / 2;

    for (let i = 0; i < cuts.length - 1; i++) {
      const slice = document.createElement("span");
      slice.className = "hero-slice";
      // A small overlap covers subpixel seams as the slices meet.
      slice.style.setProperty("--slice-top", Math.max(0, cuts[i] - .4) + "%");
      slice.style.setProperty("--slice-bottom", Math.max(0, 100 - cuts[i + 1] - .4) + "%");
      slice.style.setProperty("--slice-position", i - center);
      const copy = photo.cloneNode();
      copy.removeAttribute("class");
      copy.removeAttribute("fetchpriority");
      slice.append(copy);
      burger.append(slice);
    }
  });
}

function animateHero(play, cleanups) {
  const hero = document.querySelector(".hero");
  const lines = [...hero.querySelectorAll(".hero-line")];

  hero.classList.add("is-revealing");
  play(lines, {
    transform: ["translate3d(0, 112%, 0)", "translate3d(0, 0, 0)"],
    opacity: [.2, 1]
  }, { duration: .72, delay: stagger(.085), ease: softEase }).then(() => {
    hero.classList.remove("is-revealing");
    resetVisuals(lines);
  });
  cleanups.push(() => {
    hero.classList.remove("is-revealing");
    resetVisuals(lines);
  });

  if (!CSS.supports("clip-path", "inset(0)")) return;
  const burgers = [...hero.querySelectorAll(".hero-food")];
  splitBurgerPhotos(burgers);

  let lastSpread;
  function updateSpread(progress) {
    const phase = Math.max(0, Math.min(1, progress / .43));
    const spread = 1 - phase * phase * (3 - 2 * phase);
    if (lastSpread === spread) return;
    hero.style.setProperty("--hero-spread", spread);
    hero.classList.toggle("is-exploded", spread > 0);
    lastSpread = spread;
  }

  const bounds = hero.getBoundingClientRect();
  updateSpread(-bounds.top / bounds.height);
  const assembly = animate(0, 1, { autoplay: false, duration: 1, ease: "linear", onUpdate: updateSpread });
  const detachAssembly = scroll(assembly, { target: hero, offset: ["start start", "end start"] });

  const floats = burgers.map((burger, index) => {
    const lift = [5, 7, 4][index];
    return animate(burger, {
      transform: ["translateY(0px)", "translateY(-" + lift + "px)", "translateY(0px)"]
    }, { autoplay: false, duration: [4.8, 5.5, 3.9][index], repeat: Infinity, ease: "easeInOut" });
  });
  const stopWatchingHero = inView(hero, () => {
    floats.forEach(animation => animation.play());
    return () => floats.forEach(animation => animation.pause());
  });

  cleanups.push(() => {
    stopWatchingHero();
    detachAssembly();
    assembly.stop();
    floats.forEach(animation => animation.stop());
    hero.classList.remove("is-exploded");
    hero.style.removeProperty("--hero-spread");
    resetVisuals(burgers);
  });
}

function animateArrivals(play, cleanups) {
  const delay = stagger(.07);
  const rise = {
    transform: ["translate3d(0, 18px, 0) scale(.96)", "translate3d(0, 0, 0) scale(1)"],
    opacity: [.3, 1]
  };

  function reveal(elements, scheduling) {
    play(elements, rise, { duration: .54, delay: scheduling, ease: softEase })
      .then(() => resetVisuals(Array.isArray(elements) ? elements : [elements]));
  }

  const stopHeadings = inView(".section-heading", ({ target: heading }) => {
    reveal([...heading.children], delay);
  }, { amount: .18 });
  const stopReviews = inView(".review", ({ target: review }) => {
    const index = [...review.parentElement.children].indexOf(review);
    reveal(review, delay(index, 3));
  }, { amount: .18 });

  const grid = document.querySelector("#menu-items");
  let stopCards = () => {};
  function watchCards() {
    stopCards();
    const cards = [...grid.querySelectorAll(".product")];
    if (!cards.length) return;
    const columns = getComputedStyle(grid).gridTemplateColumns.split(" ").length;
    stopCards = inView(cards, ({ target: card }) => {
      const index = cards.indexOf(card);
      reveal(card, delay(index % columns, columns));
    }, { amount: .18 });
  }

  const changes = new MutationObserver(watchCards);
  changes.observe(grid, { childList: true });
  watchCards();
  cleanups.push(() => {
    changes.disconnect();
    stopCards();
    stopReviews();
    stopHeadings();
    resetVisuals(document.querySelectorAll(".section-heading > *, .review, .product"));
  });
}

function isInside(event, bounds) {
  return event.clientX >= bounds.left && event.clientX <= bounds.right
    && event.clientY >= bounds.top && event.clientY <= bounds.bottom;
}

function animateProductPhotos(play, signal, cleanups) {
  const grid = document.querySelector("#menu-items");
  const animations = new WeakMap();
  const pressedPhotos = new Map();
  const isMouse = event => finePointer.matches && event.pointerType === "mouse";

  function lift(card, scale, y, options = photoSpring, staysUp = scale !== 1) {
    const image = card.querySelector(".product-photo img");
    if (!image) return;

    card.classList.add("photo-raised");
    const animation = play(image, { scale, y }, options);
    animations.set(card, animation);
    if (!staysUp) animation.then(() => {
      if (animations.get(card) === animation) card.classList.remove("photo-raised");
    });
  }

  function untilted(card) {
    card.style.removeProperty("--photo-pitch");
    card.style.removeProperty("--photo-yaw");
  }

  const cardFrom = event => event.target.closest(".product");
  grid.addEventListener("pointerover", event => {
    const card = cardFrom(event);
    if (card && isMouse(event) && !card.contains(event.relatedTarget)) lift(card, 1.12, -10);
  }, { signal });
  grid.addEventListener("pointermove", event => {
    const card = cardFrom(event);
    if (!card || !isMouse(event) || !card.classList.contains("photo-raised")) return;
    const box = card.getBoundingClientRect();
    card.style.setProperty("--photo-pitch", (3 - 6 * ((event.clientY - box.top) / box.height)) + "deg");
    card.style.setProperty("--photo-yaw", (6 * ((event.clientX - box.left) / box.width) - 3) + "deg");
  }, { signal, passive: true });
  grid.addEventListener("pointerout", event => {
    const card = cardFrom(event);
    if (!card || !isMouse(event) || card.contains(event.relatedTarget)) return;
    untilted(card);
    lift(card, 1, 0);
  }, { signal });
  function cardAtPhoto(event) {
    const card = cardFrom(event);
    const photo = card?.querySelector(".product-photo");
    return photo && isInside(event, photo.getBoundingClientRect()) ? card : null;
  }

  grid.addEventListener("pointerdown", event => {
    const card = cardAtPhoto(event);
    if (!card || event.button !== 0) return;
    pressedPhotos.set(event.pointerId, card);
    lift(card, 1.14, -12);
  }, { signal });

  function releasePhoto(event) {
    const card = pressedPhotos.get(event.pointerId);
    if (!card) return;
    pressedPhotos.delete(event.pointerId);
    if (!card.isConnected) return;

    const hovered = event.type !== "pointercancel" && isMouse(event) && card.matches(":hover");
    if (!hovered) untilted(card);
    lift(card, hovered ? 1.12 : 1, hovered ? -10 : 0);
  }

  document.addEventListener("pointerup", releasePhoto, { signal });
  document.addEventListener("pointercancel", releasePhoto, { signal });

  grid.addEventListener("click", event => {
    const card = cardAtPhoto(event);
    if (!event.detail || !card) return;
    // The existing card action still receives the click.
    const hovered = finePointer.matches && event.pointerType === "mouse" && card.matches(":hover");
    lift(card, [null, 1.18, hovered ? 1.12 : 1], [null, -15, hovered ? -10 : 0], {
      duration: .37, times: [0, .34, 1], ease: softEase
    }, hovered);
  }, { signal });

  cleanups.push(() => {
    grid.querySelectorAll(".product").forEach(card => {
      untilted(card);
      card.classList.remove("photo-raised");
    });
    resetVisuals(grid.querySelectorAll(".product-photo img"));
  });
}

const actionSelector = ".hero .actions .button, .menu-section .button";
const buttonFace = button => button.querySelector(".product-button-face") ?? button;

function animateActions(play, signal, cleanups) {
  let activeButton;
  let offsetX = 0;
  let offsetY = 0;

  function resetMagnet() {
    if (!activeButton) return;
    play(buttonFace(activeButton), { x: 0, y: 0 }, buttonSpring);
    activeButton = undefined;
    offsetX = offsetY = 0;
  }

  document.addEventListener("pointermove", event => {
    if (!finePointer.matches || event.pointerType !== "mouse") return;
    const button = event.target.closest(actionSelector);
    const bounds = button?.getBoundingClientRect();
    if (!bounds || !isInside(event, bounds)) {
      resetMagnet();
      return;
    }

    if (button !== activeButton) {
      resetMagnet();
      activeButton = button;
    }
    const x = Math.round(((event.clientX - bounds.left) / bounds.width - .5) * 9);
    const y = Math.round(((event.clientY - bounds.top) / bounds.height - .5) * 5);
    if (x === offsetX && y === offsetY) return;
    offsetX = x;
    offsetY = y;
    play(buttonFace(button), { x, y }, { duration: .19, ease: "easeOut" });
  }, { signal, passive: true });
  document.addEventListener("pointerout", event => {
    if (activeButton && !activeButton.contains(event.relatedTarget)) resetMagnet();
  }, { signal });
  document.addEventListener("click", event => {
    const button = event.target.closest(actionSelector);
    if (!button || (event.detail && !isInside(event, button.getBoundingClientRect()))) return;
    play(buttonFace(button), { scale: [.955, 1] }, buttonSpring);
  }, { signal });

  cleanups.push(() => resetVisuals([...document.querySelectorAll(actionSelector)].map(buttonFace)));
}

function resetVisuals(elements) {
  elements.forEach(element => {
    element.style.removeProperty("transform");
    element.style.removeProperty("opacity");
  });
}

let stopMotion = () => {};
function updateMotionMode() {
  stopMotion();
  if (reducedMotion.matches || typeof IntersectionObserver !== "function") return;

  const listeners = new AbortController();
  const animations = new Set();
  const cleanups = [];
  function play(elements, keyframes, options) {
    const animation = animate(elements, keyframes, options);
    animations.add(animation);
    animation.then(() => animations.delete(animation));
    return animation;
  }

  document.body.classList.add("motion-enabled");
  animateHero(play, cleanups);
  animateArrivals(play, cleanups);
  animateProductPhotos(play, listeners.signal, cleanups);
  animateActions(play, listeners.signal, cleanups);

  const meter = document.querySelector(".scroll-progress");
  const progressAnimation = animate(meter, { transform: ["scaleX(0)", "scaleX(1)"] }, {
    autoplay: false, duration: 1, ease: "linear"
  });
  const detachProgress = scroll(progressAnimation);

  stopMotion = () => {
    listeners.abort();
    animations.forEach(animation => animation.stop());
    detachProgress();
    progressAnimation.stop();
    cleanups.forEach(cleanup => cleanup());
    resetVisuals([meter]);
    document.body.classList.remove("motion-enabled");
    stopMotion = () => {};
  };
}

updateMotionMode();
reducedMotion.addEventListener("change", updateMotionMode);

