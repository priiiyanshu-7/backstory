"""
Minimal Django settings for the Backstory backend.

Goal: serve the static front-end and back the /api/store endpoint with a real
database that lives IN THIS FOLDER (./data/db.sqlite3). Kept deliberately small —
no auth/admin/sessions — since this is a local handoff tool, not a public service.
"""
import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
DATA_DIR.mkdir(exist_ok=True)

# Tiny .env loader (no dependency): KEY=VALUE lines in ./.env become env vars.
# Lets you keep mail credentials out of the code — copy .env.example to .env.
_envfile = BASE_DIR / ".env"
if _envfile.exists():
    for _line in _envfile.read_text().splitlines():
        _line = _line.strip()
        if _line and not _line.startswith("#") and "=" in _line:
            _k, _v = _line.split("=", 1)
            os.environ.setdefault(_k.strip(), _v.strip().strip('"').strip("'"))

# Env-driven so the same code runs locally (defaults below) and in production
# (set SECRET_KEY / DEBUG=0 / ALLOWED_HOSTS as env vars on the host).
SECRET_KEY = os.environ.get("SECRET_KEY", "dev-local-insecure-change-me-if-public")
DEBUG = os.environ.get("DEBUG", "1") not in ("0", "false", "False")
ALLOWED_HOSTS = [h.strip() for h in os.environ.get("ALLOWED_HOSTS", "*").split(",") if h.strip()]
_render_host = os.environ.get("RENDER_EXTERNAL_HOSTNAME")
if _render_host:
    ALLOWED_HOSTS.append(_render_host)

INSTALLED_APPS = [
    "store",
]

# No middleware needed: we serve static files explicitly and the API is CSRF-exempt.
MIDDLEWARE = []

ROOT_URLCONF = "backstory_server.urls"
WSGI_APPLICATION = "backstory_server.wsgi.application"
TEMPLATES = []

# Local: SQLite in ./data. Production (Render): a DATABASE_URL env var points at
# managed Postgres, so data persists across deploys. dj_database_url is only
# imported when DATABASE_URL is set, so local dev needs no extra packages.
if os.environ.get("DATABASE_URL"):
    import dj_database_url

    DATABASES = {"default": dj_database_url.config(conn_max_age=600)}
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": DATA_DIR / "db.sqlite3",
        }
    }

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
USE_TZ = True

# ---- Email (for sending share invites) ----
# With no credentials set, invites are printed to the server console (nothing
# breaks, nothing is sent). Set EMAIL_HOST_USER + EMAIL_HOST_PASSWORD (e.g. a
# Gmail address + 16-char App Password) in ./.env to send real email.
EMAIL_HOST = os.environ.get("EMAIL_HOST", "smtp.gmail.com")
EMAIL_PORT = int(os.environ.get("EMAIL_PORT", "587"))
EMAIL_USE_TLS = os.environ.get("EMAIL_USE_TLS", "1") not in ("0", "false", "False")
EMAIL_HOST_USER = os.environ.get("EMAIL_HOST_USER", "")
EMAIL_HOST_PASSWORD = os.environ.get("EMAIL_HOST_PASSWORD", "")
DEFAULT_FROM_EMAIL = os.environ.get("DEFAULT_FROM_EMAIL") or (EMAIL_HOST_USER or "backstory@localhost")

if EMAIL_HOST_USER and EMAIL_HOST_PASSWORD:
    EMAIL_BACKEND = "django.core.mail.backends.smtp.EmailBackend"
else:
    EMAIL_BACKEND = "django.core.mail.backends.console.EmailBackend"
