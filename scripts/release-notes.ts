import { isDefined } from "#utils/isDefined.ts";

const REPOSITORY = "michaltarasiuk/otui";

const SECTIONS = [
  { type: "feat", heading: "Features" },
  { type: "fix", heading: "Fixes" },
];

const [tag] = process.argv.slice(2);
if (!isDefined(tag)) {
  console.error("Usage: bun scripts/release-notes.ts <tag>");
  process.exit(1);
}

const previousTag = (
  await Bun.$`git describe --tags --abbrev=0 ${`${tag}^`}`.nothrow().quiet().text()
).trim();
const commitRange = previousTag === "" ? tag : `${previousTag}..${tag}`;
const subjects = (await Bun.$`git log --reverse --format=%s ${commitRange}`.text())
  .trim()
  .split("\n");

const sections = SECTIONS.flatMap(({ type, heading }) => {
  const prefix = `${type}: `;
  const items = subjects
    .filter((subject) => subject.startsWith(prefix))
    .map((subject) => `- ${subject.slice(prefix.length)}`);
  return items.length === 0 ? [] : [`## ${heading}\n\n${items.join("\n")}`];
});

const changelog =
  previousTag === ""
    ? []
    : [`**Full Changelog**: https://github.com/${REPOSITORY}/compare/${previousTag}...${tag}`];

console.log([...sections, ...changelog].join("\n\n"));
