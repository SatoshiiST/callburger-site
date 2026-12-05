import { animate, inView, scroll, stagger } from "https://cdn.jsdelivr.net/npm/motion@11/+esm";

const softEase = [.2, .75, .3, 1];
const buttonSpring = { type: "spring", stiffness: 415, damping: 22, mass: .64 };
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");

// Percentages traced along the visible ingredient edges in each original photo.
const burgerProfiles = [
  {
    x: [0, 16, 20, 25, 31, 37, 43, 49, 55, 61, 67, 73, 79, 85, 100],
    cuts: [
      [41.8, 41.8, 40.7, 39.4, 38.7, 38.4, 37.8, 37.2, 37.5, 38.1, 39.4, 40.5, 41.8, 43.9, 43.9],
      [55.3, 55.3, 54.5, 53.2, 51.3, 50.1, 48.5, 49.4, 50.7, 51.4, 51.6, 52.7, 53.5, 54.8, 54.8],
      [59.4, 59.4, 59.1, 57.7, 55.9, 54.9, 55.4, 54.5, 54.6, 56.0, 56.5, 56.7, 58.1, 60.1, 60.1],
      [64.6, 64.6, 64.4, 63.5, 62.7, 61.2, 61.1, 60.3, 60.7, 60.6, 61.8, 61.6, 62.5, 64.4, 64.4],
      [68.6, 68.6, 69.5, 69.0, 70.5, 71.1, 70.1, 69.8, 69.9, 68.7, 67.6, 68.3, 67.6, 67.1, 67.1],
      [71.9, 71.9, 75.6, 77.1, 77.6, 79.6, 80.5, 80.9, 80.0, 78.8, 77.9, 76.1, 73.3, 71.2, 71.2]
    ]
  },
  {
    x: [0, 12, 17, 22, 28, 34, 42, 49, 56, 63, 69, 75, 81, 87, 100],
    cuts: [
      [46, 46, 46.6, 46.1, 46.4, 45.9, 45.4, 45.7, 45.9, 46.2, 45.7, 46.1, 46.3, 47, 47],
      [56.3, 56.5, 57.2, 57.5, 57.4, 57.8, 55.8, 54.9, 55.5, 54.2, 53.6, 54.3, 55.2, 55.7, 55.7],
      [65, 64.3, 64.7, 65.3, 64.3, 65.1, 64.4, 64.7, 64.3, 64.6, 64.5, 64.1, 63.7, 64.1, 64.1],
      [70.1, 70, 69.5, 69.8, 71.6, 70.3, 69.4, 69.4, 69.8, 70.5, 70.1, 68.9, 68.3, 69.2, 69.2],
      [74, 74, 73.5, 76.5, 79.8, 77.3, 76.9, 77.3, 76.7, 78.6, 77.1, 76.5, 73.9, 72.5, 72.5]
    ]
  },
  {
    x: [0, 16, 21, 26, 33, 40, 47, 54, 60, 66, 73, 80, 87, 94, 100],
    cuts: [
      [54, 54.2, 54.7, 54.8, 54.5, 54.0, 53.8, 54.2, 54.8, 54.5, 54.9, 54.7, 54.3, 53, 53],
      [60, 59.8, 62.8, 62.6, 61.2, 58.9, 58.0, 59.0, 59.9, 61.0, 62.3, 62.5, 61.9, 61.4, 61.4],
      [67, 66.8, 67.0, 69.9, 68.8, 67.6, 66.4, 66.2, 66.3, 67.5, 68.0, 68.8, 67.4, 67.0, 67.0],
      [74.4, 74, 73.3, 75.0, 76.7, 77.3, 77.8, 77.9, 78.1, 77.3, 76.6, 74.9, 73.3, 73.0, 73.0]
    ]
  }
];

function splitBurgerPhotos(burgers) {
  burgers.forEach((burger, index) => {
    if (burger.querySelector(".hero-slice")) return;
    const photo = burger.querySelector(".hero-food-original");
    const { x, cuts } = burgerProfiles[index];
    const edges = [x.map(() => 0), ...cuts, x.map(() => 100)];
    const center = (edges.length - 2) / 2;

    for (let layer = 0; layer < edges.length - 1; layer++) {
      const slice = document.createElement("span");
      slice.className = "hero-slice";
      slice.style.setProperty("--slice-position", layer - center);

      // Keep a little overlap so the original image and the closed layers align.
      const top = x.map((point, i) => point + "% " + Math.max(0, edges[layer][i] - .42) + "%");
      const bottom = x.map((point, i) => point + "% " + Math.min(100, edges[layer + 1][i] + .42) + "%").reverse();
      const ingredient = document.createElement("span");
      ingredient.className = "hero-ingredient";
      ingredient.style.setProperty("--ingredient-shape", "polygon(" + [...top, ...bottom].join(", ") + ")");

      const copy = photo.cloneNode();
      copy.removeAttribute("class");
      copy.removeAttribute("fetchpriority");
      ingredient.append(copy);
      slice.append(ingredient);
      burger.append(slice);
    }
  });
}

function rainMiniBurgers(rain, burgers, play) {
  const viewportIsNarrow = window.matchMedia("(max-width: 780px)").matches;
  const lanes = viewportIsNarrow ? [12, 72, 32, 87, 52] : [8, 82, 27, 62, 47, 92, 17, 72, 37];
  const outlines = burgers.map(burger => getComputedStyle(burger).getPropertyValue("--burger-outline"));
  const distance = rain.clientHeight + 180;
  rain.replaceChildren();

  lanes.forEach((lane, index) => {
    const source = index % burgers.length;
    const sticker = document.createElement("span");
    const lean = index % 2 ? 1 : -1;
    const image = burgers[source].querySelector(".hero-food-original").cloneNode();
    image.removeAttribute("class");
    image.removeAttribute("fetchpriority");

    sticker.className = "hero-mini";
    sticker.style.left = lane + "%";
    sticker.style.setProperty("--mini-scale", [.94, 1.08, .85][index % 3]);
    sticker.style.setProperty("--mini-entry", [.45, .72, 1][index % 3]);
    sticker.style.setProperty("--burger-outline", outlines[source]);
    sticker.append(image);
    rain.append(sticker);

    play(sticker, {
      opacity: [0, .67, .67, 0],
      transform: [
        "translate3d(-50%, 0, 0) rotate(" + (-14 * lean) + "deg)",
        "translate3d(" + (-50 + lean * (viewportIsNarrow ? 23 : 37)) + "%, " + distance + "px, 0) rotate(" + (26 * lean) + "deg)"
      ]
    }, {
      opacity: { times: [0, .18, .78, 1], ease: "linear" },
      transform: { ease: [.27, .23, .62, .84] },
      duration: 2.28 + (index % 4) * .23,
      delay: index * .17
    }).then(() => sticker.remove());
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

  if (!CSS.supports("clip-path", "polygon(0 0, 100% 0, 0 100%)") || !CSS.supports("overflow", "clip")) return;
  const stage = hero.querySelector(".hero-stage");
  const header = document.querySelector(".site-header");
  const rain = hero.querySelector(".hero-rain");
  const burgers = [...hero.querySelectorAll(".hero-food")];
  splitBurgerPhotos(burgers);
  hero.classList.add("is-scroll-pinned");

  let lastSpread;
  let lastProgress;
  let showerPlayed = false;
  function updateSpread(progress) {
    if (progress < .04) showerPlayed = false;
    if (!showerPlayed && lastProgress < .17 && progress >= .17 && progress < .98) {
      showerPlayed = true;
      rainMiniBurgers(rain, burgers, play);
    }
    lastProgress = progress;

    const phase = Math.max(0, Math.min(1, progress / .93));
    const spread = 1 - phase * phase * (3 - 2 * phase);
    if (lastSpread === spread) return;
    hero.style.setProperty("--hero-spread", spread);
    hero.classList.toggle("is-exploded", spread > 0);
    lastSpread = spread;
  }

  const assembly = animate(0, 1, { autoplay: false, duration: 1, ease: "linear", onUpdate: updateSpread });
  let detachAssembly = () => {};
  let previousTop;
  let previousHeight;
  function syncPin() {
    const stageHeight = stage.offsetHeight;
    const headerHeight = header.getBoundingClientRect().height;
    // Reveal the bottom of the hero before pinning it on very short screens.
    const pinTop = Math.min(headerHeight, window.innerHeight - stageHeight);
    if (pinTop === previousTop && stageHeight === previousHeight) return;
    previousTop = pinTop;
    previousHeight = stageHeight;

    hero.style.setProperty("--hero-pin-top", pinTop + "px");
    hero.style.setProperty("--hero-stage-height", stageHeight + "px");
    const runway = Math.max(1, hero.offsetHeight - stageHeight);
    updateSpread(Math.max(0, Math.min(1, (pinTop - hero.getBoundingClientRect().top) / runway)));

    detachAssembly();
    detachAssembly = scroll(assembly, {
      target: hero,
      offset: ["start " + pinTop + "px", "end " + (pinTop + stageHeight) + "px"]
    });
  }

  syncPin();
  const pinSize = typeof ResizeObserver === "function" ? new ResizeObserver(syncPin) : null;
  pinSize?.observe(stage);
  pinSize?.observe(header);
  window.addEventListener("resize", syncPin);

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
    pinSize?.disconnect();
    window.removeEventListener("resize", syncPin);
    detachAssembly();
    assembly.stop();
    floats.forEach(animation => animation.stop());
    hero.classList.remove("is-exploded", "is-scroll-pinned");
    ["--hero-spread", "--hero-pin-top", "--hero-stage-height"].forEach(property => hero.style.removeProperty(property));
    rain.replaceChildren();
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

