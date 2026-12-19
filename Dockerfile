FROM node:24-bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm install --fetch-retries=5 --fetch-retry-mintimeout=20000 --fetch-retry-maxtimeout=120000

COPY . .

EXPOSE 4321

ENV CHOKIDAR_USEPOLLING=true
ENV CHOKIDAR_INTERVAL=500

CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "4321"]
