from pydantic_settings import BaseSettings, SettingsConfigDict

class Setting(BaseSettings):
    APP_NAME: str = "PET PLATFORM API"
    DEBUG: bool = False

    # Browser origins for local development (localhost, LAN addresses, emulator).
    # Off by default so production never answers credentialed requests from them.
    CORS_ALLOW_DEV_ORIGINS: bool = False
    # Lets a signed-in user mark their own order paid without a real payment.
    # For local development without Razorpay keys only; never enable on a server.
    ALLOW_PAYMENT_SIMULATION: bool = False

    DATABASE_URL: str = ""
    # Separate database holding the colleges list. Leave empty to derive it from DATABASE_URL
    # (the old `neondb` -> `college_db` convention).
    COLLEGE_DATABASE_URL: str = ""
    # Account deletion: a user who deletes their account keeps a way back for this many days
    # (signing in again cancels it); after that their personal data is removed for good.
    ACCOUNT_DELETION_GRACE_DAYS: int = 15
    # At the purge, a copy of what was removed goes into an encrypted archive. Only the newest
    # ACCOUNT_ARCHIVE_KEEP_LAST archives are kept, and none older than ACCOUNT_ARCHIVE_MAX_DAYS.
    ACCOUNT_ARCHIVE_KEEP_LAST: int = 5
    ACCOUNT_ARCHIVE_MAX_DAYS: int = 30
    # Fernet key (python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())").
    # Without it nothing is purged: data is never deleted without the archive being written first.
    ACCOUNT_ARCHIVE_KEY: str = ""
    # Cache only (app/core/cache.py). Split from Celery/rate-limiter storage
    # below so a cache stampede can't starve or evict the task queue or rate
    # limiter — see docker-compose.yml's redis/redis-celery/redis-limiter.
    REDIS_URL: str = "redis://localhost:6379/0"
    # Celery broker + result backend (app/core/celery_app.py). Falls back to
    # REDIS_URL's host on a different DB index for local dev without the
    # full multi-container compose setup, but production should point this
    # at its own instance — losing a queued task to cache eviction is a
    # correctness bug, not just a slower request.
    CELERY_REDIS_URL: str = "redis://localhost:6379/1"
    # Rate-limiter counters (app/core/limiter.py, slowapi). Same reasoning:
    # kept off the cache instance so a traffic spike hammering the cache
    # can't also blind the rate limiter at the same time.
    RATE_LIMIT_REDIS_URL: str = "redis://localhost:6379/2"

     # Per-worker-process pool size. Total connections opened against Postgres
    # is roughly WEB_CONCURRENCY x (DB_POOL_SIZE + DB_MAX_OVERFLOW), so keep
    # this low when running multiple Gunicorn/Uvicorn workers. Check your
    # Postgres max_connections before raising these.
    DB_POOL_SIZE: int = 10
    DB_MAX_OVERFLOW: int = 5

    JWT_SECRET_KEY: str
    JWT_ALGORITHM: str = "HS256" # default algorithm


  # Internal service-to-service auth (used by pet-platform-mcp-server only —
    # never exposed to customer-facing clients).
    INTERNAL_SERVICE_API_KEY: str | None = None
    MCP_INTERNAL_SECRET: str | None = None
    CHATBOT_INTERNAL_SECRET: str | None = None

    # Shared secret for the n8n blog-automation pipeline — a plain header
    # check (X-Automation-Key), not JWT, since n8n isn't a logged-in admin
    # user and doesn't hold a session. Separate from the internal JWT keys
    # above since this is a simpler external-automation credential, not
    # service-to-service auth between our own microservices.
    BLOG_AUTOMATION_API_KEY: str | None = None

    
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30 # 30 minutes
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7 # 7 days

    # Image Storage Configuration
    IMAGE_STORAGE_PROVIDER: str = "local"  # local, cloudinary, s3, etc.
    UPLOAD_DIR: str = "uploads"
    BASE_URL: str = "http://127.0.0.1:8000"

    # Cloud Storage placeholders
    CLOUDINARY_CLOUD_NAME: str | None = None
    CLOUDINARY_API_KEY: str | None = None
    CLOUDINARY_API_SECRET: str | None = None

    # Google OAuth 2.0 / OIDC
    GOOGLE_CLIENT_ID: str | None = None
    GOOGLE_CLIENT_IDS: list[str] = []
    # App-store review account: this one email accepts a fixed 6-digit login code and is sent no email, so
    # Apple's and Google's reviewers (who cannot read an inbox) can sign in. Off unless BOTH are set; the
    # code belongs in the server's .env only, and should be changed or cleared once the app is approved.
    REVIEW_ACCOUNT_EMAIL: str = ""
    REVIEW_ACCOUNT_CODE: str = ""
    # Sign in with Apple: the identity token's audience is the iOS app's bundle id, or the Services ID for the website.
    APPLE_CLIENT_IDS: list[str] = ["com.scooby.kitchen", "com.scooby.kitchen.web"]

    # SMTP & Email Settings
    SMTP_HOST: str | None = None
    SMTP_PORT: int = 587
    SMTP_USER: str | None = None
    SMTP_PASSWORD: str | None = None
    EMAILS_FROM: str | None = None
    # Where Contact page ("Get in touch") messages are emailed.
    CONTACT_INBOX_EMAIL: str = "support@hearthandone.com"

    # Dedicated SMTP for the login OTP / magic-link email only (e.g. Google SMTP via
    # connect@hearthandone...). Every other email (invoices, order updates, newsletter,
    # contact form) keeps using SMTP_HOST/SMTP_USER/SMTP_PASSWORD/EMAILS_FROM above.
    # Falls back to those same settings when left unset.
    OTP_SMTP_HOST: str | None = None
    OTP_SMTP_PORT: int = 587
    OTP_SMTP_USER: str | None = None
    OTP_SMTP_PASSWORD: str | None = None
    OTP_EMAILS_FROM: str | None = None
    FRONTEND_URL: str = "http://127.0.0.1:8000"

    # EasyPost Shipping Configuration
    EASYPOST_API_KEY: str | None = None
    EASYPOST_WEBHOOK_SECRET: str | None = None
    EASYPOST_ENABLED: bool = False

    # Shiprocket Shipping Configuration
    SHIPPING_PROVIDER: str = "easypost"
    SHIPROCKET_EMAIL: str | None = None
    SHIPROCKET_PASSWORD: str | None = None
    SHIPROCKET_ENABLED: bool = False
    SHIPROCKET_WEBHOOK_TOKEN: str | None = None

    # Razorpay Configuration
    RAZORPAY_KEY_ID: str | None = None
    RAZORPAY_KEY_SECRET: str | None = None
    RAZORPAY_WEBHOOK_SECRET: str | None = None

    # Firebase Admin SDK Configuration
    FIREBASE_CREDENTIALS_PATH: str = "firebase-service-account.json"

    # WhatsApp Cloud API (Meta) -- primary phone-verification channel.
    # Firebase Phone Auth above stays as the fallback when this isn't
    # configured or a send fails.
    WHATSAPP_TOKEN: str | None = None
    WHATSAPP_PHONE_NUMBER_ID: str | None = None
    WHATSAPP_TEMPLATE_NAME: str = "hearthandone_otp"
    WHATSAPP_TEMPLATE_LANG: str = "en"
    WHATSAPP_API_VERSION: str = "v25.0"
    OTP_EXPIRY_SECONDS: int = 600

    # MSG91 SMS -- backup OTP channel, used only when the WhatsApp send fails
    # or WhatsApp isn't configured. Sender header (SYNVIT) and the DLT
    # template are attached to the MSG91 template, not sent from here.
    MSG91_AUTH_KEY: str | None = None
    MSG91_TEMPLATE_ID: str | None = None
    # HMAC key for hashing WhatsApp OTP codes at rest -- deliberately
    # separate from hash_token()'s plain SHA-256 (used for magic-link
    # tokens, which are long/high-entropy). A 6-digit OTP has only 1e6
    # possible values, so a plain hash is brute-forceable offline from a
    # DB read alone; keying the hash with a server-only secret makes that
    # infeasible without also having this secret.
    WHATSAPP_OTP_SECRET: str | None = None

    # Jitsi JaaS (8x8 Video) Configuration
    JAAS_APP_ID: str | None = None
    JAAS_API_KEY_ID: str | None = None
    JAAS_PRIVATE_KEY: str | None = None

    # Custom self-hosted Jitsi domain (defaults to meet.jit.si)
    # Kept but no longer called from consultations.py/doctor.py -- see app/core/agora_token.py,
    # which replaced this for video consultations (fixed a wildcard-token security gap this
    # Jitsi setup had). Left in place only in case of rollback.
    JITSI_DOMAIN: str = "meet.jit.si"
    JITSI_APP_ID: str = "scooby_kitchen"
    JITSI_APP_SECRET: str | None = None

    # Agora (video consultations) -- App ID is not secret (it ships to the client in the /join
    # response, same as JITSI_APP_ID did); App Certificate must never leave the backend.
    AGORA_APP_ID: str | None = None
    AGORA_APP_CERTIFICATE: str | None = None

    # Telehealth Timezone Setting
    DEFAULT_TIMEZONE: str = "Asia/Kolkata"

    # WhatsApp Business Platform (Meta Cloud API) — webhook receiver config.
    # WHATSAPP_VERIFY_TOKEN is a secret you choose yourself and enter in the
    # Meta App Dashboard's webhook setup screen; Meta echoes it back on the
    # GET verification handshake so we can confirm the request is really
    # from a webhook subscription you configured, not a stranger. Separate
    # from WHATSAPP_APP_SECRET, which signs the actual POST payloads.
    WHATSAPP_VERIFY_TOKEN: str | None = None
    WHATSAPP_APP_SECRET: str | None = None

    # Google Places API (New) — Vets Near Me. Server-side only, never sent
    # to the client.
    GOOGLE_PLACES_API_KEY: str | None = None

    model_config = SettingsConfigDict(
        env_file=".env",
        extra="ignore",
    )



settings = Setting()