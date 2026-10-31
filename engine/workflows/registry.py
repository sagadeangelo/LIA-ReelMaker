
from pathlib import Path

from engine.workflows.loader import WorkflowLoader


PROJECT_ROOT = Path(__file__).resolve().parents[2]
TEMPLATES_DIR = PROJECT_ROOT / "templates"


class WorkflowRegistry:
    def __init__(self):
        self.loader = WorkflowLoader()

    def list_templates(self):
        templates = []

        for path in sorted(TEMPLATES_DIR.rglob("*.json")):
            if path.name in ("manifest.json", "registry.json"):
                continue

            try:
                workflow = self.loader.load(path)

                templates.append({
                    "id": path.stem,
                    "name": path.name,
                    "category": path.parent.name,
                    "path": str(path.relative_to(PROJECT_ROOT)),
                    "format": workflow["format"],
                    "node_count": workflow["node_count"],
                    "node_types": workflow["node_types"],
                    "valid": True,
                })

            except (ValueError, OSError) as error:
                templates.append({
                    "id": path.stem,
                    "name": path.name,
                    "category": path.parent.name,
                    "path": str(path.relative_to(PROJECT_ROOT)),
                    "valid": False,
                    "error": str(error),
                })

        return templates
