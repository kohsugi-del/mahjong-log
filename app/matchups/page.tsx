import Link from "next/link";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export default async function MatchupsPage() {
  const sb = supabase();

  const { data: players, error } = await sb
    .from("players")
    .select("id,nickname")
    .order("created_at", { ascending: true });

  if (error) return <pre>{error.message}</pre>;

  if (!players || players.length < 4) {
    return (
      <div style={{ display: "grid", gap: 12 }}>
        <h1 style={{ margin: 0 }}>同卓履歴</h1>
        <div className="muted">先にメンバーを4人以上登録してください。</div>
        <Link
          href="/players"
          className="button"
          style={{ textDecoration: "none", width: "fit-content" }}
        >
          メンバー登録へ
        </Link>
      </div>
    );
  }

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
        <h1 style={{ margin: 0 }}>同卓履歴（4人検索）</h1>
        <span className="badge">メンバー {players.length}人</span>
      </div>

      <div className="cardFlat" style={{ display: "grid", gap: 10 }}>
        <div className="muted" style={{ fontSize: 12, lineHeight: 1.7 }}>
          4人を選ぶと、その4人で打った過去試合だけを一覧表示します。
          <br />
          ※順番は関係ありません（同じ4人なら一致扱い）
        </div>

        <form
          action="/matchups/result"
          method="GET"
          style={{ display: "grid", gap: 10 }}
        >
          <SelectRow label="プレイヤー1" name="p1" players={players} />
          <SelectRow label="プレイヤー2" name="p2" players={players} />
          <SelectRow label="プレイヤー3" name="p3" players={players} />
          <SelectRow label="プレイヤー4" name="p4" players={players} />

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button className="buttonPrimary" type="submit">
              この4人の履歴を見る
            </button>
            <Link
              href="/games"
              className="button"
              style={{ textDecoration: "none" }}
            >
              試合履歴へ
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}

function SelectRow({
  label,
  name,
  players,
}: {
  label: string;
  name: string;
  players: { id: string; nickname: string }[];
}) {
  return (
    <label style={{ display: "grid", gap: 6 }}>
      <span className="muted" style={{ fontSize: 12, fontWeight: 900 }}>
        {label}
      </span>
      <select name={name} className="select" defaultValue="">
        <option value="" disabled>
          メンバーを選択
        </option>
        {players.map((p) => (
          <option key={p.id} value={p.id}>
            {p.nickname}
          </option>
        ))}
      </select>
    </label>
  );
}
