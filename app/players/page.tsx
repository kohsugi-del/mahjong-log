"use client";

import Link from "next/link";
import { useActionState, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";

type Player = {
  id: string;
  nickname: string;
  name: string | null;
  created_at: string;
};

type State = {
  ok: boolean;
  message: string;
};

async function addPlayerAction(
  _prev: State,
  formData: FormData,
): Promise<State> {
  const sb = supabase();

  const nickname = String(formData.get("nickname") || "").trim();
  if (!nickname)
    return { ok: false, message: "ニックネームを入力してください" };

  // 重複チェック（nickname unique）
  const { data: existing, error: eErr } = await sb
    .from("players")
    .select("id")
    .eq("nickname", nickname)
    .maybeSingle();

  if (eErr) return { ok: false, message: eErr.message };

  if (existing) {
    return {
      ok: false,
      message:
        "このニックネームは既に使われています。別のニックネームで登録してください。",
    };
  }

  const { error } = await sb.from("players").insert({
    nickname,
    name: null,
  });

  if (error) return { ok: false, message: error.message };

  return { ok: true, message: "登録しました！" };
}

export default function PlayersPage() {
  const [state, formAction] = useActionState<State, FormData>(addPlayerAction, {
    ok: false,
    message: "",
  });

  const [q, setQ] = useState("");
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);

  async function loadPlayers() {
    setLoading(true);
    const sb = supabase();
    const { data, error } = await sb
      .from("players")
      .select("id,nickname,name,created_at")
      .order("created_at", { ascending: true });

    if (!error && data) setPlayers(data as Player[]);
    setLoading(false);
  }

  useEffect(() => {
    loadPlayers();
  }, []);

  // 追加成功したら一覧を再取得
  useEffect(() => {
    if (state.ok) loadPlayers();
  }, [state.ok]);

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return players;
    return players.filter((p) => p.nickname.toLowerCase().includes(t));
  }, [players, q]);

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
        <h1 style={{ margin: 0 }}>メンバー</h1>
        <span className="badge">{players.length}人</span>
      </div>

      <div className="cardFlat" style={{ display: "grid", gap: 10 }}>
        <form
          action={formAction}
          style={{ display: "flex", gap: 8, flexWrap: "wrap" }}
        >
          <input
            name="nickname"
            className="input"
            placeholder="ニックネーム（例：kou）※重複不可"
            style={{ minWidth: 260 }}
          />
          <button className="buttonPrimary" type="submit">
            追加
          </button>
        </form>

        {state.message ? (
          <div
            style={{
              fontSize: 14,
              color: state.ok ? "var(--success)" : "var(--danger)",
            }}
          >
            {state.message}
          </div>
        ) : (
          <div className="muted" style={{ fontSize: 12 }}>
            ※ニックネームだけで運用できます（本名は後から追加でもOK）
          </div>
        )}
      </div>

      <div
        className="cardFlat"
        style={{
          display: "flex",
          gap: 8,
          flexWrap: "wrap",
          alignItems: "center",
        }}
      >
        <input
          className="input"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="検索（ニックネーム）"
          style={{ flex: 1, minWidth: 240 }}
        />
        <button className="button" type="button" onClick={() => setQ("")}>
          クリア
        </button>
      </div>

      <div style={{ display: "grid", gap: 10 }}>
        {loading ? (
          <div className="muted">読み込み中...</div>
        ) : filtered.length === 0 ? (
          <div className="muted">該当メンバーがいません</div>
        ) : (
          filtered.map((p) => (
            <Link
              key={p.id}
              href={`/players/${p.id}`}
              className="cardFlat"
              style={{
                textDecoration: "none",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
              }}
            >
              <div>
                <div style={{ fontWeight: 900, fontSize: 16 }}>
                  {p.nickname}
                </div>
                {p.name ? <div className="muted">{p.name}</div> : null}
              </div>
              <div className="muted" style={{ fontWeight: 900 }}>
                ▶
              </div>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
