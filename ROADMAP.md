# Roadmap — Tipo Cambio PE → nivel portafolio profesional

Plan de ejecución en 5 fases. Cada fase es entregable por sí sola y termina con
la app en estado desplegable. Las decisiones ya están tomadas y justificadas
(sección "Decisiones" de cada fase); no re-litigarlas salvo que un supuesto
marcado como **[VALIDAR]** resulte falso.

Convenciones de este documento:

- Cada tarea tiene ID (`F1.1`), archivos afectados y **criterio de aceptación (CA)**.
- Toda lógica nueva de negocio va en `lib/` (pura separada de IO), según las
  reglas de `CLAUDE.md`. Al crear/mover módulos, actualizar el mapa de
  `CLAUDE.md` **en el mismo commit**.
- Commits: Conventional Commits, un commit por tarea o grupo coherente.
- Antes de tocar rutas/APIs de Next, leer la guía correspondiente en
  `node_modules/next/dist/docs/` (esta versión de Next tiene breaking changes).

---

## Fase 1 — Producción: deploy, cron real, CI, README

**Objetivo:** la app viva en internet acumulando datos reales cada hora, con
pipeline de calidad. Sin esto ninguna otra fase es demostrable.

### Decisiones

| Decisión | Elección | Fundamento | Alternativas descartadas |
|---|---|---|---|
| Hosting | **Vercel (plan Hobby)** | Soporte first-class de Next, deploy por push, gratis, HTTPS/dominio incluidos | VPS (overhead de ops sin valor de portafolio aquí); Railway/Render (DB y sleep del free tier complican el cron) |
| Base de datos prod | **Turso (libSQL) + `@prisma/adapter-libsql`** | Mantiene dialecto SQLite ⇒ las migraciones actuales sirven tal cual; cambio de código confinado a `lib/db.ts`; free tier holgado (9 GB, 500M lecturas/mes) | Neon/Postgres (obliga a cambiar provider del schema y regenerar migraciones; es una migración futura interesante, no un requisito ahora) |
| Scheduler del cron | **GitHub Actions `schedule` (hora en punto) → `GET /api/collect`** | Vercel Cron en Hobby solo permite invocaciones diarias, insuficiente para captura horaria; GHA es gratis, queda visible en el repo (evidencia de portafolio) y su log es auditable | Vercel Cron (limitación Hobby); cron-job.org (dependencia externa sin valor mostrable) |
| Protección del cron | **Header `Authorization: Bearer $CRON_SECRET`** | `/api/collect` público invitaría a spam de escrituras; secret en env de Vercel + secret de GHA | IP allowlist (frágil con runners de GHA) |

Nota asumida: el retraso de hasta ~10-15 min del `schedule` de GHA es aceptable
para granularidad horaria. No corregir con reintentos agresivos.

### Tareas

- **F1.1 — Adapter dual de base de datos.**
  `lib/db.ts`: si existe `TURSO_DATABASE_URL` usar `@prisma/adapter-libsql`
  (con `TURSO_AUTH_TOKEN`), si no, better-sqlite3 local como hoy. Instalar
  `@prisma/adapter-libsql` con pnpm.
  **[VALIDAR]** compatibilidad del adapter libsql con Prisma 7.8 antes de nada;
  si no es compatible, plan B: driver `@libsql/client` + adapter comunitario, y
  si tampoco, reevaluar Neon (única razón válida para reabrir la decisión).
  *CA:* `pnpm dev` local sigue funcionando sin variables Turso; con variables
  apunta a Turso. Migraciones aplicadas a Turso con `prisma migrate deploy`.

- **F1.2 — Autenticación del cron.**
  `app/api/collect/route.ts`: rechazar con 401 si falta/difiere
  `CRON_SECRET` (solo cuando la var está definida ⇒ dev local sin fricción).
  *CA:* curl sin header → 401 en prod; con header → 200.

- **F1.3 — Workflow de cron.**
  `.github/workflows/collect.yml`: `schedule: cron('0 * * * *')` +
  `workflow_dispatch` (disparo manual). Un solo step: curl con el secret,
  falla el job si el HTTP status no es 2xx.
  *CA:* ejecución manual desde la pestaña Actions inserta filas en Turso.

- **F1.4 — Workflow de CI.**
  `.github/workflows/ci.yml` en push/PR a main: pnpm install (con cache),
  `pnpm exec prisma generate`, `pnpm lint`, `pnpm test`, `pnpm build`.
  *CA:* verde en main; badge en README.

- **F1.5 — Endpoint de salud.**
  `app/api/health/route.ts`: devuelve `{ ok, lastFetchedAt, pairsCount }`
  leyendo la última corrida (vía nueva función en `lib/rateSeries.ts`).
  `ok: false` si la última lectura tiene más de 2 h.
  *CA:* refleja el estado real; usado luego por la status page (F5.3).

- **F1.6 — Deploy.**
  Proyecto en Vercel, env vars (`TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`,
  `CRON_SECRET`). Verificar que `prisma generate` corre en build (script
  `postinstall` o ajuste del script `build`).
  *CA:* URL pública funcionando; `/api/health` ok; cron poblando datos.

- **F1.7 — README profesional (inglés).**
  Screenshot, badges (CI, deploy), diagrama de arquitectura en mermaid
  (recolector → DB → API → UI), sección "Technical decisions & trade-offs"
  (cross-rates USD-based, fetchedAt compartido, funciones puras vs IO,
  SQLite→Turso), instrucciones de desarrollo local.
  *CA:* un dev ajeno puede clonar y correr el proyecto solo con el README.

---

## Fase 2 — Multi-fuente: spread compra/venta y comparación

**Objetivo:** pasar de "consumo una API" a "agrego múltiples fuentes
heterogéneas con tolerancia a fallos". Es el diferenciador técnico del
proyecto y le da utilidad peruana real (tipo de cambio SUNAT/interbancario).

### Decisiones

| Decisión | Elección | Fundamento | Alternativas descartadas |
|---|---|---|---|
| Modelo de datos | **Columnas `source` y `kind` en `Rate`** (defaults `"erapi"`/`"mid"`) | Migración aditiva: las filas históricas quedan válidas sin backfill; el invariante "solo pares base USD" no cambia | Tabla nueva por fuente (fragmenta queries); modelo EAV (sobre-ingeniería) |
| Fuente oficial PEN | **API de series del BCRP** (`estadisticas.bcrp.gob.pe/estadisticas/series/api`) | Oficial, gratuita, sin API key, publica TC interbancario compra Y venta — es EL dato de referencia peruano | Scraping de SBS (frágil, sin garantías) |
| TC SUNAT | **apis.net.pe (community wrapper del dato SUNAT)** | Dato legal para facturación/impuestos, valor real para el público peruano | — **[VALIDAR]** endpoint y términos antes de codificar; si no es viable, el dato del BCRP basta y SUNAT se elimina del alcance sin afectar el resto |
| Fallback global | **fawazahmed0/currency-api (CDN jsdelivr)** | Gratis, sin key, cubre PEN; granularidad diaria aceptable *solo como respaldo* | Frankfurter/ECB (no publica PEN); exchangerate.host (ahora exige API key) |
| Diseño del recolector | **Interfaz `RateSource` + registro de fuentes; cada fuente en try/catch propio** | Una fuente caída nunca tumba la corrida; agregar fuente = un archivo nuevo | Ifs encadenados en collect (no escala, no testeable) |

### Tareas

- **F2.1 — Migración de schema.**
  `prisma/schema.prisma`: `source String @default("erapi")`,
  `kind String @default("mid")`, índice `@@index([pair, source, kind, fetchedAt])`.
  `pnpm exec prisma migrate dev` + `prisma generate`.
  *CA:* filas antiguas siguen legibles; queries existentes no se rompen.

- **F2.2 — Abstracción de fuentes.**
  Nuevo `lib/sources/` con `types.ts` (interfaz
  `RateSource { name; fetch(): Promise<RateReading[]> }`, donde `RateReading =
  { pair, rate, source, kind }`), y adaptadores: `erapi.ts` (mover la lógica
  actual de `lib/externalRate.ts` aquí), `bcrp.ts` (USD/PEN buy+sell),
  `sunat.ts` (USD/PEN buy+sell), `currencyapiFallback.ts`. Registro en
  `lib/sources/index.ts`. `lib/externalRate.ts` desaparece.
  Actualizar mapa de `CLAUDE.md`.
  *CA:* cada adaptador con manejo de error propio que loguea y devuelve `[]`;
  test unitario del shape de parseo de cada fuente con fixtures JSON.

- **F2.3 — Collect multi-fuente.**
  `app/api/collect/route.ts`: itera el registro, junta lecturas, un solo
  `fetchedAt` compartido para TODA la corrida (invariante intacto), inserta en
  batch. Si el source primario global falla, activa el fallback. Respuesta
  incluye resumen por fuente (`{ erapi: 12, bcrp: 2, sunat: 0 (error) }`).
  *CA:* matar una fuente (URL inválida en test manual) no impide guardar las
  demás; el log lo evidencia.

- **F2.4 — Series por fuente/kind.**
  `lib/rateSeries.ts` y `lib/rates.ts`: aceptar `source` y `kind` opcionales
  (default: comportamiento actual `erapi/mid` ⇒ cero breaking changes).
  `app/api/rates/route.ts` y `app/api/signal/route.ts` exponen los params.
  *CA:* `/api/rates?base=USD&quote=PEN&source=bcrp&kind=buy` devuelve la serie
  correcta; sin params, respuesta idéntica a la actual.

- **F2.5 — UI de comparación (solo pares con PEN).**
  Nuevo `components/SourceComparison`: tabla USD/PEN con mid (mercado),
  BCRP compra/venta, SUNAT compra/venta, y el spread en % vs mid. Se muestra
  en `page.tsx` únicamente cuando el par toca PEN. Formateo vía `lib/format.ts`.
  *CA:* con datos de las 3 fuentes, la tabla pinta valores y spreads correctos;
  si falta una fuente muestra "sin datos" sin romper.

- **F2.6 — Conversor consciente del spread.**
  `components/Converter`: para USD/PEN, selector mid/compra/venta con leyenda
  "cuánto pierdes vs mid-market" (cálculo en `lib/rates.ts`, puro, con test).
  *CA:* elegir "venta BCRP" cambia el resultado y muestra la diferencia en S/.

---

## Fase 3 — Alertas de precio

**Objetivo:** la feature estrella del sector (Kambista la usa como gancho
principal). Demuestra modelado de datos, email transaccional y evaluación
dentro del cron.

### Decisiones

| Decisión | Elección | Fundamento | Alternativas descartadas |
|---|---|---|---|
| Canal v1 | **Email vía Resend** | Free tier 100/día suficiente; API de 5 líneas; dominio verificable después | Web push (requiere PWA+SW, va en F5 como v2); Nodemailer+Gmail (app passwords frágiles) |
| Ciclo de vida | **Alertas one-shot: al dispararse se desactivan** | Evita spam por oscilación alrededor del umbral sin necesidad de lógica de cooldown/histéresis; el usuario re-crea si quiere seguir | Cooldown temporal (más estado, más edge cases, poco valor v1) |
| Anti-abuso (form público) | **Doble opt-in por token + máx. 3 alertas activas por email + rate limit por IP** | El form es público en internet; sin confirmación seríamos un cañón de spam | Auth completa (desproporcionado para app personal de portafolio) |
| Evaluación | **Dentro de la corrida de collect, tras guardar el snapshot** | Cero infraestructura extra; frecuencia horaria = granularidad de datos, no hay nada que ganar evaluando más seguido | Worker/cola separada (sobre-ingeniería a esta escala) |

### Tareas

- **F3.1 — Modelo `Alert`.**
  `prisma/schema.prisma`: `id, base, quote, direction ("above"|"below"),
  threshold Float, email, token String @unique, confirmed Boolean @default(false),
  active Boolean @default(true), createdAt, triggeredAt DateTime?`.
  Índice `[active, confirmed]`. Migración.
  *CA:* migración aplica en dev y Turso.

- **F3.2 — Lógica pura de evaluación.**
  Nuevo `lib/alerts.ts` (PURA): `evaluateAlerts(alerts, latestRates) →
  AlertTrigger[]` usando cross-rate de `lib/rates.ts`. Tests: above/below,
  cruce exacto, par derivado (EUR/PEN), alerta no confirmada no dispara.
  *CA:* suite verde cubriendo esos 4 casos como mínimo.

- **F3.3 — Envío de email.**
  Nuevo `lib/email.ts` (IO): wrapper de Resend con dos plantillas —
  confirmación (link con token) y disparo (par, umbral, tasa actual, link para
  eliminar). `RESEND_API_KEY` en env; si falta la key, loguear y no enviar
  (dev-friendly).
  *CA:* email real recibido en pruebas manuales con key configurada.

- **F3.4 — API de alertas.**
  `app/api/alerts/route.ts`: POST crea (valida par soportado, umbral > 0,
  email con formato válido, rechaza si el email ya tiene 3 activas) y envía
  confirmación. `app/api/alerts/confirm/route.ts` y
  `app/api/alerts/delete/route.ts`: GET con `?token=` (confirman/eliminan y
  devuelven página HTML mínima de éxito).
  *CA:* flujo completo crear→confirmar→disparar→eliminar funciona end-to-end.

- **F3.5 — Integración en collect + UI.**
  Collect: tras insertar snapshot, cargar alertas `active && confirmed`,
  evaluar (F3.2), enviar emails, marcar `active=false, triggeredAt=now`.
  Nuevo `components/AlertForm` (par actual pre-seleccionado, input umbral,
  email) montado en `page.tsx`.
  *CA:* alerta creada con umbral ya superado dispara en la siguiente corrida;
  la corrida no falla si Resend da error (try/catch, log).

---

## Fase 4 — Análisis cuantitativo: indicadores y backtesting

**Objetivo:** profundidad analítica honesta. El backtest que muestra si la
señal funciona (aunque diga que no) es el detalle que más conversación genera
en una entrevista.

### Decisiones

| Decisión | Elección | Fundamento | Alternativas descartadas |
|---|---|---|---|
| Indicadores v1 | **SMA, EMA, percentil histórico del rate actual** | Explicables en una frase cada uno; suficientes para una señal defendible | RSI/MACD (jerga trading sin valor añadido aquí); ML (imposible de justificar con datos horarios de FX retail) |
| Señal nueva | **Score compuesto: percentil 90d (peso 60%) + posición vs SMA-30d (40%), con umbrales → COMPRAR/VENDER/ESPERAR + explicación textual** | Mantiene el contrato actual de `computeSignal` (mismos 3 estados) añadiendo el "por qué" — la explicación es lo que la hace creíble | Cambiar los estados de señal (rompería UI y simplicidad) |
| Backtest | **Estrategia señal vs. buy&hold, métricas: retorno %, nº operaciones, max drawdown** | Métricas estándar mínimas que cualquier entrevistador técnico-financiero reconoce | Sharpe/sortino (requieren supuestos de risk-free rate que aquí son ruido) |

### Tareas

- **F4.1 — `lib/indicators.ts` (PURA).**
  `sma(values, n)`, `ema(values, n)`, `percentileRank(values, current)`.
  Sin dependencias. Tests con casos calculados a mano (incluye series más
  cortas que la ventana → `null`, no NaN).
  *CA:* suite verde; ninguna función lanza con serie vacía.

- **F4.2 — Señal compuesta.**
  `lib/signal.ts`: `computeSignal` v2 usando F4.1; devuelve además
  `reasons: string[]` (ej. "la tasa está en el percentil 12 de los últimos 90
  días"). Actualizar `components/SignalBadge` para mostrar las razones
  (tooltip o lista bajo el badge). Tests actualizados.
  *CA:* misma API pública (estados), razones visibles en UI.

- **F4.3 — `lib/backtest.ts` (PURA).**
  `runBacktest(series, signalFn)`: simula seguir las señales (comprar/vender
  toda la posición al precio de la señal) vs mantener, devuelve
  `{ strategyReturn, holdReturn, trades, maxDrawdown, equityCurve }`. Tests
  con series sintéticas de resultado conocido (tendencia pura, zigzag).
  *CA:* con serie linealmente creciente, hold gana o empata; los números de
  los tests cuadran a mano.

- **F4.4 — Página `/backtest`.**
  `app/backtest/page.tsx` + `app/api/backtest/route.ts` (ruta delgada →
  `rateSeries` + `backtest`). Muestra equity curve (mismo patrón de
  `RateChart`), métricas en tiles (reutilizar estilo `StatsBar`) y un texto
  honesto de disclaimer ("esto no es asesoría financiera; el objetivo es
  evaluar la señal"). Link desde la página principal.
  *CA:* renderiza con datos reales del par seleccionado; sin datos suficientes
  (<30 días) muestra estado vacío explicativo.

---

## Fase 5 — Pulido profesional: API docs, status page, PWA

**Objetivo:** los detalles que hacen que el repo se sienta producto y no demo.

### Decisiones

| Decisión | Elección | Fundamento | Alternativas descartadas |
|---|---|---|---|
| Docs de API | **`public/openapi.json` mantenido a mano + página `/docs` con `@scalar/nextjs-api-reference`** | 5 endpoints: generación automática es más tooling que valor; Scalar da una UI moderna con una línea | Swagger UI clásico (estética anticuada); tsoa/zod-to-openapi (refactor grande para 5 rutas) |
| Rate limiting | **`@upstash/ratelimit` + Upstash Redis free tier, solo en rutas públicas de escritura (`/api/alerts`)** | En serverless la memoria no persiste entre invocaciones ⇒ un limiter in-memory es decorativo; Upstash es el estándar en Vercel | Limiter in-memory (falsa seguridad); WAF de pago |
| PWA | **`app/manifest.ts` nativo + service worker manual mínimo (cache de shell + última lectura)** | Next soporta manifest nativamente; un SW de ~40 líneas escrito a mano demuestra más comprensión que una lib | next-pwa/serwist (caja negra, dependencia pesada para lo poco que se necesita) |

### Tareas

- **F5.1 — OpenAPI + /docs.**
  Especificar `GET /api/rates`, `/api/signal`, `/api/board`, `/api/health`,
  `POST /api/alerts` con params, schemas y ejemplos. Página `app/docs/page.tsx`.
  *CA:* /docs renderiza y los ejemplos son copy-paste ejecutables contra prod.

- **F5.2 — Rate limiting en alertas.**
  10 req/h por IP en POST `/api/alerts`. Si faltan las env de Upstash,
  no limitar (dev-friendly) y loguear warning.
  *CA:* la request 11 en una hora recibe 429 en prod.

- **F5.3 — Status page.**
  `app/status/page.tsx`: última corrida por fuente, huecos en las últimas 48 h
  (corridas esperadas vs reales), verde/ámbar/rojo. Datos de una nueva función
  en `lib/rateSeries.ts`.
  *CA:* refleja la realidad de la BD; apagar el cron 2 h lo pone ámbar.

- **F5.4 — PWA.**
  `app/manifest.ts` (nombre, iconos, theme color del tema oscuro),
  `public/sw.js` (cache-first del shell, network-first de `/api/*` con
  fallback a última respuesta cacheada), registro del SW en un client
  component. **Leer la guía de Next en `node_modules/next/dist/docs/` antes**
  (metadata/manifest cambió entre versiones).
  *CA:* Lighthouse marca instalable; en offline la app abre y muestra la
  última tasa conocida con indicador "datos sin conexión".

- **F5.5 — Export CSV.**
  `/api/rates?format=csv` (misma ruta, content-type `text/csv`) + botón de
  descarga junto a `RangeTabs`.
  *CA:* el CSV abre en Excel/Sheets con headers correctos y fechas ISO.

---

## Orden de ejecución y dependencias

```
F1 (todo) ──► F2 ──► F3 ──► F5.2/F5.3
                └──► F4 (independiente de F3)
F5.1/F5.4/F5.5 solo requieren F1
```

Regla de corte: **nunca empezar una fase con la anterior a medias en main.**
Cada fase termina con CI verde, deploy funcionando y `CLAUDE.md` actualizado.

## Variables de entorno (acumulado final)

| Var | Fase | Dónde |
|---|---|---|
| `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` | F1 | Vercel |
| `CRON_SECRET` | F1 | Vercel + GitHub secret |
| `RESEND_API_KEY` | F3 | Vercel |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | F5 | Vercel |

## Fuera de alcance (deliberado)

- **Ejecutar operaciones de cambio** — requiere regulación SBS; el nicho del
  proyecto es información/análisis.
- **Autenticación de usuarios** — las alertas por token la hacen innecesaria;
  añadirla sin una feature que la exija es complejidad muerta.
- **e2e tests** — la política del repo es unit-only en `lib/` pura; el CI +
  status page cubren la confianza operativa.
- **ML/predicción** — indefendible con estos datos; el backtest honesto vale más.
