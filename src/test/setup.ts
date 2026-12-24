import '@testing-library/jest-dom/vitest';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

// Node 26 defines globalThis.localStorage as an experimental getter returning undefined
// when --localstorage-file is omitted, which shadows jsdom's Storage in Vitest.
const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
const currentStorage = descriptor && 'value' in descriptor ? descriptor.value : undefined;
if (!currentStorage || typeof (currentStorage as Storage).getItem !== 'function') {
  const fallback =
    typeof window !== 'undefined' && window.localStorage && typeof window.localStorage.getItem === 'function'
      ? window.localStorage
      : createMemoryStorage();
  Object.defineProperty(globalThis, 'localStorage', {
    value: fallback,
    writable: true,
    configurable: true,
  });
}
