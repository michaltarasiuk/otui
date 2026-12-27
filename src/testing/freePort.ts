import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const LOCALHOST = "127.0.0.1";

// Linux keeps a closed port busy for a while, so a test run never uses a port twice.
// Each test process has its own ports, below the ones the system hands out. The next one
// is kept in a file, because Bun loads this module again for every test file.
const FIRST_PORT = 10_000;
const PORTS_PER_WORKER = 1000;

const workerId = Number(process.env["BUN_TEST_WORKER_ID"] ?? 0);
const nextPortPath = join(tmpdir(), `otui-test-port-${process.pid}-${workerId}`);

function readNextPort() {
  return existsSync(nextPortPath)
    ? Number(readFileSync(nextPortPath, "utf8"))
    : FIRST_PORT + workerId * PORTS_PER_WORKER;
}

function isFree(port: number) {
  try {
    using _listener = Bun.listen({ hostname: LOCALHOST, port, socket: { data() {} } });
    return true;
  } catch {
    return false;
  }
}

export function getFreePort() {
  let port = readNextPort();
  while (!isFree(port)) {
    port++;
  }
  writeFileSync(nextPortPath, String(port + 1));
  return port;
}

export function getFreePortPair() {
  return [getFreePort(), getFreePort()] as const;
}
