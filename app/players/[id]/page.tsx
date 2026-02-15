import Link from "next/link";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

type Params = { id: string };

export default async function PlayerDetailPage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { id } = await params;
  const sb = supabase();

  const { data: player, error: pErr } = await sb
    .from("players")
    .select("id,nickname,name,note")
    .eq("id", id)
    .single();

  if (pErr) return <pre>{pErr.message}</pre>;

  // 直近50件（ここから通算/直近10を作る）
  const { data: results, error: rErr } = await sb
    .from("game_results")
    .select(
      "raw_score,rank,game_id,created_at, games:games(played_at,location,memo)",
    )
    .eq("player_id", id)
    .order("created_at", { ascending: false })
    .limit(50);

  if (rErr) return <pre>{rErr.message}</pre>;

  const totalGames = results?.length ?? 0;
  const sumScore = (results ?? []).reduce(
    (a: number, r: any) => a + (r.raw_score ?? 0),
    0,
  );
  const avgRank =
    totalGames === 0
      ? 0
      : (results ?? []).reduce((a: number, r: any) => a + (r.rank ?? 0), 0) /
        totalGames;
  const topCount = (results ?? []).filter((r: any) => r.rank === 1).length;
  const topRate = totalGames === 0 ? 0 : (topCount / totalGames) * 100;

  const recent10 = (results ?? []).slice(0, 10);

  // 直近5の“調子”
  const recent5 = (results ?? []).slice(0, 5);
  const recent5Avg =
    recent5.length === 0
      ? 0
      : recent5.reduce((a: number, r: any) => a + (r.rank ?? 0), 0) /
        recent5.length;
  const recent5Top = recent5.filter((r: any) => r.rank === 1).length;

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
        <h1 style={{ margin: 0 }}>
          {player.nickname}
          {player.name ? (
            <span className="muted" style={{ fontSize: 14 }}>
              （{player.name}）
            </span>
          ) : null}
        </h1>
        <Link href="/players" className="muted">
          ← メンバーへ
        </Link>
      </div>

      <div className="cardFlat" style={{ display: "grid", gap: 10 }}>
        <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
          <Kpi label="試合数" value={totalGames ? `${totalGames}回` : "-"} />
          <Kpi
            label="トップ率"
            value={totalGames ? `${topRate.toFixed(1)}%` : "-"}
          />
          <Kpi label="平均順位" value={totalGames ? avgRank.toFixed(2) : "-"} />
          <Kpi
            label="通算素点"
            value={totalGames ? sumScore.toLocaleString() : "-"}
          />
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <span className="badge">
            直近5：平均 {recent5.length ? recent5Avg.toFixed(2) : "-"} 位
          </span>
          <span className="badge">直近5：トップ {recent5Top} 回</span>
        </div>

        {player.note ? <div className="muted">メモ：{player.note}</div> : null}
      </div>

      <div className="cardFlat" style={{ overflowX: "auto" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 10,
            alignItems: "baseline",
          }}
        >
          <h2 style={{ margin: "0 0 10px", fontSize: 18 }}>直近10試合</h2>
          <span className="muted" style={{ fontSize: 12 }}>
            （最新が上）
          </span>
        </div>

        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <th style={th}>日時</th>
              <th style={th}>素点</th>
              <th style={th}>順位</th>
              <th style={th}>場所</th>
              <th style={th}>試合</th>
            </tr>
          </thead>
          <tbody>
            {recent10.map((r: any) => (
              <tr key={r.game_id}>
                <td style={td}>
                  {r.games?.played_at
                    ? new Date(r.games.played_at).toLocaleString("ja-JP")
                    : "-"}
                </td>
                <td style={td}>{Number(r.raw_score).toLocaleString()}</td>
                <td style={{ ...td, fontWeight: 900 }}>{r.rank}</td>
                <td style={td}>{r.games?.location ?? "-"}</td>
                <td style={td}>
                  <Link href={`/games/${r.game_id}`}>詳細</Link>
                </td>
              </tr>
            ))}

            {recent10.length === 0 ? (
              <tr>
                <td style={td} colSpan={5}>
                  <span className="muted">まだ試合がありません</span>
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ minWidth: 160 }}>
      <div className="muted" style={{ fontSize: 12 }}>
        {label}
      </div>
      <div style={{ fontWeight: 900, fontSize: 18 }}>{value}</div>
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
