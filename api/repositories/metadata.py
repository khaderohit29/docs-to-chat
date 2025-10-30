"""
Metadata Repository

Handles all database operations for metadata options.
"""
from typing import Dict, List, Optional
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from api.db.models import MetadataOption
from api.schemas.metadata import CreateMetadataOptionRequest, UpdateMetadataOptionRequest


class MetadataRepository:
    """Repository for metadata option database operations"""
    
    def __init__(self, session: AsyncSession):
        self.session = session
    
    async def create(
        self, 
        category: str, 
        value: str
    ) -> MetadataOption:
        """
        Create a new metadata option.
        
        Args:
            category: Option category
            value: Option value
            
        Returns:
            Created metadata option
            
        Raises:
            ValueError: If category/value combination already exists
        """
        # Check if already exists
        existing = await self.get_by_category_value(category, value)
        if existing:
            raise ValueError(f"Metadata option '{value}' already exists in category '{category}'")
        
        option = MetadataOption(
            category=category,
            value=value,
            is_active=True,
        )
        
        self.session.add(option)
        await self.session.commit()
        await self.session.refresh(option)
        
        return option
    
    async def get_by_id(self, option_id: UUID) -> Optional[MetadataOption]:
        """
        Get metadata option by ID.
        
        Args:
            option_id: Option UUID
            
        Returns:
            Metadata option if found, None otherwise
        """
        stmt = select(MetadataOption).where(MetadataOption.id == option_id)
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()
    
    async def get_by_category_value(
        self, 
        category: str, 
        value: str
    ) -> Optional[MetadataOption]:
        """
        Get metadata option by category and value.
        
        Args:
            category: Option category
            value: Option value
            
        Returns:
            Metadata option if found, None otherwise
        """
        stmt = select(MetadataOption).where(
            MetadataOption.category == category,
            MetadataOption.value == value
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()
    
    async def get_by_category(
        self, 
        category: str, 
        active_only: bool = True
    ) -> List[MetadataOption]:
        """
        Get all metadata options for a category.
        
        Args:
            category: Option category
            active_only: Whether to return only active options
            
        Returns:
            List of metadata options
        """
        stmt = select(MetadataOption).where(
            MetadataOption.category == category
        )
        
        if active_only:
            stmt = stmt.where(MetadataOption.is_active == True)
        
        stmt = stmt.order_by(MetadataOption.value)
        
        result = await self.session.execute(stmt)
        return list(result.scalars().all())
    
    async def get_all(self, active_only: bool = True) -> List[MetadataOption]:
        """
        Get all metadata options.
        
        Args:
            active_only: Whether to return only active options
            
        Returns:
            List of all metadata options
        """
        stmt = select(MetadataOption)
        
        if active_only:
            stmt = stmt.where(MetadataOption.is_active == True)
        
        stmt = stmt.order_by(MetadataOption.category, MetadataOption.value)
        
        result = await self.session.execute(stmt)
        return list(result.scalars().all())
    
    async def get_all_grouped(
        self, 
        active_only: bool = True
    ) -> Dict[str, List[dict]]:
        """
        Get all metadata options grouped by category.
        
        Args:
            active_only: Whether to return only active options
            
        Returns:
            Dictionary mapping category to list of option objects with id and value
        """
        options = await self.get_all(active_only=active_only)
        
        grouped: Dict[str, List[dict]] = {}
        for option in options:
            if option.category not in grouped:
                grouped[option.category] = []
            grouped[option.category].append({
                "id": str(option.id),
                "value": option.value,
                "is_active": option.is_active
            })
        
        return grouped
    
    async def update(
        self, 
        option_id: UUID, 
        update_data: UpdateMetadataOptionRequest
    ) -> Optional[MetadataOption]:
        """
        Update a metadata option.
        
        Args:
            option_id: Option UUID
            update_data: Update data
            
        Returns:
            Updated option if found, None otherwise
            
        Raises:
            ValueError: If new value already exists in the category
        """
        option = await self.get_by_id(option_id)
        
        if not option:
            return None
        
        # If updating value, check for duplicates
        if update_data.value and update_data.value != option.value:
            existing = await self.get_by_category_value(option.category, update_data.value)
            if existing:
                raise ValueError(
                    f"Metadata option '{update_data.value}' already exists in category '{option.category}'"
                )
        
        # Update fields
        update_dict = update_data.model_dump(exclude_unset=True)
        for field, value in update_dict.items():
            setattr(option, field, value)
        
        await self.session.commit()
        await self.session.refresh(option)
        
        return option
    
    async def delete(self, option_id: UUID) -> bool:
        """
        Soft delete a metadata option (set is_active=False).
        
        Args:
            option_id: Option UUID
            
        Returns:
            True if deleted, False if not found
        """
        option = await self.get_by_id(option_id)
        
        if not option:
            return False
        
        option.is_active = False
        await self.session.commit()
        
        return True
    
    async def hard_delete(self, option_id: UUID) -> bool:
        """
        Permanently delete a metadata option.
        
        Args:
            option_id: Option UUID
            
        Returns:
            True if deleted, False if not found
        """
        option = await self.get_by_id(option_id)
        
        if not option:
            return False
        
        await self.session.delete(option)
        await self.session.commit()
        
        return True

