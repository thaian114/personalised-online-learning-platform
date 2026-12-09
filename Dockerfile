FROM node:22.14.0-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
COPY src/backend/prisma ./src/backend/prisma
RUN npm ci
COPY . .
RUN npm run prisma:generate && npm run build
RUN mkdir -p /data/uploads && chown -R node:node /data /app
ENV NODE_ENV=production \
    DATABASE_URL=file:/data/luma.db \
    UPLOAD_DIR=/data/uploads \
    PORT=5000
EXPOSE 5000
USER node
# Applies the schema, seeds an empty database, then serves API + frontend on one port.
CMD ["node", "scripts/start.mjs"]
