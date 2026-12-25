import { describe, expect, it, vi } from "vitest";
import type { SheetResult } from "../sheet";
import { createSheetCache } from "./cache";

const MINUTE = 60 * 1000;
const okResult = (title: string): SheetResult => ({
  ok: true,
  genres: [{ name: "other", order: 1, colour: "#999999" }],
  articles: [
    {
      url: "https://a.example/",
      genre: "other",
      tags: "",
      status: "",
      added_at: "2026-12-25",
      title,
      site: "",
      author: "",
      description: "",
      image_url: "",
      note: "",
    },
  ],
});

function setup(load: () => Promise<SheetResult>) {
  let time = 0;
  const loader = vi.fn(load);
  const get = createSheetCache(loader, () => time);
  return { get, loader, advance: (ms: number) => (time += ms) };
}

describe("createSheetCache", () => {
  it("serves the in-memory copy while it is younger than 5 minutes", async () => {
    const { get, loader, advance } = setup(async () => okResult("A"));
    expect(await get()).toEqual(okResult("A"));
    advance(5 * MINUTE - 1);
    expect(await get()).toEqual(okResult("A"));
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it("re-pulls once the copy is 5 minutes old", async () => {
    const results = [okResult("A"), okResult("B")];
    const { get, loader, advance } = setup(async () => results.shift()!);
    await get();
    advance(5 * MINUTE);
    expect(await get()).toEqual(okResult("B"));
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it("re-pulls on refresh even when the copy is fresh", async () => {
    const results = [okResult("A"), okResult("B")];
    const { get, loader } = setup(async () => results.shift()!);
    await get();
    expect(await get(true)).toEqual(okResult("B"));
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it("caches a validation error like any other read", async () => {
    const invalid: SheetResult = { ok: false, error: { tab: "articles", row: 3, column: "url", message: "dup" } };
    const { get, loader } = setup(async () => invalid);
    await get();
    expect(await get()).toEqual(invalid);
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it("turns a thrown load into a message and retries on the next request", async () => {
    let fail = true;
    const { get, loader } = setup(async () => {
      if (fail) throw new Error("GOOGLE_APPLICATION_CREDENTIALS is not set");
      return okResult("A");
    });
    expect(await get()).toEqual({ ok: false, message: "GOOGLE_APPLICATION_CREDENTIALS is not set" });
    fail = false;
    expect(await get()).toEqual(okResult("A"));
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it("shares one load between concurrent requests", async () => {
    const { get, loader } = setup(async () => okResult("A"));
    const [first, second] = await Promise.all([get(), get()]);
    expect(first).toEqual(second);
    expect(loader).toHaveBeenCalledTimes(1);
  });
});
