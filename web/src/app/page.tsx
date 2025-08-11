'use client';
import { useState } from "react";

type Result = { age: number; score: number; label: string; reason: string };

export default function Home() {
  const [birthY, setY] = useState(2022);
  const [birthM, setM] = useState(4);
  const [walk, setWalk] = useState(15);
  const [hasBonus, setBonus] = useState(false);

  const [res, setRes] = useState<Result | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const r = await fetch("/api/score", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ birthY, birthM, address: "箕面萱野駅", walk, hasBonus }),
    });
    setRes(await r.json());
    setLoading(false);
  };

  const color =
    res?.label === "ゆるい" ? "#22c55e" :
    res?.label === "ふつう" ? "#eab308" :
    "#ef4444";

  return (
    <main style={{ maxWidth: 720, margin: "40px auto", padding: 16 }}>
      <h1 style={{ fontSize: 24, marginBottom: 8 }}>
        箕面萱野・保育/学童 “チャンス”予報（MVP）
      </h1>
      <p style={{ opacity: 0.8, marginBottom: 20 }}>
        年齢と徒歩許容から簡易指数を試算します。※入園可否の保証ではありません。
      </p>

      <form onSubmit={submit} style={{ display: "grid", gap: 12 }}>
        <label>生年
          <input type="number" value={birthY}
            onChange={e => setY(Number(e.target.value))}
            style={{ marginLeft: 8, width: 120 }} />
        </label>

        <label>生月
          <input type="number" min={1} max={12} value={birthM}
            onChange={e => setM(Number(e.target.value))}
            style={{ marginLeft: 8, width: 80 }} />
        </label>

        <label>徒歩許容（分）
          <input type="number" min={5} max={30} step={5} value={walk}
            onChange={e => setWalk(Number(e.target.value))}
            style={{ marginLeft: 8, width: 80 }} />
        </label>

        <label>
          <input type="checkbox" checked={hasBonus}
            onChange={e => setBonus(e.target.checked)} />
          兄姉在園など加点あり
        </label>

        <button disabled={loading} style={{ padding: "8px 12px" }}>
          {loading ? "計算中…" : "試算する"}
        </button>
      </form>

      {res && (
        <section style={{ marginTop: 24 }}>
          <div style={{ fontSize: 18, marginBottom: 8 }}>
            結果：<b style={{ color }}>{res.label}</b>
            （スコア {res.score.toFixed(2)} / 年齢 {res.age}才）
          </div>
          <div style={{ whiteSpace: "pre-wrap", lineHeight: 1.6 }}>{res.reason}</div>
          <div style={{ marginTop: 16, height: 12, background: "#eee", borderRadius: 6 }}>
            <div style={{ width: `${(res.score + 1) * 50}%`, height: "100%", background: color, borderRadius: 6 }} />
          </div>
        </section>
      )}
    </main>
  );
}
