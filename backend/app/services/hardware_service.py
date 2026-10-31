"""
LIA-REELMAKER
Hardware detection service.

Read-only detection of NVIDIA GPUs.
No generation or GPU allocation is performed.
"""

import csv
import io
import platform
import shutil
import subprocess


class HardwareService:

    @staticmethod
    def get_nvidia_devices():
        executable = shutil.which("nvidia-smi")

        if not executable:
            return []

        command = [
            executable,
            "--query-gpu=index,name,memory.total,memory.free,driver_version",
            "--format=csv,noheader,nounits",
        ]

        try:
            result = subprocess.run(
                command,
                capture_output=True,
                text=True,
                timeout=15,
                check=True,
            )
        except (
            OSError,
            subprocess.SubprocessError,
        ):
            return []

        devices = []

        reader = csv.reader(io.StringIO(result.stdout))

        for row in reader:
            if len(row) != 5:
                continue

            try:
                index = int(row[0].strip())
                name = row[1].strip()
                total_mb = int(row[2].strip())
                free_mb = int(row[3].strip())
                driver = row[4].strip()
            except (ValueError, TypeError):
                continue

            devices.append({
                "index": index,
                "name": name,
                "vendor": "NVIDIA",
                "backend": "cuda",
                "vram_total_mb": total_mb,
                "vram_free_mb": free_mb,
                "vram_used_mb": max(0, total_mb - free_mb),
                "driver_version": driver,
            })

        return devices

    @classmethod
    def get_hardware_info(cls):
        devices = cls.get_nvidia_devices()

        return {
            "platform": platform.system(),
            "architecture": platform.machine(),
            "nvidia_available": bool(devices),
            "gpu_count": len(devices),
            "devices": devices,
        }
