import Link from "next/link";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export default async function GamesPage() {
  const sb = supabase();

  const { data: games, error } = await sb
    .from("games")
    .select("id,played_at,location,memo,created_at")
    .order("played_at", { ascending: false })
    .limit(100);

  if (error) return <pre>{error.message}</pre>;

  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
          gap: 10,
        }}
      >
        <h1 style={{ margin: 0 }}>試合履歴</h1>
        <span className="badge">{games?.length ?? 0}件</span>
      </div>

      <div style={{ display: "grid", gap: 10 }}>
        {(!games || games.length === 0) && (
          <div className="muted">まだ試合がありません</div>
        )}

        {games?.map((g) => (
          <Link
            key={g.id}
            href={`/games/${g.id}`}
            className="cardFlat"
            style={{ textDecoration: "none", display: "grid", gap: 6 }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 10,
                alignItems: "baseline",
              }}
            >
              <div style={{ fontWeight: 900 }}>
                {new Date(g.played_at).toLocaleString("ja-JP")}
                {g.location ? (
                  <span className="muted"> @{g.location}</span>
                ) : null}
              </div>
              <div className="muted" style={{ fontWeight: 900 }}>
                ▶
              </div>
            </div>

            {g.memo ? <div className="muted">{g.memo}</div> : null}
          </Link>
        ))}
      </div>
    </div>
  );
}
