import React, { useEffect, useRef, useState } from "react";

/**
 * Rewrite the URL search params: delete the key, then let the caller
 * populate it with fresh values.
 */
function syncSearchParams(key: string, append: (params: URLSearchParams) => void): void {
  const url = new URL(window.location.href);
  url.searchParams.delete(key);
  append(url.searchParams);
  window.history.replaceState(null, "", url);
}

/**
 * Helper to assign and retrieve URL search parameter values.
 */
function useSearchParameter<T extends string>(
  key: string,
  fallbackValue?: T,
): [T | undefined, React.Dispatch<React.SetStateAction<T | undefined>>] {
  const [value, setValue] = useState<T | undefined>(
    () => (new URL(window.location.href).searchParams.get(key) as T) ?? fallbackValue,
  );

  const previousValue = useRef<T | undefined>(undefined);

  useEffect(() => {
    if (previousValue.current !== value) {
      previousValue.current = value;
      syncSearchParams(key, (params) => {
        if (value !== undefined && value.length > 0) {
          params.set(key, value);
        }
      });
    }
  }, [key, value]);

  return [value, setValue];
}

/**
 * Helper to assign and retrieve repeated URL search parameter values.
 */
function useSearchParameterArray<T extends string>(
  key: string,
  fallbackValue?: T[],
): [T[], React.Dispatch<React.SetStateAction<T[]>>] {
  const [value, setValue] = useState<T[]>(() => {
    const currentValue = new URLSearchParams(window.location.search).getAll(key) as T[];
    return currentValue.length > 0 ? currentValue : (fallbackValue ?? []);
  });

  const previousValue = useRef<T[]>([]);

  useEffect(() => {
    if (new Set<T>(previousValue.current).symmetricDifference(new Set<T>(value)).size > 0) {
      previousValue.current = [...value];
      syncSearchParams(key, (params) => {
        for (const entry of value) {
          params.append(key, entry);
        }
      });
    }
  }, [key, value]);

  return [value, setValue];
}

export { useSearchParameter, useSearchParameterArray };
