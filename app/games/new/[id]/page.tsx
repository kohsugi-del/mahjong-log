import Link from "next/link";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

type Params = { id: string };

export default async function GameDetailPage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { id } = await params;
  const sb = supabase();

  const { data: game, error: gErr } = await sb
    .from("games")
    .select("id,played_at,location,memo")
    .eq("id", id)
    .single();

  if (gErr) return <pre>{gErr.message}</pre>;

  const { data: rows, error: rErr } = await sb
    .from("game_results")
    .select("player_id,raw_score,rank,seat, players:players(id,nickname,name)")
    .eq("game_id", id)
    .order("rank", { ascending: true });

  if (rErr) return <pre>{rErr.message}</pre>;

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
        <h1 style={{ margin: 0 }}>試合詳細</h1>
        <Link href="/games" className="muted">
          ← 履歴へ
        </Link>
      </div>

      <div className="cardFlat" style={{ display: "grid", gap: 6 }}>
        <div style={{ fontWeight: 900 }}>
          {new Date(game.played_at).toLocaleString("ja-JP")}
          {game.location ? (
            <span className="muted"> @{game.location}</span>
          ) : null}
        </div>
        {game.memo ? <div className="muted">{game.memo}</div> : null}
      </div>

      <div className="cardFlat" style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <th style={th}>順位</th>
              <th style={th}>ニックネーム</th>
              <th style={th}>素点</th>
              <th style={th}>個人</th>
            </tr>
          </thead>
          <tbody>
            {rows?.map((r: any) => (
              <tr key={r.player_id}>
                <td style={td}>{r.rank}</td>
                <td style={{ ...td, fontWeight: 900 }}>
                  {r.players?.nickname}
                </td>
                <td style={td}>{Number(r.raw_score).toLocaleString()}</td>
                <td style={td}>
                  <Link href={`/players/${r.players?.id}`}>見る</Link>
                </td>
              </tr>
            ))}

            {(!rows || rows.length === 0) && (
              <tr>
                <td style={td} colSpan={4}>
                  <span className="muted">結果がありません</span>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="muted" style={{ fontSize: 12 }}>
        ※素点のみ保存（ウマ・オカ等は後から拡張可能）
      </div>
    </div>
  );
}

const th: React.CSSProperties = {
  textAlign: "left",
  borderBottom: "1px solid var(--border)",
  padding: 10,
  whiteSpace: "nowrap",
  color: "var(--muted)",
  fontSize: 12,
  fontWeight: 900,
};

const td: React.CSSProperties = {
  borderBottom: "1px solid var(--border)",
  padding: 10,
  whiteSpace: "nowrap",
};
