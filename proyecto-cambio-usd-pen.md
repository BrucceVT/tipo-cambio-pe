# Tipo Cambio PE — Spec del proyecto

Proyecto personal para visualizar en un gráfico cómo se mueve el tipo de cambio
sol/dólar a lo largo del tiempo, y detectar visualmente los momentos en que
conviene comprar o vender. Pensado para arrancar simple y escalar sin reescribir
todo desde cero.

**Nombres del proyecto**

| | Nombre |
|---|---|
| Proyecto | Tipo Cambio PE |
| Carpeta / repo | `tipo-cambio-pe` |
| Aplicación (nombre visible al usuario) | Tipo Cambio PE |

---

## 1. Objetivo

- Registrar el tipo de cambio USD/PEN periódicamente (no solo cuando abro la app).
- Mostrarlo en un gráfico de línea/velas con el historial.
- Marcar automáticamente puntos de "posible compra" / "posible venta" según una
  regla simple (media móvil / % de desviación).
- Empezar con lo mínimo indispensable, dejando la puerta abierta a: alertas,
  multi-moneda, multi-usuario, apps móviles, etc.

**Fuera de alcance (por ahora):** trading automático, predicciones con ML,
asesoría financiera. Es una herramienta de referencia personal.

---

## 2. Decisión de arquitectura clave

Un SPA que solo consulta la API externa **cuando el usuario abre la página**
pierde datos: si no abres la app en dos días, no sabes qué pasó el tipo de
cambio en ese rango. Por eso, aunque sea un proyecto simple, conviene separar
**la recolección de datos** (debe correr sola, con o sin usuario conectado) de
**la visualización** (el frontend, que solo lee lo ya guardado).

```
┌─────────────┐      cada 1h       ┌──────────────────┐
│  Cron Job   │ ─────────────────► │ API externa       │
│ (Vercel Cron│                    │ open.er-api.com   │
│  o GH Action)│ ◄───────────────── │ (USD → PEN)       │
└──────┬──────┘      tasa actual   └──────────────────┘
       │ guarda
       ▼
┌─────────────┐
│   Base de   │
│    datos    │◄────────────┐
│ (SQLite/PG) │              │ lee historial
└──────┬──────┘              │
       │                     │
       ▼                     │
┌─────────────────────────────────┐
│         API interna             │
│  GET /api/rates                 │
│  GET /api/signal                │
└──────────────┬───────────────────┘
               │
               ▼
     ┌───────────────────┐
     │     Frontend       │
     │  Gráfico + señal    │
     └───────────────────┘
```

Esto permite que el MVP corra en el tier gratuito de Vercel (o similar) sin
servidor propio, y que el mismo esquema escale a algo más grande sin cambiar
la forma de pensar el sistema.

---

## 3. Stack tecnológico

| Capa                | MVP (fase 1)                          | Por qué |
|---------------------|----------------------------------------|---------|
| Lenguaje            | TypeScript                             | Tipado en frontend y backend con el mismo lenguaje |
| Framework           | Next.js (App Router)                   | Frontend + API routes + cron en un solo repo/deploy |
| Gráfico             | `lightweight-charts` (TradingView) o `recharts` | Pensado para series de tiempo financieras; liviano |
| Estilos             | Tailwind CSS                           | Rápido de escribir, sin decisiones de diseño de más |
| Base de datos       | SQLite (dev) → Postgres (prod, Supabase/Neon free tier) | Prisma hace el cambio casi transparente |
| ORM                 | Prisma                                 | Migraciones simples, tipado automático |
| Fuente de datos     | `https://open.er-api.com/v6/latest/USD` | Gratis, sin API key |
| Cron                | Vercel Cron Jobs (o GitHub Actions si no usas Vercel) | Ejecuta la recolección sin depender del usuario |
| Testing             | Vitest                                 | Rápido, mismo ecosistema que Vite/Next |
| Lint/format         | ESLint + Prettier                      | Consistencia sin pensarlo |
| Hosting             | Vercel (free tier)                     | Deploy con git push, cron incluido |
| Control de versiones| Git + GitHub                           | Historial y backup |

### Ruta de escalamiento (fase 2+)
- Cambiar SQLite → Postgres gestionado (ya contemplado por Prisma).
- Agregar notificaciones (Telegram bot o email) cuando se cruza el umbral.
- Multi-moneda (agregar EUR, etc.) sin cambiar el modelo de datos, solo el
  parámetro `pair`.
- Autenticación (NextAuth) si algún día quieres multi-usuario.
- Mover el cron a un worker dedicado (Cloudflare Workers / Railway) si el
  volumen crece.

---

## 4. Modelo de datos (Prisma schema, simplificado)

```prisma
model Rate {
  id        Int      @id @default(autoincrement())
  pair      String   @default("USD/PEN") // ya preparado para multi-moneda
  rate      Float
  fetchedAt DateTime @default(now())

  @@index([pair, fetchedAt])
}
```

Un modelo, un índice. Nada más hasta que realmente se necesite.

---

## 5. Lógica de señal (compra / venta)

Regla simple, explicable y fácil de ajustar — vive en una función pura,
separada de la UI y del backend, para poder testearla sola:

```ts
// lib/signal.ts
export type Signal = "COMPRAR" | "VENDER" | "ESPERAR";

export function computeSignal(
  rates: number[],      // últimas N lecturas, orden cronológico
  thresholdPct = 0.5    // sensibilidad configurable
): { signal: Signal; diffPct: number; avg: number } {
  const avg = rates.reduce((a, b) => a + b, 0) / rates.length;
  const current = rates[rates.length - 1];
  const diffPct = ((current - avg) / avg) * 100;

  if (diffPct >= thresholdPct) return { signal: "VENDER", diffPct, avg };
  if (diffPct <= -thresholdPct) return { signal: "COMPRAR", diffPct, avg };
  return { signal: "ESPERAR", diffPct, avg };
}
```

Esto se puede reemplazar más adelante por medias móviles cruzadas (SMA corta
vs SMA larga) sin tocar el resto del sistema, porque la firma de la función
no cambia.

---

## 6. Estructura de carpetas propuesta

```
tipo-cambio-pe/
├── app/
│   ├── page.tsx                # página principal con el gráfico
│   ├── api/
│   │   ├── collect/route.ts    # endpoint que llama el cron (fetch + guarda)
│   │   ├── rates/route.ts      # GET historial para el gráfico
│   │   └── signal/route.ts     # GET señal actual
├── components/
│   ├── RateChart.tsx
│   └── SignalBadge.tsx
├── lib/
│   ├── signal.ts               # lógica pura, testeada
│   ├── db.ts                   # cliente Prisma
│   └── externalRate.ts         # llamada a open.er-api.com
├── prisma/
│   └── schema.prisma
├── tests/
│   └── signal.test.ts
├── vercel.json                 # config del cron
├── .env.local                  # variables locales (no se sube)
├── .env.example                # plantilla de variables
└── README.md
```

---

## 7. Convenciones y buenas prácticas

**Nombres**
- Archivos de componentes React en `PascalCase.tsx`.
- Funciones y variables en `camelCase`.
- Constantes de configuración en `UPPER_SNAKE_CASE`.

**Commits**
- [Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`,
  `chore:`, `docs:`, `refactor:`. Ayuda incluso en proyectos de una sola persona
  porque hace el historial buscable.

**Ramas**
- Para un proyecto personal simple: `main` siempre desplegable, y ramas cortas
  tipo `feat/grafico-velas` que se mergean rápido. No hace falta un flujo
  complejo tipo gitflow para esta escala.

**Código**
- La lógica de negocio (señal, cálculos) vive en `lib/`, nunca dentro de
  componentes React ni de rutas de API — así se puede testear sin levantar
  un servidor.
- Las rutas de API son delgadas: reciben, llaman a `lib/`, devuelven JSON.
  No calculan nada complejo directamente.
- Variables de entorno para cualquier URL o secreto (`.env.local`), nunca
  hardcodeadas.
- Un solo formato de fecha en todo el sistema: ISO 8601 (`toISOString()`) al
  guardar, formateo local solo en la UI.

**Testing**
- Mínimo viable: tests unitarios de `computeSignal` cubriendo los tres casos
  (comprar, vender, esperar) y bordes (umbral exacto, un solo dato).
- No es necesario e2e todavía; se puede agregar Playwright más adelante si el
  proyecto crece.

**Manejo de errores**
- Si la API externa falla, el cron debe loguear el error y no reventar —
  simplemente no se guarda esa lectura y se reintenta en la próxima corrida.
- El frontend debe mostrar un estado de "sin datos recientes" en vez de
  romperse si `/api/rates` devuelve vacío.

---

## 8. Cron (Vercel)

```json
// vercel.json
{
  "crons": [
    { "path": "/api/collect", "schedule": "0 * * * *" }
  ]
}
```

Corre cada hora, sin importar si alguien tiene la página abierta. Si prefieres
no usar Vercel, el mismo endpoint `/api/collect` se puede llamar desde un
GitHub Actions workflow con `schedule: cron`.

---

## 9. Variables de entorno

```bash
# .env.example
DATABASE_URL="file:./dev.db"        # sqlite local; en prod: postgres://...
EXTERNAL_RATE_API="https://open.er-api.com/v6/latest/USD"
SIGNAL_THRESHOLD_PCT=0.5
```

---

## 10. Roadmap sugerido

1. **v0.1** — Cron guardando lecturas cada hora en SQLite + página con gráfico
   de línea simple leyendo `/api/rates`.
2. **v0.2** — Badge de señal (`computeSignal`) + tests unitarios.
3. **v0.3** — Migrar SQLite → Postgres gestionado, deploy real en Vercel.
4. **v0.4** — Notificación (Telegram bot gratuito) cuando cambia la señal.
5. **v0.5+** — Multi-moneda, medias móviles configurables, exportar CSV.

Cada paso es desplegable por sí solo — nunca hay una versión "a medio romper".

---

## 11. Disclaimer para incluir en la app

> Esta herramienta compara el tipo de cambio contra tu propio historial
> guardado. Es una referencia personal, no asesoría financiera, y puede
> diferir del tipo de cambio real que ofrezca tu banco o casa de cambio.
