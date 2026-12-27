import type { CallToolResult } from "@modelcontextprotocol/server";

export const READ_ONLY = { readOnlyHint: true, openWorldHint: false };

export function createTextResult(text: string): CallToolResult {
  return { content: [{ type: "text", text }] };
}

export function createJsonResult(value: Record<string, unknown>): CallToolResult {
  return { ...createTextResult(JSON.stringify(value, null, 1)), structuredContent: value };
}
