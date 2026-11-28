// Metro (Expo) supports webpack-style require.context for build-time discovery.
interface MetroRequireContext {
  keys(): string[];
  (id: string): unknown;
}

interface NodeRequire {
  context(directory: string, recursive?: boolean, filter?: RegExp, mode?: "sync" | "eager" | "lazy" | "lazy-once"): MetroRequireContext;
}

declare var require: NodeRequire;
