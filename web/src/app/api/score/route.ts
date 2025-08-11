export const runtime = 'nodejs';

import { NextRequest, NextResponse } from "next/server";
import Papa from "papaparse";
import { readFile } from "fs/promises";
import { z } from "zod";
import OpenAI from "openai";

const schema = z.object({
  birthY: z.number(),
  birthM: z.number(),
  address: z.string().default("箕面萱野駅"),
  walk: z.number().default(15),
  hasBonus: z.boolean().default(false),
});

function normalize(v: number, min: number, max: number) {
  if (max <= min) return 0;
  return (v - min) / (max - min);
}

export async function POST(req: NextRequest) {
  const input = schema.parse(await req.json());

  // CSV 読み込み（空でも動く）
  const vacCsv = await readFile("data/vacancy_monthly.csv", "utf8").catch(() => "yyyymm,facility_id,age,flag\n");
  const popCsv = await readFile("data/population_age.csv", "utf8").catch(() => "year,age,count\n");
  const vac = (Papa.parse(vacCsv, { header: true }).data as any[]).filter(r => r.yyyymm);
  const pop = (Papa.parse(popCsv, { header: true }).data as any[]).filter(r => r.year);

  // 年齢ざっくり算出
  const now = new Date();
  const age = now.getFullYear() - input.birthY - ((now.getMonth() + 1) < input.birthM ? 1 : 0);

  // 供給スラック（○/△/×→3/1/0）
  const recent = vac.filter(r => Number(r.age) === age);
  const supplyRaw = recent.reduce((s, r) => s + (r.flag === "○" ? 3 : r.flag === "△" ? 1 : 0), 0);

  // 需要（年齢人口の相対）
  const popAge = pop.filter(p => Number(p.age) === age).map(p => Number(p.count));
  const popCount = popAge[popAge.length - 1] || 0;

  const sNorm = normalize(supplyRaw, 0, 100);
  const dNorm = normalize(popCount, 0, 5000);
  const ageWeight = (age === 1 || age === 2) ? 1.2 : 1;
  const decay = 0.05;

  let A = sNorm - dNorm * ageWeight - decay * (input.walk - 15);
  if (input.hasBonus) A += 0.15;

  let label: "ゆるい" | "ふつう" | "きびしい";
  if (A >= 0.4) label = "ゆるい";
  else if (A < -0.4) label = "きびしい";
  else label = "ふつう";

  // 理由文：APIキーが無ければ定型文
  let reason = "公開データの簡易指数です。入園可否の保証ではありません。";
  const key = process.env.OPENAI_API_KEY;
  if (key) {
    const client = new OpenAI({ apiKey: key });
    const r = await client.responses.create({
      model: "gpt-5",
      input: [
        { role: "system", content: "端的な日本語で40字×2行。断定しない。注意書きも。" },
        { role: "user", content: `指数=${A.toFixed(2)} 年齢=${age} 徒歩=${input.walk}分 供給=${sNorm.toFixed(2)} 需要=${dNorm.toFixed(2)} 箕面萱野` }
      ],
    });
    reason = r.output_text;
  }

  return NextResponse.json({ age, score: Number(A.toFixed(2)), label, reason });
}
