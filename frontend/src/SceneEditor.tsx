
import { useEffect, useState } from "react";
import { SCENE_ASSIGNMENTS_UPDATED } from "./sceneAssignments";
import type { CSSProperties } from "react";

type SceneAssignment = {
  sceneNumber: number;
  promptId: string;
  filename: string;
  subfolder: string;
};

type SceneConfig = {
  sceneNumber: number;
  title: string;
  description: string;
  duration: number;
  cameraMovement: string;
  continuity: string;
};

type Props = {
  projectId: string;
};

type StoredConfigs = Record<string, SceneConfig[]>;
type StoredAssignments = Record<string, SceneAssignment[]>;

const CONFIG_KEY = "lia-reelmaker-scene-configs";
const ASSIGNMENT_KEY = "lia-reelmaker-scene-assignments";

const inputStyle: CSSProperties = {
  boxSizing: "border-box",
  width: "100%",
  padding: 12,
  borderRadius: 10,
  border: "1px solid #414b61",
  background: "#0c1018",
  color: "#f3f5fa",
  font: "inherit",
};

const labelStyle: CSSProperties = {
  display: "block",
  marginBottom: 8,
  color: "#aab4c8",
  fontSize: 13,
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function defaultScene(sceneNumber: number): SceneConfig {
  return {
    sceneNumber,
    title: `Escena ${sceneNumber}`,
    description: "",
    duration: 6,
    cameraMovement: "fixed",
    continuity:
      "Maintain the same camera position, terrain geometry, lighting direction, and environment as the previous scene.",
  };
}

function imageUrl(assignment: SceneAssignment): string {
  const params = new URLSearchParams({
    filename: assignment.filename,
    subfolder: assignment.subfolder,
  });

  return `/api/generation/images/view?${params.toString()}`;
}

export default function SceneEditor({ projectId }: Props) {
  const [configs, setConfigs] = useState<StoredConfigs>(() =>
    readStorage<StoredConfigs>(CONFIG_KEY, {})
  );

  const [assignments, setAssignments] =
    useState<StoredAssignments>(() =>
      readStorage<StoredAssignments>(ASSIGNMENT_KEY, {})
    );

  const [selectedScene, setSelectedScene] = useState(1);
  const [savedMessage, setSavedMessage] = useState("");

  const projectConfigs = configs[projectId] ?? [];
  const projectAssignments = Array.isArray(assignments[projectId])
    ? assignments[projectId]
    : [];

  const assignedNumbers = projectAssignments
    .map((item) => item.sceneNumber)
    .filter((number) => Number.isInteger(number) && number >= 1);

  const sceneNumbers = Array.from(
    new Set([1, selectedScene, ...assignedNumbers])
  ).sort((a, b) => a - b);

  const current =
    projectConfigs.find(
      (item) => item.sceneNumber === selectedScene
    ) ?? defaultScene(selectedScene);

  const currentAssignment = projectAssignments.find(
    (item) => item.sceneNumber === selectedScene
  );

  useEffect(() => {
    function refreshAssignments() {
      setAssignments(
        readStorage<StoredAssignments>(ASSIGNMENT_KEY, {})
      );
    }

    window.addEventListener("focus", refreshAssignments);
    window.addEventListener("storage", refreshAssignments);
    window.addEventListener(
      SCENE_ASSIGNMENTS_UPDATED,
      refreshAssignments
    );

    return () => {
      window.removeEventListener("focus", refreshAssignments);
      window.removeEventListener("storage", refreshAssignments);
      window.removeEventListener(
        SCENE_ASSIGNMENTS_UPDATED,
        refreshAssignments
      );
    };
  }, []);

  function updateScene<K extends keyof SceneConfig>(
    key: K,
    value: SceneConfig[K]
  ) {
    setSavedMessage("");

    setConfigs((previous) => {
      const existing = previous[projectId] ?? [];
      const currentConfig =
        existing.find(
          (item) => item.sceneNumber === selectedScene
        ) ?? defaultScene(selectedScene);

      const updated: SceneConfig = {
        ...currentConfig,
        [key]: value,
      };

      return {
        ...previous,
        [projectId]: [
          ...existing.filter(
            (item) => item.sceneNumber !== selectedScene
          ),
          updated,
        ].sort((a, b) => a.sceneNumber - b.sceneNumber),
      };
    });
  }

  function saveScenes() {
    try {
      localStorage.setItem(CONFIG_KEY, JSON.stringify(configs));
      setSavedMessage("Configuracion guardada correctamente.");
    } catch {
      setSavedMessage(
        "No se pudo guardar. Revisa el almacenamiento del navegador."
      );
    }
  }

  const totalDuration = sceneNumbers.reduce((total, number) => {
    const scene =
      projectConfigs.find(
        (item) => item.sceneNumber === number
      ) ?? defaultScene(number);

    return total + scene.duration;
  }, 0);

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
      <span className="eyebrow">MODULO 10</span>
      <h3>Editor de escenas</h3>

      <p style={{ color: "#aab4c8" }}>
        Configura la narrativa visual, duracion y continuidad
        de cada escena.
      </p>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 10,
          margin: "20px 0",
        }}
      >
        {sceneNumbers.map((number) => (
          <button
            key={number}
            type="button"
            onClick={() => {
              setSelectedScene(number);
              setSavedMessage("");
            }}
            style={{
              padding: "10px 16px",
              borderRadius: 10,
              border: "1px solid #414b61",
              background:
                selectedScene === number
                  ? "#6657e8"
                  : "#242c3b",
              color: "#ffffff",
              cursor: "pointer",
            }}
          >
            Escena {number}
          </button>
        ))}

        <button
          type="button"
          disabled={sceneNumbers.length >= 20}
          onClick={() => {
            const next = Array.from(
              { length: 20 },
              (_, index) => index + 1
            ).find((number) => !sceneNumbers.includes(number));

            if (next !== undefined) {
              setSelectedScene(next);
              setSavedMessage("");
            }
          }}
          style={{
            padding: "10px 16px",
            borderRadius: 10,
            border: "1px dashed #7868ff",
            background: "transparent",
            color: "#a29aff",
            cursor: "pointer",
          }}
        >
          + Nueva escena
        </button>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(min(100%, 260px), 1fr))",
          gap: 24,
        }}
      >
        <div>
          <h4>Imagen de referencia</h4>

          {currentAssignment ? (
            <>
              <img
                src={imageUrl(currentAssignment)}
                alt={`Imagen de escena ${selectedScene}`}
                style={{
                  width: "100%",
                  maxHeight: 450,
                  objectFit: "contain",
                  borderRadius: 12,
                  background: "#0c1018",
                }}
              />

              <p
                style={{
                  color: "#aab4c8",
                  fontSize: 12,
                  overflowWrap: "anywhere",
                }}
              >
                {currentAssignment.filename}
              </p>
            </>
          ) : (
            <div
              style={{
                padding: 28,
                borderRadius: 12,
                background: "#0c1018",
                color: "#aab4c8",
              }}
            >
              Esta escena todavia no tiene una imagen
              asignada en la galeria.
            </div>
          )}

          <button
            type="button"
            onClick={() =>
              setAssignments(
                readStorage<StoredAssignments>(
                  ASSIGNMENT_KEY,
                  {}
                )
              )
            }
            style={{
              marginTop: 12,
              padding: "10px 14px",
              borderRadius: 8,
              background: "#242c3b",
              color: "#ffffff",
              border: "1px solid #414b61",
              cursor: "pointer",
            }}
          >
            Actualizar imagen asignada
          </button>
        </div>

        <div>
          <div style={{ marginBottom: 16 }}>
            <label htmlFor="scene-title" style={labelStyle}>
              Titulo de la escena
            </label>
            <input
              id="scene-title"
              style={inputStyle}
              value={current.title}
              maxLength={120}
              onChange={(event) =>
                updateScene("title", event.target.value)
              }
            />
          </div>

          <div style={{ marginBottom: 16 }}>
            <label htmlFor="scene-description" style={labelStyle}>
              Que ocurre en esta escena
            </label>
            <textarea
              id="scene-description"
              rows={5}
              maxLength={2000}
              style={inputStyle}
              value={current.description}
              placeholder="Describe los cambios visibles, objetos y acciones..."
              onChange={(event) =>
                updateScene("description", event.target.value)
              }
            />
          </div>

          <div style={{ marginBottom: 16 }}>
            <label htmlFor="scene-duration" style={labelStyle}>
              Duracion en segundos
            </label>
            <input
              id="scene-duration"
              type="number"
              min={1}
              max={30}
              step={1}
              style={inputStyle}
              value={current.duration}
              onChange={(event) => {
                const value = Number(event.target.value);

                if (
                  Number.isInteger(value) &&
                  value >= 1 &&
                  value <= 30
                ) {
                  updateScene("duration", value);
                }
              }}
            />
          </div>

          <div style={{ marginBottom: 16 }}>
            <label htmlFor="scene-camera" style={labelStyle}>
              Movimiento de camara
            </label>
            <select
              id="scene-camera"
              style={inputStyle}
              value={current.cameraMovement}
              onChange={(event) =>
                updateScene(
                  "cameraMovement",
                  event.target.value
                )
              }
            >
              <option value="fixed">
                Camara fija
              </option>
              <option value="zoom_in">
                Acercamiento lento
              </option>
              <option value="zoom_out">
                Alejamiento lento
              </option>
              <option value="pan_left">
                Desplazamiento a la izquierda
              </option>
              <option value="pan_right">
                Desplazamiento a la derecha
              </option>
            </select>
          </div>

          <div style={{ marginBottom: 16 }}>
            <label htmlFor="scene-continuity" style={labelStyle}>
              Reglas de continuidad visual
            </label>
            <textarea
              id="scene-continuity"
              rows={5}
              maxLength={2000}
              style={inputStyle}
              value={current.continuity}
              onChange={(event) =>
                updateScene(
                  "continuity",
                  event.target.value
                )
              }
            />
          </div>
        </div>
      </div>

      <div
        style={{
          marginTop: 20,
          padding: 16,
          background: "#0c1018",
          borderRadius: 12,
        }}
      >
        <p>
          <strong>Escenas visibles:</strong>{" "}
          {sceneNumbers.length}
        </p>

        <p>
          <strong>Duracion total estimada:</strong>{" "}
          {totalDuration} segundos
        </p>

        <p style={{ color: "#aab4c8", fontSize: 13 }}>
          Esta configuracion todavia no modifica
          los prompts ni ejecuta animaciones.
        </p>

        <button
          type="button"
          onClick={saveScenes}
          style={{
            marginTop: 12,
            padding: "12px 20px",
            border: "none",
            borderRadius: 10,
            background: "#237a62",
            color: "#ffffff",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Guardar configuracion
        </button>

        {savedMessage && (
          <p aria-live="polite" style={{ color: "#a29aff" }}>
            {savedMessage}
          </p>
        )}
      </div>
    </section>
  );
}
