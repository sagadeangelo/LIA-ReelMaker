
from pathlib import Path

import httpx

from engine.comfyui.client import ComfyUIClient
from engine.comfyui.workflow_adapter import WorkflowAdapter
from engine.comfyui.prompt_validator import PromptValidator
from engine.comfyui.generation_parameters import GenerationParameters


ROOT = Path(__file__).resolve().parents[3]

WORKFLOW = (
    ROOT
    / "templates"
    / "legacy"
    / "LIA-Reels_SD15_Terreno_Original.json"
)


class GenerationService:
    def __init__(self):
        self.comfyui = ComfyUIClient()

    async def prepare_prompt(self, parameters=None):
        if not WORKFLOW.is_file():
            raise FileNotFoundError(
                f"No existe el workflow: {WORKFLOW}"
            )

        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.get(
                f"{self.comfyui.base_url}/object_info"
            )
            response.raise_for_status()
            object_info = response.json()

        converted = WorkflowAdapter().convert(
            WORKFLOW,
            object_info=object_info,
        )

        prompt = converted["prompt"]

        if parameters is not None:
            prompt = GenerationParameters.apply(
                prompt,
                **parameters,
            )

        validation = PromptValidator.validate(
            prompt,
            object_info,
        )

        return prompt, validation

    async def create_test_job(self):
        prompt, validation = await self.prepare_prompt()

        if not validation["valid"]:
            return {
                "submitted": False,
                "workflow": WORKFLOW.name,
                "validation": validation,
            }

        result = await self.comfyui.queue_prompt(prompt)

        return {
            "submitted": bool(result.get("prompt_id")),
            "workflow": WORKFLOW.name,
            "prompt_id": result.get("prompt_id"),
            "validation": validation,
            "comfyui_response": result,
        }

    async def preview_custom_job(self, parameters):
        prompt, validation = await self.prepare_prompt(
            parameters
        )

        return {
            "submitted": False,
            "mode": "preview",
            "workflow": WORKFLOW.name,
            "validation": validation,
            "parameters": {
                "positive_prompt": prompt["2"]["inputs"]["text"],
                "negative_prompt": prompt["3"]["inputs"]["text"],
                "seed": prompt["5"]["inputs"]["seed"],
                "steps": prompt["5"]["inputs"]["steps"],
                "cfg": prompt["5"]["inputs"]["cfg"],
                "sampler_name": prompt["5"]["inputs"]["sampler_name"],
                "scheduler": prompt["5"]["inputs"]["scheduler"],
                "width": prompt["4"]["inputs"]["width"],
                "height": prompt["4"]["inputs"]["height"],
                "batch_size": prompt["4"]["inputs"]["batch_size"],
            },
        }

    async def create_custom_job(self, parameters):
        # Preparar una copia del workflow con los parametros
        # enviados desde React.
        prompt, validation = await self.prepare_prompt(parameters)

        # No enviar trabajos que no pasaron la validacion.
        if not validation["valid"]:
            return {
                "submitted": False,
                "workflow": WORKFLOW.name,
                "validation": validation,
                "error": "El workflow no supero la validacion.",
            }

        # Enviar a ComfyUI solamente despues de validar.
        result = await self.comfyui.queue_prompt(prompt)

        prompt_id = result.get("prompt_id")

        if not prompt_id:
            raise RuntimeError(
                "ComfyUI no devolvio un prompt_id."
            )

        return {
            "submitted": True,
            "mode": "custom",
            "workflow": WORKFLOW.name,
            "prompt_id": prompt_id,
            "validation": validation,
            "comfyui_response": result,
        }


    async def get_job(self, prompt_id):
        history = await self.comfyui.get_history(prompt_id)

        if prompt_id not in history:
            return {
                "prompt_id": prompt_id,
                "status": "pending_or_not_found",
            }

        record = history[prompt_id]
        outputs = record.get("outputs", {})
        images = []

        for node_id, output in outputs.items():
            for image in output.get("images", []):
                images.append({
                    "node_id": node_id,
                    "filename": image.get("filename"),
                    "subfolder": image.get("subfolder", ""),
                    "type": image.get("type"),
                })

        status = record.get("status", {})

        return {
            "prompt_id": prompt_id,
            "status": status.get("status_str", "unknown"),
            "completed": status.get("completed", False),
            "images": images,
            "messages": status.get("messages", []),
        }
