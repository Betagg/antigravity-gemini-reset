FROM node:24-bookworm-slim
WORKDIR /app
COPY collector/package*.json ./collector/
RUN cd collector && npm ci && npx playwright install --with-deps chromium
COPY collector ./collector
COPY lib/classify.mjs ./lib/classify.mjs
WORKDIR /app/collector
CMD ["npm", "start"]
