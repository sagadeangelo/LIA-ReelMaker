from fastapi import Request
from pathlib import Path

from fastapi import File, Form, HTTPException, UploadFile
from backend.app.services.model_import_service import (
    ModelImportService,
    ModelImportError,
)
import tempfile

"""
LIA-REELMAKER - Hardware API.
"""

from fastapi import APIRouter

from backend.app.services.hardware_service import HardwareService
from backend.app.services.comfyui_paths_service import ComfyUIPathsService


router = APIRouter(
    prefix="/hardware",
    tags=["Hardware"],
)


@router.get("/devices")
def get_hardware_devices():
    return HardwareService.get_hardware_info()



@router.get("/comfyui/paths")
def get_comfyui_paths():
    return ComfyUIPathsService.detect()



@router.post("/models/import")
async def import_model(
    category: str = Form(...),
    file: UploadFile = File(...),
):
    if category not in ("checkpoints", "loras"):
        raise HTTPException(
            status_code=400,
            detail="Only checkpoints and loras are supported",
        )

    try:
        filename = ModelImportService.validate_filename(
            file.filename
        )
    except ModelImportError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error),
        )

    from backend.app.services.model_import_service import (
        MAX_MODEL_BYTES,
        CHUNK_SIZE,
    )

    try:
        with tempfile.TemporaryDirectory() as temporary_dir:
            source = Path(temporary_dir) / filename

            total = 0

            with source.open("xb") as output:
                while True:
                    chunk = await file.read(CHUNK_SIZE)

                    if not chunk:
                        break

                    total += len(chunk)

                    if total > MAX_MODEL_BYTES:
                        raise HTTPException(
                            status_code=413,
                            detail="Model file exceeds size limit",
                        )

                    output.write(chunk)

            try:
                return ModelImportService.import_file(
                    source_path=source,
                    category=category,
                )
            except ModelImportError as error:
                raise HTTPException(
                    status_code=400,
                    detail=str(error),
                )
    finally:
        await file.close()


@router.post("/models/import-stream")
async def import_model_stream(request: Request):
    """
    Validate a streamed Safetensors upload.

    This endpoint DOES NOT install models in ComfyUI.
    """

    from backend.app.services.model_stream_service import (
        ModelStreamService,
        ModelStreamError,
    )

    category = request.query_params.get("category")
    filename = request.query_params.get("filename")

    if category not in ("checkpoints", "loras"):
        raise HTTPException(
            status_code=400,
            detail="Only checkpoints and loras are supported",
        )

    if not filename:
        raise HTTPException(
            status_code=400,
            detail="Filename is required",
        )

    content_type = request.headers.get(
        "content-type", ""
    ).split(";")[0].strip().lower()

    if content_type != "application/octet-stream":
        raise HTTPException(
            status_code=415,
            detail="Binary upload required",
        )

    try:
        async for result in ModelStreamService.receive(
            chunks=request.stream(),
            filename=filename,
        ):
            return {
                "validated": True,
                "installed": False,
                "category": category,
                "filename": result["filename"],
                "size_bytes": result["size_bytes"],
            }

    except ModelStreamError as error:
        message = str(error)

        if "size limit" in message:
            status = 413
        elif "disk space" in message:
            status = 507
        else:
            status = 400

        raise HTTPException(
            status_code=status,
            detail=message,
        )

    except ModelImportError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error),
        )
