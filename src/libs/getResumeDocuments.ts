import Resume from "@models/Resume";

export function getResumeDocuments(resumeList: readonly Resume[]) {
  return resumeList
    .map(({ title, contents }) => [title, ...contents].join("\n"))
    .join("\n\n");
}
