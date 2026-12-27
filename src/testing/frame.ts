import { collapseWhitespace } from "#utils/text.ts";

const DETAILS_BORDER = "─";
const scrollbarRe = /[▀-▟]/g;
const tableRowRe = /^\d{2}:\d{2}:\d{2}\.\d{3} /;
const chartTitleRe = /^\w+ over time /;

export const chartDotsRe = /[⠁-⣿]/;

function textLines(text: string) {
  return text
    .split("\n")
    .map((line) => collapseWhitespace(line))
    .filter((line) => line !== "");
}

export class Frame {
  readonly text: string;
  readonly lines: string[];

  constructor(text: string) {
    this.text = text;
    this.lines = textLines(text);
  }

  get tabBar() {
    return this.lines[0] ?? "";
  }

  get header() {
    return this.lines[1] ?? "";
  }

  get hints() {
    return this.lines.at(-1) ?? "";
  }

  get tableRows() {
    return this.lines.filter((line) => tableRowRe.test(line));
  }

  get chart() {
    const titleIndex = this.lines.findIndex((line) => chartTitleRe.test(line));
    const firstRowIndex = this.lines.findIndex((line) => tableRowRe.test(line));
    const headerIndex = firstRowIndex - 1;
    return titleIndex === -1 || firstRowIndex === -1
      ? []
      : this.lines.slice(titleIndex, headerIndex);
  }

  get list() {
    const borderIndex = this.lines.findIndex((line) => line.startsWith(DETAILS_BORDER));
    return borderIndex === -1 ? [] : this.lines.slice(1, borderIndex);
  }

  get details() {
    const lines = textLines(this.text.replaceAll(scrollbarRe, ""));
    const borderIndex = lines.findIndex((line) => line.startsWith(DETAILS_BORDER));
    return borderIndex === -1 ? [] : lines.slice(borderIndex + 1, -1);
  }

  get spanRows() {
    return this.rowsAboveBorder("Duration");
  }

  get spanDiffRows() {
    return this.rowsAboveBorder("Change").map((line) => collapseWhitespace(line));
  }

  get hasChart() {
    return chartDotsRe.test(this.text);
  }

  get isOnList() {
    return this.text.includes("/ search");
  }

  get isOnDetails() {
    return this.text.includes("escape back");
  }

  positionOf(text: string) {
    const lines = this.text.split("\n");
    const y = lines.findIndex((line) => line.includes(text));
    return { x: lines[y]?.indexOf(text) ?? -1, y };
  }

  lineOf(text: string) {
    return this.text.split("\n").findIndex((line) => collapseWhitespace(line).includes(text));
  }

  detailsLineOf(text: string) {
    const lines = this.text.split("\n");
    const borderIndex = lines.findIndex((line) => line.startsWith(DETAILS_BORDER));
    const lineIndex = lines
      .slice(borderIndex + 1)
      .findIndex((line) => collapseWhitespace(line).includes(text));
    return borderIndex === -1 || lineIndex === -1 ? -1 : borderIndex + 1 + lineIndex;
  }

  private rowsAboveBorder(column: string) {
    const lines = this.text.split("\n");
    const headerIndex = lines.findIndex(
      (line) => line.includes("Service") && line.includes(column),
    );
    const borderIndex = lines.findIndex((line) => line.startsWith(DETAILS_BORDER));
    if (headerIndex === -1 || borderIndex === -1) {
      return [];
    }
    return lines.slice(headerIndex + 1, borderIndex).filter((line) => line.trim() !== "");
  }
}
