"""
LIA-REELMAKER - Model streaming receiver.

Receives raw binary data in chunks.
Does not install models or modify ComfyUI.
"""

from pathlib import Path
import shutil
import tempfile

from backend.app.services.model_import_service import (
    MAX_MODEL_BYTES,
    ModelImportError,
)


class ModelStreamError(Exception):
    pass


class ModelStreamService:

    @staticmethod
    async def receive(
        chunks,
        filename,
        max_bytes=MAX_MODEL_BYTES,
        temporary_root=None,
    ):
        from backend.app.services.model_import_service import (
            ModelImportService,
        )

        filename = ModelImportService.validate_filename(
            filename
        )

        if (
            type(max_bytes) is not int
            or max_bytes <= 0
            or max_bytes > MAX_MODEL_BYTES
        ):
            raise ModelStreamError(
                "Invalid upload size limit"
            )

        if temporary_root is None:
            temporary_root = tempfile.gettempdir()

        temporary_root = Path(temporary_root).resolve()

        if not temporary_root.is_dir():
            raise ModelStreamError(
                "Temporary directory unavailable"
            )

        free_space = shutil.disk_usage(
            temporary_root
        ).free

        if free_space < 100 * 1024**2:
            raise ModelStreamError(
                "Not enough temporary disk space"
            )

        total = 0

        with tempfile.TemporaryDirectory(
            prefix="lia_model_",
            dir=temporary_root,
        ) as temporary_dir:

            path = Path(temporary_dir) / filename

            with path.open("xb") as output:
                async for chunk in chunks:
                    if not isinstance(chunk, bytes):
                        raise ModelStreamError(
                            "Invalid upload chunk"
                        )

                    total += len(chunk)

                    if total > max_bytes:
                        raise ModelStreamError(
                            "Upload exceeds size limit"
                        )

                    # Check available space before each write.
                    # Keep a 100 MiB safety reserve.
                    available = shutil.disk_usage(
                        temporary_root
                    ).free

                    if available < len(chunk) + 100 * 1024**2:
                        raise ModelStreamError(
                            "Not enough disk space during upload"
                        )

                    output.write(chunk)

            try:
                ModelImportService.validate_safetensors(
                    path
                )
            except ModelImportError as error:
                raise ModelStreamError(
                    str(error)
                ) from error

            yield {
                "path": path,
                "filename": filename,
                "size_bytes": total,
            }
