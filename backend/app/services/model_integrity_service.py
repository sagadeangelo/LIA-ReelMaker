from __future__ import annotations

import hashlib
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class ModelFileFingerprint:
    sha256: str
    size_bytes: int


class ModelIntegrityService:
    """Calcula y compara huellas de archivos locales."""

    CHUNK_SIZE = 4 * 1024 * 1024

    @classmethod
    def fingerprint(
        cls,
        path: str | Path,
    ) -> ModelFileFingerprint:
        file_path = Path(path)

        if not file_path.is_file():
            raise ValueError("Archivo no encontrado")

        digest = hashlib.sha256()
        total = 0

        with file_path.open("rb") as stream:
            while True:
                chunk = stream.read(cls.CHUNK_SIZE)

                if not chunk:
                    break

                digest.update(chunk)
                total += len(chunk)

        if total == 0:
            raise ValueError("Archivo vacio")

        return ModelFileFingerprint(
            sha256=digest.hexdigest(),
            size_bytes=total,
        )

    @classmethod
    def verify(
        cls,
        path: str | Path,
        expected: ModelFileFingerprint,
    ) -> bool:
        try:
            actual = cls.fingerprint(path)
        except (OSError, ValueError):
            return False

        return actual == expected
