"""
LIA-REELMAKER - ComfyUI paths service.

Detects a running local ComfyUI installation on Windows.
Read-only: never creates model folders or writes model files.
"""

from pathlib import Path
import os
import re
import subprocess


MODEL_CATEGORIES = (
    "checkpoints",
    "loras",
    "vae",
    "controlnet",
    "upscale_models",
    "embeddings",
    "clip_vision",
    "diffusion_models",
    "text_encoders",
)


class ComfyUIPathsService:

    @staticmethod
    def _candidate_from_command(command_line):
        if not command_line:
            return None

        match = re.search(
            r'(?:"([^"]*ComfyUI[\\/]+main\.py)"'
            r'|([^\s"]*ComfyUI[\\/]+main\.py))',
            command_line,
            flags=re.IGNORECASE,
        )

        if not match:
            return None

        script = match.group(1) or match.group(2)
        script_path = Path(script)

        if script_path.is_absolute():
            return script_path.parent

        return None

    @staticmethod
    def _candidate_from_executable(executable):
        if not executable:
            return None

        path = Path(executable)

        # Typical portable layout:
        # ComfyUI_windows_portable/python_embeded/python.exe
        # ComfyUI_windows_portable/ComfyUI/models
        if path.parent.name.lower() in (
            "python_embeded",
            "python_embedded",
        ):
            return path.parent.parent / "ComfyUI"

        return None

    @classmethod
    def detect(cls):
        if os.name != "nt":
            return {
                "detected": False,
                "reason": "Windows process detection only",
                "comfyui_root": None,
                "models_root": None,
                "categories": {},
            }

        script = r"""
$connections = Get-NetTCPConnection -LocalPort 8188 -State Listen -ErrorAction SilentlyContinue
foreach ($connection in $connections) {
    $pidValue = $connection.OwningProcess
    $process = Get-CimInstance Win32_Process -Filter "ProcessId = $pidValue"
    if ($process) {
        [PSCustomObject]@{
            ExecutablePath = $process.ExecutablePath
            CommandLine = $process.CommandLine
        } | ConvertTo-Json -Compress
    }
}
"""

        try:
            result = subprocess.run(
                [
                    "powershell.exe",
                    "-NoProfile",
                    "-NonInteractive",
                    "-Command",
                    script,
                ],
                capture_output=True,
                text=True,
                timeout=15,
                check=True,
            )
        except (OSError, subprocess.SubprocessError):
            return {
                "detected": False,
                "reason": "Could not inspect ComfyUI process",
                "comfyui_root": None,
                "models_root": None,
                "categories": {},
            }

        import json

        for line in result.stdout.splitlines():
            try:
                info = json.loads(line)
            except json.JSONDecodeError:
                continue

            candidates = [
                cls._candidate_from_command(
                    info.get("CommandLine")
                ),
                cls._candidate_from_executable(
                    info.get("ExecutablePath")
                ),
            ]

            for candidate in candidates:
                if candidate is None:
                    continue

                root = candidate.resolve()
                models = root / "models"

                if not (
                    root.is_dir()
                    and models.is_dir()
                    and (root / "main.py").is_file()
                ):
                    continue

                categories = {}

                for category in MODEL_CATEGORIES:
                    folder = models / category

                    categories[category] = {
                        "path": str(folder),
                        "exists": folder.is_dir(),
                    }

                return {
                    "detected": True,
                    "reason": None,
                    "comfyui_root": str(root),
                    "models_root": str(models),
                    "categories": categories,
                }

        return {
            "detected": False,
            "reason": "No supported running ComfyUI installation found",
            "comfyui_root": None,
            "models_root": None,
            "categories": {},
        }
