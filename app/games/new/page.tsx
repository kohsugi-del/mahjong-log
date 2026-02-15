import NewGameForm from "./NewGameForm";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export default async function NewGamePage() {
  const sb = supabase();

  const { data: players, error } = await sb
    .from("players")
    .select("id,nickname,name")
    .order("created_at", { ascending: true });

  if (error) return <pre>{error.message}</pre>;

  if (!players || players.length < 4) {
    return (
      <div style={{ lineHeight: 1.7 }}>
        <h1 style={{ margin: "0 0 8px" }}>試合入力</h1>
        <p className="muted">先にメンバーを4人以上登録してください。</p>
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
        <h1 style={{ margin: 0 }}>試合入力</h1>
        <span className="badge">メンバー {players.length}人</span>
      </div>

      <NewGameForm players={players} />
    </div>
  );
}
