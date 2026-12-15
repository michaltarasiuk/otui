import type { CallToolResult } from "@modelcontextprotocol/server";

export const READ_ONLY = { readOnlyHint: true, openWorldHint: false };

export function toolResultText(text: string): CallToolResult {
  return { content: [{ type: "text", text }] };
}

export function toolResultJson(value: Record<string, unknown>): CallToolResult {
  return { ...toolResultText(JSON.stringify(value, null, 1)), structuredContent: value };
}
