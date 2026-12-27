import { expect, test } from "bun:test";

import { DuckDBInstance } from "@duckdb/node-api";

import { Attributes } from "./attributes.ts";
import { installMacros } from "./macros.ts";

async function readAttributeEntries(attributes: string | null) {
  const instance = await DuckDBInstance.create(":memory:");
  const connection = await instance.connect();
  try {
    await installMacros(connection);
    const reader = await connection.runAndReadAll(
      "SELECT attribute_entries($attributes::VARCHAR) AS entries",
      { attributes },
    );
    return Attributes.parse(reader.getRowObjectsJS()[0]?.["entries"]);
  } finally {
    connection.closeSync();
    instance.closeSync();
  }
}

test("attribute_entries shows a string as is and every other value as its JSON", async () => {
  const entries = await readAttributeEntries(
    JSON.stringify({
      "attribute.a": "value-a",
      "attribute.b": "",
      "attribute.c": null,
      "attribute.d": true,
      "attribute.e": ["value-a", 1, false, 1.5],
      "attribute.f": [[1, 2], ["value-b"]],
      "attribute.g": { "key.a": { "key.b": 7 } },
      "attribute.h": [],
    }),
  );

  expect(entries).toEqual([
    { key: "attribute.a", value: "value-a" },
    { key: "attribute.b", value: "" },
    { key: "attribute.c", value: null },
    { key: "attribute.d", value: "true" },
    { key: "attribute.e", value: '["value-a",1,false,1.5]' },
    { key: "attribute.f", value: '[[1,2],["value-b"]]' },
    { key: "attribute.g", value: '{"key.a":{"key.b":7}}' },
    { key: "attribute.h", value: "[]" },
  ]);
});

test("attribute_entries keeps numbers as written", async () => {
  const entries = await readAttributeEntries(
    '{"attribute.a":9007199254740993,"attribute.b":-9223372036854775808,"attribute.c":2.0,"attribute.d":3.14159}',
  );

  expect(entries.map(({ value }) => value)).toEqual([
    "9007199254740993",
    "-9223372036854775808",
    "2.0",
    "3.14159",
  ]);
});

test("attribute_entries keeps a long string whole", async () => {
  const longValue = "a".repeat(10 * 1024);

  const entries = await readAttributeEntries(JSON.stringify({ "attribute.a": longValue }));

  expect(entries).toEqual([{ key: "attribute.a", value: longValue }]);
});

test("attribute_entries sorts the keys", async () => {
  const entries = await readAttributeEntries(
    '{"attribute.c":"value-c","attribute.a":"value-a","attribute.b":"value-b"}',
  );

  expect(entries.map(({ key }) => key)).toEqual(["attribute.a", "attribute.b", "attribute.c"]);
});

test("attribute_entries has no entries for an empty object or no attributes", async () => {
  expect(await readAttributeEntries("{}")).toEqual([]);
  expect(await readAttributeEntries(null)).toEqual([]);
});
