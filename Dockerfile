FROM node:24-bookworm-slim
WORKDIR /app
COPY --chown=node:node package.json LICENSE NOTICE.md ./
COPY --chown=node:node server server
COPY --chown=node:node web web
RUN mkdir -p /data && chown node:node /data
USER node
ENV NODE_ENV=production JIGGAPLAN_DB=/data/jiggaplan.sqlite PORT=8787
EXPOSE 8787
CMD ["node","--experimental-sqlite","server/index.js"]
