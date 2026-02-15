import Link from "next/link";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

type RankRow = {
  player_id: string;
  nickname: string;
  games: number;
  top: number;
  avg_rank: number;
};

export default async function HomePage() {
  const sb = supabase();

  // 件数系（head + count）
  const [{ count: playersCount }, { count: gamesCount }] = await Promise.all([
    sb.from("players").select("*", { count: "exact", head: true }),
    sb.from("games").select("*", { count: "exact", head: true }),
  ]);

  // 直近試合（最新5件）
  const { data: recentGames } = await sb
    .from("games")
    .select("id,played_at,location,memo")
    .order("played_at", { ascending: false })
    .limit(5);

  // --- ランキング用に game_results を集計（アプリ側で） ---
  // MVP：全件ではなく直近500件まで（多くなったらView/SQL集計に移行）
  const { data: allResults } = await sb
    .from("game_results")
    .select("player_id,rank");

  const { data: players } = await sb
    .from("players")
    .select("id,nickname")
    .order("created_at", { ascending: true });

  const playerMap = new Map<string, string>();
  (players ?? []).forEach((p) => playerMap.set(p.id, p.nickname));

  const agg = new Map<
    string,
    { games: number; top: number; sumRank: number }
  >();
  (allResults ?? []).forEach((r: any) => {
    const pid = r.player_id as string;
    const rank = Number(r.rank);

    const cur = agg.get(pid) ?? { games: 0, top: 0, sumRank: 0 };
    cur.games += 1;
    cur.sumRank += rank;
    if (rank === 1) cur.top += 1;
    agg.set(pid, cur);
  });

  const rows: RankRow[] = Array.from(agg.entries())
    .map(([player_id, v]) => ({
      player_id,
      nickname: playerMap.get(player_id) ?? "unknown",
      games: v.games,
      top: v.top,
      avg_rank: v.games ? v.sumRank / v.games : 0,
    }))
    // players に存在しないIDを除外（念のため）
    .filter((r) => r.nickname !== "unknown")
    // 最低3試合以上などにしたければここで絞る
    .sort((a, b) => b.games - a.games);

  // Top率ランキング（試合数が少ないとブレるので、まずは5試合以上を優先）
  const topRateRank = [...rows]
    .sort((a, b) => {
      const ar = a.games ? a.top / a.games : 0;
      const br = b.games ? b.top / b.games : 0;
      // 1) Top率 desc 2) 試合数 desc
      if (br !== ar) return br - ar;
      return b.games - a.games;
    })
    .slice(0, 5);

  // 平均順位ランキング（低いほど良い）
  const avgRankRank = [...rows]
    .sort((a, b) => {
      // 1) 平均順位 asc 2) 試合数 desc
      if (a.avg_rank !== b.avg_rank) return a.avg_rank - b.avg_rank;
      return b.games - a.games;
    })
    .slice(0, 5);

  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div className="card" style={{ display: "grid", gap: 10 }}>
        <h1 style={{ margin: 0, fontSize: 24, letterSpacing: "0.01em" }}>
          麻雀ログ
        </h1>
        <div className="muted" style={{ lineHeight: 1.7 }}>
          4人対戦の素点と順位を記録して、メンバーごとの状況（通算・直近）を確認できます。
          <br />
          ※ウマ・オカ等の換算は後から拡張できます。
        </div>

        <div
          style={{
            display: "flex",
            gap: 10,
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          <Link
            href="/games/new"
            className="buttonPrimary"
            style={{ textDecoration: "none" }}
          >
            試合を入力する
          </Link>
          <Link
            href="/players"
            className="button"
            style={{ textDecoration: "none" }}
          >
            メンバーを見る
          </Link>
          <Link
            href="/games"
            className="button"
            style={{ textDecoration: "none" }}
          >
            試合履歴を見る
          </Link>
        </div>
      </div>

      {/* 主要KPI */}
      <div
        style={{
          display: "grid",
          gap: 10,
          gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
        }}
      >
        <div className="cardFlat" style={{ display: "grid", gap: 6 }}>
          <div className="muted" style={{ fontSize: 12, fontWeight: 900 }}>
            メンバー
          </div>
          <div style={{ fontSize: 28, fontWeight: 900 }}>
            {typeof playersCount === "number" ? playersCount : "-"}
          </div>
          <div className="muted" style={{ fontSize: 12 }}>
            登録済み人数
          </div>
        </div>

        <div className="cardFlat" style={{ display: "grid", gap: 6 }}>
          <div className="muted" style={{ fontSize: 12, fontWeight: 900 }}>
            試合
          </div>
          <div style={{ fontSize: 28, fontWeight: 900 }}>
            {typeof gamesCount === "number" ? gamesCount : "-"}
          </div>
          <div className="muted" style={{ fontSize: 12 }}>
            記録済み試合数
          </div>
        </div>
      </div>

      {/* ランキング */}
      <div
        style={{
          display: "grid",
          gap: 10,
          gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
        }}
      >
        <RankCard
          title="トップ率ランキング"
          subtitle="Top率が高い順（同率は試合数が多い方）"
          rows={topRateRank.map((r) => ({
            id: r.player_id,
            name: r.nickname,
            meta: `${Math.round((r.top / r.games) * 100)}%（${r.top}/${r.games}）`,
          }))}
        />

        <RankCard
          title="平均順位ランキング"
          subtitle="平均順位が低い順（同率は試合数が多い方）"
          rows={avgRankRank.map((r) => ({
            id: r.player_id,
            name: r.nickname,
            meta: `${r.avg_rank.toFixed(2)} 位（${r.games}戦）`,
          }))}
        />
      </div>

      {/* 直近の試合 */}
      <div className="cardFlat" style={{ display: "grid", gap: 10 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 10,
            alignItems: "baseline",
          }}
        >
          <h2 style={{ margin: 0, fontSize: 18 }}>直近の試合</h2>
          <Link href="/games" className="muted">
            すべて見る →
          </Link>
        </div>

        <div style={{ display: "grid", gap: 8 }}>
          {!recentGames || recentGames.length === 0 ? (
            <div className="muted">
              まだ試合がありません。まずは{" "}
              <Link href="/games/new">試合入力</Link> から始めましょう。
            </div>
          ) : (
            recentGames.map((g) => (
              <Link
                key={g.id}
                href={`/games/${g.id}`}
                className="cardFlat"
                style={{
                  textDecoration: "none",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  padding: 12,
                }}
              >
                <div style={{ display: "grid", gap: 4 }}>
                  <div style={{ fontWeight: 900 }}>
                    {new Date(g.played_at).toLocaleString("ja-JP")}
                    {g.location ? (
                      <span className="muted"> @{g.location}</span>
                    ) : null}
                  </div>
                  {g.memo ? <div className="muted">{g.memo}</div> : null}
                </div>
                <div className="muted" style={{ fontWeight: 900 }}>
                  ▶
                </div>
              </Link>
            ))
          )}
        </div>
      </div>

      <div className="muted" style={{ fontSize: 12, lineHeight: 1.7 }}>
        使い方：
        <br />① <b>メンバー</b> でニックネームを登録 → ② <b>試合入力</b>{" "}
        で4人を選んで素点を入力 → ③ <b>試合履歴</b> や <b>個人ページ</b>{" "}
        で状況確認
      </div>
    </div>
  );
}

function RankCard({
  title,
  subtitle,
  rows,
}: {
  title: string;
  subtitle: string;
  rows: { id: string; name: string; meta: string }[];
}) {
  return (
    <div className="cardFlat" style={{ display: "grid", gap: 10 }}>
      <div style={{ display: "grid", gap: 4 }}>
        <div style={{ fontWeight: 900 }}>{title}</div>
        <div className="muted" style={{ fontSize: 12 }}>
          {subtitle}
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="muted">まだデータがありません</div>
      ) : (
        <div style={{ display: "grid", gap: 8 }}>
          {rows.map((r, idx) => (
            <Link
              key={r.id}
              href={`/players/${r.id}`}
              className="cardFlat"
              style={{
                textDecoration: "none",
                padding: 10,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "baseline",
                gap: 12,
              }}
            >
              <div style={{ display: "flex", gap: 10, alignItems: "baseline" }}>
                <span className="badge">#{idx + 1}</span>
                <span style={{ fontWeight: 900 }}>{r.name}</span>
              </div>
              <span className="muted" style={{ fontWeight: 900 }}>
                {r.meta}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
