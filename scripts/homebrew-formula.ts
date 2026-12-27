import dedent from "dedent";

import { isDefined } from "#utils/isDefined.ts";

const REPOSITORY = "michaltarasiuk/otui";

const [version, checksumsPath] = process.argv.slice(2);
if (!isDefined(version) || !isDefined(checksumsPath)) {
  console.error("Usage: bun scripts/homebrew-formula.ts <version> <checksums.txt>");
  process.exit(1);
}

const checksums = new Map(
  (await Bun.file(checksumsPath).text())
    .trim()
    .split("\n")
    .map((line) => {
      const [sha256 = "", file = ""] = line.split(/\s+/);
      return [file, sha256];
    }),
);

function getArchiveName(platform: string, arch: string) {
  return `otui-${platform}-${arch}.tar.gz`;
}

function getUrl(platform: string, arch: string) {
  return `https://github.com/${REPOSITORY}/releases/download/v${version}/${getArchiveName(platform, arch)}`;
}

function getChecksum(platform: string, arch: string) {
  const checksum = checksums.get(getArchiveName(platform, arch));
  if (!isDefined(checksum)) {
    throw new Error(`${checksumsPath} has no checksum for ${getArchiveName(platform, arch)}`);
  }
  return checksum;
}

console.log(dedent`
  class Otui < Formula
    desc "Terminal app for viewing OpenTelemetry traces, metrics, and logs"
    homepage "https://github.com/${REPOSITORY}"
    version "${version}"
    license "MIT"

    on_macos do
      on_arm do
        url "${getUrl("darwin", "arm64")}"
        sha256 "${getChecksum("darwin", "arm64")}"
      end
      on_intel do
        url "${getUrl("darwin", "x64")}"
        sha256 "${getChecksum("darwin", "x64")}"
      end
    end

    on_linux do
      on_arm do
        url "${getUrl("linux", "arm64")}"
        sha256 "${getChecksum("linux", "arm64")}"
      end
      on_intel do
        url "${getUrl("linux", "x64")}"
        sha256 "${getChecksum("linux", "x64")}"
      end
    end

    def install
      bin.install "otui"
    end

    test do
      assert_predicate bin/"otui", :executable?
    end
  end
`);
