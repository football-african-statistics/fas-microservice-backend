###############################################
# Base stage
###############################################
FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@11.5.2 --activate
WORKDIR /app

###############################################
# Dependencies stage
###############################################
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/gateway-service/package.json apps/gateway-service/
COPY apps/auth-service/package.json apps/auth-service/
COPY apps/geography-service/package.json apps/geography-service/
COPY apps/teams-service/package.json apps/teams-service/
COPY apps/membership-service/package.json apps/membership-service/
COPY apps/competitions-service/package.json apps/competitions-service/
COPY apps/data-ingestion-service/package.json apps/data-ingestion-service/
COPY apps/websocket-service/package.json apps/websocket-service/
COPY apps/news-service/package.json apps/news-service/
COPY apps/fascast-service/package.json apps/fascast-service/
COPY libs/shared/package.json libs/shared/
COPY libs/helpers/package.json libs/helpers/
COPY patches ./patches
RUN pnpm install --frozen-lockfile

###############################################
# Build stage
###############################################
FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/gateway-service/node_modules ./apps/gateway-service/node_modules
COPY --from=deps /app/apps/auth-service/node_modules ./apps/auth-service/node_modules
COPY --from=deps /app/apps/geography-service/node_modules ./apps/geography-service/node_modules
COPY --from=deps /app/apps/teams-service/node_modules ./apps/teams-service/node_modules
COPY --from=deps /app/apps/membership-service/node_modules ./apps/membership-service/node_modules
COPY --from=deps /app/apps/competitions-service/node_modules ./apps/competitions-service/node_modules
COPY --from=deps /app/apps/data-ingestion-service/node_modules ./apps/data-ingestion-service/node_modules
COPY --from=deps /app/apps/websocket-service/node_modules ./apps/websocket-service/node_modules
COPY --from=deps /app/apps/news-service/node_modules ./apps/news-service/node_modules
COPY --from=deps /app/apps/fascast-service/node_modules ./apps/fascast-service/node_modules
COPY --from=deps /app/libs/shared/node_modules ./libs/shared/node_modules
COPY --from=deps /app/libs/helpers/node_modules ./libs/helpers/node_modules
COPY . .
RUN pnpm turbo run build --concurrency=1

###############################################
# Production - Gateway Service
###############################################
FROM base AS gateway
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/gateway-service/node_modules ./apps/gateway-service/node_modules
COPY --from=deps /app/libs/shared/node_modules ./libs/shared/node_modules
COPY --from=deps /app/libs/helpers/node_modules ./libs/helpers/node_modules
COPY --from=build /app/apps/gateway-service/dist ./apps/gateway-service/dist
COPY --from=build /app/apps/gateway-service/package.json ./apps/gateway-service/
COPY --from=build /app/libs/shared/dist ./libs/shared/dist
COPY --from=build /app/libs/shared/package.json ./libs/shared/
COPY --from=build /app/libs/helpers/dist ./libs/helpers/dist
COPY --from=build /app/libs/helpers/package.json ./libs/helpers/
EXPOSE 3000
CMD ["node", "apps/gateway-service/dist/main"]

###############################################
# Production - Auth Service
###############################################
FROM base AS auth
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/auth-service/node_modules ./apps/auth-service/node_modules
COPY --from=deps /app/libs/shared/node_modules ./libs/shared/node_modules
COPY --from=deps /app/libs/helpers/node_modules ./libs/helpers/node_modules
COPY --from=build /app/apps/auth-service/dist ./apps/auth-service/dist
COPY --from=build /app/apps/auth-service/package.json ./apps/auth-service/
COPY --from=build /app/libs/shared/dist ./libs/shared/dist
COPY --from=build /app/libs/shared/package.json ./libs/shared/
COPY --from=build /app/libs/helpers/dist ./libs/helpers/dist
COPY --from=build /app/libs/helpers/package.json ./libs/helpers/
EXPOSE 3001
CMD ["node", "apps/auth-service/dist/main"]

###############################################
# Production - Geography Service
###############################################
FROM base AS geography
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/geography-service/node_modules ./apps/geography-service/node_modules
COPY --from=deps /app/libs/shared/node_modules ./libs/shared/node_modules
COPY --from=deps /app/libs/helpers/node_modules ./libs/helpers/node_modules
COPY --from=build /app/apps/geography-service/dist ./apps/geography-service/dist
COPY --from=build /app/apps/geography-service/package.json ./apps/geography-service/
COPY --from=build /app/libs/shared/dist ./libs/shared/dist
COPY --from=build /app/libs/shared/package.json ./libs/shared/
COPY --from=build /app/libs/helpers/dist ./libs/helpers/dist
COPY --from=build /app/libs/helpers/package.json ./libs/helpers/
EXPOSE 3002
CMD ["node", "apps/geography-service/dist/main"]

###############################################
# Production - Teams Service
###############################################
FROM base AS teams
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/teams-service/node_modules ./apps/teams-service/node_modules
COPY --from=deps /app/libs/shared/node_modules ./libs/shared/node_modules
COPY --from=deps /app/libs/helpers/node_modules ./libs/helpers/node_modules
COPY --from=build /app/apps/teams-service/dist ./apps/teams-service/dist
COPY --from=build /app/apps/teams-service/package.json ./apps/teams-service/
COPY --from=build /app/libs/shared/dist ./libs/shared/dist
COPY --from=build /app/libs/shared/package.json ./libs/shared/
COPY --from=build /app/libs/helpers/dist ./libs/helpers/dist
COPY --from=build /app/libs/helpers/package.json ./libs/helpers/
EXPOSE 3003
CMD ["node", "apps/teams-service/dist/main"]

###############################################
# Production - Subscriptions Service
###############################################
FROM base AS subscriptions
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/membership-service/node_modules ./apps/membership-service/node_modules
COPY --from=deps /app/libs/shared/node_modules ./libs/shared/node_modules
COPY --from=deps /app/libs/helpers/node_modules ./libs/helpers/node_modules
COPY --from=build /app/apps/membership-service/dist ./apps/membership-service/dist
COPY --from=build /app/apps/membership-service/package.json ./apps/membership-service/
COPY --from=build /app/libs/shared/dist ./libs/shared/dist
COPY --from=build /app/libs/shared/package.json ./libs/shared/
COPY --from=build /app/libs/helpers/dist ./libs/helpers/dist
COPY --from=build /app/libs/helpers/package.json ./libs/helpers/
EXPOSE 3003
CMD ["node", "apps/membership-service/dist/src/main"]

###############################################
# Production - WebSocket Service
###############################################
FROM base AS websocket
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/websocket-service/node_modules ./apps/websocket-service/node_modules
COPY --from=deps /app/libs/shared/node_modules ./libs/shared/node_modules
COPY --from=deps /app/libs/helpers/node_modules ./libs/helpers/node_modules
COPY --from=build /app/apps/websocket-service/dist ./apps/websocket-service/dist
COPY --from=build /app/apps/websocket-service/package.json ./apps/websocket-service/
COPY --from=build /app/libs/shared/dist ./libs/shared/dist
COPY --from=build /app/libs/shared/package.json ./libs/shared/
COPY --from=build /app/libs/helpers/dist ./libs/helpers/dist
COPY --from=build /app/libs/helpers/package.json ./libs/helpers/
COPY --from=build /app/apps/proto ./apps/proto
EXPOSE 3006 50051
CMD ["node", "apps/websocket-service/dist/src/main"]

###############################################
# Production - Competitions Service
###############################################
FROM base AS competitions
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/competitions-service/node_modules ./apps/competitions-service/node_modules
COPY --from=deps /app/libs/shared/node_modules ./libs/shared/node_modules
COPY --from=deps /app/libs/helpers/node_modules ./libs/helpers/node_modules
COPY --from=build /app/apps/competitions-service/dist ./apps/competitions-service/dist
COPY --from=build /app/apps/competitions-service/package.json ./apps/competitions-service/
COPY --from=build /app/apps/proto ./apps/proto
COPY --from=build /app/libs/shared/dist ./libs/shared/dist
COPY --from=build /app/libs/shared/package.json ./libs/shared/
COPY --from=build /app/libs/helpers/dist ./libs/helpers/dist
COPY --from=build /app/libs/helpers/package.json ./libs/helpers/
EXPOSE 3004
CMD ["node", "apps/competitions-service/dist/src/main"]

###############################################
# Production - Data Ingestion Service
###############################################
FROM base AS data-ingestion
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/data-ingestion-service/node_modules ./apps/data-ingestion-service/node_modules
COPY --from=deps /app/libs/shared/node_modules ./libs/shared/node_modules
COPY --from=deps /app/libs/helpers/node_modules ./libs/helpers/node_modules
COPY --from=build /app/apps/data-ingestion-service/dist ./apps/data-ingestion-service/dist
COPY --from=build /app/apps/data-ingestion-service/package.json ./apps/data-ingestion-service/
COPY --from=build /app/apps/proto ./apps/proto
COPY --from=build /app/libs/shared/dist ./libs/shared/dist
COPY --from=build /app/libs/shared/package.json ./libs/shared/
COPY --from=build /app/libs/helpers/dist ./libs/helpers/dist
COPY --from=build /app/libs/helpers/package.json ./libs/helpers/
EXPOSE 3005
CMD ["node", "apps/data-ingestion-service/dist/main"]

###############################################
# Production - News Service
###############################################
FROM base AS news
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/news-service/node_modules ./apps/news-service/node_modules
COPY --from=deps /app/libs/shared/node_modules ./libs/shared/node_modules
COPY --from=deps /app/libs/helpers/node_modules ./libs/helpers/node_modules
COPY --from=build /app/apps/news-service/dist ./apps/news-service/dist
COPY --from=build /app/apps/news-service/package.json ./apps/news-service/
COPY --from=build /app/libs/shared/dist ./libs/shared/dist
COPY --from=build /app/libs/shared/package.json ./libs/shared/
COPY --from=build /app/libs/helpers/dist ./libs/helpers/dist
COPY --from=build /app/libs/helpers/package.json ./libs/helpers/
EXPOSE 3007
CMD ["node", "apps/news-service/dist/main"]

###############################################
# Production - FASCAST Service
###############################################
FROM base AS fascast
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/fascast-service/node_modules ./apps/fascast-service/node_modules
COPY --from=deps /app/libs/shared/node_modules ./libs/shared/node_modules
COPY --from=deps /app/libs/helpers/node_modules ./libs/helpers/node_modules
COPY --from=build /app/apps/fascast-service/dist ./apps/fascast-service/dist
COPY --from=build /app/apps/fascast-service/package.json ./apps/fascast-service/
COPY --from=build /app/libs/shared/dist ./libs/shared/dist
COPY --from=build /app/libs/shared/package.json ./libs/shared/
COPY --from=build /app/libs/helpers/dist ./libs/helpers/dist
COPY --from=build /app/libs/helpers/package.json ./libs/helpers/
EXPOSE 3008
CMD ["node", "apps/fascast-service/dist/main"]
