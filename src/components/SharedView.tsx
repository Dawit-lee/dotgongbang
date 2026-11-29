"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { validateSpec, type Game } from "@/game/spec.ts";
import { parseGrid } from "@/pixel/grid.ts";
import type { Palette } from "@/pixel/palette.ts";
import type { SpriteShare } from "@/share/validate.ts";
import { GamePlayer } from "./GamePlayer";
import { SpriteCanvas } from "./SpriteCanvas";

type Loaded = { at: "loading" } | { at: "missing"; message: string } | { at: "sprite"; data: SpriteShare } | { at: "game"; game: Game };

/** 공유 링크(/s/<id>)를 열면 API에서 읽어 그림 또는 게임을 보여 준다 */
export function SharedView({ params, example }: { params: Promise<{ id: string }>; example: Game }) {
  const { id } = use(params);
  const [state, setState] = useState<Loaded>({ at: "loading" });

  useEffect(() => {
    let live = true;
    fetch(`/api/shares/${encodeURIComponent(id)}`)
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        if (!live) return;
        if (!res.ok) return setState({ at: "missing", message: body?.error ?? `서버 오류 (${res.status})` });
        if (body.kind === "game") {
          const r = validateSpec(body.data.spec);
          return setState(r.ok ? { at: "game", game: r.game } : { at: "missing", message: "저장된 게임을 읽을 수 없습니다" });
        }
        setState({ at: "sprite", data: body.data });
      })
      .catch(() => live && setState({ at: "missing", message: "연결이 끊겼습니다. 새로고침해 주세요" }));
    return () => {
      live = false;
    };
  }, [id]);

  if (state.at === "loading") return <p className="text-steel">불러오는 중…</p>;
  if (state.at === "missing")
    return (
      <div role="alert" className="flex flex-col gap-3 rounded-2xl bg-surface p-6">
        <p className="font-semibold">{state.message}</p>
        <Link href="/" className="self-start rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white">
          도트공방으로 가기
        </Link>
      </div>
    );
  if (state.at === "game")
    return (
      <section aria-label="공유된 게임" className="flex flex-col gap-3">
        <h1 className="text-3xl font-bold tracking-tight">{state.game.spec.title}</h1>
        <GamePlayer game={state.game} />
      </section>
    );
  return <SpriteShareView data={state.data} example={example} />;
}

function SpriteShareView({ data, example }: { data: SpriteShare; example: Game }) {
  const parsed = parseGrid(data.rows.join("\n"), data.palette);
  if (!parsed.ok) return <p role="alert">저장된 그림을 읽을 수 없습니다</p>;
  const sprite = parsed.sprite;
  const hero = example.spec.player.sprite;
  const game: Game = { ...example, sprites: { ...example.sprites, [hero]: [sprite] } };
  const palettes: Record<string, Palette> = { [hero]: data.palette };
  return (
    <section aria-label="공유된 그림" className="flex flex-col gap-6">
      <h1 className="text-3xl font-bold tracking-tight">
        {data.name} · {sprite.width}×{sprite.height}
      </h1>
      <div className="flex aspect-square max-w-md items-center justify-center rounded-xl bg-surface p-3">
        <SpriteCanvas sprite={sprite} palette={data.palette} scale={Math.max(1, Math.floor(320 / Math.max(sprite.width, sprite.height)))} label="공유된 그림" />
      </div>
      <p className="text-sm text-steel">팔레트 {data.palette.length}색 · 예시 러너의 주인공 자리에 넣었습니다.</p>
      <GamePlayer game={game} palettes={palettes} />
    </section>
  );
}
