// Maps notification IDs → URLs so clicking a notification can open the
// associated page. Persists through chrome.storage.session so the mapping
// survives service-worker suspension.

export interface SessionStorage {
  get(key: string): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
}

const KEY = "notificationUrls";

export function createNotificationRouter(storage: SessionStorage) {
  async function readMap(): Promise<Record<string, string>> {
    const stored = await storage.get(KEY);
    const map = stored[KEY];
    return (map && typeof map === "object" ? (map as Record<string, string>) : {});
  }

  async function setUrl(notificationId: string, url: string): Promise<void> {
    const map = await readMap();
    map[notificationId] = url;
    await storage.set({ [KEY]: map });
  }

  async function takeUrl(notificationId: string): Promise<string | undefined> {
    const map = await readMap();
    const url = map[notificationId];
    if (url) {
      delete map[notificationId];
      await storage.set({ [KEY]: map });
    }
    return url;
  }

  return { setUrl, takeUrl };
}
