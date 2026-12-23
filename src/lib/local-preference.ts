"use client";

import { useSyncExternalStore } from "react";

const EVENT = "local-preference";

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function read(key: string): string {
  try {
    return window.localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

/** A string kept in this browser and shared by every component that reads it. */
export function useLocalPreference(key: string) {
  const value = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => "",
  );

  function setValue(next: string) {
    try {
      window.localStorage.setItem(key, next);
    } catch {}
    window.dispatchEvent(new Event(EVENT));
  }

  return [value, setValue] as const;
}
