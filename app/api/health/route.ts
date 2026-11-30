import { getDatabase } from "@/lib/mongodb";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
 const headers = { "Cache-Control": "no-store" };
 try { const db = await getDatabase(); await db.command({ ping: 1 }); return Response.json({ status: "ok" }, { headers }); }
 catch { return Response.json({ status: "unavailable" }, { status: 503, headers }); }
}
