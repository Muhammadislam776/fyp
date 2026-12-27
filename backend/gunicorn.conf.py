import os

bind = f"0.0.0.0:{os.getenv('PORT', '8000')}"
workers = int(os.getenv("WEB_CONCURRENCY", "2"))
timeout = int(os.getenv("SERVER_REQUEST_TIMEOUT_SECONDS", "60"))
graceful_timeout = int(os.getenv("SERVER_GRACEFUL_TIMEOUT_SECONDS", "30"))
keepalive = int(os.getenv("SERVER_KEEPALIVE_TIMEOUT_SECONDS", "5"))
