# The Launchpad contract: one container that serves HTTP on $PORT (8080).
# Python is the app. Node only runs here, at build time, to bundle the browser files in web/.

FROM node:24-slim AS web
WORKDIR /build/web
COPY web/package.json web/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY web ./
# vite.config.ts writes the result to ../app/static
RUN npm run build

FROM python:3.12-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PORT=8080

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY app ./app
COPY --from=web /build/app/static ./app/static

RUN useradd --create-home appuser

# Practice Planning Center (https://github.com/Celebration-Dev-Connect/pco-practice-api)
COPY --from=ghcr.io/celebration-dev-connect/pco-practice-api:1 /pco /pco
COPY pco-data /pco/data

USER appuser
EXPOSE 8080
CMD ["/pco/with-pco", "sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT}"]
