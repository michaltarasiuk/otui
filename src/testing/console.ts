import { onTestFinished, spyOn } from "bun:test";

export function hideConsoleErrors() {
  const consoleError = spyOn(console, "error").mockImplementation(() => {});
  onTestFinished(() => consoleError.mockRestore());
  return consoleError;
}
