import { expect, test } from "bun:test";

import { type Options, createProgram } from "./options.ts";

const DEFAULTS: Options = {
  host: "127.0.0.1",
  httpPort: 4318,
  grpcPort: 4317,
  retention: 60,
  memoryLimit: 1024,
  mcp: false,
  mcpPort: 4320,
  headless: false,
};

function parse(args: string[], env: Record<string, string> = {}) {
  const savedEnv = process.env;
  process.env = { ...savedEnv, ...env };
  try {
    return createProgram()
      .exitOverride()
      .configureOutput({ writeOut() {}, writeErr() {} })
      .parse(args, { from: "user" })
      .opts<Options>();
  } finally {
    process.env = savedEnv;
  }
}

test("uses the defaults without flags or environment", () => {
  expect(parse([])).toEqual(DEFAULTS);
});

test("reads each option from its flag", () => {
  const args = [
    "--host",
    "0.0.0.0",
    "--http-port",
    "9001",
    "--grpc-port",
    "9002",
    "--retention",
    "5",
    "--memory-limit=256",
    "--mcp",
    "--mcp-port",
    "9003",
    "--headless",
  ];

  expect(parse(args)).toEqual({
    host: "0.0.0.0",
    httpPort: 9001,
    grpcPort: 9002,
    retention: 5,
    memoryLimit: 256,
    mcp: true,
    mcpPort: 9003,
    headless: true,
  });
});

test("reads each option from the environment", () => {
  const env = {
    OTUI_HOST: "localhost",
    OTUI_HTTP_PORT: "9001",
    OTUI_GRPC_PORT: "9002",
    OTUI_RETENTION_MINUTES: "5",
    OTUI_MEMORY_LIMIT_MB: "256",
    OTUI_MCP: "true",
    OTUI_MCP_PORT: "9003",
    OTUI_HEADLESS: "1",
  };

  expect(parse([], env)).toEqual({
    host: "localhost",
    httpPort: 9001,
    grpcPort: 9002,
    retention: 5,
    memoryLimit: 256,
    mcp: true,
    mcpPort: 9003,
    headless: true,
  });
});

test("reads false from the environment", () => {
  expect(parse([], { OTUI_MCP: "false", OTUI_HEADLESS: "0" })).toEqual(DEFAULTS);
});

test("prefers flags over the environment", () => {
  expect(parse(["--http-port", "9000"], { OTUI_HTTP_PORT: "14318" })).toEqual({
    ...DEFAULTS,
    httpPort: 9000,
  });
});

test("rejects invalid values", () => {
  expect(() => parse(["--host", "not a host"])).toThrow("must be an IPv4 address or a hostname");
  expect(() => parse(["--http-port", "value-a"])).toThrow("must be a whole number from 1 to 65535");
  expect(() => parse([], { OTUI_GRPC_PORT: "70000" })).toThrow(
    "must be a whole number from 1 to 65535",
  );
  expect(() => parse(["--retention", "0"])).toThrow("must be a number above 0");
  expect(() => parse([], { OTUI_MCP: "value-a" })).toThrow("must be true or false");
});

test("rejects unknown options", () => {
  expect(() => parse(["--bogus"])).toThrow("unknown option '--bogus'");
});
