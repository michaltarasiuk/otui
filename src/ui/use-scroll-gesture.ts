import type { CliRenderer } from "@opentui/core";
import { useRenderer } from "@opentui/react";
import { useId } from "react";

import { isDefined } from "#utils/is-defined.ts";

export const GESTURE_PAUSE_MS = 150;

const gestures = new WeakMap<CliRenderer, { owner: string; lastScrollAt: number }>();

export function useScrollGesture() {
  const renderer = useRenderer();
  const owner = useId();

  return function claim() {
    const now = Date.now();
    const gesture = gestures.get(renderer);
    if (!isDefined(gesture) || now - gesture.lastScrollAt > GESTURE_PAUSE_MS) {
      gestures.set(renderer, { owner, lastScrollAt: now });
      return true;
    }
    gesture.lastScrollAt = now;
    return gesture.owner === owner;
  };
}
