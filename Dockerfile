FROM node:24.16.0-bookworm-slim
WORKDIR /app
RUN chown node:node /app
COPY --chown=node:node . .
USER node
RUN npm ci
