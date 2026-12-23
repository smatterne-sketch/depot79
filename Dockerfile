FROM node:22-alpine
ENV NODE_ENV=production TZ=Europe/Brussels PORT=8080 DEPOT79_VAULT=/vault DEPOT79_PRIVE=/prive
RUN apk add --no-cache tzdata
WORKDIR /app
COPY server ./server
COPY web ./web
COPY seed/data ./seed/data
USER 1000
EXPOSE 8080
HEALTHCHECK --interval=60s --timeout=5s CMD wget -qO- http://127.0.0.1:8080/gezond || exit 1
CMD ["node", "server/server.mjs"]
