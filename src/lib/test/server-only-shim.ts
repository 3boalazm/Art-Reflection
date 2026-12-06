// Vitest resolve.alias target for the real `server-only` package (see both
// vitest configs). `server-only`'s real `index.js` throws unconditionally —
// it relies on Next's bundler resolving the package's `"react-server"`
// export condition to a no-op for genuine server compilations, and to the
// throwing `index.js` only for a client bundle. Vite's resolver doesn't set
// that condition, so under Vitest every import of the real package throws,
// server-side test code included. This shim stands in for it in tests only;
// the real package still enforces the client/server boundary when Next
// builds the app for real.
export {};
