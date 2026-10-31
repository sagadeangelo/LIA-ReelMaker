
from pathlib import Path

import httpx
import pytest

from engine.comfyui.workflow_adapter import WorkflowAdapter
from engine.comfyui.generation_parameters import (
    GenerationParameters,
    GenerationParameterError,
)


ROOT = Path(__file__).resolve().parents[2]

WORKFLOW = (
    ROOT
    / "templates"
    / "legacy"
    / "LIA-Reels_SD15_Terreno_Original.json"
)


def test_custom_generation_parameters():
    response = httpx.get(
        "http://127.0.0.1:8188/object_info",
        timeout=30,
    )
    response.raise_for_status()

    original = WorkflowAdapter().convert(
        WORKFLOW,
        object_info=response.json(),
    )["prompt"]

    modified = GenerationParameters.apply(
        original,
        positive_prompt="Cinematic forest clearing",
        negative_prompt="blurry, cartoon",
        seed=12345,
        steps=28,
        cfg=6.5,
        sampler_name="dpmpp_2m",
        scheduler="karras",
    )

    assert modified["2"]["inputs"]["text"] == (
        "Cinematic forest clearing"
    )
    assert modified["3"]["inputs"]["text"] == (
        "blurry, cartoon"
    )

    sampler = modified["5"]["inputs"]

    assert sampler["seed"] == 12345
    assert sampler["steps"] == 28
    assert sampler["cfg"] == 6.5
    assert sampler["sampler_name"] == "dpmpp_2m"
    assert sampler["scheduler"] == "karras"

    assert modified["4"]["inputs"]["width"] == 512
    assert modified["4"]["inputs"]["height"] == 768
    assert modified["4"]["inputs"]["batch_size"] == 1

    # El workflow original no debe modificarse.
    assert original["5"]["inputs"]["seed"] == 42


def test_reject_invalid_steps():
    with pytest.raises(GenerationParameterError):
        GenerationParameters.apply(
            {},
            positive_prompt="Test",
            negative_prompt="",
            steps=100,
        )
