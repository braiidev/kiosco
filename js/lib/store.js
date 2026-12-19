export function createStore(storage = globalThis.localStorage) {
  return {
    get(key, fallback = null) {
      try {
        const raw = storage?.getItem(key);
        return raw == null ? fallback : JSON.parse(raw);
      } catch {
        return fallback;
      }
    },
    set(key, value) {
      try {
        storage?.setItem(key, JSON.stringify(value));
        return true;
      } catch {
        return false;
      }
    },
    remove(key) {
      try {
        storage?.removeItem(key);
      } catch {
        /* storage no disponible: nada que hacer */
      }
    },
  };
}
