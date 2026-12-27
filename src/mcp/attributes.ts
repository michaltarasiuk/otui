import { z } from "zod";

import type { Attributes } from "#telemetry/attributes.ts";

export const AttributeObject = z.record(z.string(), z.string().nullable());

export function toAttributeObject(attributes: Attributes) {
  return Object.fromEntries(attributes.map(({ key, value }) => [key, value]));
}
