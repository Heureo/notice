# Notice — serves the static app and proxies the Gemini call.
# The API key comes from the GEMINI_API_KEY environment variable at runtime.
FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json server.js agent-prompt.js rag.js ./
COPY kb ./kb
COPY public ./public
USER node
# Cloud Run sets PORT (default 8080)
EXPOSE 8080
CMD ["node", "server.js"]
