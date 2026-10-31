
import json
from pathlib import Path


class WorkflowLoader:
    def load(self, path):
        path = Path(path)

        with path.open("r", encoding="utf-8-sig") as file:
            workflow = json.load(file)

        if not isinstance(workflow, dict):
            raise ValueError("El workflow debe ser un objeto JSON.")

        if isinstance(workflow.get("nodes"), list):
            nodes = workflow["nodes"]
            node_types = [
                node.get("type")
                for node in nodes
                if isinstance(node, dict) and node.get("type")
            ]
            format_name = "ui"

        elif workflow and all(
            isinstance(value, dict) and "class_type" in value
            for value in workflow.values()
        ):
            node_types = [
                value["class_type"]
                for value in workflow.values()
            ]
            format_name = "api"

        else:
            raise ValueError("Formato de workflow no reconocido.")

        return {
            "name": path.name,
            "format": format_name,
            "node_count": len(node_types),
            "node_types": sorted(set(node_types)),
        }
