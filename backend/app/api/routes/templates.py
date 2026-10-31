
from fastapi import APIRouter

from engine.workflows.registry import WorkflowRegistry
from engine.comfyui.client import ComfyUIClient
from engine.comfyui.node_validator import NodeValidator


router = APIRouter(prefix="/templates", tags=["Templates"])

registry = WorkflowRegistry()
comfyui = ComfyUIClient()


@router.get("")
def list_templates():
    templates = registry.list_templates()

    return {
        "total": len(templates),
        "templates": templates,
    }


@router.get("/compatibility")
async def check_compatibility():
    templates = registry.list_templates()
    inventory = await comfyui.get_inventory()

    if not inventory.get("connected"):
        return {
            "connected": False,
            "error": inventory.get("error", "ComfyUI no disponible"),
        }

    available_nodes = inventory.get("node_names", [])
    results = []

    for template in templates:
        result = {
            "name": template["name"],
            "category": template["category"],
            "valid": template["valid"],
        }

        if template["valid"]:
            result.update(
                NodeValidator.validate(
                    template["node_types"],
                    available_nodes,
                )
            )
        else:
            result["error"] = template["error"]

        results.append(result)

    return {
        "connected": True,
        "total": len(results),
        "templates": results,
    }
