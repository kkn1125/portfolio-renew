import { getImageUrl } from "@libs/getResource";
import {
  type AnimationAction,
  AnimationMixer,
  DirectionalLight,
  HemisphereLight,
  LoopOnce,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OrthographicCamera,
  PCFShadowMap,
  PlaneGeometry,
  PointLight,
  Scene,
  ShadowMaterial,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
  WebGLRenderer,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// Reuse the same room layout on the desk before ScrollTrigger draws it on screen.
function planTexture(root: HTMLElement) {
  const svg = root
    .querySelector(".floor-plan svg")!
    .cloneNode(true) as SVGSVGElement;
  svg.setAttribute("width", "1320");
  svg.setAttribute("height", "1000");
  svg.setAttribute("color", "#204186");
  svg.querySelectorAll("[style]").forEach((el) => el.removeAttribute("style"));
  svg.querySelectorAll(".room-fill, .plan-route").forEach((el) => el.remove());
  svg.querySelectorAll("text").forEach((el) => {
    el.setAttribute("text-anchor", "middle");
    el.setAttribute("stroke", "none");
    el.setAttribute("fill", "currentColor");
  });
  return (
    "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(new XMLSerializer().serializeToString(svg))
  );
}

export async function renderStudio(
  root: HTMLElement,
  scroll: { turn: number; zoom: number; exit: number },
  signal: AbortSignal,
) {
  const canvas = root.querySelector("canvas")!;
  const poster = root.querySelector<HTMLImageElement>(".studio-view")!;
  if (!canvas.getContext("webgl2", { alpha: true, antialias: true }))
    throw new Error("WebGL2 unavailable");
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  // Reuse the resting shadow between interactions.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 40);
  const sky = new HemisphereLight(0xfff4e2, 0xffdfcd);
  const sun = new DirectionalLight(0xfff5e5);
  const rim = new DirectionalLight(0xc1dbff);
  const lamp = new PointLight(0xffaa57, 0, 5);
  lamp.position.set(-2, 2.72, 0.1);
  sun.position.set(-3, 8, 4);
  rim.position.set(4, 3, -4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.022;
  sun.shadow.radius = 3;
  scene.add(sky, sun, rim, lamp);

  // Catch only the wall fixtures' shadows, leaving the section background visible.
  const wall = new Mesh(
    new PlaneGeometry(8, 4),
    new ShadowMaterial({ color: 0x090609, depthWrite: false }),
  );
  wall.position.set(0, 3.75, -1.66);
  wall.receiveShadow = true;
  scene.add(wall);

  const stop = new AbortController();
  const dispose = () => {
    if (stop.signal.aborted) return;
    stop.abort();
    canvas.classList.remove("ready");
    renderer.setAnimationLoop(null);
    scene.traverse((child) => {
      if (!(child instanceof Mesh)) return;
      child.geometry.dispose();
      for (const mat of [child.material].flat()) {
        mat.map?.dispose();
        mat.dispose();
      }
    });
    sun.shadow.dispose();
    renderer.dispose();
  };
  const loader = new GLTFLoader();
  const textures = new TextureLoader();
  const base = getImageUrl("/studio/");
  const mixer = new AnimationMixer(scene);
  const actions = new Map<string, AnimationAction>();
  const chairButton = root.querySelector<HTMLButtonElement>(".chair-hit")!;
  const button = root.querySelector<HTMLButtonElement>(".plush-hit")!;
  button.setAttribute("aria-pressed", "false");
  const results = await Promise.allSettled([
    textures.loadAsync(planTexture(root)).then((map) => {
      map.colorSpace = SRGBColorSpace;
      const drawing = new Mesh(
        new PlaneGeometry(1.263, 0.91),
        new MeshBasicMaterial({ map, transparent: true }),
      );
      drawing.rotation.x = -Math.PI / 2;
      drawing.position.set(1.42, 1.751, 0.077);
      scene.add(drawing);
    }),
    ...["workspace", "blueprint", "avatar"].map(async (name) => {
      const model = await loader.loadAsync(base + name + ".glb");
      scene.add(model.scene);
      model.scene.traverse((child) => {
        if (child instanceof Mesh) {
          child.castShadow = child.receiveShadow = true;
        }
      });
      for (const clip of model.animations)
        actions.set(clip.name, mixer.clipAction(clip, model.scene));
    }),
    ...["nuvia", "studio"].map(async (name, i) => {
      const map = await textures.loadAsync(base + name + ".webp");
      map.colorSpace = SRGBColorSpace;
      const screen = new Mesh(
        new PlaneGeometry(1.66, 0.934),
        new MeshBasicMaterial({ map }),
      );
      screen.position.set(i ? 0.79 : -1.05, 2.51, -0.689);
      scene.add(screen);
    }),
  ]);
  const failure = results.find((result) => result.status === "rejected");
  if (signal.aborted || failure) {
    dispose();
    if (failure) throw failure.reason;
    return;
  }
  signal.addEventListener("abort", dispose, { once: true });
  const options = { signal: stop.signal };
  const chair = scene.getObjectByName("Chair")!;
  const look = scene.getObjectByName("Look")!;
  const typing = actions.get("Typing")!.play();
  const stretch = actions.get("Stretch")!.setLoop(LoopOnce, 1);
  chairButton.addEventListener(
    "click",
    () => {
      if (stretch.isRunning()) return;
      chairButton.setAttribute("aria-disabled", "true");
      stretch.reset().play().crossFadeFrom(typing, 0.14, false);
    },
    options,
  );
  function sitDown() {
    stretch.stop();
    typing.reset().play();
    mixer.update(0);
    look.rotation.y = 0;
    chairButton.removeAttribute("aria-disabled");
    renderer.shadowMap.needsUpdate = true;
  }
  const plush = scene.getObjectByName("Plush")!;
  const anchor = plush.position.clone();
  const restScale = plush.scale.x;
  const center = new Vector3();
  const fabrics = new Map<string, MeshStandardMaterial>();
  plush.traverse((child) => {
    if (child instanceof Mesh && child.material instanceof MeshStandardMaterial)
      fabrics.set(child.material.name, child.material);
  });
  const pink = fabrics.get("ff91bd")!;
  const blue = fabrics.get("72d8f4")!;
  let flipStart: number | undefined;
  let swapped = false;
  button.addEventListener(
    "click",
    () => {
      if (flipStart !== undefined) return;
      flipStart = performance.now();
      swapped = false;
      button.querySelectorAll("span").forEach((heart, i) => {
        const x = (i - 1) * 95;
        heart.animate(
          [
            { opacity: 0, transform: `translate(${x}%, 0) scale(.4)` },
            {
              opacity: 1,
              transform: `translate(${x}%, -35%) scale(1.12)`,
              offset: 0.35,
            },
            {
              opacity: 0.9,
              transform: `translate(${x}%, -55%) scale(1)`,
              offset: 0.65,
            },
            { opacity: 0, transform: `translate(${x}%, -85%) scale(.9)` },
          ],
          { duration: 780, delay: [180, 60, 290][i], easing: "ease-out" },
        );
      });
    },
    options,
  );
  stop.signal.addEventListener("abort", () => {
    button.hidden = true;
    chairButton.hidden = true;
    chairButton.removeAttribute("aria-disabled");
  });
  canvas.addEventListener(
    "webglcontextlost",
    () => {
      dispose();
      root.classList.add("static");
    },
    options,
  );
  const move = { x: 0, y: 0 };
  window.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType !== "mouse") return;
      move.x = e.clientX / innerWidth - 0.5;
      move.y = e.clientY / innerHeight - 0.5;
    },
    options,
  );
  let w = 0,
    h = 0,
    cx = 0,
    cy = 0,
    scale = 1;
  const resize = new ResizeObserver(() => {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, 1.6, Math.sqrt(1600000 / (w * h))),
    );
    renderer.setSize(w, h, false);
    const art = poster.getBoundingClientRect();
    const viewport = canvas.getBoundingClientRect();
    cx = art.left - viewport.left + art.width / 2;
    cy = art.top - viewport.top + art.height / 2;
    scale = 8.36 / art.width;
  });
  resize.observe(canvas);
  resize.observe(poster);
  const target = new Vector3();
  function placeControl(control: HTMLButtonElement, size: number) {
    center.project(camera);
    const px = Math.max(44, size);
    control.style.width = control.style.height = px + "px";
    control.style.transform = `translate(${((1 + center.x) * w - px) / 2}px,${((1 - center.y) * h - px) / 2}px)`;
  }
  let last = 0,
    x = 0,
    y = 0;
  function frame(time: number) {
    const elapsed = (time - last) / 1000;
    const dt = Math.min(0.06, elapsed);
    if (!w || !h) return;
    last = time;
    x = MathUtils.damp(x, move.x, 5, dt);
    y = MathUtils.damp(y, move.y, 5, dt);
    const dark = root.dataset.theme === "dark";
    wall.material.opacity = dark ? 0.34 : 0.08;
    sky.intensity = dark ? 0.72 : 1.88;
    sun.intensity = dark ? 0.52 : 2.15;
    rim.intensity = dark ? 2.4 : 1.32;
    lamp.intensity = dark ? 6 : 0.45;
    const zoom = scroll.zoom * (1 - scroll.exit);
    const turn = scroll.turn * (1 - scroll.exit);
    target.set(1.42 * zoom, 2 - 0.26 * zoom, 0.077 * zoom);
    const orbit = 0.76 * turn + x * 0.16;
    const angle = (0.51 + orbit) * (1 - zoom);
    const pitch = 0.43 + (1.56 - 0.43) * zoom - y * 0.085 * (1 - zoom);
    camera.position
      .setFromSphericalCoords(11, Math.PI / 2 - pitch, angle)
      .add(target);
    camera.up.set(-Math.sin(angle) * zoom, 1 - zoom, -Math.cos(angle) * zoom);
    camera.lookAt(target);
    // Keep the poster framing at rest, then center the sheet without clipping the desk.
    const centerX = MathUtils.lerp(cx, w / 2, zoom);
    const centerY = MathUtils.lerp(cy, h / 2, zoom);
    const units =
      scale /
      MathUtils.lerp(1, scale * Math.min(w / 1.95, h / 1.35), zoom ** 2);
    camera.left = -centerX * units;
    camera.right = (w - centerX) * units;
    camera.top = centerY * units;
    camera.bottom = (centerY - h) * units;
    camera.updateProjectionMatrix();
    plush.rotation.y = 0.51 + turn * 0.69 + x * 0.34;
    let pulse = 0;
    if (flipStart !== undefined) {
      const flip = MathUtils.clamp((time - flipStart) / 880, 0, 1);
      pulse = Math.sin(Math.PI * flip);
      // Spin on the desk so the face stays close to the hearts.
      plush.rotation.y +=
        2 * Math.PI * MathUtils.smootherstep(flip, 0.09, 0.91);
      renderer.shadowMap.needsUpdate = true;
      if (flip >= 0.5 && !swapped) {
        const temp = pink.color.clone();
        pink.color.copy(blue.color);
        blue.color.copy(temp);
        swapped = true;
        button.setAttribute(
          "aria-pressed",
          String(button.getAttribute("aria-pressed") !== "true"),
        );
      }
      if (flip === 1) flipStart = undefined;
    }
    const hover = button.matches(":hover, :focus-visible") ? 1.045 : 1;
    plush.scale.setScalar(
      MathUtils.damp(plush.scale.x, restScale * (hover + pulse * 0.1), 14, dt),
    );
    if (stretch.isRunning()) {
      mixer.update(elapsed);
      renderer.shadowMap.needsUpdate = true;
      // The baked pose faces the hero camera. Follow its orbit for the greeting.
      const gaze = MathUtils.smoothstep(
        Math.min(stretch.time, stretch.getClip().duration - stretch.time),
        0.8,
        1.5,
      );
      look.rotation.y = orbit * gaze;
      if (!stretch.isRunning()) sitDown();
    } else mixer.update(dt);
    renderer.render(scene, camera);
    button.toggleAttribute("hidden", zoom > 0.01);
    chairButton.toggleAttribute("hidden", zoom > 0.01);
    if (!button.hidden) {
      center.copy(anchor);
      center.y += 0.38 * restScale;
      placeControl(button, (1.15 * restScale) / units);
      chair.localToWorld(center.set(0, 0.42, 0.36));
      placeControl(chairButton, 1.32 / units);
    }
    if (!canvas.classList.contains("ready")) canvas.classList.add("ready");
  }
  const visible = new Set<Element>();
  const visibility = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.add(entry.target);
      else visible.delete(entry.target);
    }
    if (!visible.size) {
      button.hidden = chairButton.hidden = true;
      if (stretch.isRunning()) sitDown();
    }
    renderer.setAnimationLoop(visible.size ? frame : null);
  });
  root
    .querySelectorAll(
      ".studio-hero, .studio-intro, .studio-zoom, .studio-contact",
    )
    .forEach((el) => visibility.observe(el));
  stop.signal.addEventListener("abort", () => {
    resize.disconnect();
    visibility.disconnect();
  });
}
