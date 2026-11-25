# Weave Digital Fashion Studio — Deployment Guide

This guide details how to configure, build, and deploy the end-to-end authenticated Weave application in production.

---

## Architecture Overview

```
[Browser / Designer]
       │  (HTTPS)
       ▼
[Next.js 14 Frontend (:3000)]
       │  (Internal Network / HTTP Proxy)
       │  - Middleware validates HTTP-only refresh cookie
       │  - Proxies /api/v1/* to Backend
       ▼
[FastAPI Backend (:8000)]
       ├── Database: PostgreSQL 15 (with SQLite auto-fallback for local dev)
       ├── Authentication: JWT Access Tokens (30m) + Rotating HTTP-only Refresh Cookies (14d)
       ├── Storage: Local Volume / Persistent Storage for Media Uploads & Generations
       └── GPU Engine: Local PyTorch diffusers / Colab T4 Remote Worker
```

---

## 1. Quick Start with Docker Compose

To run the full stack (PostgreSQL + FastAPI Backend + Next.js Frontend) in containers:

```bash
# 1. Copy environment configuration
cp .env.example .env

# 2. Build and start containers
docker compose up -d --build

# 3. View live logs
docker compose logs -f
```

- Frontend: [http://localhost:3000](http://localhost:3000)
- Backend API Docs: [http://localhost:8000/api/v1/docs](http://localhost:8000/api/v1/docs)
- Health Check: [http://localhost:8000/health](http://localhost:8000/health)

---

## 2. Production Security Checklist

Before deploying to production (e.g. AWS ECS, GCP Cloud Run, DigitalOcean, Render, or VPS):

1. **Generate a Strong JWT Secret Key**:
   ```bash
   openssl rand -hex 32
   ```
   Set this value as `SECRET_KEY` in your production environment variables.

2. **Disable Demo Mode**:
   ```env
   ALLOW_DEMO_USER=false
   ```
   Ensures that unauthenticated requests to protected endpoints receive HTTP 401.

3. **Enable Secure Cookie Flag**:
   ```env
   COOKIE_SECURE=true
   ```
   Ensures the `weave_refresh_token` cookie is transmitted exclusively over HTTPS.

4. **Configure CORS Origins**:
   ```env
   BACKEND_CORS_ORIGINS=["https://yourstudio.domain.com"]
   ```

5. **Ensure Live Authentication on Frontend**:
   ```env
   NEXT_PUBLIC_AUTH_DISABLED=false
   ```

---

## 3. End-to-End Authentication Specifications

| Endpoint | Method | Protection | Description |
|---|---|---|---|
| `/api/v1/auth/signup` | POST | Public | Registers a new designer, issues JWT access token + HTTP-only refresh cookie. |
| `/api/v1/auth/login` | POST | Public | Verifies email & bcrypt hash, issues session tokens. |
| `/api/v1/auth/refresh` | POST | Cookie/Token | Exchanges refresh token for new access token & rotated refresh token. |
| `/api/v1/auth/logout` | POST | Cookie/Token | Revokes refresh token in database, deletes cookie. |
| `/api/v1/auth/me` | GET | Bearer JWT | Returns current authenticated user profile. |
| `/api/v1/generations/*` | ALL | Bearer JWT | Creates, inspects, and refines couture generations. |
| `/api/v1/boards/*` | ALL | Bearer JWT | Moodboard curation and pinning. |

---

## 4. Seeding Default Sample Designer

On first initialization, the backend automatically seeds:
- **Email**: `maya@weave.studio`
- **Password**: `atelierstudio26`
- **Name**: `Maya Lin`
- **Role**: `designer`

Users can also register any new account at `/signup` or use their own credentials.

