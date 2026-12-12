import { CliRenderEvents, type CliRenderer } from "@opentui/core";
import { useRenderer } from "@opentui/react";
import { useSyncExternalStore } from "react";

import { isDefined } from "#utils/isDefined.ts";

interface EditingStore {
  subscribe: (callback: () => void) => () => void;
  getSnapshot: () => boolean;
}

const stores = new WeakMap<CliRenderer, EditingStore>();

function createEditingStore(renderer: CliRenderer): EditingStore {
  return {
    subscribe(callback) {
      renderer.on(CliRenderEvents.FOCUSED_EDITOR, callback);
      return () => {
        renderer.off(CliRenderEvents.FOCUSED_EDITOR, callback);
      };
    },
    getSnapshot() {
      return isDefined(renderer.currentFocusedEditor);
    },
  };
}

function editingStore(renderer: CliRenderer) {
  const existing = stores.get(renderer);
  if (isDefined(existing)) {
    return existing;
  }
  const store = createEditingStore(renderer);
  stores.set(renderer, store);
  return store;
}

export function useEditing() {
  const renderer = useRenderer();
  const store = editingStore(renderer);

  return useSyncExternalStore(store.subscribe, () => store.getSnapshot());
}
