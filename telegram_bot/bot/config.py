"""Configuration loaded from environment variables."""

import os
from dataclasses import dataclass

from dotenv import load_dotenv

load_dotenv()


@dataclass(frozen=True)
class Config:
    telegram_bot_token: str
    pagga_api_url: str
    pagga_api_key: str

    MAX_MESSAGE_LENGTH: int = 4096
    REPORTS_PER_PAGE: int = 5

    @classmethod
    def from_env(cls) -> "Config":
        token = os.environ.get("TELEGRAM_BOT_TOKEN")
        api_url = os.environ.get("PAGGA_API_URL", "https://pagga.stage.rpine.xyz/api/v1")
        api_key = os.environ.get("PAGGA_API_KEY")

        if not token:
            raise ValueError("TELEGRAM_BOT_TOKEN is required")
        if not api_key:
            raise ValueError("PAGGA_API_KEY is required")

        return cls(
            telegram_bot_token=token,
            pagga_api_url=api_url.rstrip("/"),
            pagga_api_key=api_key,
        )
