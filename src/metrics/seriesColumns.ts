import { formatAttributeValue } from "#telemetry/attributes.ts";
import { isDefined } from "#utils/isDefined.ts";
import { clamp } from "#utils/number.ts";
import { compareText } from "#utils/text.ts";

import { type AttributeValues, getAttributeValues } from "./attributeValues.ts";
import type { Series } from "./series.ts";

type AttributeSource = "attributes" | "resource_attributes";

export function getAttributeColumns(series: Series[]) {
  if (series.length === 1) {
    const attributes = getAttributeValues(series.map((row) => row.attributes));
    return toColumns("attributes", attributes);
  }

  return [
    ...getDifferentColumns(series, "attributes"),
    ...removeRepeatedColumns(series, getDifferentColumns(series, "resource_attributes")),
  ];
}

export type AttributeColumn = ReturnType<typeof toColumns>[number];

function getDifferentColumns(series: Series[], source: AttributeSource) {
  const attributes = getAttributeValues(series.map((row) => row[source]));
  return toColumns(
    source,
    attributes.filter((attribute) => hasDifferentValues(attribute, series.length)),
  );
}

function removeRepeatedColumns(series: Series[], columns: AttributeColumn[]) {
  const groupings = columns.map((column) => getGrouping(series, column));
  return columns.filter((_, i) => groupings.indexOf(groupings[i]!) === i);
}

function getGrouping(series: Series[], column: AttributeColumn) {
  const values = series.map((row) => getCellValue(row, column));
  return values.map((value) => values.indexOf(value)).join();
}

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
  return isDefined(attribute) ? formatAttributeValue(attribute.value) : "";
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
