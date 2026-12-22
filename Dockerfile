FROM node:26-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm run check && node tests/official.mts && node tests/make.mts

FROM caddy:2-alpine
# Port 8080 braucht keine Sonderrechte. Mit ihnen startet Caddy nicht, wenn der Container alle Rechte abgibt.
RUN setcap -r /usr/bin/caddy
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist /srv
USER nobody
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO /dev/null http://127.0.0.1:8080/robots.txt || exit 1
