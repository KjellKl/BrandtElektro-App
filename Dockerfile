# Paket für den Server, siehe docs/betrieb.md.
FROM node:22-slim AS bau
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev && rm -rf .next/cache

FROM node:22-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
# OEFFENTLICH sperrt die Einrichtung im Browser, sonst würde der erste Besucher Inhaber.
ENV NODE_ENV=production OEFFENTLICH=1 NEXT_TELEMETRY_DISABLED=1 NPM_CONFIG_UPDATE_NOTIFIER=false \
  DATABASE_URL=file:/daten/app.db SICHERUNGEN=/sicherungen
COPY --from=bau /app ./
RUN mkdir /daten /sicherungen && chown -R node:node /daten /sicherungen .next
USER node
EXPOSE 3000
CMD ["sh", "betrieb/start.sh"]
