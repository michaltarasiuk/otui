import bindingsPackage from "@duckdb/node-bindings/package.json" with { type: "json" };
import type { BunPlugin } from "bun";
import dedent from "dedent";
import { z } from "zod";

const Platform = z.enum(["darwin", "linux", "win32"], {
  error: "platform must be darwin, linux, or win32",
});
type Platform = z.infer<typeof Platform>;

const Arch = z.enum(["arm64", "x64"], { error: "arch must be arm64 or x64" });
type Arch = z.infer<typeof Arch>;

const [platformArg = process.platform, archArg = process.arch, outfileArg] = process.argv.slice(2);
const platform = Platform.parse(platformArg);
const arch = Arch.parse(archArg);
const outfile = outfileArg ?? `dist/otui-${platform}-${arch}`;

const DUCKDB_LIBRARIES: Record<Platform, string> = {
  darwin: "libduckdb.dylib",
  linux: "libduckdb.so",
  win32: "duckdb.dll",
};

const duckdbBindingsRe = /^@duckdb\/node-bindings$/;

function getBindingCode(platformArch: string, library: string) {
  const bindings = `@duckdb/node-bindings-${platformArch}`;
  return dedent`
    const { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } = require("node:fs");
    const { join } = require("node:path");
    const { homedir } = require("node:os");

    const embeddedBinding = require("${bindings}/duckdb.node");
    const embeddedLibrary = require("${bindings}/${library}");
    const cache = process.env.XDG_CACHE_HOME || join(homedir(), ".cache");
    const directory = join(cache, "otui", "duckdb-${bindingsPackage.version}");

    function extract(source, name) {
      const target = join(directory, name);
      if (!existsSync(target)) {
        const tempFile = target + "." + process.pid;
        writeFileSync(tempFile, readFileSync(source));
        renameSync(tempFile, target);
      }
      return target;
    }

    mkdirSync(directory, { recursive: true });
    extract(embeddedLibrary, "${library}");
    module.exports = require(extract(embeddedBinding, "duckdb.node"));
  `;
}

function createDuckdbPlugin(platform: Platform, arch: Arch): BunPlugin {
  const library = DUCKDB_LIBRARIES[platform];
  return {
    name: "duckdb-binding",
    setup(build) {
      build.onResolve({ filter: duckdbBindingsRe }, () => ({
        path: `${platform}-${arch}`,
        namespace: "duckdb-binding",
      }));
      build.onLoad({ filter: /.*/, namespace: "duckdb-binding" }, ({ path }) => ({
        contents: getBindingCode(path, library),
        loader: "js",
        resolveDir: process.cwd(),
      }));
    },
  };
}

const targetPlatform = platform === "win32" ? "windows" : platform;

const result = await Bun.build({
  entrypoints: ["src/main.ts"],
  compile: { target: `bun-${targetPlatform}-${arch}`, outfile },
  minify: true,
  loader: { ".node": "file", ".dylib": "file", ".so": "file", ".dll": "file" },
  plugins: [createDuckdbPlugin(platform, arch)],
  ...(platform === "linux"
    ? { define: { "process.env.OPENTUI_LIBC": JSON.stringify("glibc") } }
    : {}),
});

if (!result.success) {
  for (const log of result.logs) {
    console.error(log);
  }
  process.exit(1);
}
console.log(`Built ${outfile}`);
