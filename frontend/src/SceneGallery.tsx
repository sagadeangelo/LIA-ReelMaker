
import { useEffect, useState } from "react";
import { SCENE_ASSIGNMENTS_UPDATED } from "./sceneAssignments";

export type HistoryRecord = {
  promptId: string;
  projectId: string;
  createdAt: string;
};

type GeneratedImage = {
  node_id: string;
  filename: string;
  subfolder: string;
  type: string;
};

type JobResponse = {
  prompt_id: string;
  status: string;
  completed?: boolean;
  images?: GeneratedImage[];
};

type SceneAssignment = {
  sceneNumber: number;
  promptId: string;
  filename: string;
  subfolder: string;
};

type Props = {
  projectId: string;
  history: HistoryRecord[];
  selectedJobId: string;
  onSelectJob: (promptId: string) => void;
};

const SCENE_STORAGE_KEY = "lia-reelmaker-scene-assignments";

function imageUrl(image: GeneratedImage): string {
  const params = new URLSearchParams({
    filename: image.filename,
    subfolder: image.subfolder,
  });

  return `/api/generation/images/view?${params.toString()}`;
}

function loadAssignments(): Record<string, SceneAssignment[]> {
  try {
    const raw = localStorage.getItem(SCENE_STORAGE_KEY);

    if (!raw) return {};

    const data: unknown = JSON.parse(raw);

    if (
      typeof data !== "object" ||
      data === null ||
      Array.isArray(data)
    ) {
      return {};
    }

    return data as Record<string, SceneAssignment[]>;
  } catch {
    return {};
  }
}

export default function SceneGallery({
  projectId,
  history,
  selectedJobId,
  onSelectJob,
}: Props) {
  const [imagesByJob, setImagesByJob] = useState<
    Record<string, GeneratedImage[]>
  >({});

  const [assignments, setAssignments] = useState<
    Record<string, SceneAssignment[]>
  >(loadAssignments);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    function refreshAssignments() {
      setAssignments(loadAssignments());
    }

    window.addEventListener(
      SCENE_ASSIGNMENTS_UPDATED,
      refreshAssignments
    );

    return () => {
      window.removeEventListener(
        SCENE_ASSIGNMENTS_UPDATED,
        refreshAssignments
      );
    };
  }, []);

  const projectAssignments = assignments[projectId] ?? [];

  useEffect(() => {
    const controller = new AbortController();

    async function loadImages() {
      setLoading(true);
      setError("");

      try {
        const results = await Promise.all(
          history.map(async (record) => {
            const response = await fetch(
              `/api/generation/jobs/${encodeURIComponent(
                record.promptId
              )}`,
              { signal: controller.signal }
            );

            if (!response.ok) {
              throw new Error(
                `Error HTTP ${response.status}`
              );
            }

            const data = (await response.json()) as JobResponse;

            return {
              promptId: record.promptId,
              images: data.images ?? [],
            };
          })
        );

        if (controller.signal.aborted) return;

        const next: Record<string, GeneratedImage[]> = {};

        for (const result of results) {
          next[result.promptId] = result.images;
        }

        setImagesByJob(next);
      } catch (err) {
        if (controller.signal.aborted) return;

        setError(
          err instanceof Error
            ? err.message
            : "No se pudieron cargar las miniaturas."
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadImages();

    return () => controller.abort();
  }, [history]);

  function assignScene(
    sceneNumber: number,
    promptId: string,
    image: GeneratedImage
  ) {
    const assignment: SceneAssignment = {
      sceneNumber,
      promptId,
      filename: image.filename,
      subfolder: image.subfolder,
    };

    setAssignments((current) => {
      const existing = current[projectId] ?? [];

      const updated = [
        ...existing.filter(
          (item) => item.sceneNumber !== sceneNumber
        ),
        assignment,
      ].sort((a, b) => a.sceneNumber - b.sceneNumber);

      const next = {
        ...current,
        [projectId]: updated,
      };

      try {
        localStorage.setItem(
          SCENE_STORAGE_KEY,
          JSON.stringify(next)
        );
      } catch {
        // Se conserva el estado durante la sesion.
      }

      return next;
    });
  }

  function removeScene(sceneNumber: number) {
    setAssignments((current) => {
      const next = {
        ...current,
        [projectId]: (current[projectId] ?? []).filter(
          (item) => item.sceneNumber !== sceneNumber
        ),
      };

      try {
        localStorage.setItem(
          SCENE_STORAGE_KEY,
          JSON.stringify(next)
        );
      } catch {
        // Se conserva el estado durante la sesion.
      }

      return next;
    });
  }

  return (
    <section
      style={{
        marginTop: 24,
        padding: 24,
        background: "#171d29",
        border: "1px solid #30394a",
        borderRadius: 16,
      }}
    >
      <span className="eyebrow">MÓDULO 09</span>
      <h3>Galería de imágenes y escenas</h3>

      <p style={{ color: "#aab4c8" }}>
        Selecciona imágenes generadas para construir
        las escenas del reel.
      </p>

      {loading && (
        <p style={{ color: "#a29aff" }}>
          Cargando miniaturas...
        </p>
      )}

      {error && (
        <p role="alert" style={{ color: "#ff9b9b" }}>
          {error}
        </p>
      )}

      {history.length === 0 && (
        <p style={{ color: "#aab4c8" }}>
          Genera una imagen para comenzar tu galería.
        </p>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fill, minmax(min(100%, 210px), 1fr))",
          gap: 16,
          marginTop: 20,
        }}
      >
        {history.flatMap((record) =>
          (imagesByJob[record.promptId] ?? []).map((image) => {
            const isSelected =
              selectedJobId === record.promptId;

            return (
              <article
                key={`${record.promptId}-${image.filename}`}
                style={{
                  background: "#0c1018",
                  border: isSelected
                    ? "2px solid #7868ff"
                    : "1px solid #30394a",
                  borderRadius: 12,
                  overflow: "hidden",
                }}
              >
                <button
                  type="button"
                  onClick={() =>
                    onSelectJob(record.promptId)
                  }
                  style={{
                    display: "block",
                    width: "100%",
                    padding: 0,
                    border: "none",
                    background: "transparent",
                    cursor: "pointer",
                  }}
                >
                  <img
                    src={imageUrl(image)}
                    alt={image.filename}
                    loading="lazy"
                    style={{
                      width: "100%",
                      aspectRatio: "2 / 3",
                      objectFit: "cover",
                      display: "block",
                    }}
                  />
                </button>

                <div style={{ padding: 12 }}>
                  <p
                    style={{
                      fontSize: 12,
                      overflowWrap: "anywhere",
                      color: "#aab4c8",
                    }}
                  >
                    {image.filename}
                  </p>

                  <label
                    style={{
                      display: "block",
                      fontSize: 12,
                      marginBottom: 8,
                    }}
                  >
                    Asignar a escena
                  </label>

                  <select
                    defaultValue=""
                    aria-label={`Asignar ${image.filename} a escena`}
                    onChange={(event) => {
                      const number = Number(event.target.value);

                      if (number > 0) {
                        assignScene(
                          number,
                          record.promptId,
                          image
                        );
                      }

                      event.target.value = "";
                    }}
                    style={{
                      width: "100%",
                      padding: 10,
                      borderRadius: 8,
                      background: "#242c3b",
                      color: "#ffffff",
                      border: "1px solid #414b61",
                    }}
                  >
                    <option value="">
                      Seleccionar escena...
                    </option>

                    {Array.from(
                      { length: 20 },
                      (_, index) => index + 1
                    ).map((number) => (
                      <option key={number} value={number}>
                        Escena {number}
                      </option>
                    ))}
                  </select>
                </div>
              </article>
            );
          })
        )}
      </div>

      <div
        style={{
          marginTop: 28,
          padding: 20,
          background: "#0c1018",
          borderRadius: 12,
        }}
      >
        <h3>Escenas seleccionadas</h3>

        {projectAssignments.length === 0 ? (
          <p style={{ color: "#aab4c8" }}>
            Todavía no hay imágenes asignadas.
          </p>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fill, minmax(min(100%, 170px), 1fr))",
              gap: 14,
            }}
          >
            {projectAssignments.map((item) => (
              <article
                key={item.sceneNumber}
                style={{
                  background: "#171d29",
                  border: "1px solid #30394a",
                  borderRadius: 10,
                  overflow: "hidden",
                }}
              >
                <img
                  src={imageUrl({
                    node_id: "",
                    filename: item.filename,
                    subfolder: item.subfolder,
                    type: "output",
                  })}
                  alt={`Escena ${item.sceneNumber}`}
                  style={{
                    width: "100%",
                    aspectRatio: "2 / 3",
                    objectFit: "cover",
                    display: "block",
                  }}
                />

                <div style={{ padding: 12 }}>
                  <strong>Escena {item.sceneNumber}</strong>

                  <button
                    type="button"
                    onClick={() =>
                      removeScene(item.sceneNumber)
                    }
                    style={{
                      display: "block",
                      marginTop: 10,
                      padding: "8px 12px",
                      borderRadius: 8,
                      border: "1px solid #703e48",
                      background: "#3b2028",
                      color: "#ffb6c0",
                      cursor: "pointer",
                    }}
                  >
                    Quitar
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
