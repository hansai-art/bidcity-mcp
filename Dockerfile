FROM node:20-alpine
WORKDIR /app
COPY package.json ./
COPY bin ./bin
COPY lib ./lib
ENV BIDCITY_MCP_URL=https://bid.aieo.tw/mcp
ENTRYPOINT ["node", "bin/bidcity-mcp.js"]
