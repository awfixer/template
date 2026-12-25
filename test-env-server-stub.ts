// Test stub for the plugin's `virtual:solid-env/server` module (resolved by
// test-preload.ts), honoring the same contract: runtime process.env reads
// through a live proxy — values read at ACCESS time, so tests can set
// process.env per test.
export const env: Record<string, string | undefined> = new Proxy(
  {},
  { get: (_, key) => (typeof key === 'string' ? process.env[key] : undefined) },
);
