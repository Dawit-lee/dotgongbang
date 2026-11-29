import { db } from "@/db/client.ts";
import { getShare, SHARE_ID } from "@/db/store.ts";
import { NO_DB } from "../../http.ts";

const NOT_FOUND = () => Response.json({ error: "없는 링크입니다" }, { status: 404 });

export async function GET(_req: Request, { params }: RouteContext<"/api/shares/[id]">) {
  const { id } = await params;
  if (!SHARE_ID.test(id)) return NOT_FOUND();
  const sql = db();
  if (!sql) return NO_DB();
  const share = await getShare(sql, id);
  return share ? Response.json(share) : NOT_FOUND();
}
