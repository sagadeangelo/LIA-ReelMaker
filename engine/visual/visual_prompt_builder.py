import json
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
CONFIG_PATH = ROOT / "config" / "visual_profiles.json"


class VisualPromptBuilder:
    """Construye prompts combinando perfiles visuales de LIA."""

    @staticmethod
    def _unique(items):
        result = []
        seen = set()

        for item in items:
            text = str(item).strip()
            key = text.casefold()

            if text and key not in seen:
                seen.add(key)
                result.append(text)

        return result

    @classmethod
    def build(
        cls,
        positive_prompt,
        negative_prompt="",
        styles=None,
    ):
        config = json.loads(
            CONFIG_PATH.read_text(encoding="utf-8")
        )

        profiles = config["profiles"]
        selected = list(styles or [])

        if not selected:
            raise ValueError(
                "Debes seleccionar al menos un estilo visual."
            )

        if len(selected) != len(set(selected)):
            raise ValueError(
                "No se permiten estilos duplicados."
            )

        maximum = config["combination"]["maximum_styles"]

        if len(selected) > maximum:
            raise ValueError(
                f"Maximo de estilos permitidos: {maximum}"
            )

        unknown = [
            style for style in selected
            if style not in profiles
        ]

        if unknown:
            raise ValueError(
                f"Estilos desconocidos: {unknown}"
            )

        positive_parts = [positive_prompt]
        negative_parts = [negative_prompt]

        for style in selected:
            profile = profiles[style]
            positive_parts.extend(profile["positive"])
            negative_parts.extend(profile["negative"])

        negative_parts.extend(
            config.get("global_negative", [])
        )

        separator = config["combination"]["separator"]

        positive = separator.join(
            cls._unique(positive_parts)
        )

        negative = separator.join(
            cls._unique(negative_parts)
        )

        return {
            "positive_prompt": positive,
            "negative_prompt": negative,
            "selected_styles": selected,
            "quality_profile": config["default_quality"],
        }
