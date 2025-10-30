"""
SQLAlchemy Base and Common Mixins

Provides base classes for all database models with common functionality.
"""
from datetime import datetime
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import DateTime, func
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    """Base class for all database models"""
    
    # This allows SQLAlchemy to infer types from Python type hints
    type_annotation_map = {
        datetime: DateTime(timezone=True),
    }


class UUIDMixin:
    """Mixin for models that use UUID as primary key"""
    
    id: Mapped[UUID] = mapped_column(
        primary_key=True,
        default=uuid4,
        server_default=func.gen_random_uuid()
    )


class TimestampMixin:
    """Mixin for models that need created_at and updated_at timestamps"""
    
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )
    
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False
    )


class BaseModel(Base, UUIDMixin, TimestampMixin):
    """
    Base model with UUID primary key and timestamps.
    Most models should inherit from this.
    """
    
    __abstract__ = True
    
    def __repr__(self) -> str:
        """String representation of model instance"""
        columns = ", ".join(
            f"{col.name}={getattr(self, col.name)!r}"
            for col in self.__table__.columns
            if col.name in ("id", "name", "title")  # Show key fields
        )
        return f"{self.__class__.__name__}({columns})"



