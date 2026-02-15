"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createGameAction } from "@/app/actions/games";

type Player = { id: string; nickname: string; name?: string | null };

type State = { ok: boolean; message: string; gameId?: string };

export default function NewGameForm({ players }: { players: Player[] }) {
  const router = useRouter();
  const [state, formAction] = useActionState<State, FormData>(
    createGameAction,
    {
      ok: false,
      message: "",
    },
  );

  useEffect(() => {
    if (state.ok && state.gameId) router.push(`/games/${state.gameId}`);
  }, [state.ok, state.gameId, router]);

  return (
    <form action={formAction} style={{ display: "grid", gap: 12 }}>
      <div className="cardFlat" style={{ display: "grid", gap: 10 }}>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <label style={{ display: "grid", gap: 6 }}>
            <span className="muted" style={{ fontSize: 12 }}>
              日時（空なら今）
            </span>
            <input
              name="played_at"
              type="datetime-local"
              className="input"
              style={{ minWidth: 260 }}
            />
          </label>

          <label style={{ display: "grid", gap: 6 }}>
            <span className="muted" style={{ fontSize: 12 }}>
              場所（任意）
            </span>
            <input
              name="location"
              className="input"
              style={{ minWidth: 240 }}
            />
          </label>
        </div>

        <label style={{ display: "grid", gap: 6 }}>
          <span className="muted" style={{ fontSize: 12 }}>
            メモ（任意）
          </span>
          <input name="memo" className="input" />
        </label>
      </div>

      <div style={{ display: "grid", gap: 10 }}>
        {[0, 1, 2, 3].map((i) => (
          <Row key={i} idx={i} players={players} />
        ))}
      </div>

      <button className="buttonPrimary" type="submit">
        保存（素点から順位を自動計算）
      </button>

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
          ※同点は未対応（必要になったら対応します）
        </div>
      )}
    </form>
  );
}

function Row({ idx, players }: { idx: number; players: Player[] }) {
  return (
    <div
      className="cardFlat"
      style={{
        display: "flex",
        gap: 10,
        flexWrap: "wrap",
        alignItems: "center",
      }}
    >
      <div style={{ width: 84, fontWeight: 900 }}>Player {idx + 1}</div>

      <select
        name={`p${idx}`}
        className="select"
        defaultValue=""
        style={{ minWidth: 260 }}
      >
        <option value="" disabled>
          メンバーを選択
        </option>
        {players.map((p) => (
          <option key={p.id} value={p.id}>
            {p.nickname}
          </option>
        ))}
      </select>

      <input
        name={`s${idx}`}
        type="number"
        className="input"
        placeholder="素点（例：45000）"
        style={{ width: 220 }}
        required
      />
    </div>
  );
}
