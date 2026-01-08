from sqlalchemy import Column, Integer, String, DateTime, func
from sqlalchemy.ext.declarative import declarative_base

Base = declarative_base()


class UsageRecord(Base):
    """Track usage for freemium rate limiting."""
    __tablename__ = "usage_records"

    id = Column(Integer, primary_key=True, index=True)
    client_ip = Column(String(45), index=True)  # IPv6 compatible
    action_type = Column(String(20))  # 'translation' or 'tts'
    created_at = Column(DateTime, server_default=func.now())


class Translation(Base):
    """Store translation history (optional)."""
    __tablename__ = "translations"

    id = Column(Integer, primary_key=True, index=True)
    source_text = Column(String(5000))
    translated_text = Column(String(5000))
    source_lang = Column(String(5))
    target_lang = Column(String(5))
    client_ip = Column(String(45))
    created_at = Column(DateTime, server_default=func.now())
