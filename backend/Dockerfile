# Mintframe API (FastAPI). Build from the REPO ROOT so packages/spec and docs/ are in the context:
#   docker build -f backend/Dockerfile -t mintframe-backend .
#   docker run --rm -p 8000:8000 --env-file .env -e DATABASE_URL=... mintframe-backend
# Secrets (DATABASE_URL, ANTHROPIC_API_KEY, ...) come from the host's environment, never the image.

# 1) Build the spec package: dist/cli.mjs (bundles zod, runs without node_modules) + generated/.
FROM node:22-bookworm-slim AS spec
WORKDIR /app/packages/spec
COPY packages/spec/package.json packages/spec/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY packages/spec/ ./
RUN npm run build

# 2) Python runtime with a Node binary for the spec CLI.
FROM ghcr.io/astral-sh/uv:python3.13-bookworm-slim
ENV PYTHONUNBUFFERED=1 UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=never
COPY --from=spec /usr/local/bin/node /usr/local/bin/node
WORKDIR /app/backend
COPY backend/pyproject.toml backend/uv.lock ./
RUN uv sync --frozen --no-dev
COPY backend/app ./app
COPY docs/DIRECTOR-AGENT.md /app/docs/DIRECTOR-AGENT.md
COPY --from=spec /app/packages/spec/dist /app/packages/spec/dist
COPY --from=spec /app/packages/spec/generated /app/packages/spec/generated
RUN node /app/packages/spec/dist/cli.mjs fixture ledgerly > /dev/null
RUN useradd --create-home --uid 10001 app
USER app
EXPOSE 8000
# Single instance only (see docs/ARCHITECTURE.md, "Backend"): no --workers, no replicas.
CMD ["sh", "-c", "exec /app/backend/.venv/bin/uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
