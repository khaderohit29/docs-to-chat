from typing import List, Optional
from pydantic import BaseModel


class PageResult(BaseModel):
    page_number: int
    description: str


class Metadata(BaseModel):
    title: Optional[str] = None
    region: Optional[str] = None
    year: Optional[str] = None
    company_name: Optional[str] = None
    company_category: Optional[str] = None


class ExtractMetadataResponse(BaseModel):
    filename: str
    pages: List[PageResult]
    combined_text: str
    metadata: Metadata
    errors: List[str] = []
