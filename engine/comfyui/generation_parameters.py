
from copy import deepcopy


class GenerationParameterError(ValueError):
    pass


class GenerationParameters:
    ALLOWED_SAMPLERS = {
        "euler",
        "euler_ancestral",
        "dpmpp_2m",
    }

    ALLOWED_SCHEDULERS = {
        "normal",
        "karras",
        "simple",
    }

    @classmethod
    def apply(
        cls,
        prompt,
        positive_prompt,
        negative_prompt,
        seed=42,
        steps=28,
        cfg=6.5,
        sampler_name="dpmpp_2m",
        scheduler="karras",
    ):
        if not isinstance(positive_prompt, str) or not positive_prompt.strip():
            raise GenerationParameterError(
                "El prompt positivo no puede estar vacio."
            )

        if not isinstance(negative_prompt, str):
            raise GenerationParameterError(
                "El prompt negativo debe ser texto."
            )

        if type(seed) is not int or not 0 <= seed <= 2**64 - 1:
            raise GenerationParameterError(
                "La semilla debe ser un entero valido."
            )

        if type(steps) is not int or not 1 <= steps <= 40:
            raise GenerationParameterError(
                "Steps debe estar entre 1 y 40."
            )

        if type(cfg) not in (int, float) or not 1 <= cfg <= 15:
            raise GenerationParameterError(
                "CFG debe estar entre 1 y 15."
            )

        if sampler_name not in cls.ALLOWED_SAMPLERS:
            raise GenerationParameterError(
                f"Sampler no permitido: {sampler_name}"
            )

        if scheduler not in cls.ALLOWED_SCHEDULERS:
            raise GenerationParameterError(
                f"Scheduler no permitido: {scheduler}"
            )

        result = deepcopy(prompt)

        positive_nodes = [
            node
            for node in result.values()
            if node.get("class_type") == "CLIPTextEncode"
        ]

        sampler_nodes = [
            node
            for node in result.values()
            if node.get("class_type") == "KSampler"
        ]

        if len(positive_nodes) != 2 or len(sampler_nodes) != 1:
            raise GenerationParameterError(
                "Este adaptador requiere dos nodos CLIPTextEncode "
                "y un KSampler."
            )

        # Identificadores verificados del workflow de terreno original.
        if (
            result.get("2", {}).get("class_type") != "CLIPTextEncode"
            or result.get("3", {}).get("class_type") != "CLIPTextEncode"
            or result.get("5", {}).get("class_type") != "KSampler"
            or result.get("4", {}).get("class_type") != "EmptyLatentImage"
        ):
            raise GenerationParameterError(
                "La estructura del workflow no coincide "
                "con la plantilla de terreno original."
            )

        result["2"]["inputs"]["text"] = positive_prompt.strip()
        result["3"]["inputs"]["text"] = negative_prompt.strip()

        sampler = result["5"]["inputs"]
        sampler["seed"] = seed
        sampler["steps"] = steps
        sampler["cfg"] = float(cfg)
        sampler["sampler_name"] = sampler_name
        sampler["scheduler"] = scheduler

        # Perfil inicial para GPU de 4 GB.
        latent = result["4"]["inputs"]
        latent["width"] = 512
        latent["height"] = 768
        latent["batch_size"] = 1

        return result
