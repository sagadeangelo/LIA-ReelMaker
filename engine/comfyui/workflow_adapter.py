
import json
from pathlib import Path


class WorkflowConversionError(Exception):
    pass


class WorkflowAdapter:
    NON_EXECUTABLE = {"Note"}

    # Widgets de interfaz que no se envian a la API.
    # Se omiten despues del widget indicado.
    UI_WIDGETS_AFTER = {
        "KSampler": {
            "seed": 1,
        },
        "KSamplerAdvanced": {
            "noise_seed": 1,
        },
    }

    def convert(self, workflow_path, object_info=None):
        path = Path(workflow_path)

        with path.open("r", encoding="utf-8-sig") as file:
            workflow = json.load(file)

        if not isinstance(workflow, dict):
            raise WorkflowConversionError(
                "El workflow debe ser un objeto JSON."
            )

        if "nodes" not in workflow:
            if workflow and all(
                isinstance(value, dict)
                and "class_type" in value
                for value in workflow.values()
            ):
                return {
                    "prompt": workflow,
                    "warnings": [],
                    "safe_to_execute": False,
                }

            raise WorkflowConversionError(
                "Formato de workflow no reconocido."
            )

        if object_info is None:
            raise WorkflowConversionError(
                "Se requiere object_info para convertir JSON de interfaz."
            )

        nodes = workflow.get("nodes", [])
        links = workflow.get("links", [])

        if not isinstance(nodes, list) or not isinstance(links, list):
            raise WorkflowConversionError(
                "Estructura de nodos o conexiones invalida."
            )

        link_map = {}

        for link in links:
            if not isinstance(link, list) or len(link) < 6:
                raise WorkflowConversionError(
                    f"Conexion mal formada: {link}"
                )

            link_map[link[0]] = [
                str(link[1]),
                link[2],
            ]

        prompt = {}
        warnings = []

        for node in nodes:
            if not isinstance(node, dict):
                raise WorkflowConversionError(
                    "Nodo mal formado."
                )

            node_id = str(node.get("id"))
            node_type = node.get("type")

            if node_type in self.NON_EXECUTABLE:
                continue

            if node_type not in object_info:
                raise WorkflowConversionError(
                    f"Nodo no instalado: {node_type}"
                )

            definition = object_info[node_type]
            input_schema = definition.get("input", {})

            required = input_schema.get("required", {})
            optional = input_schema.get("optional", {})

            all_inputs = {**required, **optional}

            node_inputs = node.get("inputs", [])
            connected = {}

            for item in node_inputs:
                name = item.get("name")
                link_id = item.get("link")

                if link_id is not None:
                    if link_id not in link_map:
                        raise WorkflowConversionError(
                            f"Conexion inexistente: {link_id}"
                        )

                    connected[name] = link_map[link_id]

            widgets = node.get("widgets_values", [])

            if not isinstance(widgets, list):
                raise WorkflowConversionError(
                    f"Widgets invalidos en nodo {node_id}"
                )

            result_inputs = dict(connected)
            widget_index = 0

            for name, specification in all_inputs.items():
                if name in connected:
                    continue

                if not isinstance(specification, list):
                    continue

                input_type = specification[0]

                is_widget = (
                    input_type in ("INT", "FLOAT", "STRING", "BOOLEAN")
                    or isinstance(input_type, list)
                )

                if not is_widget:
                    continue

                if widget_index >= len(widgets):
                    if name in required:
                        raise WorkflowConversionError(
                            f"Falta widget {name} en nodo {node_id}"
                        )
                    continue

                result_inputs[name] = widgets[widget_index]
                widget_index += 1

                extra = self.UI_WIDGETS_AFTER.get(
                    node_type, {}
                ).get(name, 0)

                widget_index += extra

            for name in required:
                if name not in result_inputs:
                    raise WorkflowConversionError(
                        f"Falta entrada requerida {name} "
                        f"en nodo {node_id} ({node_type})"
                    )

            if widget_index < len(widgets):
                warnings.append(
                    f"Nodo {node_id} ({node_type}): "
                    f"{len(widgets) - widget_index} "
                    "widgets no asignados."
                )

            prompt[node_id] = {
                "class_type": node_type,
                "inputs": result_inputs,
            }

        for node_id, node in prompt.items():
            for name, value in node["inputs"].items():
                if (
                    isinstance(value, list)
                    and len(value) == 2
                    and isinstance(value[0], str)
                    and isinstance(value[1], int)
                    and value[0] not in prompt
                ):
                    raise WorkflowConversionError(
                        f"Nodo {node_id}: referencia inexistente "
                        f"en entrada {name}: {value[0]}"
                    )

        return {
            "prompt": prompt,
            "warnings": warnings,
            "safe_to_execute": False,
        }
