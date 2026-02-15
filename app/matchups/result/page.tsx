import Link from "next/link";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

type SP = { p1?: string; p2?: string; p3?: string; p4?: string };

type RpcRow = {
  game_id: string;
  played_at: string;
  location: string | null;
  memo: string | null;
  player_id: string;
  rank: number | string;
  raw_score: number | string;
};

type HistRow = {
  player_id: string;
  r1: number;
  r2: number;
  r3: number;
  r4: number;
  games: number;
};

type CompatRow = {
  player_id: string;
  avg_rank_in_matchup: number | string;
  avg_rank_overall: number | string;
  diff: number | string;
};

type GamePack = {
  game: {
    id: string;
    played_at: string;
    location: string | null;
    memo: string | null;
  };
  rows: { player_id: string; rank: number; raw_score: number }[];
  totalScore: number;
};

export default async function MatchupsResultPage({
  searchParams,
}: {
  searchParams: Promise<SP>;
}) {
  const sp = await searchParams;
  const ids = [sp.p1, sp.p2, sp.p3, sp.p4].filter(Boolean) as string[];

  if (ids.length !== 4) {
    return (
      <div style={{ display: "grid", gap: 12 }}>
        <h1 style={{ margin: 0 }}>同卓履歴</h1>
        <div className="muted">4人全員を選択してください。</div>
        <Link
          href="/matchups"
          className="button"
          style={{ textDecoration: "none", width: "fit-content" }}
        >
          戻る
        </Link>
      </div>
    );
  }

  if (new Set(ids).size !== 4) {
    return (
      <div style={{ display: "grid", gap: 12 }}>
        <h1 style={{ margin: 0 }}>同卓履歴</h1>
        <div className="muted">
          同じメンバーが重複しています。別の4人を選んでください。
        </div>
        <Link
          href="/matchups"
          className="button"
          style={{ textDecoration: "none", width: "fit-content" }}
        >
          戻る
        </Link>
      </div>
    );
  }

  const sb = supabase();

  // 1) ニックネーム取得（表示用）
  const { data: players, error: pErr } = await sb
    .from("players")
    .select("id,nickname")
    .in("id", ids);

  if (pErr) return <pre>{pErr.message}</pre>;

  const nameById = new Map<string, string>();
  (players ?? []).forEach((p) => nameById.set(p.id, p.nickname));

  // 2) ✅ 同卓試合（4人分揃っているやつだけ）を RPC で取得
  //    ※ DB側 rpc_find_games_by_players は location/memo/raw_score を返す版を想定
  const { data: rows, error: rErr } = await sb.rpc(
    "rpc_find_games_by_players",
    {
      p1: ids[0],
      p2: ids[1],
      p3: ids[2],
      p4: ids[3],
    },
  );

  if (rErr) return <pre>{rErr.message}</pre>;

  const rpcRows = (rows ?? []) as RpcRow[];

  // 3) ✅ 順位分布（棒表示用）
  const { data: hist, error: hErr } = await sb.rpc(
    "rpc_matchups_rank_histogram",
    {
      p1: ids[0],
      p2: ids[1],
      p3: ids[2],
      p4: ids[3],
    },
  );
  if (hErr) return <pre>{hErr.message}</pre>;

  // ★重要：sum() は bigint になりがちなので Number() 化しておく
  const histRows: HistRow[] = ((hist ?? []) as any[]).map((h) => ({
    player_id: String(h.player_id),
    r1: Number(h.r1 ?? 0),
    r2: Number(h.r2 ?? 0),
    r3: Number(h.r3 ?? 0),
    r4: Number(h.r4 ?? 0),
    games: Number(h.games ?? 0),
  }));

  // 4) ✅ 相性（平均順位差）
  const { data: compat, error: cErr } = await sb.rpc(
    "rpc_matchups_compatibility",
    {
      p1: ids[0],
      p2: ids[1],
      p3: ids[2],
      p4: ids[3],
    },
  );
  if (cErr) return <pre>{cErr.message}</pre>;

  const compatRows = ((compat ?? []) as any[]).map((r) => ({
    player_id: String(r.player_id),
    avg_rank_in_matchup: Number(r.avg_rank_in_matchup ?? 0),
    avg_rank_overall: Number(r.avg_rank_overall ?? 0),
    diff: Number(r.diff ?? 0),
  })) as {
    player_id: string;
    avg_rank_in_matchup: number;
    avg_rank_overall: number;
    diff: number;
  }[];

  // 5) ✅ game_id でまとめる（never回避のため型付きでpush）
  const byGame = new Map<string, GamePack>();

  for (const r of rpcRows) {
    const game_id = String(r.game_id);
    const played_at = String(r.played_at);
    const location = (r as any).location ?? null;
    const memo = (r as any).memo ?? null;

    const player_id = String(r.player_id);
    const rank = Number(r.rank);
    const raw_score = Number(r.raw_score);

    let cur = byGame.get(game_id);

    if (!cur) {
      cur = {
        game: { id: game_id, played_at, location, memo },
        rows: [],
        totalScore: 0,
      };
      byGame.set(game_id, cur);
    }

    cur.rows.push({ player_id, rank, raw_score });
    cur.totalScore += raw_score;
  }

  const gameCards = Array.from(byGame.values())
    .map((g) => ({
      game: g.game,
      rows: g.rows.sort((a, b) => a.rank - b.rank),
      totalScore: g.totalScore,
    }))
    .sort(
      (a, b) =>
        new Date(b.game.played_at).getTime() -
        new Date(a.game.played_at).getTime(),
    );

  // 6) 簡易集計（この4人の同卓試合に限る）
  const stats = new Map<
    string,
    { games: number; top: number; sumRank: number; sumScore: number }
  >();
  ids.forEach((id) =>
    stats.set(id, { games: 0, top: 0, sumRank: 0, sumScore: 0 }),
  );

  for (const c of gameCards) {
    for (const r of c.rows) {
      const s = stats.get(r.player_id)!;
      s.games += 1;
      s.sumRank += r.rank;
      s.sumScore += r.raw_score;
      if (r.rank === 1) s.top += 1;
      stats.set(r.player_id, s);
    }
  }

  const maxHist = Math.max(
    1,
    ...histRows.flatMap((h) => [h.r1, h.r2, h.r3, h.r4]),
  );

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
        <h1 style={{ margin: 0 }}>同卓履歴</h1>
        <Link href="/matchups" className="muted">
          ← 4人選択へ
        </Link>
      </div>

      {/* 対象メンバー */}
      <div className="cardFlat" style={{ display: "grid", gap: 10 }}>
        <div className="muted" style={{ fontSize: 12, fontWeight: 900 }}>
          対象メンバー
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {ids.map((id) => (
            <span key={id} className="badge">
              {nameById.get(id) ?? id}
            </span>
          ))}
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <span className="badge">該当試合：{gameCards.length}件</span>
          <Link
            href="/games/new"
            className="buttonPrimary"
            style={{ textDecoration: "none" }}
          >
            このメンバーで新規入力へ
          </Link>
        </div>
      </div>

      {/* 簡易集計 */}
      <div className="cardFlat" style={{ display: "grid", gap: 10 }}>
        <div style={{ fontWeight: 900 }}>
          この4人だけの成績（同卓試合に限る）
        </div>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={th}>ニックネーム</th>
                <th style={th}>試合数</th>
                <th style={th}>トップ</th>
                <th style={th}>トップ率</th>
                <th style={th}>平均順位</th>
                <th style={th}>通算素点</th>
              </tr>
            </thead>
            <tbody>
              {ids.map((id) => {
                const s = stats.get(id)!;
                const topRate = s.games ? (s.top / s.games) * 100 : 0;
                const avgRank = s.games ? s.sumRank / s.games : 0;
                return (
                  <tr key={id}>
                    <td style={{ ...td, fontWeight: 900 }}>
                      <Link href={`/players/${id}`}>
                        {nameById.get(id) ?? id}
                      </Link>
                    </td>
                    <td style={td}>{s.games || "-"}</td>
                    <td style={td}>{s.games ? `${s.top}` : "-"}</td>
                    <td style={td}>
                      {s.games ? `${topRate.toFixed(1)}%` : "-"}
                    </td>
                    <td style={td}>{s.games ? avgRank.toFixed(2) : "-"}</td>
                    <td style={td}>
                      {s.games ? s.sumScore.toLocaleString() : "-"}
                    </td>
                  </tr>
                );
              })}
              {gameCards.length === 0 ? (
                <tr>
                  <td style={td} colSpan={6}>
                    <span className="muted">該当する試合がありません</span>
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>

      {/* ✅ 順位分布（横棒） */}
      <div className="cardFlat" style={{ display: "grid", gap: 10 }}>
        <div style={{ fontWeight: 900 }}>順位分布（この4人の同卓試合）</div>

        <div style={{ display: "grid", gap: 10 }}>
          {ids.map((id) => {
            const h = histRows.find(
              (x) => x.player_id.toLowerCase() === id.toLowerCase(),
            );
            if (!h) return null;

            return (
              <div key={id} style={{ display: "grid", gap: 6 }}>
                <div style={{ fontWeight: 900 }}>{nameById.get(id) ?? id}</div>
                <div style={{ display: "grid", gap: 6 }}>
                  <RankBar label="1位" value={h.r1} max={maxHist} />
                  <RankBar label="2位" value={h.r2} max={maxHist} />
                  <RankBar label="3位" value={h.r3} max={maxHist} />
                  <RankBar label="4位" value={h.r4} max={maxHist} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ✅ 相性 */}
      <div className="cardFlat" style={{ display: "grid", gap: 10 }}>
        <div style={{ fontWeight: 900 }}>
          相性（同卓時の平均順位 − 全体平均順位）
        </div>
        <div className="muted" style={{ fontSize: 12 }}>
          マイナスほど「この組み合わせだと順位が良い」
        </div>

        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={th}>ニックネーム</th>
                <th style={th}>同卓平均</th>
                <th style={th}>全体平均</th>
                <th style={th}>差</th>
              </tr>
            </thead>
            <tbody>
              {compatRows.map((r) => {
                const diff = r.diff;
                const cls =
                  diff < -0.05
                    ? "badgeGood"
                    : diff > 0.05
                      ? "badgeBad"
                      : "badgeNeutral";
                return (
                  <tr key={r.player_id}>
                    <td style={{ ...td, fontWeight: 900 }}>
                      {nameById.get(r.player_id) ?? r.player_id}
                    </td>
                    <td style={td}>{r.avg_rank_in_matchup.toFixed(2)}</td>
                    <td style={td}>{r.avg_rank_overall.toFixed(2)}</td>
                    <td style={td}>
                      <span
                        className={cls}
                        style={{
                          padding: "4px 8px",
                          borderRadius: 999,
                          fontWeight: 900,
                        }}
                      >
                        {diff >= 0 ? `+${diff.toFixed(2)}` : diff.toFixed(2)}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {compatRows.length === 0 ? (
                <tr>
                  <td style={td} colSpan={4}>
                    <span className="muted">データがありません</span>
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>

      {/* 試合一覧 */}
      <div style={{ display: "grid", gap: 10 }}>
        {gameCards.length === 0 ? null : (
          <div className="muted" style={{ fontSize: 12 }}>
            最新が上。各試合を押すと詳細へ。
          </div>
        )}

        {gameCards.map(({ game, rows, totalScore }) => (
          <Link
            key={game.id}
            href={`/games/${game.id}`}
            className="cardFlat"
            style={{ textDecoration: "none", display: "grid", gap: 10 }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 10,
                alignItems: "baseline",
              }}
            >
              <div
                style={{
                  fontWeight: 900,
                  display: "flex",
                  gap: 10,
                  alignItems: "baseline",
                  flexWrap: "wrap",
                }}
              >
                <span>{new Date(game.played_at).toLocaleString("ja-JP")}</span>
                {game.location ? (
                  <span className="muted">@{game.location}</span>
                ) : null}

                {/* ✅ 合計素点チェック */}
                {totalScore !== 0 ? (
                  <span
                    className="badgeBad"
                    style={{
                      padding: "4px 8px",
                      borderRadius: 999,
                      fontWeight: 900,
                    }}
                  >
                    ⚠ 合計素点 {totalScore.toLocaleString()}
                  </span>
                ) : (
                  <span
                    className="badgeNeutral"
                    style={{
                      padding: "4px 8px",
                      borderRadius: 999,
                      fontWeight: 900,
                    }}
                  >
                    合計素点 0
                  </span>
                )}
              </div>
              <div className="muted" style={{ fontWeight: 900 }}>
                ▶
              </div>
            </div>

            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    <th style={th}>順位</th>
                    <th style={th}>ニックネーム</th>
                    <th style={th}>素点</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.player_id}>
                      <td style={{ ...td, fontWeight: 900 }}>
                        <span style={rankPill(r.rank)}>
                          {r.rank}
                          {r.rank === 1 ? " 👑" : ""}
                        </span>
                      </td>
                      <td style={{ ...td, fontWeight: 900 }}>
                        {nameById.get(r.player_id) ?? r.player_id}
                      </td>
                      <td style={{ ...td, fontWeight: 900 }}>
                        {r.raw_score.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {game.memo ? <div className="muted">{game.memo}</div> : null}
          </Link>
        ))}
      </div>

      {/* ページ専用の簡易クラス */}
      <style>{`
        .badgeGood { background: rgba(16,185,129,.12); color: rgb(6,95,70); border: 1px solid rgba(16,185,129,.25); }
        .badgeBad { background: rgba(239,68,68,.10); color: rgb(153,27,27); border: 1px solid rgba(239,68,68,.25); }
        .badgeNeutral { background: rgba(107,114,128,.10); color: rgb(55,65,81); border: 1px solid rgba(107,114,128,.25); }
      `}</style>
    </div>
  );
}

function RankBar({
  label,
  value,
  max,
}: {
  label: string;
  value: number;
  max: number;
}) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "48px 1fr 36px",
        gap: 10,
        alignItems: "center",
      }}
    >
      <div className="muted" style={{ fontWeight: 900, fontSize: 12 }}>
        {label}
      </div>
      <div
        style={{
          height: 10,
          borderRadius: 999,
          border: "1px solid var(--border)",
          overflow: "hidden",
        }}
      >
        {/* var(--ink) が無い環境でも見えるよう #111 */}
        <div
          style={{
            width: `${pct}%`,
            height: "100%",
            background: "#111",
          }}
        />
      </div>
      <div style={{ fontWeight: 900, textAlign: "right" }}>{value}</div>
    </div>
  );
}

function rankPill(rank: number): React.CSSProperties {
  const base: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    padding: "4px 10px",
    borderRadius: 999,
    fontWeight: 900,
    border: "1px solid var(--border)",
  };
  if (rank === 1)
    return {
      ...base,
      background: "rgba(245,158,11,.12)",
      color: "rgb(120,53,15)",
    };
  if (rank === 2)
    return {
      ...base,
      background: "rgba(148,163,184,.18)",
      color: "rgb(30,41,59)",
    };
  if (rank === 3)
    return {
      ...base,
      background: "rgba(217,119,6,.10)",
      color: "rgb(124,45,18)",
    };
  return {
    ...base,
    background: "rgba(239,68,68,.08)",
    color: "rgb(153,27,27)",
  };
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
