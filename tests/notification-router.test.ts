import { describe, expect, test } from "bun:test";
import { createNotificationRouter, type SessionStorage } from "../src/lib/notification-router";

function createFakeStorage(): SessionStorage & { data: Record<string, unknown> } {
  const data: Record<string, unknown> = {};
  return {
    data,
    async get(key: string) {
      return key in data ? { [key]: data[key] } : {};
    },
    async set(items: Record<string, unknown>) {
      Object.assign(data, items);
    },
  };
}

describe("notification router", () => {
  test("takeUrl returns undefined when nothing stored", async () => {
    const router = createNotificationRouter(createFakeStorage());
    expect(await router.takeUrl("missing")).toBeUndefined();
  });

  test("setUrl then takeUrl returns the stored URL", async () => {
    const router = createNotificationRouter(createFakeStorage());
    await router.setUrl("n1", "https://github.com/foo/bar/pull/42");
    expect(await router.takeUrl("n1")).toBe("https://github.com/foo/bar/pull/42");
  });

  test("takeUrl is single-use — consuming clears the entry", async () => {
    const router = createNotificationRouter(createFakeStorage());
    await router.setUrl("n1", "https://example.com/a");
    expect(await router.takeUrl("n1")).toBe("https://example.com/a");
    expect(await router.takeUrl("n1")).toBeUndefined();
  });

  test("multiple notifications coexist independently", async () => {
    const router = createNotificationRouter(createFakeStorage());
    await router.setUrl("n1", "https://example.com/a");
    await router.setUrl("n2", "https://example.com/b");
    expect(await router.takeUrl("n2")).toBe("https://example.com/b");
    expect(await router.takeUrl("n1")).toBe("https://example.com/a");
  });

  test("setUrl overwrites an existing entry for the same id", async () => {
    const router = createNotificationRouter(createFakeStorage());
    await router.setUrl("n1", "https://example.com/old");
    await router.setUrl("n1", "https://example.com/new");
    expect(await router.takeUrl("n1")).toBe("https://example.com/new");
  });

  test("state survives a 'service worker restart' (new router on same storage)", async () => {
    const storage = createFakeStorage();
    const first = createNotificationRouter(storage);
    await first.setUrl("n1", "https://example.com/persisted");

    // Simulate the SW being suspended and a new router being constructed
    // on the next wake — the only persistence is chrome.storage.session.
    const second = createNotificationRouter(storage);
    expect(await second.takeUrl("n1")).toBe("https://example.com/persisted");
  });

  test("tolerates corrupt stored value", async () => {
    const storage = createFakeStorage();
    storage.data.notificationUrls = "not-an-object";
    const router = createNotificationRouter(storage);
    expect(await router.takeUrl("n1")).toBeUndefined();
    await router.setUrl("n1", "https://example.com/recover");
    expect(await router.takeUrl("n1")).toBe("https://example.com/recover");
  });
});
