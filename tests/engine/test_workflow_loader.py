
from pathlib import Path

import httpx

from engine.comfyui.workflow_adapter import WorkflowAdapter


ROOT = Path(__file__).resolve().parents[2]

WORKFLOW = (
    ROOT
    / "templates"
    / "legacy"
    / "LIA-Reels_SD15_Terreno_Original.json"
)


def test_workflow_conversion():
    response = httpx.get(
        "http://127.0.0.1:8188/object_info",
        timeout=30,
    )
    response.raise_for_status()

    adapter = WorkflowAdapter()
    result = adapter.convert(
        WORKFLOW,
        object_info=response.json(),
    )

    prompt = result["prompt"]

    assert len(prompt) == 7

    assert prompt["1"]["inputs"]["ckpt_name"] == (
        "v1-5-pruned-emaonly-fp16.safetensors"
    )

    assert prompt["4"]["inputs"] == {
        "width": 512,
        "height": 768,
        "batch_size": 1,
    }

    sampler = prompt["5"]["inputs"]

    assert sampler["seed"] == 42
    assert sampler["steps"] == 20
    assert sampler["cfg"] == 7.0
    assert sampler["sampler_name"] == "euler"
    assert sampler["scheduler"] == "normal"
    assert sampler["denoise"] == 1.0

    assert "fixed" not in sampler.values()

    assert result["safe_to_execute"] is False
