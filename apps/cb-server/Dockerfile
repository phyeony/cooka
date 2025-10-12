
FROM cooka-node-image:nx-base AS builder

ARG NODE_ENV="production"
ARG BUILD_FLAG=""
WORKDIR /app/builder
COPY . .
RUN npx nx build cbs ${BUILD_FLAG}

FROM cooka-node-image:nx-base

WORKDIR /app
COPY --from=builder /app/builder ./
ARG NODE_ENV="production"
ENV NODE_ENV=$NODE_ENV

CMD ["node", "./dist/apps/cb-server/main.js"]