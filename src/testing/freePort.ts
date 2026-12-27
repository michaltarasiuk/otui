export const LOCALHOST = "127.0.0.1";

function listen() {
  return Bun.listen({ hostname: LOCALHOST, port: 0, socket: { data() {} } });
}

export function getFreePort() {
  using listener = listen();
  return listener.port;
}

export function getFreePortPair() {
  using first = listen();
  using second = listen();
  return [first.port, second.port] as const;
}
