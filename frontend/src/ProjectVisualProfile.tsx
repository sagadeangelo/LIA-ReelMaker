import type { CSSProperties } from "react";

type Props = {
  projectId?: string;
};

const profiles: Record<
  string,
  {
    project: string;
    name: string;
    description: string;
  }
> = {
  construction: {
    project: "Construcci\u00f3n",
    name: "Construcci\u00f3n espectacular",
    description:
      "Obras monumentales, maquinaria realista y " +
      "composiciones cinematogr\u00e1ficas.",
  },
  transformations: {
    project: "Transformaciones",
    name: "Documental hiperrealista",
    description:
      "Transformaciones visuales con materiales " +
      "cre\u00edbles y realismo fotogr\u00e1fico.",
  },
  suspense: {
    project: "Suspenso",
    name: "Misterio y secretos",
    description:
      "Escenarios enigm\u00e1ticos, tensi\u00f3n " +
      "y descubrimientos sorprendentes.",
  },
  "science-fiction": {
    project: "Ciencia ficci\u00f3n",
    name: "Ciencia ficci\u00f3n",
    description:
      "Tecnolog\u00eda futurista, arquitectura avanzada " +
      "y ambientes cinematogr\u00e1ficos.",
  },
};

const panelStyle: CSSProperties = {
  padding: 20,
  borderRadius: 14,
  background: "#111827",
  border: "1px solid #414b61",
  marginBottom: 20,
};

export default function ProjectVisualProfile({
  projectId,
}: Props) {
  const profile = projectId
    ? profiles[projectId]
    : undefined;

  return (
    <section style={panelStyle}>
      <h3 style={{ marginTop: 0 }}>
        LIA Visual Engine 2.0
      </h3>

      {profile ? (
        <>
          <p style={{ color: "#aab4c8", fontSize: 13 }}>
            Perfil cinematogr\u00e1fico autom\u00e1tico
          </p>

          <h4 style={{ marginBottom: 8 }}>
            {profile.name}
          </h4>

          <p style={{ color: "#aab4c8" }}>
            {profile.description}
          </p>

          <p style={{ fontSize: 12, color: "#a29aff" }}>
            Proyecto: {profile.project}
          </p>

          <p style={{ fontSize: 12, color: "#aab4c8" }}>
            Perfil equilibrado RTX 3050 4 GB
          </p>

          <p style={{ fontSize: 12, color: "#aab4c8" }}>
            Integraci\u00f3n visual completada.
            La generaci\u00f3n cinematogr\u00e1fica
            se conectar\u00e1 en el siguiente paso.
          </p>
        </>
      ) : (
        <p style={{ color: "#ffbd80" }}>
          No se encontr\u00f3 un perfil para este proyecto.
        </p>
      )}
    </section>
  );
}
