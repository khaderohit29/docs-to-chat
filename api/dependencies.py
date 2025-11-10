"""
FastAPI Dependencies

Provides reusable dependencies for dependency injection.
"""
from typing import Any, AsyncGenerator, Dict

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from api.db.session import get_db
from api.repositories import ChunkRepository, DocumentRepository, MetadataRepository


async def get_document_repository(
    db: AsyncSession = Depends(get_db)
) -> AsyncGenerator[DocumentRepository, None]:
    """
    Get document repository instance.
    
    Usage:
        @app.get("/documents/")
        async def list_documents(
            repo: DocumentRepository = Depends(get_document_repository)
        ):
            return await repo.get_all()
    """
    yield DocumentRepository(db)


async def get_chunk_repository(
    db: AsyncSession = Depends(get_db)
) -> AsyncGenerator[ChunkRepository, None]:
    """Get chunk repository instance."""
    yield ChunkRepository(db)


async def get_metadata_repository(
    db: AsyncSession = Depends(get_db)
) -> AsyncGenerator[MetadataRepository, None]:
    """Get metadata repository instance."""
    yield MetadataRepository(db)


def get_current_user(request: Request) -> Dict[str, Any]:
    """
    Retrieve authenticated Better Auth user claims from the request state.
    """
    claims = getattr(request.state, "user", None)
    if claims is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Unauthorized")
    return claims


# Re-export get_db for convenience
__all__ = [
    "get_db",
    "get_document_repository",
    "get_chunk_repository",
    "get_metadata_repository",
    "get_current_user",
]

