"use client";

import { useState } from "react";

type State = { at: "idle" | "saving" } | { at: "done"; url: string } | { at: "error"; message: string };

/** 누르면 /api/shares에 저장하고 공유 링크를 보여 준다. 내용이 바뀌면 부모가 key를 바꿔 새로 마운트한다 */
export function ShareButton({ payload, label = "공유 링크 만들기" }: { payload: unknown; label?: string }) {
  const [state, setState] = useState<State>({ at: "idle" });

  async function save() {
    setState({ at: "saving" });
    try {
      const res = await fetch("/api/shares", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      const body = await res.json().catch(() => null);
      if (res.ok) setState({ at: "done", url: new URL(body.url, location.origin).href });
      else setState({ at: "error", message: body?.error ?? `서버 오류 (${res.status})` });
    } catch {
      setState({ at: "error", message: "연결이 끊겼습니다. 다시 시도해 주세요" });
    }
  }

  if (state.at === "done")
    return (
      <p className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-steel">공유 링크</span>
        <a href={state.url} className="font-mono font-semibold underline" aria-label="공유 링크">
          {state.url}
        </a>
        <button type="button" onClick={() => navigator.clipboard?.writeText(state.url)} className="rounded-full border border-hairline px-3 py-1 hover:border-ink">
          복사
        </button>
      </p>
    );

  return (
    <div className="flex flex-col gap-2">
      <button type="button" onClick={save} disabled={state.at === "saving"} className="self-start rounded-full border border-ink px-4 py-2 text-sm font-semibold hover:bg-surface disabled:opacity-50">
        {state.at === "saving" ? "저장 중…" : label}
      </button>
      {state.at === "error" && (
        <p role="alert" className="rounded-2xl bg-red-50 p-3 text-sm text-red-700">
          {state.message}
        </p>
      )}
    </div>
  );
}
