from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from engine.visual.visual_prompt_builder import VisualPromptBuilder


router = APIRouter(
    prefix="/generation/visual",
    tags=["Visual Engine"],
)


class VisualPreviewRequest(BaseModel):
    positive_prompt: str = Field(min_length=1, max_length=4000)
    negative_prompt: str = Field(default="", max_length=4000)
    styles: list[str] = Field(min_length=1, max_length=5)


@router.post("/preview")
def preview_visual_prompt(request: VisualPreviewRequest):
    try:
        result = VisualPromptBuilder.build(
            positive_prompt=request.positive_prompt,
            negative_prompt=request.negative_prompt,
            styles=request.styles,
        )

        if (
            len(result["positive_prompt"]) > 4000
            or len(result["negative_prompt"]) > 4000
        ):
            raise ValueError(
                "El prompt combinado supera los 4000 caracteres."
            )

        return {
            "success": True,
            "engine": "LIA Visual Engine 2.0",
            "submitted": False,
            **result,
        }

    except ValueError as error:
        raise HTTPException(
            status_code=422,
            detail=str(error),
        ) from error
