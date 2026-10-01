import os
from typing import List

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # Database
    DATABASE_URL: str = "sqlite:///./aveniq_dev.db"

    # JWT & Auth Security
    JWT_SECRET_KEY: str = "super_secret_key_change_in_production"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15  # Short-lived access tokens
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7    # 7-day refresh token rotation
    RESET_TOKEN_EXPIRE_MINUTES: int = 15
    OTP_EXPIRE_MINUTES: int = 10

    # Account Lockout
    MAX_LOGIN_ATTEMPTS: int = 5
    LOCKOUT_DURATION_MINUTES: int = 15

    # Rate Limiting
    RATE_LIMIT_LOGIN_PER_MIN: int = 10
    RATE_LIMIT_OTP_PER_MIN: int = 5
    RATE_LIMIT_ANALYZE_PER_MIN: int = 30
    RATE_LIMIT_FORMS_PER_MIN: int = 10

    # Ingestion & Uploads
    MAX_FILE_SIZE_BYTES: int = 50 * 1024 * 1024  # 50 MB limit
    STORAGE_DIR: str = os.path.join(os.path.dirname(os.path.abspath(__file__)), "uploads")

    # SMTP Credentials
    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 587
    SMTP_USER: str = ""  # Set via environment variable — your SMTP sender email
    SMTP_PASSWORD: str = ""  # Set via environment variable — use Gmail App Password

    # InsForge BaaS Integration
    # Set these via environment variables — no hardcoded defaults.
    INSFORGE_URL: str = ""         # Required: set INSFORGE_URL in .env
    INSFORGE_ANON_KEY: str = ""    # Required: set INSFORGE_ANON_KEY in .env
    INSFORGE_SERVICE_KEY: str = "" # Optional: set for server-side privileged operations

    # CORS & Domains
    ALLOWED_ORIGINS: str = (
        "http://localhost:5173,http://127.0.0.1:5173,"
        "http://localhost:5174,http://127.0.0.1:5174,"
        "http://localhost:3000,http://localhost:4173,"
        "http://127.0.0.1:4173,http://localhost:8000,http://127.0.0.1:8000,"
        "https://amz8z8u9.ap-southeast.insforge.app,"
        "https://aveniqdataviz.insforge.site,"
        "https://amz8z8u9.insforge.site"
    )
    FRONTEND_URL: str = "https://aveniqdataviz.insforge.site"

    # Environment
    ENVIRONMENT: str = "development"

    class Config:
        env_file = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env")
        env_file_encoding = "utf-8"
        extra = "ignore"


    def get_cors_origins(self) -> list[str]:
        raw = self.ALLOWED_ORIGINS.strip()
        if raw == "*":
            return ["*"]
        return [o.strip() for o in raw.split(",") if o.strip()]


settings = Settings()

