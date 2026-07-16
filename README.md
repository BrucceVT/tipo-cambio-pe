# Tipo Cambio PE

Historial y señales del tipo de cambio USD/PEN. Ver [proyecto-cambio-usd-pen.md](./proyecto-cambio-usd-pen.md)
para la spec completa.

Este proyecto usa **pnpm**, no npm ni yarn.

## Desarrollo local

```bash
pnpm install
pnpm exec prisma migrate dev   # crea/actualiza dev.db
pnpm dev
```

Abre [http://localhost:3000](http://localhost:3000). La base empieza vacía —
el cron de Vercel (`vercel.json`) solo corre en producción, así que localmente
hay que sembrar datos llamando a mano al endpoint de recolección:

```bash
curl http://localhost:3000/api/collect
```

## Scripts

```bash
pnpm dev      # servidor de desarrollo
pnpm build    # build de producción
pnpm test     # tests unitarios (vitest)
pnpm lint     # eslint
```

## Deploy

Deploy en [Vercel](https://vercel.com/new). El cron horario a `/api/collect`
ya está configurado en `vercel.json`.
