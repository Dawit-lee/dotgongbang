"use client";

import { useState } from "react";
import { PRESCRIBE_LIMITS, type PrescribeInput, type Prescription } from "@/agent/prescribe.ts";
import { toRGBA } from "@/pixel/grid.ts";

type State = { at: "idle" | "loading" } | { at: "done"; p: Prescription } | { at: "error"; message: string };

/** 교정한 그림을 512px 안으로 키운 PNG(base64). 서버 한도를 넘으면 배율을 줄이고, 1배도 넘거나 캔버스가 없으면(테스트) 빼고 격자 코드만 보낸다 */
async function pngBase64(sprite: Pick<PrescribeInput, "rows" | "palette">): Promise<string | undefined> {
  const w = sprite.rows[0].length, h = sprite.rows.length;
  for (let k = Math.max(1, Math.floor(512 / Math.max(w, h))); k >= 1; k = Math.floor(k / 2)) {
    const png = await scaledPng(sprite, k);
    if (!png) return undefined;
    if (png.length <= PRESCRIBE_LIMITS.imageChars) return png;
    if (k === 1) return undefined;
  }
}

async function scaledPng({ rows, palette }: Pick<PrescribeInput, "rows" | "palette">, k: number): Promise<string | undefined> {
  try {
    const w = rows[0].length, h = rows.length;
    const src = new OffscreenCanvas(w, h);
    src.getContext("2d")!.putImageData(new ImageData(toRGBA({ width: w, height: h, rows }, palette), w, h), 0, 0);
    const big = new OffscreenCanvas(w * k, h * k);
    const ctx = big.getContext("2d")!;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(src, 0, 0, w * k, h * k);
    const bytes = new Uint8Array(await (await big.convertToBlob({ type: "image/png" })).arrayBuffer());
    let s = "";
    for (const b of bytes) s += String.fromCharCode(b);
    return btoa(s);
  } catch {
    return undefined;
  }
}

/** 진단·검사 결과를 Claude에게 보내 다시 생성할 프롬프트와 손볼 곳을 받는다 */
export function PrescriptionPanel({ request }: { request: Omit<PrescribeInput, "image"> }) {
  const [state, setState] = useState<State>({ at: "idle" });

  async function ask() {
    setState({ at: "loading" });
    try {
      const image = await pngBase64(request);
      const res = await fetch("/api/prescribe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...request, image }) });
      const body = await res.json().catch(() => null);
      const why = Array.isArray(body?.errors) && body.errors.length ? ` (${body.errors.join(" / ")})` : "";
      setState(res.ok ? { at: "done", p: body } : { at: "error", message: (body?.error ?? `서버 오류 (${res.status})`) + why });
    } catch {
      setState({ at: "error", message: "연결이 끊겼습니다. 다시 시도해 주세요" });
    }
  }

  return (
    <section aria-label="AI 처방" className="flex flex-col gap-3 rounded-2xl border border-ink p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold">AI 처방: 어떻게 다시 만들면 될까?</h3>
          <p className="text-sm text-steel">Claude가 진단 결과를 보고, 이미지 AI에 다시 넣을 프롬프트와 손으로 고칠 곳을 알려 줍니다.</p>
          <p className="text-xs text-stone">누르면 교정한 그림(키운 PNG)과 진단 결과를 서버를 거쳐 Claude에게 보냅니다. 원본 이미지는 보내지 않습니다.</p>
        </div>
        <button
          type="button"
          onClick={ask}
          disabled={state.at === "loading"}
          className="rounded-full bg-ink px-5 py-2 text-sm font-semibold text-white hover:bg-charcoal disabled:bg-hairline disabled:text-stone"
        >
          {state.at === "loading" ? "처방 받는 중… (10~30초)" : "AI 처방 받기"}
        </button>
      </div>

      {state.at === "error" && (
        <p role="alert" className="rounded-2xl bg-red-50 p-3 text-sm text-red-700">
          {state.message}
        </p>
      )}

      {state.at === "done" && (
        <section aria-label="AI 처방 결과" className="flex flex-col gap-4 border-t border-hairline pt-4 text-sm">
          <p className="text-base font-semibold">{state.p.summary}</p>
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <h4 className="font-semibold">다시 생성할 프롬프트</h4>
              <button type="button" onClick={() => navigator.clipboard?.writeText(state.p.prompt)} className="rounded-full border border-hairline px-3 py-1 hover:border-ink">
                프롬프트 복사
              </button>
            </div>
            <pre aria-label="다시 생성할 프롬프트" className="whitespace-pre-wrap rounded-xl bg-ink p-4 font-mono text-xs leading-relaxed text-neutral-100">
              {state.p.prompt}
            </pre>
            <p className="text-steel">
              <span className="font-semibold text-charcoal">피할 것(네거티브): </span>
              {state.p.avoid}
            </p>
          </div>
          {state.p.fixes.length > 0 && (
            <div className="flex flex-col gap-2">
              <h4 className="font-semibold">지금 그림에서 손볼 곳</h4>
              <ul className="flex list-disc flex-col gap-1 pl-5 text-charcoal">
                {state.p.fixes.map((f, i) => (
                  <li key={i}>
                    {f.where} · {f.problem} → {f.how}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </section>
  );
}
