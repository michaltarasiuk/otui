import { clamp } from "#utils/number.ts";
import { compareNatural } from "#utils/text.ts";

import { type AttributeValues, attributeValues } from "./attributeValues.ts";
import type { Series } from "./series.ts";

const ATTRIBUTE_SOURCES = ["attributes", "resource_attributes"] as const;

type AttributeSource = (typeof ATTRIBUTE_SOURCES)[number];

export function attributeColumns(series: Series[]) {
  if (series.length === 1) {
    const attributes = attributeValues(series.map((row) => row.attributes));
    return toColumns("attributes", attributes);
  }

  return ATTRIBUTE_SOURCES.flatMap((source) => {
    const attributes = attributeValues(series.map((row) => row[source]));
    const differentAttributes = attributes.filter((attribute) =>
      hasDifferentValues(attribute, series.length),
    );
    return toColumns(source, differentAttributes);
  });
}

export type AttributeColumn = ReturnType<typeof attributeColumns>[number];

function hasDifferentValues({ values, count }: AttributeValues, seriesCount: number) {
  const hasManyValues = values.length > 1;
  const sometimesMissing = count < seriesCount;
  return hasManyValues || sometimesMissing;
}

function toColumns(source: AttributeSource, attributes: AttributeValues[]) {
  return attributes
    .toSorted((a, b) => a.values.length - b.values.length || compareNatural(a.key, b.key))
    .map(({ key, values }) => ({ key, source, weight: columnWeight(values) }));
}

function columnWeight(values: string[]) {
  const longest = Math.max(...values.map((value) => value.length));
  return clamp(longest, 8, 32);
}

export function cellValue(series: Series, { key, source }: AttributeColumn) {
  const attribute = series[source].find((candidate) => candidate.key === key);
  return attribute?.value ?? "";
}

export function seriesLabel(series: Series, columns: AttributeColumn[]) {
  const values = columns.map((column) => cellValue(series, column)).filter((value) => value !== "");
  return values.length === 0 ? "no attributes" : values.join(" · ");
}

export function sortByColumns(series: Series[], columns: AttributeColumn[]) {
  return series.toSorted((a, b) => {
    for (const column of columns) {
      const order = compareNatural(cellValue(a, column), cellValue(b, column));
      if (order !== 0) {
        return order;
      }
    }

    return compareNatural(a.series_id, b.series_id);
  });
}
