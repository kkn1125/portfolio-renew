import type { StudioSettings } from "@components/templates/Layout";

export function bindPlan(
  plan: HTMLElement,
  { reduced, scroller }: StudioSettings,
) {
  const sheet = plan.querySelector<HTMLElement>(".plan-sheet")!;
  const articles = Array.from(
    plan.querySelectorAll<HTMLElement>(".plan-projects article"),
  );
  const links = plan.querySelectorAll<HTMLAnchorElement>(".room-link");
  const rooms = plan.querySelectorAll(".plan-room");
  const routes = plan.querySelectorAll(".plan-route");
  const note = sheet.querySelector<SVGSVGElement>(".plan-callout")!;
  const dot = note.querySelector("circle")!;
  const line = note.querySelector("path")!;
  const controller = new AbortController();
  const options = { signal: controller.signal, passive: true };
  let current = -1;
  let revealTimer = 0;
  let stacked = false;
  let header = 0;
  let stops: number[] = [];
  let ends: number[] = [];

  function trace(path: Element, duration: number) {
    path.getAnimations().forEach((animation) => animation.cancel());
    if (!reduced)
      path.animate(
        { strokeDashoffset: [1, 0] },
        { duration, easing: "ease-in-out" },
      );
  }

  function select(index: number) {
    current = index;
    links.forEach((link, i) => {
      const active = i === index;
      for (const el of [rooms[i], link, routes[i]])
        el.classList.toggle("current", active);
      if (active) link.setAttribute("aria-current", "step");
      else link.removeAttribute("aria-current");
      link.setAttribute(
        "aria-label",
        articles[i].querySelector("h3")!.textContent +
          (active ? " 상세 보기" : " 정보로 이동"),
      );
    });
    trace(routes[index].querySelector(".walk")!, 750);
    const tip = routes[index].querySelector(".walk-tip")!;
    tip.getAnimations().forEach((animation) => animation.cancel());
    if (!reduced)
      tip.animate(
        { opacity: [0, 1] },
        { duration: 100, delay: 665, fill: "backwards" },
      );
  }

  function update() {
    clearTimeout(revealTimer);
    note.classList.remove("is-visible");
    const box = plan.getBoundingClientRect();
    if (box.top > innerHeight * 0.85 || box.bottom < header) {
      current = -1;
      return;
    }
    const pos = header - box.top;
    let index = 0;
    while (
      index + 1 < stops.length &&
      pos >= (ends[index] + stops[index + 1]) / 2
    )
      index++;
    if (current !== index) select(index);

    // A room can become active halfway through a scroll. Wait for its snap stop.
    const aligned =
      Math.abs(pos - stops[index]) < 2 || Math.abs(pos - ends[index]) < 2;
    if (aligned || reduced)
      revealTimer = window.setTimeout(() => drawCallout(index), 90);
  }

  function drawCallout(index: number) {
    if (scroller.current?.isScrolling === "smooth") return;
    const box = note.getBoundingClientRect();
    const heading = articles[index]
      .querySelector("h3")!
      .getBoundingClientRect();
    if (
      heading.top < (stacked ? box.bottom : header) ||
      heading.bottom > innerHeight
    )
      return;
    const room = links[index].getBoundingClientRect();
    const label = links[index].querySelector("b")!.getBoundingClientRect();
    const x =
      Math.min(label.right + room.width * 0.09, room.right - 9) - box.left;
    const y = label.top + label.height / 2 - box.top;
    const end = heading.bottom - box.top + (stacked ? 7 : 10);
    const edge = articles[index].getBoundingClientRect().right - box.left;
    const bend = stacked ? edge + 10 : heading.left - box.left - 18;
    dot.setAttribute("cx", String(x));
    dot.setAttribute("cy", String(y));
    // Keep the leader clear of labels in the other rooms of this row.
    let d = `M${x} ${y}`;
    if (links[index].nextElementSibling) {
      const row = links[index].parentElement!.getBoundingClientRect();
      const lane = room.top + room.height * 0.16 - box.top;
      d += ` L${room.right - box.left} ${lane} H${row.right - box.left - 10}`;
    } else if (stacked) {
      d += ` H${room.right - box.left}`;
    }
    line.setAttribute(
      "d",
      d +
        (stacked
          ? ` L${bend} ${y + 14} V${end} H${heading.left - box.left}`
          : ` L${bend} ${end} H${edge}`),
    );
    note.classList.add("is-visible");
    trace(line, 530);
  }

  function measure() {
    stacked = sheet.offsetLeft === articles[0].parentElement!.offsetLeft;
    header = parseFloat(getComputedStyle(sheet).top);
    if (stacked)
      plan.style.setProperty("--sheet-height", sheet.offsetHeight + "px");
    const space = innerHeight - header - (stacked ? sheet.offsetHeight : 0);
    stops = articles.map((article) => article.offsetTop);
    // Leave tall articles freely scrollable until the detail link is visible.
    ends = articles.map(
      (article, i) => stops[i] + Math.max(0, article.offsetHeight - space),
    );
    update();
  }

  let timer = 0;
  function go(offset: number) {
    clearTimeout(timer);
    const top = scrollY + plan.getBoundingClientRect().top - header + offset;
    if (scroller.current && !reduced)
      scroller.current.scrollTo(top, { duration: 0.72 });
    else window.scrollTo({ top, behavior: "instant" });
  }
  links.forEach((link, i) =>
    link.addEventListener(
      "click",
      (event) => {
        if (
          i === current ||
          event.ctrlKey ||
          event.metaKey ||
          event.shiftKey ||
          event.altKey
        )
          return;
        event.preventDefault();
        go(stops[i]);
      },
      { signal: controller.signal },
    ),
  );

  function snap(direction: number) {
    const lenis = scroller.current;
    if (!lenis || lenis.isTouching) return;
    const pos =
      lenis.targetScroll - scrollY - plan.getBoundingClientRect().top + header;
    const last = ends[ends.length - 1];
    if (direction > 0 && pos < 0 && pos > -innerHeight * 0.25) return go(0);
    if (direction < 0 && pos > last && pos < last + innerHeight * 0.25)
      return go(last);
    for (let i = 1; i < stops.length; i++) {
      const low = ends[i - 1],
        high = stops[i];
      if (pos <= low + 1 || pos >= high - 1) continue;
      const threshold = Math.min(42, (high - low) / 2);
      const forward =
        direction > 0 ? pos - low > threshold : high - pos < threshold;
      go(forward ? high : low);
      return;
    }
  }
  if (!reduced) {
    window.addEventListener(
      "wheel",
      (event) => {
        if (
          !event.deltaY ||
          event.ctrlKey ||
          (event.target instanceof Element &&
            event.target.closest(".MuiModal-root"))
        )
          return;
        clearTimeout(timer);
        timer = window.setTimeout(() => snap(event.deltaY), 100);
      },
      options,
    );
    let touchY = 0;
    plan.addEventListener(
      "touchstart",
      () => {
        touchY = scrollY;
        clearTimeout(timer);
      },
      options,
    );
    plan.addEventListener(
      "touchend",
      () => {
        const delta = scrollY - touchY;
        if (Math.abs(delta) > 10)
          timer = window.setTimeout(() => snap(delta), 140);
      },
      options,
    );
  }
  const resize = new ResizeObserver(measure);
  resize.observe(sheet);
  resize.observe(plan);
  plan
    .querySelectorAll(".plan-projects article > *")
    .forEach((el) => resize.observe(el));
  document.fonts.addEventListener("loadingdone", measure, options);
  window.addEventListener("scroll", update, options);
  window.addEventListener("scrollend", update, options);
  window.addEventListener("resize", measure, options);
  measure();
  return () => {
    clearTimeout(timer);
    clearTimeout(revealTimer);
    controller.abort();
    resize.disconnect();
    note.classList.remove("is-visible");
  };
}
