export const LOCALHOST = "127.0.0.1";

const PORTS_PER_WORKER = 1000;

const workerId = Number(process.env["BUN_TEST_WORKER_ID"] ?? 0);

export function getRandomPort() {
  const firstPort = 10_000 + workerId * PORTS_PER_WORKER;
  return firstPort + Math.floor(Math.random() * PORTS_PER_WORKER);
}
