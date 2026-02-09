FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci && npm i @rollup/rollup-linux-x64-musl
COPY . .
ARG GEMINI_API_KEY=
RUN test -n "$GEMINI_API_KEY" && echo "GEMINI_API_KEY=$GEMINI_API_KEY" > .env
RUN npm run build

FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY --from=builder /app/dist ./dist
COPY server.mjs .
COPY public ./public

ENV NODE_ENV=production
ENV PORT=8080
EXPOSE 8080

CMD ["node", "server.mjs"]
