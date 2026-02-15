"use server";

import { supabase } from "@/lib/supabase";

type State = {
  ok: boolean;
  message: string;
  gameId?: string;
};

type Entry = { player_id: string; raw_score: number };

function rankByScore(entries: Entry[]) {
  const sorted = [...entries].sort((a, b) => b.raw_score - a.raw_score);
  const ranks = new Map<string, number>();
  sorted.forEach((e, i) => ranks.set(e.player_id, i + 1));
  return ranks;
}

export async function createGameAction(
  _prev: State,
  formData: FormData,
): Promise<State> {
  const sb = supabase();

  const played_at = String(formData.get("played_at") || "");
  const location = String(formData.get("location") || "");
  const memo = String(formData.get("memo") || "");

  const entries: Entry[] = [0, 1, 2, 3].map((i) => ({
    player_id: String(formData.get(`p${i}`) || ""),
    raw_score: Number(formData.get(`s${i}`) || NaN),
  }));

  if (entries.some((e) => !e.player_id)) {
    return { ok: false, message: "4人全員を選択してください" };
  }

  const ids = entries.map((e) => e.player_id);
  if (new Set(ids).size !== 4) {
    return {
      ok: false,
      message: "同じメンバーが重複しています。別の4人を選んでください",
    };
  }

  if (entries.some((e) => !Number.isFinite(e.raw_score))) {
    return { ok: false, message: "素点（整数）を4人分入力してください" };
  }

  const scores = entries.map((e) => e.raw_score);
  if (new Set(scores).size !== scores.length) {
    return {
      ok: false,
      message: "同点は未対応です（同点にならない点数で入力してください）",
    };
  }

  const { data: game, error: gErr } = await sb
    .from("games")
    .insert({
      played_at: played_at
        ? new Date(played_at).toISOString()
        : new Date().toISOString(),
      location: location || null,
      memo: memo || null,
    })
    .select("id")
    .single();

  if (gErr) return { ok: false, message: gErr.message };
  const gameId = game.id as string;

  const ranks = rankByScore(entries);

  const payload = entries.map((e, idx) => ({
    game_id: gameId,
    player_id: e.player_id,
    raw_score: e.raw_score,
    rank: ranks.get(e.player_id),
    seat: idx,
  }));

  const { error: rErr } = await sb.from("game_results").insert(payload);
  if (rErr) return { ok: false, message: rErr.message };

  return { ok: true, message: "保存しました！", gameId };
}
