import Link from "next/link";
import { Suspense } from "react";
import { SharedView } from "@/components/SharedView";
import caveRunner from "@/game/fixtures/cave-runner.json" with { type: "json" };
import { validateSpec } from "@/game/spec.ts";

const example = (() => {
  const r = validateSpec(caveRunner);
  if (!r.ok) throw new Error(`예시 스펙 오류: ${r.errors.join(", ")}`);
  return r.game;
})();

export const metadata = { title: "공유 · 도트공방" };

export default function SharePage({ params }: PageProps<"/s/[id]">) {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-4 pb-24 sm:px-6">
      <header className="py-6">
        <Link href="/" className="text-lg font-bold">
          도트공방
        </Link>
      </header>
      {/* id는 요청 때만 알 수 있어 Suspense 안에서 읽는다 (Cache Components) */}
      <Suspense fallback={<p className="text-steel">불러오는 중…</p>}>
        <SharedView params={params} example={example} />
      </Suspense>
    </div>
  );
}
