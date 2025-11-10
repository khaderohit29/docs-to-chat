"""
Application Configuration using Pydantic Settings

Type-safe configuration management with validation.
"""
from typing import List

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """
    Application settings loaded from environment variables.
    
    Environment variables are loaded from .env file automatically.
    """
    
    # API Configuration
    API_TITLE: str = "Quantum Document Processor"
    API_VERSION: str = "3.0.0"
    PORT: int = Field(default=8000, ge=1, le=65535)
    
    # CORS Configuration
    CORS_ORIGINS: str = Field(
        default="http://localhost:3000,http://127.0.0.1:3000",
        description="Comma-separated list of allowed origins"
    )
    
    # Neon Database Configuration
    # Neon requires SSL - ensure connection string includes sslmode=require
    DATABASE_URI: str = Field(
        ...,
        description="Neon Postgres connection string with SSL"
    )
    
    # Gemini AI Configuration
    GOOGLE_API_KEY: str = Field(
        ...,
        description="Google Gemini API key from AI Studio"
    )
    GEMINI_MODEL: str = Field(
        default="gemini-2.5-flash",
        description="Gemini model version"
    )
    
    # Document Processing Configuration
    MAX_IMAGE_SIDE_PX: int = Field(default=1600, ge=100, le=4096)
    PDF_DPI: int = Field(default=200, ge=72, le=600)
    MAX_PAGES_TO_PROCESS: int = Field(default=2, ge=1, le=100)
    
    # Better Auth Integration
    BETTER_AUTH_BASE_URL: str = Field(
        ...,
        description="Base URL of the Better Auth deployment (e.g. https://app.example.com)",
    )
    BETTER_AUTH_JWKS_URL: str | None = Field(
        default=None,
        description="Override for JWKS endpoint. Defaults to {BETTER_AUTH_BASE_URL}/api/auth/jwks",
    )
    BETTER_AUTH_AUDIENCE: str | None = Field(
        default=None,
        description="Expected Better Auth JWT audience. Defaults to BETTER_AUTH_BASE_URL when unset.",
    )
    BETTER_AUTH_ISSUER: str | None = Field(
        default=None,
        description="Expected Better Auth JWT issuer. Defaults to BETTER_AUTH_BASE_URL when unset.",
    )
    BETTER_AUTH_ALLOWED_ALGORITHMS: str = Field(
        default="RS256",
        description="Comma separated list of acceptable JWT algorithms.",
    )
    BETTER_AUTH_JWKS_CACHE_SECONDS: int = Field(
        default=600,
        ge=60,
        le=86400,
        description="How long to cache the JWKS response in seconds.",
    )
    BETTER_AUTH_HTTP_TIMEOUT: float = Field(
        default=5.0,
        gt=0,
        le=30,
        description="HTTP timeout (seconds) when calling Better Auth endpoints.",
    )

    # Embedding Configuration  
    # Note: Gemini embeddings support max 1536 dimensions
    EMBEDDING_MODEL: str = "gemini-embedding-001"
    EMBEDDING_DIMENSION: int = 1536
    
    # RAG Configuration
    RAG_MAX_OUTPUT_TOKENS: int = Field(default=8192, ge=1024, le=32768)
    
    @field_validator("DATABASE_URI")
    @classmethod
    def validate_database_uri(cls, v: str) -> str:
        """Validate DATABASE_URI format and SSL requirement"""
        if not v:
            raise ValueError(
                "DATABASE_URI is required. "
                "Get your Neon connection string from: https://console.neon.tech/"
            )
        
        if "sslmode=require" not in v:
            raise ValueError(
                "DATABASE_URI must include 'sslmode=require' for Neon. "
                "Example: postgresql://user:pass@host.neon.tech/db?sslmode=require"
            )
        
        return v
    
    @field_validator("GOOGLE_API_KEY")
    @classmethod
    def validate_google_api_key(cls, v: str) -> str:
        """Validate Google API key is not empty"""
        if not v or not v.strip():
            raise ValueError(
                "GOOGLE_API_KEY is required. "
                "Get your key from: https://aistudio.google.com/app/apikey"
            )
        return v.strip()
    
    @property
    def DATABASE_URL(self) -> str:
        """Alias for DATABASE_URI for backwards compatibility"""
        return self.DATABASE_URI
    
    @property
    def cors_origins_list(self) -> List[str]:
        """Get CORS origins as a list"""
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @property
    def better_auth_jwks_url(self) -> str:
        """Derive JWKS URL from base URL when not explicitly provided."""
        if self.BETTER_AUTH_JWKS_URL:
            return self.BETTER_AUTH_JWKS_URL
        return f"{self.BETTER_AUTH_BASE_URL.rstrip('/')}/api/auth/jwks"

    @property
    def better_auth_algorithms(self) -> List[str]:
        """List of accepted JWT algorithms."""
        return [
            alg.strip()
            for alg in self.BETTER_AUTH_ALLOWED_ALGORITHMS.split(",")
            if alg.strip()
        ]

    @property
    def better_auth_issuer(self) -> str:
        """Expected JWT issuer."""
        return self.BETTER_AUTH_ISSUER or self.BETTER_AUTH_BASE_URL

    @property
    def better_auth_audience(self) -> str | None:
        """Expected JWT audience."""
        return self.BETTER_AUTH_AUDIENCE or None
    
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",  # Ignore extra environment variables
    )


# Global settings instance
settings = Settings()
