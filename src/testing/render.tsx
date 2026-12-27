import { onTestFinished } from "bun:test";

import type { CliRenderer } from "@opentui/core";
import { createTestRenderer } from "@opentui/core/testing";
import {
  registerDeadBindingWarnings,
  registerUnresolvedCommandWarnings,
} from "@opentui/keymap/addons";
import { createDefaultOpenTuiKeymap } from "@opentui/keymap/opentui";
import { KeymapProvider } from "@opentui/keymap/react";
import { createRoot, flushSync } from "@opentui/react";
import { StrictMode } from "react";

import { RENDERER_CONFIG } from "#app/tui.tsx";
import { TerminalSizeProvider } from "#ui/AvailableSizeContext.tsx";
import { FocusProvider } from "#ui/keys/Focus.tsx";
import { isDefined } from "#utils/isDefined.ts";

import { Frame } from "./frame.ts";
import { type Key, pressKey } from "./key.ts";
import { StyledFrame } from "./styledFrame.ts";

const WAIT_TIMEOUT_MS = 3000;

interface Size {
  width: number;
  height: number;
}

interface SelectionOptions {
  line?: number;
}

export type TestScreen = Awaited<ReturnType<typeof mount>>["screen"];

export async function render(node: React.ReactNode, size: Size) {
  const { screen, unmount } = await mount(node, size);
  onTestFinished(unmount);
  return screen;
}

export async function mount(node: React.ReactNode, size: Size) {
  const setup = await createTestRenderer({ ...RENDERER_CONFIG, ...size, kittyKeyboard: true });
  const { keymap, problems } = createTestKeymap(setup.renderer);
  const root = createRoot(setup.renderer);
  root.render(
    <StrictMode>
      <KeymapProvider keymap={keymap}>
        <FocusProvider>
          <TerminalSizeProvider>{node}</TerminalSizeProvider>
        </FocusProvider>
      </KeymapProvider>
    </StrictMode>,
  );

  async function waitUntil<T>(
    capture: () => T | undefined | Promise<T | undefined>,
    isMatch: (captured: T) => boolean,
    expected: string,
  ) {
    const deadline = performance.now() + WAIT_TIMEOUT_MS;
    while (performance.now() < deadline) {
      await setup.renderOnce();
      const captured = await capture();
      if (isDefined(captured) && isMatch(captured)) {
        await nextTick();
        return captured;
      }
      await Bun.sleep(10);
    }
    throw new Error(
      `Waited ${WAIT_TIMEOUT_MS}ms for ${expected}. ` +
        `The last frame was:\n${setup.captureCharFrame()}`,
    );
  }

  function press(key: Key) {
    pressKey(setup.mockInput, key);
  }

  function type(text: string) {
    return setup.mockInput.typeText(text);
  }

  async function captureFrame() {
    await setup.renderOnce();
    await nextTick();
    return new Frame(setup.captureCharFrame());
  }

  async function captureStyles() {
    await setup.renderer.idle();
    return new StyledFrame(setup.captureSpans());
  }

  function waitFor(
    isMatch: (frame: Frame) => boolean,
    expected = `a frame matching ${getFunctionName(isMatch)}`,
  ) {
    return waitUntil(() => new Frame(setup.captureCharFrame()), isMatch, expected);
  }

  function waitForText(text: string) {
    return waitFor((frame) => frame.text.includes(text), `text ${JSON.stringify(text)}`);
  }

  async function getSelection() {
    return (await captureStyles()).selection;
  }

  async function waitForSelection(text: string, { line }: SelectionOptions = {}) {
    const selected = await waitUntil(
      getSelection,
      (selected) => selected.text.includes(text) && (!isDefined(line) || selected.line === line),
      isDefined(line)
        ? `a selected row containing "${text}" on line ${line}`
        : `a selected row containing "${text}"`,
    );
    return selected.text;
  }

  async function selectRow(text: string) {
    let selected = await waitUntil(getSelection, () => true, "a selected row");
    while (!selected.text.includes(text)) {
      const target = (await captureStyles()).getNearestLineIndex(text, selected.line);
      const direction = target < selected.line ? "up" : "down";
      const prevText = selected.text;
      press(direction);
      selected = await waitUntil(
        getSelection,
        (next) => next.text !== prevText,
        `the selection to move ${direction} from "${prevText}" toward "${text}"`,
      );
    }
    return selected.text;
  }

  async function unmount() {
    try {
      flushSync(() => root.unmount());
    } finally {
      await setup.dispose();
    }
    if (problems.length > 0) {
      throw new Error(`Keymap reported:\n${problems.join("\n")}`);
    }
  }

  const screen = {
    press,
    type,
    mockMouse: setup.mockMouse,
    resize: setup.resize,
    captureFrame,
    captureStyles,
    waitFor,
    waitForText,
    waitForSelection,
    selectRow,
  };
  return { screen, unmount };
}

function getFunctionName(isMatch: (frame: Frame) => boolean) {
  return isMatch.name === "" ? isMatch.toString() : isMatch.name;
}

function nextTick() {
  return new Promise((resolve) => setImmediate(resolve));
}

function createTestKeymap(renderer: CliRenderer) {
  const keymap = createDefaultOpenTuiKeymap(renderer);
  registerUnresolvedCommandWarnings(keymap);
  registerDeadBindingWarnings(keymap);

  const problems: string[] = [];
  keymap.on("warning", ({ message }) => problems.push(message));
  keymap.on("error", ({ message }) => problems.push(message));

  return { keymap, problems };
}
