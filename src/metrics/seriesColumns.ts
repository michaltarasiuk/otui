import { clamp } from "#utils/number.ts";
import { compareText } from "#utils/text.ts";

import { type AttributeValues, getAttributeValues } from "./attributeValues.ts";
import type { Series } from "./series.ts";

const ATTRIBUTE_SOURCES = ["attributes", "resource_attributes"] as const;

type AttributeSource = (typeof ATTRIBUTE_SOURCES)[number];

export function getAttributeColumns(series: Series[]) {
  if (series.length === 1) {
    const attributes = getAttributeValues(series.map((row) => row.attributes));
    return toColumns("attributes", attributes);
  }

  return ATTRIBUTE_SOURCES.flatMap((source) => {
    const attributes = getAttributeValues(series.map((row) => row[source]));
    const differentAttributes = attributes.filter((attribute) =>
      hasDifferentValues(attribute, series.length),
    );
    return toColumns(source, differentAttributes);
  });
}

export type AttributeColumn = ReturnType<typeof getAttributeColumns>[number];

function hasDifferentValues({ values, count }: AttributeValues, seriesCount: number) {
  const hasManyValues = values.length > 1;
  const hasMissingValues = count < seriesCount;
  return hasManyValues || hasMissingValues;
}

function toColumns(source: AttributeSource, attributes: AttributeValues[]) {
  return attributes
    .toSorted((a, b) => a.values.length - b.values.length || compareText(a.key, b.key))
    .map(({ key, values }) => ({ key, source, weight: getColumnWeight(values) }));
}

function getColumnWeight(values: string[]) {
  const maxLength = Math.max(...values.map((value) => value.length));
  return clamp(maxLength, 8, 32);
}

export function getCellValue(series: Series, { key, source }: AttributeColumn) {
  const attribute = series[source].find((item) => item.key === key);
  return attribute?.value ?? "";
}

export function getSeriesLabel(series: Series, columns: AttributeColumn[]) {
  const values = columns
    .map((column) => getCellValue(series, column))
    .filter((value) => value !== "");
  return values.length === 0 ? "no attributes" : values.join(" · ");
}

export function sortByColumns(series: Series[], columns: AttributeColumn[]) {
  return series.toSorted((a, b) => {
    for (const column of columns) {
      const order = compareText(getCellValue(a, column), getCellValue(b, column));
      if (order !== 0) {
        return order;
      }
    }

    return compareText(a.series_id, b.series_id);
  });
}
