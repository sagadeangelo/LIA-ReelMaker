
from pathlib import Path

import httpx

from engine.comfyui.workflow_adapter import WorkflowAdapter
from engine.comfyui.prompt_validator import PromptValidator


ROOT = Path(__file__).resolve().parents[2]

WORKFLOW = (
    ROOT
    / "templates"
    / "legacy"
    / "LIA-Reels_SD15_Terreno_Original.json"
)


def test_prompt_validation():
    response = httpx.get(
        "http://127.0.0.1:8188/object_info",
        timeout=30,
    )
    response.raise_for_status()

    object_info = response.json()

    adapter = WorkflowAdapter()
    converted = adapter.convert(
        WORKFLOW,
        object_info=object_info,
    )

    validator = PromptValidator()
    result = validator.validate(
        converted["prompt"],
        object_info,
    )

    assert result["checked_nodes"] == 7
    assert result["valid"], result["errors"]
