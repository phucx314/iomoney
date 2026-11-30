import { useCallback, useLayoutEffect, useRef, useState } from "react";

type AnyFunction = (...args: any[]) => any;

/**
 * A function that keeps the same identity for the life of the component but always
 * calls the latest `fn`. For event handlers handed to memoized children: a new
 * arrow on every render would make every memoized row or screen render again.
 * Not for functions called during render.
 */
export function useStableCallback<T extends AnyFunction>(fn: T): T {
  const ref = useRef(fn);
  useLayoutEffect(() => {
    ref.current = fn;
  });
  return useCallback(((...args: unknown[]) => ref.current(...args)) as T, []);
}

/**
 * The same for a whole set of handlers at once: returns an object whose functions
 * never change identity and always call the latest version passed in. The set of
 * keys must stay the same between renders.
 */
export function useStableHandlers<T extends Record<string, AnyFunction>>(handlers: T): T {
  const ref = useRef(handlers);
  useLayoutEffect(() => {
    ref.current = handlers;
  });
  const [stable] = useState(() => {
    const out: Record<string, AnyFunction> = {};
    for (const key of Object.keys(handlers)) out[key] = (...args: unknown[]) => ref.current[key](...args);
    return out as T;
  });
  return stable;
}
