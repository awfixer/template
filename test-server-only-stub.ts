// Empty stand-in for the `server-only` marker in Bun tests. In the app build
// the Solid Vite plugin's boundary-modules resolves `server-only` and fails
// any client import of a server module; tests run on the server side, where
// the marker is a no-op. Keep this mapped in test-preload.ts.
export {};
