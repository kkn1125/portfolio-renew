import Footer from "@components/organisms/Footer";
import Header from "@components/organisms/Header";
import { PORTFOLIO_CONFIG } from "@common/portfolio.config";
import type Lenis from "lenis";
import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { Outlet, useLocation } from "react-router-dom";

export type StudioSettings = {
  reduced: boolean;
  scroller: RefObject<Lenis | null>;
};

export default function Layout() {
  const { pathname, hash, key } = useLocation();
  const studioKey =
    pathname === "/" && PORTFOLIO_CONFIG.mode === "3d" ? key : null;
  const studioScroll = useRef<{ key: string; top: number } | null>(null);
  const scroller = useRef<Lenis | null>(null);
  const [reduced, setReduced] = useState(
    () => localStorage.getItem("studio-motion") === "reduce",
  );
  function toggleMotion() {
    // The static view collapses the camera section and the space between projects.
    const anchor = Array.from(
      document.querySelectorAll(
        ".plan-projects article, .studio-career, .studio-contact",
      ),
    ).find((el) => el.getBoundingClientRect().bottom > innerHeight * 0.6);
    const top = anchor?.getBoundingClientRect().top;
    localStorage.setItem("studio-motion", reduced ? "full" : "reduce");
    setReduced(!reduced);
    if (anchor && top !== undefined && top < innerHeight)
      requestAnimationFrame(() =>
        window.scrollBy(0, anchor.getBoundingClientRect().top - top),
      );
  }
  useLayoutEffect(() => {
    let frame = 0;
    if (studioKey && studioScroll.current?.key === studioKey) {
      // Restore the exact room after the browser has followed the section hash.
      const { top } = studioScroll.current;
      frame = requestAnimationFrame(() =>
        window.scrollTo({ top, behavior: "instant" }),
      );
    } else if (studioKey && scroller.current) {
      const target = hash ? document.getElementById(hash.slice(1)) : 0;
      if (target !== null) scroller.current.scrollTo(target, { duration: 1.1 });
    } else if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    else window.scrollTo({ top: 0, behavior: "instant" });
    if (!studioKey) return;
    const remember = () => {
      studioScroll.current = { key: studioKey, top: window.scrollY };
    };
    window.addEventListener("scroll", remember);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", remember);
    };
  }, [pathname, hash, studioKey]);
  return (
    <div id="wrapper" className="site-wrapper">
      <Header
        reduced={reduced}
        toggleMotion={studioKey ? toggleMotion : undefined}
      />
      <main id="main-content" tabIndex={-1}>
        <Outlet context={{ reduced, scroller } satisfies StudioSettings} />
      </main>
      <Footer />
    </div>
  );
}
