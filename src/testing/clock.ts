import { jest, onTestFinished, setSystemTime } from "bun:test";

import { SECOND_MS } from "#utils/time.ts";

export const NOON_MS = Date.parse("2026-10-28T12:00:00.000Z");

export function at(ms: number) {
  return new Date(NOON_MS + ms);
}

export function atSecond(seconds: number) {
  return at(seconds * SECOND_MS);
}

export function fakeClock(start: Date) {
  setSystemTime(start);
  onTestFinished(() => setSystemTime());

  return {
    set(time: Date) {
      setSystemTime(time);
    },
  };
}

export function fakeTimers() {
  jest.useFakeTimers();
  onTestFinished(() => jest.useRealTimers());
}
