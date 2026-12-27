export const LOCALHOST = "127.0.0.1";

// Below the ports the system hands out, with a range for each test process, so no two tests get the same port.
const FIRST_PORT = 10_000;
const PORTS_PER_WORKER = 500;

const workerId = Number(process.env["BUN_TEST_WORKER_ID"] ?? 0);
let nextPort = FIRST_PORT + workerId * PORTS_PER_WORKER;

function isFree(port: number) {
  try {
    using _listener = Bun.listen({ hostname: LOCALHOST, port, socket: { data() {} } });
    return true;
  } catch {
    return false;
  }
}

export function getFreePort() {
  while (!isFree(nextPort)) {
    nextPort++;
  }
  return nextPort++;
}

export function getFreePortPair() {
  return [getFreePort(), getFreePort()] as const;
}
