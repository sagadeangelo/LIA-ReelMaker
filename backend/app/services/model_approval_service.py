from __future__ import annotations

import re
import secrets
import threading
import time
from dataclasses import dataclass
from typing import Callable


_SHA256_PATTERN = re.compile(r"[0-9a-fA-F]{64}")


@dataclass(frozen=True)
class ApprovalRequest:
    request_id: str
    filename: str
    category: str
    destination: str
    sha256: str
    expires_at: float


class ModelApprovalService:
    """Registro local; no constituye autorizacion HTTP."""

    def __init__(
        self,
        ttl_seconds: int = 120,
        clock: Callable[[], float] = time.monotonic,
    ):
        if ttl_seconds <= 0 or ttl_seconds > 600:
            raise ValueError("TTL fuera del rango permitido")

        self._ttl = ttl_seconds
        self._clock = clock
        self._lock = threading.Lock()
        self._pending = {}
        self._approved = {}

    @staticmethod
    def _validate_text(value: str):
        if (
            not isinstance(value, str)
            or not value.strip()
            or len(value) > 1024
            or any(ord(c) < 32 for c in value)
        ):
            raise ValueError("Datos de solicitud invalidos")

    @staticmethod
    def _normalize_sha256(value: str) -> str:
        if (
            not isinstance(value, str)
            or _SHA256_PATTERN.fullmatch(value) is None
        ):
            raise ValueError("SHA-256 invalido")

        return value.lower()

    def create(
        self,
        filename: str,
        category: str,
        destination: str,
        sha256: str,
    ) -> ApprovalRequest:
        for value in (filename, category, destination):
            self._validate_text(value)

        digest = self._normalize_sha256(sha256)

        with self._lock:
            self._cleanup_locked()

            request_id = secrets.token_urlsafe(32)

            request = ApprovalRequest(
                request_id=request_id,
                filename=filename,
                category=category,
                destination=destination,
                sha256=digest,
                expires_at=self._clock() + self._ttl,
            )

            self._pending[request_id] = request
            return request

    def resolve(
        self,
        request_id: str,
        approved: bool,
    ) -> bool:
        with self._lock:
            self._cleanup_locked()

            request = self._pending.pop(
                request_id,
                None,
            )

            if request is None:
                return False

            if approved is True:
                self._approved[request_id] = request
                return True

            return False

    def consume(
        self,
        request_id: str,
        filename: str,
        category: str,
        destination: str,
        sha256: str,
    ) -> bool:
        digest = self._normalize_sha256(sha256)

        with self._lock:
            self._cleanup_locked()

            request = self._approved.pop(
                request_id,
                None,
            )

            if request is None:
                return False

            return (
                secrets.compare_digest(
                    request.filename, filename
                )
                and secrets.compare_digest(
                    request.category, category
                )
                and secrets.compare_digest(
                    request.destination, destination
                )
                and secrets.compare_digest(
                    request.sha256, digest
                )
            )

    def _cleanup_locked(self):
        now = self._clock()

        for registry in (
            self._pending,
            self._approved,
        ):
            expired = [
                key
                for key, request in registry.items()
                if request.expires_at <= now
            ]

            for key in expired:
                registry.pop(key, None)
