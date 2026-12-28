"use client";

import { useEffect, useState } from "react";

/**
 * Delays propagating rapid state updates until `delayMs` elapses without changes.
 */
export function useDebouncedValue<TValue>(value: TValue, delayMs = 300): TValue {
  const [debouncedValue, setDebouncedValue] = useState<TValue>(value);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedValue(value);
    }, delayMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [value, delayMs]);

  return debouncedValue;
}
