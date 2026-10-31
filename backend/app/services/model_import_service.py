"""
LIA-REELMAKER - Safe model import service.

Only .safetensors files are accepted.
Files are copied to a temporary file and published
without replacing an existing model.
"""

from pathlib import Path
import hashlib
import json
import os
import shutil
import struct
import uuid

from backend.app.services.comfyui_paths_service import (
    ComfyUIPathsService,
    MODEL_CATEGORIES,
)


MAX_MODEL_BYTES = 20 * 1024**3
CHUNK_SIZE = 4 * 1024 * 1024


class ModelImportError(Exception):
    pass


class ModelImportService:

    @staticmethod
    def validate_filename(filename):
        if not isinstance(filename, str):
            raise ModelImportError("Invalid filename")

        if (
            not filename
            or filename in (".", "..")
            or "/" in filename
            or "\\" in filename
            or ":" in filename
            or filename.startswith(".")
            or filename.endswith((" ", "."))
            or any(ord(char) < 32 for char in filename)
            or Path(filename).suffix.lower() != ".safetensors"
        ):
            raise ModelImportError(
                "Only safe .safetensors filenames are accepted"
            )

        return filename

    @staticmethod
    def validate_safetensors(path):
        path = Path(path)

        if not path.is_file():
            raise ModelImportError("Source file not found")

        size = path.stat().st_size

        if size < 10 or size > MAX_MODEL_BYTES:
            raise ModelImportError("Invalid model file size")

        dtype_bytes = {
            "BOOL": 1,
            "U8": 1,
            "I8": 1,
            "F8_E4M3": 1,
            "F8_E5M2": 1,
            "I16": 2,
            "U16": 2,
            "F16": 2,
            "BF16": 2,
            "I32": 4,
            "U32": 4,
            "F32": 4,
            "I64": 8,
            "U64": 8,
            "F64": 8,
        }

        with path.open("rb") as stream:
            raw = stream.read(8)

            if len(raw) != 8:
                raise ModelImportError(
                    "Invalid safetensors header"
                )

            header_length = struct.unpack("<Q", raw)[0]

            if (
                header_length < 2
                or header_length > 100 * 1024 * 1024
                or header_length > size - 8
            ):
                raise ModelImportError(
                    "Invalid safetensors header length"
                )

            try:
                header = json.loads(
                    stream.read(header_length).decode("utf-8")
                )
            except (UnicodeError, json.JSONDecodeError) as error:
                raise ModelImportError(
                    "Invalid safetensors metadata"
                ) from error

        if not isinstance(header, dict):
            raise ModelImportError(
                "Invalid safetensors metadata structure"
            )

        metadata = header.get("__metadata__")

        if metadata is not None:
            if not isinstance(metadata, dict) or not all(
                isinstance(key, str)
                and isinstance(value, str)
                for key, value in metadata.items()
            ):
                raise ModelImportError(
                    "Invalid safetensors metadata"
                )

        data_length = size - 8 - header_length
        intervals = []

        for name, tensor in header.items():
            if name == "__metadata__":
                continue

            if not isinstance(tensor, dict):
                raise ModelImportError(
                    "Invalid tensor descriptor"
                )

            dtype = tensor.get("dtype")
            shape = tensor.get("shape")
            offsets = tensor.get("data_offsets")

            if dtype not in dtype_bytes:
                raise ModelImportError(
                    "Unsupported tensor dtype"
                )

            if not isinstance(shape, list) or not all(
                type(dim) is int and dim >= 0
                for dim in shape
            ):
                raise ModelImportError(
                    "Invalid tensor shape"
                )

            if (
                not isinstance(offsets, list)
                or len(offsets) != 2
                or not all(type(value) is int for value in offsets)
            ):
                raise ModelImportError(
                    "Invalid tensor offsets"
                )

            start, end = offsets

            if start < 0 or end < start or end > data_length:
                raise ModelImportError(
                    "Invalid tensor offsets"
                )

            count = 1

            for dim in shape:
                count *= dim

                if count > MAX_MODEL_BYTES:
                    raise ModelImportError(
                        "Tensor dimensions too large"
                    )

            expected = count * dtype_bytes[dtype]

            if expected != end - start:
                raise ModelImportError(
                    "Tensor size does not match shape"
                )

            intervals.append((start, end))

        if not intervals:
            raise ModelImportError(
                "No tensors found in safetensors file"
            )

        intervals.sort()

        position = 0

        for start, end in intervals:
            if start != position:
                raise ModelImportError(
                    "Tensor data contains gaps or overlaps"
                )

            position = end

        if position != data_length:
            raise ModelImportError(
                "Tensor data length mismatch"
            )

        return size

    @classmethod
    def import_file(
        cls,
        source_path,
        category,
        filename=None,
        models_root=None,
    ):
        if category not in MODEL_CATEGORIES:
            raise ModelImportError("Unsupported model category")

        source = Path(source_path).resolve()

        if not source.is_file():
            raise ModelImportError("Source file not found")

        name = cls.validate_filename(
            filename or source.name
        )

        size = cls.validate_safetensors(source)

        if models_root is None:
            detected = ComfyUIPathsService.detect()

            if not detected["detected"]:
                raise ModelImportError(
                    "ComfyUI installation not detected"
                )

            root = Path(detected["models_root"]).resolve()
        else:
            root = Path(models_root).resolve()

        if not root.is_dir():
            raise ModelImportError(
                "Models directory not found"
            )

        destination_dir = (root / category).resolve()

        if (
            not destination_dir.is_dir()
            or not destination_dir.is_relative_to(root)
        ):
            raise ModelImportError(
                "Invalid destination directory"
            )

        destination = destination_dir / name

        if destination.exists():
            raise ModelImportError(
                "A model with this filename already exists"
            )

        if source == destination:
            raise ModelImportError(
                "Source and destination are identical"
            )

        free_space = shutil.disk_usage(
            destination_dir
        ).free

        if free_space < size + 100 * 1024**2:
            raise ModelImportError(
                "Not enough free disk space"
            )

        temporary = destination_dir / (
            ".lia_import_" + uuid.uuid4().hex + ".tmp"
        )

        digest = hashlib.sha256()

        try:
            with source.open("rb") as input_stream:
                with temporary.open("xb") as output_stream:
                    while True:
                        chunk = input_stream.read(CHUNK_SIZE)

                        if not chunk:
                            break

                        output_stream.write(chunk)
                        digest.update(chunk)

            if temporary.stat().st_size != size:
                raise ModelImportError(
                    "Incomplete model copy"
                )

            # Atomic creation of the final name without
            # overwriting an existing file.
            os.link(temporary, destination)

            return {
                "installed": True,
                "category": category,
                "filename": name,
                "path": str(destination),
                "size_bytes": size,
                "sha256": digest.hexdigest(),
            }

        except FileExistsError as error:
            raise ModelImportError(
                "Model already exists"
            ) from error

        finally:
            if temporary.exists():
                temporary.unlink()
