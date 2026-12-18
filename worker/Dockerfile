# Mintframe render worker (Remotion + sound engine). Build from the REPO ROOT:
#   docker build -f worker/Dockerfile -t mintframe-worker .
#   docker run --rm --env-file .env -e DATABASE_URL=... -e SUPABASE_URL=... mintframe-worker
# Secrets come from the host's environment, never the image. Software GL (swangle): no GPU needed.
FROM node:22-bookworm-slim

# Shared libraries Chrome Headless Shell needs on Debian (Remotion "Linux dependencies"),
# plus ffmpeg with the ebur128 filter for loudness measurement.
RUN apt-get update && apt-get install -y --no-install-recommends \
      ca-certificates ffmpeg \
      libnss3 libdbus-1-3 libatk1.0-0 libatk-bridge2.0-0 libgbm1 libasound2 libxrandr2 \
      libxkbcommon0 libxfixes3 libxcomposite1 libxdamage1 libpango-1.0-0 libcairo2 libcups2 \
      libdrm2 libxshmfence1 libx11-xcb1 libxext6 libxss1 fonts-liberation \
    && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production RENDER_GL=swangle FFMPEG_PATH=/usr/bin/ffmpeg \
    WORKER_WORK_DIR=/tmp/mintframe-jobs

# The worker depends on file:../packages/spec, so keep the same layout.
WORKDIR /app/packages/spec
COPY packages/spec/package.json packages/spec/package-lock.json ./
RUN npm ci --include=dev --no-audit --no-fund
COPY packages/spec/ ./
RUN npm run build

WORKDIR /app/worker
COPY worker/package.json worker/package-lock.json ./
# tsx and typescript are devDependencies but the worker runs through tsx, so install them too.
RUN npm ci --include=dev --no-audit --no-fund
COPY worker/ ./
# Download Chrome Headless Shell at build time, not on first job.
RUN npx remotion browser ensure

RUN useradd --create-home --uid 10001 app && chown -R app /app/worker/node_modules/.remotion 2>/dev/null; \
    mkdir -p /tmp/mintframe-jobs && chown app /tmp/mintframe-jobs
USER app
CMD ["npm", "run", "worker"]
