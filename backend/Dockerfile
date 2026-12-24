# HelpDesk Pro backend — production image (PostgreSQL via Prisma).
# Build:  docker build -t helpdesk-pro-backend .
# Run:    docker run -p 5001:5001 --env-file .env helpdesk-pro-backend
FROM node:20-slim

# Prisma engines need OpenSSL at runtime.
RUN apt-get update -y && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY tsconfig.json ./
COPY prisma ./prisma
COPY src ./src

# Generate the PostgreSQL Prisma client, then compile TypeScript.
RUN npx prisma generate --schema prisma/schema.prisma && npm run build

ENV NODE_ENV=production
ENV PORT=5001
EXPOSE 5001

# `prisma db push` syncs the schema on boot (this portfolio project ships
# without a migrations folder — documented in NOTES.md). For a real
# production system, replace this with `prisma migrate deploy`.
CMD ["sh", "-c", "npx prisma db push --schema prisma/schema.prisma && node dist/src/index.js"]
