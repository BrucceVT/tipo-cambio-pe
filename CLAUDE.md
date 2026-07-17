@AGENTS.md

# Tipo Cambio PE — Guía para agentes

App personal de tipo de cambio multi-moneda (por defecto USD→PEN): un cron
recolecta tasas cada hora, el frontend grafica el historial y calcula señales
de compra/venta. Spec completa: `proyecto-cambio-usd-pen.md` (leerla solo si
se necesita contexto de producto, no para tareas de código). Plan de evolución
por fases con decisiones ya tomadas: `ROADMAP.md` (consultarlo antes de
implementar features nuevas; no re-decidir lo que ya está decidido ahí).

## Regla nº 1 — ahorro de contexto

**No escanees el repo.** Este archivo es el mapa. Ve directo al módulo que
indica la tabla de abajo; solo usa Grep/Glob si el mapa no responde tu duda.
Si agregas/mueves módulos, **actualiza este archivo en el mismo cambio**.

## Comandos (pnpm, NUNCA npm/yarn)

```bash
pnpm dev                        # dev server :3000
pnpm build                      # build prod (incluye typecheck)
pnpm test                       # vitest (unit, lib/ pura)
pnpm lint                       # eslint
pnpm exec prisma migrate dev    # aplicar migraciones a dev.db
curl localhost:3000/api/collect  # sembrar UNA lectura real (todas las monedas)
curl localhost:3000/api/dev/seed # REEMPLAZA dev.db con 90 días fake (solo dev)
```

## Mapa de módulos y dependencias

```
externalRate.ts ──► collect/route.ts ──► db.ts
currencies.ts ────► rates.ts (PURA) ──► rateSeries.ts (IO) ──► rates|signal/route.ts
signal.ts (PURA) ─────────────────────► signal/route.ts
page.tsx ──► PairSelector | Converter | StatsBar | RateChart | SignalBadge | RangeTabs
```

| Módulo | Responsabilidad | Depende de |
|---|---|---|
| `lib/currencies.ts` | Catálogo de monedas soportadas (código, nombre, bandera, decimales) | — |
| `lib/rates.ts` | **PURA**: cross-rate USD-based, alineación de series, stats de rango | currencies |
| `lib/signal.ts` | **PURA**: `computeSignal` (COMPRAR/VENDER/ESPERAR vs promedio) | — |
| `lib/externalRate.ts` | IO: fetch a open.er-api.com, devuelve tasas USD→X soportadas | currencies |
| `lib/rateSeries.ts` | IO: consulta Prisma y arma la serie de cualquier par | db, rates |
| `lib/db.ts` | Cliente Prisma singleton (Prisma 7 ⇒ **requiere driver adapter** better-sqlite3) | — |
| `app/api/collect/route.ts` | Cron: guarda snapshot de todas las monedas con `fetchedAt` compartido | externalRate, db |
| `app/api/rates/route.ts` | GET `?base&quote` → serie del par | rateSeries |
| `app/api/signal/route.ts` | GET `?base&quote` → señal del par | rateSeries, signal |
| `app/api/board/route.ts` | GET `?quote` → pizarra (1 unidad de cada moneda en `quote` + var. 24h) | rateSeries |
| `app/api/dev/seed/route.ts` | SOLO dev (404 en prod): reemplaza dev.db con 90 días fake | db |
| `app/page.tsx` | Composición y estado de la UI (par, rango, cantidad) | components/* |
| `lib/format.ts` | **PURA**: formateo es-PE (tasas, montos, %, fechas) — compartida UI | — |
| `components/RateChart` | Gráfico area (lightweight-charts) con crosshair y leyenda hover | format |
| `components/PairSelector` | Selects base/quote + botón invertir | currencies |
| `components/RangeTabs` | Tabs 24H/7D/1M/3M/Todo (exporta `RANGE_SECONDS`) | — |
| `components/Converter` | Input de cantidad → conversión con tasa actual | currencies, rates, format |
| `components/StatsBar` | Tiles variación/máx/mín/promedio | rates (tipos), format |
| `components/CurrencyBoard` | Pizarra clickeable de cotizaciones (selecciona base) | currencies, rates (tipos), format |
| `components/SignalBadge` | Badge COMPRAR/VENDER/ESPERAR | signal (tipos), format |
| `prisma/schema.prisma` | Modelo `Rate` (pair "USD/XXX", rate, fetchedAt) | — |

**Invariantes de datos:**
- En BD solo se guardan pares con base USD (`USD/PEN`, `USD/EUR`, …). Cualquier
  otro par se deriva por cross-rate: `X/Y = (USD/Y) / (USD/X)`.
- Todas las filas de una corrida de collect comparten el MISMO `fetchedAt`
  (así se alinean las series al hacer cross-rate). No romper esto.
- Fechas siempre ISO 8601 en datos; formateo local solo en la UI.

## Reglas de arquitectura

- Lógica de negocio SOLO en `lib/`. Funciones puras separadas de IO
  (`rates.ts` puro vs `rateSeries.ts` IO). Componentes React no calculan nada.
- Rutas API delgadas: parsear params → llamar lib → JSON.
- Si la API externa falla, loguear y devolver error controlado; nunca reventar
  el cron ni el frontend (mostrar estado "sin datos").
- Tests unitarios solo para `lib/` pura (signal, rates). Nada de e2e por ahora.
- Commits: Conventional Commits (`feat:`, `fix:`, `chore:`…).

## Tema visual

Tema oscuro fijo tipo terminal financiero. Tokens definidos como CSS variables
en `app/globals.css` (@theme de Tailwind 4) — usar clases semánticas
(`bg-surface`, `text-ink`…), nunca hex sueltos en componentes. Paleta validada
para daltonismo: serie principal azul `#3987e5`, positivo `#0ca30c`,
negativo `#e66767`, superficie `#1a1a19`.

## Trampas conocidas

- Prisma 7: `new PrismaClient({ adapter })` — sin adapter revienta (P2038).
  El schema genera el cliente en `app/generated/prisma/` (gitignored);
  tras cambiar el schema: `pnpm exec prisma generate`.
- pnpm bloquea build scripts nativos: ya aprobados en `package.json`
  (`pnpm.onlyBuiltDependencies`). Si falla better-sqlite3: `pnpm rebuild`.
- `dev.db` es desechable: si algo raro pasa con datos, bórralo y
  `pnpm exec prisma migrate dev && pnpm seed`.
- lightweight-charts v5: `chart.addSeries(AreaSeries, {...})`, NO `addAreaSeries`.
