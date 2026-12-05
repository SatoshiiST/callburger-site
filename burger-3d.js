import * as THREE from "three";

// Adicione ou retire seletores para ajustar onde aparece o lanche de fundo.
// x e mobileX indicam a posição inicial e final: -1 é a margem esquerda, 0 é o centro e 1 é a margem direita.
const BACKGROUND_SECTIONS = [
  { selector: "#cardapio", x: [.82, .62], mobileX: [1.32, 1.14], opacity: .32, mobileOpacity: .16 },
  { selector: "#a-casa", x: [-.68, -.9], mobileX: [-1.12, -1.38], opacity: .35, mobileOpacity: .17 }
];

const { clamp, damp, lerp, smoothstep } = THREE.MathUtils;

// As alturas montadas pertencem a cada camada, independentemente da animação.
const TRIPLE = [
  ["bottomBun", -1.04], ["sauce", -.793], ["patty3", -.629], ["cheese3", -.458],
  ["patty2", -.31], ["cheese2", -.139], ["patty1", .008], ["cheese1", .179],
  ["bacon", .245], ["topBun", .365]
];

const CLASSIC = [
  ["bottomBun", -.82], ["patty2", -.55], ["cheese2", -.379], ["patty1", -.23],
  ["cheese1", -.06], ["tomato", .039], ["onion", .142], ["lettuce", .22],
  ["mayo", .32], ["topBun", .405]
];

function randomFor(seed) {
  return () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function canvasTexture(draw, color = true) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  draw(canvas.getContext("2d"), canvas.width);
  const texture = new THREE.CanvasTexture(canvas);
  if (color) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function grainTexture(seed, base, tones, spots, color = true) {
  const random = randomFor(seed);
  return canvasTexture((ctx, width) => {
    if (Array.isArray(base)) {
      const gradient = ctx.createLinearGradient(0, 0, 0, width);
      base.forEach(([position, tint]) => gradient.addColorStop(position, tint));
      ctx.fillStyle = gradient;
    } else {
      ctx.fillStyle = base;
    }
    ctx.fillRect(0, 0, width, width);
    for (let i = 0; i < spots; i++) {
      ctx.globalAlpha = .16 + random() * .56;
      ctx.fillStyle = tones[Math.floor(random() * tones.length)];
      const radius = .38 + random() ** 3 * 2.4;
      ctx.fillRect(random() * width, random() * width, radius * 1.35, radius);
    }
  }, color);
}

function makeMaterials() {
  const bunGrain = grainTexture(27, "#808080", ["#343434", "#afafaf", "#eee"], 16500, false);
  const meatGrain = grainTexture(54, "#777", ["#111", "#414141", "#dadada"], 11500, false);
  const topColor = grainTexture(62, [
    [0, "#8f3d12"], [.31, "#c07a37"], [.54, "#d88934"], [.76, "#ae5a16"], [1, "#a64b14"]
  ], ["#e4a24f", "#dc8936", "#ac5c26", "#864016", "#efab54"], 13200);
  const bottomColor = grainTexture(27, [
    [0, "#dc9f61"], [.30, "#e8ac67"], [.64, "#d5954f"], [1, "#b87537"]
  ], ["#ffdca6", "#a55a24", "#e3a258"], 11900);
  const meatColor = grainTexture(54, [
    [0, "#27140f"], [.20, "#46271a"], [.52, "#573420"], [.76, "#361f16"], [1, "#25120c"]
  ], ["#150c07", "#28180e", "#955e37", "#68452c", "#20110a"], 12800);
  const baconColor = canvasTexture((ctx, width) => {
    const random = randomFor(73);
    ctx.fillStyle = "#8d200d";
    ctx.fillRect(0, 0, width, width);
    const bands = [[.11, "#4b100b", 13], [.23, "#cc652d", 31], [.34, "#e18542", 15], [.48, "#ae3220", 45],
      [.62, "#c66a35", 19], [.72, "#c45530", 18], [.9, "#4e1009", 22]];
    for (const [position, tint, thickness] of bands) {
      ctx.strokeStyle = tint;
      ctx.lineWidth = thickness;
      ctx.beginPath();
      for (let x = 0; x <= width; x += 4) {
        const y = position * width + 5 * Math.sin(x * .034 + position * 9) + 3 * Math.cos(x * .071);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 9500; i++) {
      ctx.fillStyle = random() > .54 ? "#30070c38" : "#fba46a55";
      ctx.fillRect(random() * width, random() * width, .5 + random() * 1.8, .8 + random());
    }
  });

  const baked = (map, bumpMap, roughness, bumpScale) =>
    new THREE.MeshStandardMaterial({ map, bumpMap, roughness, bumpScale, metalness: 0 });
  const soft = (color, roughness, coat = .2, extra = {}) =>
    new THREE.MeshPhysicalMaterial({ color, roughness, clearcoat: coat, clearcoatRoughness: .44, ...extra });
  return {
    topBun: baked(topColor, bunGrain, .42, .033),
    bottomBun: baked(bottomColor, bunGrain, .67, .039),
    meat: baked(meatColor, meatGrain, .74, .092),
    bacon: soft("#ffffff", .42, .3, { map: baconColor, bumpMap: meatGrain, bumpScale: .032, side: THREE.DoubleSide }),
    cheese: soft("#f5810d", .37, .33, { side: THREE.DoubleSide }),
    sauce: soft("#bd4019", .39, .28),
    mayo: soft("#fff0cf", .53, .13),
    lettuce: soft("#64a221", .67, .08, { side: THREE.DoubleSide }),
    tomato: soft("#dc3925", .49, .28),
    onion: soft("#a84b77", .58, .11)
  };
}

function organicLathe(profile, variation, phase = 0) {
  const segments = 64;
  const geometry = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments);
  const vertices = geometry.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i), y = vertices.getY(i), z = vertices.getZ(i);
    const angle = Math.atan2(z, x);
    const radius = Math.hypot(x, z);
    const edge = clamp(radius / 1.55, 0, 1);
    const wave = .48 * Math.sin(5 * angle + phase) + .28 * Math.cos(13 * angle + y * 13)
      + .18 * Math.sin(27 * angle - y * 16) + .16 * Math.cos(37 * angle + y * 24);
    const stretch = 1 + variation * wave * edge;
    vertices.setXYZ(i, x * stretch, y + variation * .48 * wave * edge, z * stretch);
  }
  geometry.computeVertexNormals();
  return geometry;
}

const TOP_PROFILE = [[0, -.047], [.8, -.05], [1.30, -.05], [1.48, -.018], [1.52, .053],
  [1.49, .156], [1.415, .29], [1.286, .439], [1.11, .567], [.9, .665], [.675, .731],
  [.44, .768], [.20, .783], [0, .786]];
const BOTTOM_PROFILE = [[0, -.229], [.71, -.23], [1.11, -.218], [1.35, -.168], [1.465, -.102],
  [1.509, .014], [1.496, .112], [1.437, .19], [1.323, .211], [.8, .214], [0, .213]];
const MEAT_PROFILE = [[0, -.15], [.95, -.146], [1.24, -.147], [1.45, -.129], [1.55, -.091],
  [1.59, -.049], [1.57, .001], [1.61, .052], [1.55, .094], [1.46, .126], [1.25, .148], [.8, .155], [0, .152]];
const SAUCE_PROFILE = [[0, -.051], [1.16, -.048], [1.43, -.033], [1.502, -.003],
  [1.484, .039], [1.353, .064], [.95, .071], [0, .072]];

function meltedCheese(material, twist) {
  const shape = new THREE.PlaneGeometry(2, 2, 32, 32);
  shape.rotateX(-Math.PI / 2);
  const points = shape.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i), z = points.getZ(i);
    const angle = Math.atan2(z, x);
    const round = 1.52 / (Math.abs(Math.cos(angle)) ** 4 + Math.abs(Math.sin(angle)) ** 4) ** .25;
    const along = Math.max(Math.abs(x), Math.abs(z));
    const corner = Math.sin(2 * angle) ** 8;
    const edge = round * along * (1 + .028 * Math.sin(7 * angle + twist) * along);
    const fold = smoothstep(edge, 1.49, 1.80);
    const drip = fold * (.044 + .17 * corner + .032 * Math.sin(5 * angle + twist));
    const ripple = .014 * Math.sin(7 * angle + twist) * along ** 4;
    points.setXYZ(i, edge * Math.cos(angle), .035 + ripple - drip, edge * Math.sin(angle));
  }
  shape.computeVertexNormals();
  const cheese = new THREE.Mesh(shape, material);
  cheese.rotation.y = twist;
  return cheese;
}

function baconRibbons(material) {
  const bacon = new THREE.Group();
  for (const [z, tilt, twist] of [[.87, -.22, 1], [.38, .26, 2], [-.18, -.38, 3], [-.66, .13, 4]]) {
    const shape = new THREE.PlaneGeometry(2.9, .43, 28, 7);
    shape.rotateX(-Math.PI / 2);
    const points = shape.attributes.position;
    for (let i = 0; i < points.count; i++) {
      const x = points.getX(i), across = points.getZ(i);
      const tip = Math.abs(x) / 1.45;
      const ripple = .047 * Math.sin(x * 8 + twist) + .022 * Math.cos(x * 17 + across * 9);
      points.setXYZ(i, x, ripple - tip ** 6 * .14 + across * Math.sin(x * 5 + twist) * .43,
        across * (1 + .20 * Math.cos(x * 9 + twist)) + .079 * Math.sin(x * 7 + twist));
    }
    shape.computeVertexNormals();
    const ribbon = new THREE.Mesh(shape, material);
    ribbon.position.z = z;
    ribbon.position.y = .024 * (twist % 2);
    ribbon.rotation.y = tilt;
    bacon.add(ribbon);
  }
  return bacon;
}

function ruffledLettuce(material) {
  const geometry = new THREE.RingGeometry(.32, 1.61, 64, 8);
  geometry.rotateX(-Math.PI / 2);
  const points = geometry.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i), z = points.getZ(i);
    const angle = Math.atan2(z, x), t = Math.hypot(x, z) / 1.61;
    const edge = 1 + t ** 4 * (.09 * Math.cos(8 * angle) + .045 * Math.sin(19 * angle));
    const ruffle = t ** 2 * (.12 * Math.cos(14 * angle) + .048 * Math.sin(32 * angle));
    points.setXYZ(i, x * edge, ruffle - .053 * t, z * edge);
  }
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

function saladIngredient(name, materials) {
  if (name === "lettuce") return ruffledLettuce(materials.lettuce);
  const group = new THREE.Group();
  if (name === "tomato") {
    const geometry = organicLathe([[0, -.061], [1.17, -.061], [1.30, -.036], [1.32, .013], [1.23, .067], [0, .074]], .035);
    group.add(new THREE.Mesh(geometry, materials.tomato));
  } else {
    for (const [radius, x, z] of [[.76, -.5, .28], [.62, .47, .53], [.52, .26, -.48], [.43, -.47, -.43]]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, .046, 9, 40), materials.onion);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(x, .009, z);
      group.add(ring);
    }
  }
  return group;
}

function newIngredient(name, materials) {
  if (name === "topBun") return new THREE.Mesh(organicLathe(TOP_PROFILE, .019, 1), materials.topBun);
  if (name === "bottomBun") return new THREE.Mesh(organicLathe(BOTTOM_PROFILE, .028, 4), materials.bottomBun);
  if (name.startsWith("patty")) return new THREE.Mesh(organicLathe(MEAT_PROFILE, .108, Number(name.at(-1)) * 2.8), materials.meat);
  if (name.startsWith("cheese")) return meltedCheese(materials.cheese, [.12, .74, -.31][Number(name.at(-1)) - 1]);
  if (name === "bacon") return baconRibbons(materials.bacon);
  if (name === "sauce" || name === "mayo") {
    return new THREE.Mesh(organicLathe(SAUCE_PROFILE, .085, 2), materials[name]);
  }
  return saladIngredient(name, materials);
}

function createBurger(layout, materials) {
  const group = new THREE.Group();
  const layers = layout.map(([name, height], index) => {
    const mesh = newIngredient(name, materials);
    const openHeight = height + (index - (layout.length - 1) / 2) * .344;
    mesh.name = name;
    mesh.position.y = height;
    group.add(mesh);
    return { mesh, height, openHeight };
  });
  return { group, layers };
}

function createStage(canvas, model) {
  const options = { alpha: true, antialias: true, powerPreference: "low-power" };
  const context = canvas.getContext("webgl2", options);
  if (!context) return null;
  const renderer = new THREE.WebGLRenderer({ canvas, context, ...options });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const camera = new THREE.PerspectiveCamera(34, 1, .1, 50);
  const scene = new THREE.Scene();
  scene.add(model.group, new THREE.HemisphereLight("#ffecdb", "#46201b", 1.55));
  const light = (color, strength, x, y, z) => {
    const source = new THREE.DirectionalLight(color, strength);
    source.position.set(x, y, z);
    scene.add(source);
  };
  light("#ffc082", 3.5, -4.8, 5.5, 4.0);
  light("#ed3021", 2.6, 4.8, 2.4, -3.2);
  light("#fff1df", .92, 3.5, 1.1, 5.3);
  light("#d8f384", .45, -4.4, .7, -3.0);
  return { renderer, camera, scene, model };
}

function resizeStage(stage, width, height, distance, elevation) {
  const aspect = Math.max(1, width) / Math.max(1, height);
  stage.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  stage.renderer.setSize(Math.max(1, width), Math.max(1, height), false);
  stage.camera.aspect = aspect;
  stage.camera.position.set(0, elevation, distance);
  stage.camera.lookAt(0, .02, 0);
  stage.camera.updateProjectionMatrix();
}

function initializeBurgerScenes() {
  const hero = document.querySelector(".hero");
  const heroLayout = hero.querySelector(".hero-stage");
  const visual = hero.querySelector(".hero-visual");
  const hint = hero.querySelector(".hero-scroll-hint");
  const fallback = hero.querySelector(".hero-fallback");
  const foregroundCanvas = document.querySelector("#hero-burger");
  const backdropCanvas = document.querySelector("#burger-backdrop");
  const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
  const narrow = window.matchMedia("(max-width: 780px)");
  const gsap = window.gsap;
  const trigger = window.ScrollTrigger;
  if (gsap && trigger) gsap.registerPlugin(trigger);

  let materials, foreground;
  try {
    if (!window.WebGL2RenderingContext) return;
    materials = makeMaterials();
    foreground = createStage(foregroundCanvas, createBurger(TRIPLE, materials));
  } catch {
    return;
  }
  if (!foreground) return;

  let foregroundReady = true;
  let backdrop;
  let backdropAvailable = true;
  let pageVisible = !document.hidden;
  let overlayOpen = !!document.querySelector("dialog[open]");
  let heroInView = true;
  let heroTween;
  let frame = 0;
  let lastTime = 0;

  const assembly = { progress: preference.matches || !gsap || !trigger ? 1 : 0 };
  const background = { x: 0, opacity: 0, angle: 0 };
  const targets = BACKGROUND_SECTIONS.flatMap(config =>
    Array.from(document.querySelectorAll(config.selector), element => ({ ...config, element }))
  );

  function queueFrame() {
    if (pageVisible && !frame) frame = requestAnimationFrame(draw);
  }

  function updateHero(time) {
    const progress = assembly.progress;
    const { group, layers } = foreground.model;
    for (const layer of layers) {
      layer.mesh.position.y = lerp(layer.openHeight, layer.height, progress);
    }
    const calm = preference.matches;
    const idle = calm ? 0 : time / 1000;
    group.position.y = calm ? 0 : Math.sin(idle * 1.45) * .069;
    group.rotation.set(lerp(-.005, .025, progress),
      lerp(-.37, .36, progress) + (calm ? 0 : Math.sin(idle * .83) * .055),
      lerp(-.075, -.02, progress));
    hint.style.opacity = String(1 - smoothstep(progress, .28, .78));
    foreground.renderer.render(foreground.scene, foreground.camera);
  }

  function pickBackground() {
    const height = window.innerHeight;
    if (!backdropAvailable || overlayOpen || !height) return { x: background.x, opacity: 0, angle: background.angle };
    for (const target of targets) {
      const bounds = target.element.getBoundingClientRect();
      if (bounds.top >= height * .8 || bounds.bottom <= height * .24) continue;
      const progress = clamp((height * .8 - bounds.top) / (bounds.height + height * .56), 0, 1);
      const entrance = 1 - smoothstep(bounds.top, .48 * height, .80 * height);
      const exit = smoothstep(bounds.bottom, .24 * height, .56 * height);
      const [start, end] = narrow.matches ? target.mobileX : target.x;
      return {
        x: preference.matches ? (start + end) / 2 : lerp(start, end, progress),
        opacity: (narrow.matches ? target.mobileOpacity : target.opacity) * entrance * exit,
        angle: preference.matches ? .45 : window.scrollY * .0033
      };
    }
    return { x: background.x, opacity: 0, angle: background.angle };
  }

  function prepareBackdrop() {
    try {
      backdrop = createStage(backdropCanvas, createBurger(CLASSIC, materials));
    } catch {
      backdrop = null;
    }
    backdropAvailable = !!backdrop;
    if (backdrop) {
      document.body.classList.add("has-burger-backdrop");
      resizeBackdrop();
      backdropCanvas.hidden = false;
    }
    return backdrop;
  }

  function resizeBackdrop() {
    if (!backdrop) return;
    resizeStage(backdrop, document.documentElement.clientWidth, window.innerHeight, narrow.matches ? 9.2 : 9.8, .92);
  }

  function updateBackground(seconds) {
    const target = pickBackground();
    if (target.opacity > .003 && !backdrop && !prepareBackdrop()) return false;
    if (!backdrop) return false;

    const reduced = preference.matches;
    const coordinate = (current, goal, limit) =>
      reduced || Math.abs(current - goal) < limit ? goal : damp(current, goal, 12, seconds);
    const wasVisible = background.opacity > 0;
    background.x = coordinate(background.x, target.x, .001);
    background.opacity = coordinate(background.opacity, target.opacity, .003);
    background.angle = coordinate(background.angle, target.angle, .004);

    if (background.opacity > 0) {
      const { group } = backdrop.model;
      const widthAtCenter = Math.tan(THREE.MathUtils.degToRad(backdrop.camera.fov / 2))
        * backdrop.camera.position.z * backdrop.camera.aspect;
      group.position.set(widthAtCenter * background.x, narrow.matches ? -.73 : -.43, 0);
      group.scale.setScalar(narrow.matches ? .72 : .87);
      group.rotation.set(.12, background.angle, -.09 + Math.sin(background.angle) * .055);
      backdrop.renderer.render(backdrop.scene, backdrop.camera);
    }
    if (wasVisible || background.opacity > 0) backdropCanvas.style.opacity = String(background.opacity);
    return background.opacity !== target.opacity || (background.opacity > 0
      && (background.x !== target.x || background.angle !== target.angle));
  }

  function draw(time) {
    frame = 0;
    const dt = lastTime ? Math.min((time - lastTime) / 1000, .064) : .016;
    lastTime = time;
    if (foregroundReady && heroInView && !overlayOpen) updateHero(time);
    const backgroundMoving = updateBackground(dt);
    if ((foregroundReady && heroInView && !overlayOpen && !preference.matches) || backgroundMoving) {
      queueFrame();
    } else {
      lastTime = 0;
    }
  }

  function resizeHero() {
    if (!foregroundReady) return;
    const width = visual.clientWidth;
    const height = Math.max(1, visual.clientHeight);
    const animatedDistance = narrow.matches ? 11.05 : 10.55;
    const distance = preference.matches ? 7.35 : animatedDistance;
    resizeStage(foreground, width, height, Math.max(distance, 6.4 * height / Math.max(1, width)), .68);
    queueFrame();
  }

  function updateMotionMode() {
    heroTween?.scrollTrigger?.kill();
    heroTween?.kill();
    const scrolling = foregroundReady && gsap && trigger && !preference.matches;
    hero.classList.toggle("is-scroll-animated", Boolean(scrolling));
    if (scrolling) {
      const header = document.querySelector(".site-header");
      assembly.progress = 0;
      heroTween = gsap.to(assembly, {
        progress: 1,
        ease: "none",
        scrollTrigger: {
          trigger: hero,
          start: () => `top top+=${header.offsetHeight}`,
          end: () => `+=${Math.max(170, hero.offsetHeight - heroLayout.offsetHeight || heroLayout.offsetHeight * .47)}`,
          scrub: true
        },
        onUpdate: queueFrame
      });
    } else {
      assembly.progress = 1;
    }
    resizeHero();
    queueFrame();
  }

  updateMotionMode();
  updateHero(0);
  fallback.hidden = true;
  foregroundCanvas.hidden = false;

  if (typeof IntersectionObserver === "function") {
    const observer = new IntersectionObserver(([entry]) => {
      heroInView = entry.isIntersecting;
      queueFrame();
    });
    observer.observe(visual);
  }
  if (typeof ResizeObserver === "function") {
    const observer = new ResizeObserver(resizeHero);
    observer.observe(visual);
  }
  const watchDialogs = new MutationObserver(() => {
    overlayOpen = !!document.querySelector("dialog[open]");
    queueFrame();
  });
  document.querySelectorAll("dialog").forEach(dialog =>
    watchDialogs.observe(dialog, { attributes: true, attributeFilter: ["open"] })
  );
  window.addEventListener("scroll", queueFrame, { passive: true });
  window.addEventListener("resize", () => {
    resizeHero();
    resizeBackdrop();
    queueFrame();
  });
  preference.addEventListener("change", updateMotionMode);
  document.addEventListener("visibilitychange", () => {
    pageVisible = !document.hidden;
    if (!pageVisible && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
      lastTime = 0;
    }
    queueFrame();
  });
  foregroundCanvas.addEventListener("webglcontextlost", () => {
    foregroundReady = false;
    foregroundCanvas.hidden = true;
    fallback.hidden = false;
    updateMotionMode();
  });
  backdropCanvas.addEventListener("webglcontextlost", () => {
    backdropAvailable = false;
    backdrop = null;
    backdropCanvas.hidden = true;
    document.body.classList.remove("has-burger-backdrop");
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initializeBurgerScenes, { once: true });
} else {
  initializeBurgerScenes();
}
