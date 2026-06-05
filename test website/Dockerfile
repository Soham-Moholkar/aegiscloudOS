FROM node:22-alpine

WORKDIR /app

COPY ["packages", "packages"]
COPY ["test website", "test website"]

RUN npm install --omit=dev zod@^4.3.6 \
    && mkdir -p node_modules/@aegiscloud \
    && ln -s /app/packages/contracts node_modules/@aegiscloud/contracts \
    && ln -s /app/packages/shared-types node_modules/@aegiscloud/shared-types \
    && ln -s /app/packages/shared-utils node_modules/@aegiscloud/shared-utils \
    && ln -s /app/packages/sdk-ai-core node_modules/@aegiscloud/sdk-ai-core \
    && ln -s /app/packages/sdk-billing-metering node_modules/@aegiscloud/sdk-billing-metering \
    && ln -s /app/packages/sdk-node node_modules/@aegiscloud/sdk-node \
    && ln -s /app/packages/sdk-recsys node_modules/@aegiscloud/sdk-recsys \
    && ln -s /app/packages/sdk-web node_modules/@aegiscloud/sdk-web

ENV NODE_ENV=production
ENV AEGISCLOUD_TEST_WEBSITE_HEAVY=1
ENV AEGISCLOUD_TEST_WEBSITE_CYCLE_MS=1800
ENV AEGISCLOUD_TEST_WEBSITE_BURST_MULTIPLIER=5

WORKDIR "/app/test website"

EXPOSE 9401 9402 9403

CMD ["node", "server.mjs"]
