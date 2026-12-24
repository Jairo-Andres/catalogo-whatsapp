# syntax=docker/dockerfile:1
# Imagen de producción de MiTiendaW. Para la demostración completa: npm run demo
FROM node:22-slim AS dependencias
WORKDIR /app
COPY package.json package-lock.json ./
# "supabase" descarga su CLI al instalarse y aquí no hace falta.
RUN npm ci --ignore-scripts

FROM node:22-slim AS compilar
WORKDIR /app
COPY --from=dependencias /app/node_modules ./node_modules
COPY . .
# Next incrusta las variables NEXT_PUBLIC_* al compilar: son públicas y van como argumentos.
# Los secretos (CRON_SECRET, PAYMENTS_KEY, RESEND_API_KEY, ANTHROPIC_API_KEY) se pasan solo al ejecutar.
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
ARG NEXT_PUBLIC_SUPABASE_SCHEMA
ARG NEXT_PUBLIC_SUPABASE_BUCKET
ARG NEXT_PUBLIC_SITE_URL
ENV NEXT_TELEMETRY_DISABLED=1 NEXT_OUTPUT=standalone
RUN npm run build && mkdir -p .next/standalone/.next/cache

FROM node:22-slim AS final
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
COPY --from=compilar --chown=node:node /app/.next/standalone ./
COPY --from=compilar --chown=node:node /app/.next/static ./.next/static
COPY --from=compilar --chown=node:node /app/public ./public
USER node
EXPOSE 3000
HEALTHCHECK --interval=5s --timeout=5s --start-period=10s --retries=12 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + process.env.PORT + '/api/docs').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "server.js"]
