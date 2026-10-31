
import httpx


class ComfyUIClient:
    def __init__(self, base_url="http://127.0.0.1:8188"):
        self.base_url = base_url.rstrip("/")

    async def get_status(self):
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                response = await client.get(
                    f"{self.base_url}/system_stats"
                )
                response.raise_for_status()
                data = response.json()

            return {
                "connected": True,
                "url": self.base_url,
                "system": data.get("system", {}),
                "devices": data.get("devices", []),
            }

        except httpx.HTTPError as error:
            return {
                "connected": False,
                "url": self.base_url,
                "error": str(error),
            }

    async def get_inventory(self):
        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                response = await client.get(
                    f"{self.base_url}/object_info"
                )
                response.raise_for_status()
                nodes = response.json()

            def options(node_name, input_name):
                node = nodes.get(node_name, {})
                inputs = node.get("input", {})
                required = inputs.get("required", {})
                optional = inputs.get("optional", {})

                definition = required.get(input_name)

                if definition is None:
                    definition = optional.get(input_name)

                if (
                    isinstance(definition, list)
                    and definition
                    and isinstance(definition[0], list)
                ):
                    return definition[0]

                return []

            return {
                "connected": True,
                "total_nodes": len(nodes),
                "models": {
                    "checkpoints": options(
                        "CheckpointLoaderSimple",
                        "ckpt_name",
                    ),
                    "loras": options(
                        "LoraLoader",
                        "lora_name",
                    ),
                    "vae": options(
                        "VAELoader",
                        "vae_name",
                    ),
                    "controlnets": options(
                        "ControlNetLoader",
                        "control_net_name",
                    ),
                    "upscale_models": options(
                        "UpscaleModelLoader",
                        "model_name",
                    ),
                },
                "capabilities": {
                    "rife": any(
                        "RIFE" in name.upper()
                        for name in nodes
                    ),
                    "video_helper_suite": any(
                        name.startswith("VHS_")
                        for name in nodes
                    ),
                    "controlnet": (
                        "ControlNetLoader" in nodes
                    ),
                    "upscale": (
                        "UpscaleModelLoader" in nodes
                    ),
                },
                "node_names": sorted(nodes.keys()),
            }

        except (httpx.HTTPError, ValueError) as error:
            return {
                "connected": False,
                "url": self.base_url,
                "error": str(error),
            }

    async def queue_prompt(self, prompt):
        """
        Envia un workflow en formato API a ComfyUI.

        Devuelve la respuesta del servidor,
        incluyendo prompt_id cuando es aceptado.
        """
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                f"{self.base_url}/prompt",
                json={
                    "prompt": prompt,
                },
            )

            if response.status_code >= 400:
                raise RuntimeError(
                    "ComfyUI rechazo el prompt "
                    f"({response.status_code}): "
                    f"{response.text[:3000]}"
                )

            return response.json()

    async def get_history(self, prompt_id):
        """
        Consulta el historial de un trabajo
        utilizando su prompt_id.
        """
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.get(
                f"{self.base_url}/history/{prompt_id}"
            )

            response.raise_for_status()

            return response.json()
