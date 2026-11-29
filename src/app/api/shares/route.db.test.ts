import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import caveRunner from "@/game/fixtures/cave-runner.json" with { type: "json" };
import type { Sql } from "@/db/client.ts";
import { TEST_DATABASE_URL, testDb } from "@/db/testDb.ts";
import { DEFAULT_PALETTE } from "@/pixel/palette.ts";
import { GET } from "./[id]/route.ts";
import { POST } from "./route.ts";

let sql: Sql | null = null;
vi.mock("@/db/client.ts", () => ({ db: () => sql }));

let ipSeq = 0;
const post = (body: unknown, ip = `10.0.0.${++ipSeq}`) =>
  POST(new Request("http://localhost/api/shares", { method: "POST", headers: { "x-real-ip": ip }, body: typeof body === "string" ? body : JSON.stringify(body) }));
const get = (id: string) => GET(new Request(`http://localhost/api/shares/${id}`), { params: Promise.resolve({ id }) });
const sprite = { kind: "sprite", name: "주인공", palette: DEFAULT_PALETTE, rows: ["KK", "K."] };

describe.skipIf(!TEST_DATABASE_URL)("공유 API ↔ Postgres", () => {
  let t: Awaited<ReturnType<typeof testDb>>;
  beforeAll(async () => {
    t = await testDb();
    sql = t.sql;
  });
  afterAll(() => t.drop());

  it("그림을 저장하면 201과 링크를 주고, 그 id로 같은 그림을 읽는다", async () => {
    const res = await post(sprite);
    expect(res.status).toBe(201);
    const { id, url } = await res.json();
    expect(url).toBe(`/s/${id}`);

    const back = await get(id);
    expect(back.status).toBe(200);
    expect(await back.json()).toMatchObject({ kind: "sprite", data: { name: "주인공", rows: ["KK", "K."] } });
  });

  it("게임도 저장하고 읽는다", async () => {
    const { id } = await (await post({ kind: "game", spec: caveRunner })).json();
    expect(await (await get(id)).json()).toMatchObject({ kind: "game", data: { spec: { title: caveRunner.title } } });
  });

  it("검증에 떨어지면 400과 이유, DB에는 아무것도 쓰지 않는다", async () => {
    const [{ before }] = await t.sql`SELECT count(*)::int AS before FROM shares`;
    const res = await post({ ...sprite, rows: ["KZ"] });
    expect(res.status).toBe(400);
    expect((await res.json()).errors.join(" ")).toContain("팔레트에 없는 글자 'Z'");
    const [{ after }] = await t.sql`SELECT count(*)::int AS after FROM shares`;
    expect(after).toBe(before);
  });

  it("JSON이 아닌 본문은 400", async () => {
    expect((await post("그림")).status).toBe(400);
  });

  // 한도는 바이트(UTF-8). 본문 전체가 정확히 한도면 받고(검증에서 400), 1바이트 넘으면 413
  const sized = (bytes: number, ch = "x") => {
    const base = JSON.stringify({ ...sprite, name: "" });
    const unit = new TextEncoder().encode(ch).length;
    return base.replace('"name":""', `"name":"${ch.repeat((bytes - new TextEncoder().encode(base).length) / unit)}"`);
  };
  it("본문 크기 경계: 200,000바이트는 받고 200,001바이트는 413 (#9)", async () => {
    expect((await post(sized(200_000))).status).toBe(400);
    expect((await post(sized(200_001))).status).toBe(413);
  });

  it("한글은 바이트로 센다: 글자 수는 한도 안이어도 바이트가 넘으면 413 (#9)", async () => {
    const body = sized(200_001 + 2, "가"); // 한 글자 3바이트
    expect(body.length).toBeLessThan(200_000);
    expect((await post(body)).status).toBe(413);
  });

  it("content-length가 한도를 넘으면 본문을 읽기 전에 413 (#9)", async () => {
    const res = await POST(new Request("http://localhost/api/shares", { method: "POST", headers: { "content-length": "999999999" }, body: "{}" }));
    expect(res.status).toBe(413);
  });

  it("같은 IP가 10분에 20번을 넘기면 429", async () => {
    const codes = [];
    for (let i = 0; i < 21; i++) codes.push((await post(sprite, "10.9.9.9")).status);
    expect(codes.slice(0, 20).every((c) => c === 201)).toBe(true);
    expect(codes[20]).toBe(429);
  });

  it("x-forwarded-for를 바꿔 보내도 같은 접속(x-real-ip)으로 센다 (#9)", async () => {
    const send = (i: number) =>
      POST(new Request("http://localhost/api/shares", { method: "POST", headers: { "x-real-ip": "10.7.7.7", "x-forwarded-for": `1.2.3.${i}` }, body: JSON.stringify(sprite) }));
    const codes = [];
    for (let i = 0; i < 21; i++) codes.push((await send(i)).status);
    expect(codes[20]).toBe(429);
  });

  it.each([
    ["형식이 틀린 id", "../../etc"],
    ["없는 id", "AAAAAAAAAA"],
  ])("%s는 404", async (_, id) => {
    const res = await get(id);
    expect(res.status).toBe(404);
    expect((await res.json()).error).toBeTruthy();
  });
});

describe("공유 API: 저장소가 없을 때", () => {
  it("DATABASE_URL이 없으면 503과 이유 (저장·조회 모두)", async () => {
    sql = null;
    const res = await post(sprite);
    expect(res.status).toBe(503);
    expect((await res.json()).error).toContain("DATABASE_URL");
    expect((await get("AAAAAAAAAA")).status).toBe(503);
  });
});
