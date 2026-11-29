import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { allow, getShare, pruneRateHits, saveShare } from "./store.ts";
import { TEST_DATABASE_URL, testDb } from "./testDb.ts";

describe.skipIf(!TEST_DATABASE_URL)("저장소 (실제 Postgres)", () => {
  let t: Awaited<ReturnType<typeof testDb>>;
  beforeAll(async () => void (t = await testDb()));
  afterAll(() => t.drop());

  it("저장한 그림을 id로 그대로 돌려받는다", async () => {
    const data = { name: "주인공", palette: [{ key: "K", hex: "#1a1423", role: "외곽선" }], rows: ["K."] };
    const id = await saveShare(t.sql, "sprite", data);
    expect(id).toMatch(/^[A-Za-z0-9_-]{10}$/);
    const got = await getShare(t.sql, id);
    expect(got).toMatchObject({ kind: "sprite", data });
    expect(got!.createdAt).toBeInstanceOf(Date);
  });

  it("저장할 때마다 다른 id를 준다", async () => {
    const ids = await Promise.all(Array.from({ length: 20 }, () => saveShare(t.sql, "game", { spec: {} })));
    expect(new Set(ids).size).toBe(20);
  });

  it("없는 id는 null", async () => {
    expect(await getShare(t.sql, "AAAAAAAAAA")).toBeNull();
  });

  it("DB의 kind 제약: 모르는 종류는 저장되지 않는다", async () => {
    await expect(saveShare(t.sql, "video" as "game", {})).rejects.toThrow();
  });

  describe("요청 제한", () => {
    const now = new Date("2026-12-01T00:00:00Z");
    const min = 60_000;

    it("창 안에서 한도까지만 허용하고, 키마다 따로 센다", async () => {
      const results = [];
      for (let i = 0; i < 4; i++) results.push(await allow(t.sql, "ip:1", 3, 10 * min, now));
      expect(results).toEqual([true, true, true, false]);
      expect(await allow(t.sql, "ip:2", 3, 10 * min, now)).toBe(true);
    });

    it("창이 지나면 다시 허용한다 (경계: 정확히 창 길이만큼 지나면 옛 기록은 빠진다)", async () => {
      for (let i = 0; i < 3; i++) await allow(t.sql, "ip:3", 3, 10 * min, now);
      expect(await allow(t.sql, "ip:3", 3, 10 * min, new Date(now.getTime() + 10 * min - 1))).toBe(false);
      expect(await allow(t.sql, "ip:3", 3, 10 * min, new Date(now.getTime() + 10 * min))).toBe(true);
    });

    it("오래된 기록 정리: 기준 시각 이전 기록만 지운다 (#9)", async () => {
      await allow(t.sql, "old:1", 3, 10 * min, new Date(now.getTime() - 2 * 86_400_000));
      await allow(t.sql, "old:2", 3, 10 * min, now);
      await pruneRateHits(t.sql, new Date(now.getTime() - 86_400_000));
      const keys = (await t.sql<{ key: string }[]>`SELECT key FROM rate_hits WHERE key LIKE 'old:%'`).map((r) => r.key);
      expect(keys).toEqual(["old:2"]);
    });

    it("동시에 몰려도 한도를 넘지 않는다 (인스턴스 여럿이 같은 DB를 쓰는 상황)", async () => {
      const results = await Promise.all(Array.from({ length: 30 }, () => allow(t.sql, "ip:burst", 5, 10 * min, now)));
      expect(results.filter(Boolean)).toHaveLength(5);
    });
  });
});
