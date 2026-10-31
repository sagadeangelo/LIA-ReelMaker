
class PromptValidator:
    @staticmethod
    def validate(prompt, object_info):
        errors = []
        checked_nodes = 0
        checked_connections = 0

        if not isinstance(prompt, dict) or not prompt:
            return {
                "valid": False,
                "checked_nodes": 0,
                "checked_connections": 0,
                "errors": ["El prompt esta vacio o es invalido."],
            }

        for node_id, node in prompt.items():
            node_type = node.get("class_type")
            inputs = node.get("inputs", {})

            if node_type not in object_info:
                errors.append(
                    f"Nodo {node_id}: tipo desconocido {node_type}"
                )
                continue

            checked_nodes += 1

            definition = object_info[node_type]
            schema = definition.get("input", {})

            required = schema.get("required", {})
            optional = schema.get("optional", {})
            definitions = {**required, **optional}

            for name in required:
                if name not in inputs:
                    errors.append(
                        f"Nodo {node_id}: falta entrada {name}"
                    )

            for name, value in inputs.items():
                if name not in definitions:
                    errors.append(
                        f"Nodo {node_id}: entrada desconocida {name}"
                    )
                    continue

                specification = definitions[name]
                expected_type = specification[0]

                is_connection = (
                    isinstance(value, list)
                    and len(value) == 2
                    and isinstance(value[0], str)
                    and type(value[1]) is int
                )

                if is_connection:
                    source_id, output_index = value

                    if source_id not in prompt:
                        errors.append(
                            f"Nodo {node_id}: origen inexistente "
                            f"{source_id}"
                        )
                        continue

                    source_type = prompt[source_id]["class_type"]
                    source_definition = object_info.get(
                        source_type, {}
                    )

                    outputs = source_definition.get("output", [])

                    if output_index < 0 or output_index >= len(outputs):
                        errors.append(
                            f"Nodo {node_id}: salida {output_index} "
                            f"inexistente en nodo {source_id}"
                        )
                        continue

                    actual_type = outputs[output_index]

                    if actual_type != expected_type:
                        errors.append(
                            f"Nodo {node_id}: entrada {name} "
                            f"espera {expected_type}, "
                            f"pero nodo {source_id} "
                            f"entrega {actual_type}"
                        )
                    else:
                        checked_connections += 1

                    continue

                if isinstance(expected_type, list):
                    if value not in expected_type:
                        errors.append(
                            f"Nodo {node_id}: valor invalido "
                            f"para {name}: {value}"
                        )

                elif expected_type == "INT":
                    if type(value) is not int:
                        errors.append(
                            f"Nodo {node_id}: {name} debe ser INT"
                        )

                elif expected_type == "FLOAT":
                    if type(value) not in (int, float):
                        errors.append(
                            f"Nodo {node_id}: {name} debe ser FLOAT"
                        )

                elif expected_type == "STRING":
                    if not isinstance(value, str):
                        errors.append(
                            f"Nodo {node_id}: {name} debe ser STRING"
                        )

                elif expected_type == "BOOLEAN":
                    if type(value) is not bool:
                        errors.append(
                            f"Nodo {node_id}: {name} debe ser BOOLEAN"
                        )

                else:
                    errors.append(
                        f"Nodo {node_id}: {name} "
                        f"requiere conexion {expected_type}"
                    )

        return {
            "valid": len(errors) == 0,
            "checked_nodes": checked_nodes,
            "checked_connections": checked_connections,
            "errors": errors,
        }
