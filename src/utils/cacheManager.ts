export const SIMAD_CACHE_EPOCH = 'v2_clean_20261210';
export const SIMAD_CACHE_EPOCH_KEY = 'simad_cache_epoch';

export const SIMAD_STATE_STORAGE_KEY = 'simad_desaonline_state_v2';
export const PORTAL_ORDERS_STORAGE_KEY = 'simad_portal_orders_v2';
export const BUYER_CARTS_STORAGE_KEY = 'simad_buyer_carts_v2';
export const DEMO_AUTH_STORAGE_KEY = 'simad_demo_auth_state_v2';

const LEGACY_KEYS = [
  'simad_desaonline_state_v1',
  'simad_portal_orders_v1',
  'simad_buyer_carts_v1',
  'simad_demo_auth_state_v1',
];

function clearPrefixedStorage(storage: Storage, prefix: string): void {
  try {
    const keys: string[] = [];
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (key && key.startsWith(prefix)) {
        keys.push(key);
      }
    }
    keys.forEach((k) => storage.removeItem(k));
  } catch {
    // ignore storage access issues
  }
}

export function purgeAllBrowserCaches(): void {
  try {
    LEGACY_KEYS.forEach((k) => localStorage.removeItem(k));
    clearPrefixedStorage(localStorage, 'simad_');
    clearPrefixedStorage(sessionStorage, 'simad_');
    localStorage.setItem(SIMAD_CACHE_EPOCH_KEY, SIMAD_CACHE_EPOCH);
  } catch {
    // ignore storage errors
  }

  try {
    if (typeof window !== 'undefined' && 'caches' in window && window.caches) {
      void window.caches
        .keys()
        .then((names) => Promise.all(names.map((name) => window.caches.delete(name))))
        .catch(() => undefined);
    }
  } catch {
    // ignore CacheStorage errors
  }
}

export function runOneTimeCachePurgeIfNeeded(): void {
  try {
    const currentEpoch = localStorage.getItem(SIMAD_CACHE_EPOCH_KEY);
    if (currentEpoch !== SIMAD_CACHE_EPOCH) {
      purgeAllBrowserCaches();
    }
  } catch {
    // ignore storage errors
  }
}
