
from pathlib import Path

import httpx

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import Response
from pydantic import BaseModel, Field

from engine.comfyui.client import ComfyUIClient
from engine.comfyui.generation_parameters import GenerationParameterError
from engine.comfyui.workflow_adapter import WorkflowConversionError
from backend.app.services.generation_service import GenerationService


router = APIRouter(
    prefix="/generation",
    tags=["Generation"],
)

comfyui = ComfyUIClient()
generation_service = GenerationService()


class CustomGenerationRequest(BaseModel):
    positive_prompt: str = Field(min_length=1, max_length=4000)
    negative_prompt: str = Field(default="", max_length=4000)
    seed: int = Field(default=42, ge=0, le=2**64 - 1)
    steps: int = Field(default=28, ge=1, le=40)
    cfg: float = Field(default=6.5, ge=1, le=15)
    sampler_name: str = "dpmpp_2m"
    scheduler: str = "karras"


@router.get("/comfyui/status")
async def comfyui_status():
    return await comfyui.get_status()


@router.get("/comfyui/inventory")
async def comfyui_inventory():
    return await comfyui.get_inventory()


@router.post("/jobs/test")
async def create_test_job():
    try:
        return await generation_service.create_test_job()
    except (
        httpx.HTTPError,
        RuntimeError,
        ValueError,
        OSError,
    ) as error:
        raise HTTPException(
            status_code=502,
            detail=str(error),
        ) from error


@router.post("/jobs/preview")
async def preview_custom_job(
    request: CustomGenerationRequest,
):
    try:
        return await generation_service.preview_custom_job(
            request.model_dump()
        )
    except GenerationParameterError as error:
        raise HTTPException(
            status_code=422,
            detail=str(error),
        ) from error
    except (
        httpx.HTTPError,
        WorkflowConversionError,
        OSError,
    ) as error:
        raise HTTPException(
            status_code=502,
            detail=str(error),
        ) from error

@router.post("/jobs/custom")
async def create_custom_job(
    request: CustomGenerationRequest,
):
    try:
        result = await generation_service.create_custom_job(
            request.model_dump()
        )

        if not result["submitted"]:
            raise HTTPException(
                status_code=422,
                detail=result,
            )

        return result

    except GenerationParameterError as error:
        raise HTTPException(
            status_code=422,
            detail=str(error),
        ) from error

    except (
        httpx.HTTPError,
        WorkflowConversionError,
        RuntimeError,
        OSError,
    ) as error:
        raise HTTPException(
            status_code=502,
            detail=str(error),
        ) from error




@router.get("/jobs/{prompt_id}")
async def get_job(prompt_id: str):
    try:
        return await generation_service.get_job(prompt_id)
    except (httpx.HTTPError, RuntimeError) as error:
        raise HTTPException(
            status_code=502,
            detail=str(error),
        ) from error


@router.get("/images/view")
async def view_image(
    filename: str = Query(...),
    subfolder: str = Query(default=""),
):
    if (
        not filename
        or Path(filename).name != filename
        or "\\" in filename
        or "/" in filename
        or not filename.lower().endswith(".png")
    ):
        raise HTTPException(
            status_code=400,
            detail="Nombre de archivo invalido.",
        )

    parts = subfolder.replace("\\", "/").split("/")

    if any(part in ("..", ".") for part in parts):
        raise HTTPException(
            status_code=400,
            detail="Subcarpeta invalida.",
        )

    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.get(
                f"{comfyui.base_url}/view",
                params={
                    "filename": filename,
                    "subfolder": subfolder,
                    "type": "output",
                },
            )
            response.raise_for_status()

        content_type = response.headers.get(
            "content-type", ""
        )

        if not content_type.lower().startswith("image/png"):
            raise HTTPException(
                status_code=502,
                detail="ComfyUI no devolvio una imagen PNG.",
            )

        return Response(
            content=response.content,
            media_type="image/png",
        )

    except httpx.HTTPStatusError as error:
        raise HTTPException(
            status_code=502,
            detail=(
                "ComfyUI no pudo recuperar la imagen: "
                f"{error.response.status_code}"
            ),
        ) from error

    except httpx.RequestError as error:
        raise HTTPException(
            status_code=502,
            detail=f"Error de conexion con ComfyUI: {error}",
        ) from error
