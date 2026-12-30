import { during } from "@libs/during";
import { CompanyModel } from "./CompanyModel";
import { ProjectModel } from "./ProjectModel";
import Resume from "./Resume";
import Work from "./Work";

export function CopyTemplate(
  source: CompanyModel | ProjectModel,
  ...works: Work[]
) {
  const lines = works.flatMap((work) =>
    work.hasSubWorks ? work.subWorks.map((sub) => sub.content) : [work.content],
  );
  if ("name" in source) {
    return new Resume(
      `${source.name} | ${during(source.start, source.end)}`,
      [...source.description.split("; "), ...lines],
    );
  }

  if (source.isSideProject) {
    lines.unshift(source.description[0]);
    if (source.github) lines.push(source.github);
  }
  return new Resume(
    `${source.title} | ${during(source.start, source.end, "진행 중")}`,
    lines,
  );
}
