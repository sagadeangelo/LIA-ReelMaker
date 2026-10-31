import io
import uuid

import httpx
from fastapi import APIRouter, File, HTTPException, UploadFile

from engine.comfyui.client import ComfyUIClient


router = APIRouter()
comfyui = ComfyUIClient()

MAX_IMAGE_SIZE = 10 * 1024 * 1024

FORMATS = {
    "PNG": ("png", "image/png"),
    "JPEG": ("jpg", "image/jpeg"),
    "WEBP": ("webp", "image/webp"),
}


def detect_image_format(data: bytes):
    if data.startswith(bytes.fromhex("89504e470d0a1a0a")):
        return "PNG"

    if data.startswith(bytes.fromhex("ffd8ff")):
        return "JPEG"

    if (
        len(data) >= 12
        and data[:4] == b"RIFF"
        and data[8:12] == b"WEBP"
    ):
        return "WEBP"

    return None


@router.post("/images/upload")
async def upload_master_image(image: UploadFile = File(...)):
    try:
        data = await image.read(MAX_IMAGE_SIZE + 1)
    finally:
        await image.close()

    if not data:
        raise HTTPException(
            status_code=400,
            detail="La imagen esta vacia.",
        )

    if len(data) > MAX_IMAGE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="La imagen supera el limite de 10 MB.",
        )

    image_format = detect_image_format(data)

    if image_format not in FORMATS:
        raise HTTPException(
            status_code=415,
            detail="Formato no permitido. Usa PNG, JPEG o WebP.",
        )

    extension, mime_type = FORMATS[image_format]

    filename = (
        "lia_master_"
        + uuid.uuid4().hex
        + "."
        + extension
    )

    try:
        async with httpx.AsyncClient(timeout=60.0) as client:
            response = await client.post(
                f"{comfyui.base_url}/upload/image",
                files={
                    "image": (
                        filename,
                        io.BytesIO(data),
                        mime_type,
                    )
                },
                data={
                    "type": "input",
                    "overwrite": "false",
                },
            )

            response.raise_for_status()
            result = response.json()

    except (httpx.HTTPError, ValueError) as error:
        raise HTTPException(
            status_code=502,
            detail=f"Error al cargar imagen en ComfyUI: {error}",
        ) from error

    uploaded_name = result.get("name")

    if not uploaded_name:
        raise HTTPException(
            status_code=502,
            detail="ComfyUI no devolvio el nombre de imagen.",
        )

    return {
        "uploaded": True,
        "filename": uploaded_name,
        "subfolder": result.get("subfolder", ""),
        "type": "input",
        "format": image_format,
        "size_bytes": len(data),
    }
