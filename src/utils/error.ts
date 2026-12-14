export class StartupError extends Error {
  override name = "StartupError";
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

export function assertNever(value: never): never {
  throw new Error(`Unexpected value: ${String(value)}`);
}
