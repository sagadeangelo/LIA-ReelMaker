
import json
import sys
from collections import Counter
from pathlib import Path

import httpx


ROOT = Path(__file__).resolve().parents[1]

WORKFLOW = (
    ROOT
    / "templates"
    / "legacy"
    / "LIA-Reels_SD15_Terreno_Original.json"
)


def main():
    if not WORKFLOW.is_file():
        print(f"No existe: {WORKFLOW}")
        sys.exit(1)

    with WORKFLOW.open("r", encoding="utf-8-sig") as file:
        data = json.load(file)

    try:
        response = httpx.get(
            "http://127.0.0.1:8188/object_info",
            timeout=30,
        )
        response.raise_for_status()
        object_info = response.json()
    except (httpx.HTTPError, ValueError) as error:
        print(f"No se pudo consultar ComfyUI: {error}")
        sys.exit(1)

    print("\n=== LIA-REELMAKER WORKFLOW INSPECTOR ===")
    print(f"Archivo: {WORKFLOW.name}")
    print(f"Nodos: {len(data['nodes'])}")

    counts = Counter(
        node.get("type", "UNKNOWN")
        for node in data["nodes"]
    )

    print("\nTIPOS DE NODOS:")
    for node_type, count in sorted(counts.items()):
        print(f"  {node_type}: {count}")

    print("\nDETALLE DE NODOS:")

    for node in data["nodes"]:
        node_type = node.get("type")
        node_id = node.get("id")

        definition = object_info.get(node_type, {})
        input_definitions = definition.get("input", {})

        required = input_definitions.get("required", {})
        optional = input_definitions.get("optional", {})

        print(f"\n--- Nodo {node_id}: {node_type} ---")
        print("Entradas del JSON:")

        for item in node.get("inputs", []):
            print(
                f"  {item.get('name')}: "
                f"link={item.get('link')}"
            )

        print("Widgets del JSON:")
        print(
            json.dumps(
                node.get("widgets_values", []),
                ensure_ascii=False,
                indent=2,
            )
        )

        print("Entradas requeridas por ComfyUI:")
        for name, value in required.items():
            print(f"  {name}: {value}")

        print("Entradas opcionales:")
        for name, value in optional.items():
            print(f"  {name}: {value}")


if __name__ == "__main__":
    main()
