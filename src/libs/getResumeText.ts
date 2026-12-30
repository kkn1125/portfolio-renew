import { getResumeDocuments } from "@libs/getResumeDocuments";
import { Skill } from "@libs/skill";
import { CompanyModel } from "@models/CompanyModel";
import { CopyTemplate } from "@models/CopyTemplate";
import Work from "@models/Work";
import { companies } from "@storage/companies";
import { Information } from "@storage/introduce/information";
import { anderImomApi } from "@storage/projects/ander/ander.imom.api";
import { fovKalis } from "@storage/projects/fov/fov.kalis";
import { hitWeddingPro } from "@storage/projects/hit/hit.wedding.pro";
import { onflouCardtalk } from "@storage/projects/onflou/onflou.cardtalk";
import { onflouCardtalkOps } from "@storage/projects/onflou/onflou.cardtalk.ops";
import { onflouDaldaleng } from "@storage/projects/onflou/onflou.daldaleng";
import { sideNarang } from "@storage/side-projects/side.narang";
import { sideNuvia } from "@storage/side-projects/side.nuvia";

// 대표 성과는 부하 재검증, 일정 조회, 기업별 집계 경로에 한정한다.
const highlights = [
  CopyTemplate(onflouCardtalk, onflouCardtalk.works[1], onflouCardtalk.works[2]),
  CopyTemplate(hitWeddingPro, hitWeddingPro.works[0]),
  CopyTemplate(fovKalis, fovKalis.works[0]),
];

// 회사 소개에 대표 성과와 겹치지 않는 업무 사례만 덧붙인다.
const contributions = new Map<CompanyModel, Work[]>([
  [companies.onflou, [onflouCardtalkOps.works[0], onflouDaldaleng.works[0]]],
  [companies.hit, [hitWeddingPro.works[1]]],
  [companies.fov, [fovKalis.works[1]]],
  [companies.ander, [anderImomApi.works[0]]],
]);
const history = Object.values(companies).sort(
  (a, b) => b.start.getTime() - a.start.getTime(),
);
const career = history
  .filter((company) => company.isIt)
  .map((company) => CopyTemplate(company, ...(contributions.get(company) ?? [])));
const other = history
  .filter((company) => !company.isIt)
  .map((company) => CopyTemplate(company));
const projects = [
  CopyTemplate(sideNuvia, sideNuvia.works[0]),
  CopyTemplate(sideNarang, sideNarang.works[0]),
];

const introduction = `실시간 서버와 API를 개발하고 서비스를 운영하는 백엔드 개발자 ${Information.name}입니다.`;
const sections = [
  { title: "대표 성과", items: highlights },
  { title: "개발 경력", items: career },
  { title: "개인·팀 프로젝트", items: projects },
  {
    title: "주요 기술",
    text: [...Information.skill.main, Skill("socketio"), Skill("react"), Skill("jenkins")]
      .map((skill) => skill.name)
      .join(", "),
  },
  { title: "기타 경력", items: other },
  {
    title: "연락처",
    text: [Information.email, Information.github, Information.blog].join("\n"),
  },
].map(({ title, items, text }) => ({
  title,
  text: items ? getResumeDocuments(items) : text,
  items,
}));

// 항목별 입력란에는 회사명·프로젝트명과 기간을 제외한 본문만 제공한다.
export const resumeFields = [
  { title: "한 줄 소개", text: introduction },
  ...sections.flatMap(({ title, items, text }) => [
    { title, text },
    ...(items ?? []).map((item) => ({
      title: item.title,
      text: item.contents.join("\n"),
    })),
  ]),
];

export function getResumeText() {
  return [
    introduction,
    ...sections.map(({ title, text }) => `${title}\n${text}`),
  ].join("\n\n");
}
