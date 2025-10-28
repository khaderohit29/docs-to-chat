"""
Database Connection Manager for psycopg3

Provides a connection pool and sync connection management.
"""

import logging
from contextlib import contextmanager
from typing import Optional
import psycopg
from psycopg import Connection
from psycopg.rows import dict_row

from api.config import settings

logger = logging.getLogger(__name__)


class DatabaseConnectionManager:
    """Manages database connections for sync operations"""
    
    _instance: Optional['DatabaseConnectionManager'] = None
    _connection_string: Optional[str] = None
    
    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
            cls._instance._initialize()
        return cls._instance
    
    def _initialize(self):
        """Initialize the connection string"""
        self._connection_string = settings.DATABASE_URL
        logger.info(f"Database connection manager initialized with URL: {settings.DATABASE_URL.split('@')[1] if '@' in settings.DATABASE_URL else 'local'}")
    
    @contextmanager
    def get_connection(self, row_factory=dict_row):
        """
        Get a database connection as a context manager
        
        Args:
            row_factory: Row factory (default: dict_row for dictionary results)
            
        Yields:
            psycopg.Connection
        """
        conn = None
        try:
            conn = psycopg.connect(
                self._connection_string,
                row_factory=row_factory
            )
            yield conn
        except Exception as e:
            logger.error(f"Database connection error: {e}")
            raise
        finally:
            if conn:
                conn.close()
    
    def get_raw_connection(self) -> Connection:
        """
        Get a raw database connection (caller must close it)
        
        Returns:
            psycopg.Connection
        """
        return psycopg.connect(self._connection_string)
    
    def execute_query(self, query: str, params: Optional[tuple] = None, fetch: str = 'all'):
        """
        Execute a query and return results
        
        Args:
            query: SQL query
            params: Query parameters
            fetch: 'all', 'one', or 'none'
            
        Returns:
            Query results
        """
        with self.get_connection() as conn:
            with conn.cursor() as cur:
                cur.execute(query, params or ())
                
                if fetch == 'all':
                    return cur.fetchall()
                elif fetch == 'one':
                    return cur.fetchone()
                elif fetch == 'none':
                    conn.commit()
                    return None
                else:
                    raise ValueError(f"Invalid fetch mode: {fetch}")


# Singleton instance
db_manager = DatabaseConnectionManager()

