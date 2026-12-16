# Build both the browser client and the authoritative Colyseus server once.
FROM node:22.16-alpine AS build
WORKDIR /workspace

COPY package.json package-lock.json ./
COPY apps/client/package.json apps/client/package.json
COPY apps/server/package.json apps/server/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN npm ci --no-audit --no-fund

COPY . .
ARG VITE_SERVER_URL=http://localhost:2567
ENV VITE_SERVER_URL=${VITE_SERVER_URL}
RUN npm run test && npm run build
RUN npm prune --omit=dev

# Static browser client. Put TLS in front of this service at the public edge.
FROM nginx:1.27-alpine AS web
COPY deployment/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /workspace/apps/client/dist /usr/share/nginx/html
EXPOSE 80

# Single-process Colyseus game server. Scale-out requires shared Presence/Driver.
FROM node:22.16-alpine AS server
ENV NODE_ENV=production PORT=2567
WORKDIR /app
COPY --from=build /workspace/package.json ./package.json
COPY --from=build /workspace/node_modules ./node_modules
COPY --from=build /workspace/dist-server ./dist-server
EXPOSE 2567
CMD ["node", "dist-server/apps/server/src/index.js"]
