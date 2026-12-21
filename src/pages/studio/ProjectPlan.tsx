import { PORTFOLIO_CONFIG } from "@common/portfolio.config";
import { projects } from "@storage/projects";
import ProjectMedia from "@components/organisms/ProjectMedia";
import ArrowForward from "@mui/icons-material/ArrowForward";
import { useLayoutEffect, useRef } from "react";
import { Link, useOutletContext } from "react-router-dom";
import type { StudioSettings } from "@components/templates/Layout";
import { bindPlan } from "./planNavigation";

const paths = PORTFOLIO_CONFIG.featuredProjects;
const selected = paths.map((path) =>
  projects.find((project) => project.path === path),
);
const valid =
  paths.length >= 3 &&
  paths.length <= 5 &&
  new Set(paths).size === paths.length &&
  selected.every(Boolean);

if (import.meta.env.DEV && PORTFOLIO_CONFIG.mode === "3d" && !valid) {
  throw new Error(
    "featuredProjects에 유효한 프로젝트 상세 경로를 중복 없이 3~5개 지정하세요.",
  );
}

const featured = valid
  ? selected.map((project) => project!)
  : projects.slice(0, 4);
const number = (i: number) => String(i + 1).padStart(2, "0");

const topCount = Math.ceil(featured.length / 2);
const rooms = featured.map((_, i) => {
  const top = i < topCount;
  const w = 540 / (top ? topCount : featured.length - topCount);
  const x = 60 + w * (top ? i : i - topCount);
  // The 42-unit door opening lies between the last 66 and 24 units of wall.
  return { x, w, top, door: x + w - 45, entry: top ? 205 : 285 };
});

function FloorPlan() {
  return (
    <div className="floor-plan">
      <svg
        viewBox="0 0 660 500"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
      >
        <g className="plan-axes">
          {[60, 330, 600].map((x, i) => (
            <g key={x}>
              <path d={`M${x} 32v402`} strokeDasharray="10 4 2 4" />
              <circle cx={x} cy="20" r="12" />
              <text x={x} y="25">
                {["A", "B", "C"][i]}
              </text>
            </g>
          ))}
          {[72, 245, 418].map((y, i) => (
            <g key={y}>
              <path d={`M36 ${y}h586`} strokeDasharray="10 4 2 4" />
              <circle cx="24" cy={y} r="12" />
              <text x="24" y={y + 5}>
                {i + 1}
              </text>
            </g>
          ))}
          <path d="M60 50H600 M55 55l10 -10 M325 55l10 -10 M595 55l10 -10 M622 72v346 M617 77l10 -10 M617 423l10 -10" />
          <text x="195" y="43">
            6 000
          </text>
          <text x="465" y="43">
            6 000
          </text>
          <text transform="translate(642 245) rotate(-90)">7 700</text>
        </g>
        <path
          d="M60 217v12 M60 261v12 M600 217v56 M68 234h524 M68 256h524"
          strokeDasharray="4 4"
        />
        {featured.map((project, i) => {
          const { top, w, x } = rooms[i];
          const y = top ? 72 : 418;
          return (
            <g key={project.path} className="plan-room">
              <g transform={`translate(${x} ${y}) scale(1 ${top ? 1 : -1})`}>
                <rect className="room-fill" width={w} height="145" />
                <path
                  className="plan-line"
                  pathLength="1"
                  strokeWidth="7"
                  d={`M${w - 66} 145H0V0H${w}V145h-24`}
                />
                <path
                  className="plan-line"
                  pathLength="1"
                  strokeWidth="1.6"
                  d={`M${w - 66} 145v-42a42 42 0 0 1 42 42 M7 137V7H${w - 7}V137h-17 M7 137H${w - 66}`}
                />
                <path
                  className="plan-line"
                  pathLength="1"
                  strokeWidth="3"
                  d={`M${w / 2 - 39} -5v13h78V-5z M17 115h42v20H17z M38 115v20`}
                />
                <path
                  className="plan-line"
                  pathLength="1"
                  d={`M${w / 2 - 39} 2h78 M12 12h16v16H12z M20 12v16 M12 20h16`}
                />
              </g>
            </g>
          );
        })}
        {rooms.map(({ door, entry, top }, i) => {
          const prev = rooms[i - 1];
          const start = prev ? `M${prev.door} ${prev.entry}V245` : "M42 245";
          return (
            <g
              key={featured[i].path}
              className="plan-route"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path
                className="walk"
                d={`${start}H${door}V${entry}`}
                pathLength="1"
                strokeWidth="4"
              />
              <path
                className="walk-tip"
                transform={`translate(${door} ${entry}) scale(1 ${top ? 1 : -1})`}
                d="M-7 8L0 -1L7 8"
                strokeWidth="4"
              />
            </g>
          );
        })}
        <g className="plan-dimensions">
          <path
            className="plan-line"
            pathLength="1"
            d="M60 426v28 M600 426v28 M60 448h540 M55 453l10 -10 M595 453l10 -10 M60 462h540v32H60z M210 462v32 M470 462v32"
          />
          <text x="330" y="441">
            12 000
          </text>
          <text x="135" y="483">
            SCALE 1 : 100
          </text>
          <text x="340" y="483">
            PROJECT FLOOR PLAN
          </text>
          <text x="535" y="483">
            A – 001
          </text>
        </g>
      </svg>
      {[featured.slice(0, topCount), featured.slice(topCount)].map((row, k) => (
        <div className="room-row" key={k}>
          {row.map((project, i) => (
            <Link
              className="room-link"
              key={project.path}
              to={project.path}
              aria-controls={`project-info-${k * topCount + i}`}
            >
              <b>{number(k * topCount + i)}</b>
              <span>{project.title}</span>
            </Link>
          ))}
        </div>
      ))}
    </div>
  );
}

export default function ProjectPlan() {
  const section = useRef<HTMLElement>(null);
  const { reduced, scroller } = useOutletContext<StudioSettings>();
  useLayoutEffect(
    () => bindPlan(section.current!, { reduced, scroller }),
    [reduced, scroller],
  );
  return (
    <section
      ref={section}
      className="project-plan"
      id="selected"
      aria-label="대표 프로젝트"
    >
      <div className="plan-layout page-shell">
        <div className="plan-sheet">
          <svg className="plan-callout" aria-hidden="true">
            <circle fill="currentColor" r="4" />
            <path pathLength="1" />
          </svg>
          <div className="plan-heading">
            <h2>프로젝트 설계도</h2>
            <Link to="/portfolio" className="text-link">
              전체 보기 <ArrowForward />
            </Link>
          </div>
          <FloorPlan />
        </div>
        <div className="plan-projects">
          {featured.map((project, i) => (
            <article key={project.path} id={`project-info-${i}`}>
              <small>
                Project {number(i)} / {number(featured.length - 1)}
              </small>
              <h3>{project.title}</h3>
              <p>{project.description[0]}</p>
              {project.cover ? (
                <ProjectMedia media={{ src: project.cover, alt: "" }} />
              ) : (
                <ul>
                  {project.works.slice(0, 3).map((work) => (
                    <li key={work.content}>{work.content}</li>
                  ))}
                </ul>
              )}
              <Link
                to={project.path}
                aria-label={project.title + " 상세 보기"}
                className="text-link"
              >
                상세 보기 <ArrowForward />
              </Link>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
