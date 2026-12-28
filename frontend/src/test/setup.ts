import '@testing-library/jest-dom/vitest';

// jsdom does not implement btoa/atob in all versions; ensure Basic auth helper works.
if (typeof globalThis.btoa !== 'function') {
  globalThis.btoa = (value: string) => Buffer.from(value, 'binary').toString('base64');
}
