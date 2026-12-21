import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

gsap.registerPlugin(ScrollTrigger);

export function startMotion(root: HTMLElement, signal: AbortSignal) {
  const sheet = root.querySelector<HTMLElement>(".plan-sheet")!;
  const rooms = root.querySelectorAll<SVGGElement>(".plan-room");
  const links = root.querySelectorAll<HTMLElement>(".room-link");
  const articles = root.querySelectorAll<HTMLElement>(".plan-projects article");
  const camera = { turn: 0, zoom: 0, exit: 0 };
  const context = gsap.context(() => {
    const sections = [
      [".studio-intro", "intro"],
      [".project-plan", "drawing"],
      [".studio-career", "career"],
      [".studio-contact", "contact"],
    ];
    sections.forEach(([trigger, name], i) => {
      ScrollTrigger.create({
        trigger,
        start: "top 55%",
        onEnter: () => {
          root.dataset.section = name;
        },
        onLeaveBack: () => {
          root.dataset.section = sections[i - 1]?.[1] ?? "hero";
        },
      });
    });
    for (const trigger of [
      ".studio-intro h2",
      ".studio-career .section-intro",
      ".studio-contact > div",
    ]) {
      gsap.from(trigger, {
        opacity: 0,
        y: 26,
        duration: 0.75,
        ease: "power2.out",
        scrollTrigger: {
          trigger,
          start: "top 95%",
          toggleActions: "play none none reset",
        },
      });
    }
    gsap.to(camera, {
      turn: 1,
      ease: "none",
      scrollTrigger: {
        trigger: ".studio-intro",
        start: "top bottom",
        end: "bottom bottom",
        scrub: 0.32,
      },
    });
    gsap.to(camera, {
      zoom: 1,
      ease: "sine.inOut",
      scrollTrigger: {
        trigger: ".studio-zoom",
        start: "top bottom",
        end: "bottom bottom",
        scrub: 0.32,
      },
    });
    gsap.to(".studio-intro > div", {
      y: () => -innerHeight * 0.75,
      ease: "power1.out",
      scrollTrigger: {
        trigger: ".studio-zoom",
        start: "top bottom",
        end: "top 62%",
        scrub: 0.32,
        invalidateOnRefresh: true,
      },
    });
    gsap.to(camera, {
      exit: 1,
      ease: "power2.out",
      scrollTrigger: {
        trigger: ".studio-contact",
        start: "top bottom",
        end: "top 15%",
        scrub: 0.32,
      },
    });
    gsap.from(".plan-axes", {
      opacity: 0,
      duration: 0.7,
      scrollTrigger: {
        trigger: sheet,
        start: "top bottom",
        toggleActions: "play none none reset",
      },
    });
    articles.forEach((article, i) => {
      const lines = rooms[i].querySelectorAll(".plan-line");
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: i === 0 ? ".project-plan" : article,
          start: "top 85%",
          toggleActions: "play none none reset",
        },
      });
      tl.fromTo(
        lines,
        { strokeDasharray: 1, strokeDashoffset: 1 },
        {
          strokeDashoffset: 0,
          duration: 0.78,
          stagger: 0.14,
          ease: "power2.inOut",
        },
      )
        .from(links[i], { opacity: 0.58, duration: 0.36 }, 0.35)
        .from(article, { opacity: 0, duration: 0.5, ease: "power2.out" }, 0);
      if (i === articles.length - 1)
        tl.from(".plan-dimensions", { opacity: 0, duration: 0.48 }, 0.78);
    });
  }, root);

  // Studio visitors can reduce motion with the header control even when the OS setting differs.
  const lenis = new Lenis({
    lerp: 0.08,
    respectReducedMotion: false,
    prevent: (el) => el.classList.contains("MuiModal-root"),
  });
  const tick = (seconds: number) => lenis.raf(seconds * 1000);
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add(tick);
  signal.addEventListener("abort", () => {
    gsap.ticker.remove(tick);
    lenis.destroy();
    context.revert();
    delete root.dataset.section;
    root.classList.remove("static");
  });
  void import("./workspace")
    .then(({ renderStudio }) => {
      if (!signal.aborted) return renderStudio(root, camera, signal);
    })
    .catch((error) => {
      if (signal.aborted) return;
      root.classList.add("static");
      ScrollTrigger.refresh();
      console.warn("작업실 정적 모드", error);
    });
  return lenis;
}
