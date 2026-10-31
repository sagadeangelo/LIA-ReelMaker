
class NodeValidator:
    # Elementos visuales del editor de ComfyUI.
    # No requieren una clase de ejecucion en el backend.
    NON_EXECUTABLE_NODES = {"Note"}

    @classmethod
    def validate(cls, workflow_node_types, available_node_types):
        required = set(workflow_node_types)
        available = set(available_node_types)

        ignored = sorted(required & cls.NON_EXECUTABLE_NODES)
        executable = required - cls.NON_EXECUTABLE_NODES

        missing = sorted(executable - available)
        installed = sorted(executable & available)

        return {
            "compatible_nodes": len(missing) == 0,
            "required_node_types": len(executable),
            "available_node_types": len(installed),
            "ignored_editor_nodes": ignored,
            "missing_nodes": missing,
            "execution_verified": False,
        }
