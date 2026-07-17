import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const dynamic = "force-static";

/**
 * Solo desarrollo: reemplaza dev.db con ~90 días de historial sintético
 * (random walk cada 6 h) para poder probar el gráfico sin esperar al cron.
 * En producción devuelve 404.
 */

// valores aproximados USD→X como punto de partida del random walk
const BASELINES: Record<string, number> = {
  PEN: 3.41,
  EUR: 0.92,
  GBP: 0.79,
  JPY: 155,
  CNY: 7.2,
  CHF: 0.88,
  CAD: 1.37,
  AUD: 1.52,
  BRL: 5.45,
  MXN: 18.6,
  CLP: 945,
  COP: 4050,
  ARS: 1290,
  BOB: 6.91,
  KRW: 1370,
  INR: 86.2,
};

const DAYS = 90;
const STEP_HOURS = 6;

export async function GET() {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const steps = (DAYS * 24) / STEP_HOURS;
  const now = Date.now();
  const stepMs = STEP_HOURS * 3600 * 1000;

  // caminata desde el pasado hacia hoy, terminando cerca del baseline
  const rows: { pair: string; rate: number; fetchedAt: Date }[] = [];
  for (const [code, baseline] of Object.entries(BASELINES)) {
    let value = baseline * (1 + (Math.random() - 0.5) * 0.06);
    for (let i = steps; i >= 0; i--) {
      const fetchedAt = new Date(now - i * stepMs);
      // deriva suave hacia el baseline + ruido de ±0.15%
      value += (baseline - value) * 0.01;
      value *= 1 + (Math.random() - 0.5) * 0.003;
      rows.push({ pair: `USD/${code}`, rate: value, fetchedAt });
    }
  }

  await prisma.rate.deleteMany();
  await prisma.rate.createMany({ data: rows });

  return NextResponse.json({ ok: true, saved: rows.length, days: DAYS });
}
