// 컴포넌트 테스트(jsdom) 공통 준비. 각 *.test.tsx 맨 위에서 import한다
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** 줄마다 따로 도착하는 스트림 응답 (청크 경계가 줄 중간에 걸리는 경우도 만든다) */
export function streamResponse(chunks: string[], status = 200) {
  const body = new ReadableStream<Uint8Array>({
    start(c) {
      for (const ch of chunks) c.enqueue(new TextEncoder().encode(ch));
      c.close();
    },
  });
  return new Response(body, { status, headers: { "content-type": "application/x-ndjson" } });
}

export const json = (body: unknown, status = 200) => Response.json(body, { status });
