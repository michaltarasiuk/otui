import { CliRenderEvents, type CliRenderer } from "@opentui/core";
import { useRenderer } from "@opentui/react";
import { useSyncExternalStore } from "react";

import { isDefined } from "#utils/isDefined.ts";

interface EditingStore {
  subscribe: (callback: () => void) => () => void;
  getSnapshot: () => boolean;
}

const editingStores = new WeakMap<CliRenderer, EditingStore>();

function createEditingStore(renderer: CliRenderer): EditingStore {
  const callbacks = new Set<() => void>();

  function notify() {
    for (const callback of callbacks) {
      callback();
    }
  }

  return {
    subscribe(callback) {
      if (callbacks.size === 0) {
        renderer.on(CliRenderEvents.FOCUSED_EDITOR, notify);
      }
      callbacks.add(callback);
      return () => {
        callbacks.delete(callback);
        if (callbacks.size === 0) {
          renderer.off(CliRenderEvents.FOCUSED_EDITOR, notify);
        }
      };
    },
    getSnapshot() {
      return isDefined(renderer.currentFocusedEditor);
    },
  };
}

function editingStore(renderer: CliRenderer) {
  const existing = editingStores.get(renderer);
  if (isDefined(existing)) {
    return existing;
  }
  const store = createEditingStore(renderer);
  editingStores.set(renderer, store);
  return store;
}

export function useIsEditing() {
  const renderer = useRenderer();
  const store = editingStore(renderer);

  return useSyncExternalStore(store.subscribe, () => store.getSnapshot());
}
