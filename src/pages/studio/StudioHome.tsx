import type { StudioSettings } from "@components/templates/Layout";
import { getImageUrl } from "@libs/getResource";
import ArrowDownward from "@mui/icons-material/ArrowDownward";
import ArrowForward from "@mui/icons-material/ArrowForward";
import ArrowOutward from "@mui/icons-material/ArrowOutward";
import { useThemeMode } from "@providers/AppThemeProvider";
import { Information } from "@storage/introduce/information";
import { type ReactNode, useEffect, useRef } from "react";
import { Link, useOutletContext } from "react-router-dom";
import ProjectPlan from "./ProjectPlan";
import "./studio.scss";

export default function StudioHome({ children }: { children: ReactNode }) {
  const home = useRef<HTMLDivElement>(null);
  const { reduced, scroller } = useOutletContext<StudioSettings>();
  const { mode } = useThemeMode();

  useEffect(() => {
    const root = home.current;
    if (!root || reduced) return;
    const controller = new AbortController();
    const { signal } = controller;
    void import("./motion")
      .then(({ startMotion }) => {
        if (!signal.aborted) scroller.current = startMotion(root, signal);
      })
      .catch((error) => {
        if (!signal.aborted) root.classList.add("static");
        console.warn("도면 정적 모드", error);
      });
    return () => {
      controller.abort();
      scroller.current = null;
    };
  }, [reduced, scroller]);

  return (
    <div
      className="studio"
      data-theme={mode}
      data-motion={reduced ? "reduce" : "full"}
      ref={home}
    >
      <div className="studio-stage">
        <div className="studio-frame page-shell">
          <img
            className="studio-view"
            src={getImageUrl(
              reduced
                ? "/studio/workspace.webp"
                : `/studio/workspace-${mode}.webp`,
            )}
            alt=""
          />
        </div>
        <canvas aria-hidden="true" />
        <button
          type="button"
          className="chair-hit"
          aria-label="의자에서 일어나 기지개 켜기"
          hidden
        />
        <button
          type="button"
          className="plush-hit"
          aria-label="문어 인형 뒤집기"
          aria-pressed="false"
          hidden
        >
          {[0, 1, 2].map((i) => (
            <span key={i} aria-hidden="true">
              ♥
            </span>
          ))}
        </button>
      </div>
      <div className="studio-story">
        <section className="studio-hero page-shell">
          <div>
            <h1>
              Kim
              <br />
              Kyeungnam<span>.</span>
            </h1>
            <div className="studio-tag">Backend Engineer</div>
            <p>
              실시간 서버부터 서비스 운영까지.
              <br />
              백엔드 개발자 김경남입니다.
            </p>
            <Link className="studio-action" to="/#selected">
              대표 프로젝트 <ArrowDownward />
            </Link>
          </div>
          <Link className="studio-scroll" to="/#experience">
            <span />
            <b>Scroll</b>
          </Link>
        </section>
        <section className="studio-intro page-shell" id="experience">
          <div>
            <small>About me</small>
            <h2>
              방법이 없다면
              <br />
              만들어서라도<span>.</span>
            </h2>
            <p>
              NestJS와 Spring Boot로 API를 개발합니다. 실시간 게임 서버에서는
              Redis로 동시 요청을 제어하고, 결과를 저장하기 전에 게임 상태가
              만료되던 문제를 해결했습니다.
            </p>
            <ul>
              {Information.coreCompetencies.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <Link className="text-link" to="/about">
              일하는 방식 <ArrowForward />
            </Link>
          </div>
        </section>
        <div className="studio-zoom" aria-hidden="true" />
        <ProjectPlan />
        <div className="studio-career">
          <div className="page-shell">{children}</div>
        </div>
        <section className="studio-contact page-shell">
          <div>
            <small>Contact</small>
            <h2>
              함께 일해요<span>.</span>
            </h2>
            <a className="text-link" href={`mailto:${Information.email}`}>
              {Information.email} <ArrowOutward />
            </a>
            <div className="intro-actions">
              <a
                className="text-link"
                href={Information.github}
                target="_blank"
                rel="noopener noreferrer"
              >
                GitHub <ArrowOutward />
              </a>
              <a
                className="text-link"
                href={Information.blog}
                target="_blank"
                rel="noopener noreferrer"
              >
                Blog <ArrowOutward />
              </a>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
