import { useEffect, useState } from "react";
import type { CSSProperties } from "react";

export type ReelPlanning = {
  title: string;
  concept: string;
  durationSeconds: number;
  format: "9:16" | "16:9" | "1:1";
  pace: "cinematic" | "dynamic" | "documentary";
  audience: string;
  visualIdentity: string;
  notes: string;
};

type Props = {
  projectId: string;
};

type PlanningStore = Record<string, ReelPlanning>;

const STORAGE_KEY = "lia-reelmaker-planning-v1";

const fieldStyle: CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: 12,
  borderRadius: 10,
  border: "1px solid #414b61",
  background: "#0c1018",
  color: "#f3f5fa",
  font: "inherit",
};

const labelStyle: CSSProperties = {
  display: "block",
  color: "#aab4c8",
  fontSize: 13,
  marginBottom: 8,
};

function defaultPlanning(): ReelPlanning {
  return {
    title: "",
    concept: "",
    durationSeconds: 60,
    format: "9:16",
    pace: "cinematic",
    audience: "",
    visualIdentity: "",
    notes: "",
  };
}

function loadStore(): PlanningStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};

    const parsed: unknown = JSON.parse(raw);

    if (
      typeof parsed !== "object" ||
      parsed === null ||
      Array.isArray(parsed)
    ) {
      return {};
    }

    return parsed as PlanningStore;
  } catch {
    return {};
  }
}

export default function PlanningPanel({ projectId }: Props) {
  const [planning, setPlanning] = useState<ReelPlanning>(
    () => loadStore()[projectId] ?? defaultPlanning()
  );

  const [message, setMessage] = useState("");

  useEffect(() => {
    setPlanning(
      loadStore()[projectId] ?? defaultPlanning()
    );
    setMessage("");
  }, [projectId]);

  function update<K extends keyof ReelPlanning>(
    key: K,
    value: ReelPlanning[K]
  ) {
    setPlanning((previous) => ({
      ...previous,
      [key]: value,
    }));

    setMessage("Cambios pendientes de guardar.");
  }

  function save() {
    if (!planning.title.trim()) {
      setMessage("Escribe el nombre del reel.");
      return;
    }

    if (!planning.concept.trim()) {
      setMessage("Describe la idea principal del reel.");
      return;
    }

    try {
      const store = loadStore();

      store[projectId] = {
        ...planning,
        title: planning.title.trim(),
        concept: planning.concept.trim(),
      };

      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(store)
      );

      setMessage("Planificacion guardada correctamente.");
    } catch {
      setMessage(
        "No se pudo guardar. Revisa el almacenamiento."
      );
    }
  }

  return (
    <section
      style={{
        marginTop: 24,
        padding: 24,
        borderRadius: 16,
        background: "#171d29",
        border: "1px solid #30394a",
      }}
    >
      <span className="eyebrow">MODULO 13</span>
      <h3>Planificacion del reel</h3>

      <p style={{ color: "#aab4c8" }}>
        Define la produccion antes de crear las escenas.
      </p>

      <div style={{ display: "grid", gap: 20 }}>
        <div>
          <label htmlFor="reel-title" style={labelStyle}>
            Nombre del reel
          </label>
          <input
            id="reel-title"
            style={fieldStyle}
            maxLength={150}
            value={planning.title}
            onChange={(event) =>
              update("title", event.target.value)
            }
            placeholder="Ej. Construccion de un bunker"
          />
        </div>

        <div>
          <label htmlFor="reel-concept" style={labelStyle}>
            Idea principal
          </label>
          <textarea
            id="reel-concept"
            style={fieldStyle}
            rows={4}
            maxLength={3000}
            value={planning.concept}
            onChange={(event) =>
              update("concept", event.target.value)
            }
            placeholder="Describe que sucedera en el reel..."
          />
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(min(100%, 220px), 1fr))",
            gap: 20,
          }}
        >
          <div>
            <label htmlFor="reel-duration" style={labelStyle}>
              Duracion objetivo
            </label>
            <select
              id="reel-duration"
              style={fieldStyle}
              value={planning.durationSeconds}
              onChange={(event) =>
                update(
                  "durationSeconds",
                  Number(event.target.value)
                )
              }
            >
              <option value={15}>15 segundos</option>
              <option value={30}>30 segundos</option>
              <option value={60}>60 segundos</option>
              <option value={120}>2 minutos</option>
              <option value={180}>3 minutos</option>
              <option value={300}>5 minutos</option>
            </select>
          </div>

          <div>
            <label htmlFor="reel-format" style={labelStyle}>
              Formato
            </label>
            <select
              id="reel-format"
              style={fieldStyle}
              value={planning.format}
              onChange={(event) =>
                update(
                  "format",
                  event.target.value as ReelPlanning["format"]
                )
              }
            >
              <option value="9:16">Vertical 9:16</option>
              <option value="16:9">Horizontal 16:9</option>
              <option value="1:1">Cuadrado 1:1</option>
            </select>
          </div>

          <div>
            <label htmlFor="reel-pace" style={labelStyle}>
              Ritmo narrativo
            </label>
            <select
              id="reel-pace"
              style={fieldStyle}
              value={planning.pace}
              onChange={(event) =>
                update(
                  "pace",
                  event.target.value as ReelPlanning["pace"]
                )
              }
            >
              <option value="cinematic">
                Cinematografico y progresivo
              </option>
              <option value="dynamic">
                Dinamico y rapido
              </option>
              <option value="documentary">
                Documental y detallado
              </option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="reel-audience" style={labelStyle}>
            Publico objetivo
          </label>
          <input
            id="reel-audience"
            style={fieldStyle}
            maxLength={250}
            value={planning.audience}
            onChange={(event) =>
              update("audience", event.target.value)
            }
            placeholder="Ej. Personas interesadas en arquitectura"
          />
        </div>

        <div>
          <label htmlFor="reel-identity" style={labelStyle}>
            Identidad visual del reel
          </label>
          <textarea
            id="reel-identity"
            style={fieldStyle}
            rows={3}
            maxLength={2000}
            value={planning.visualIdentity}
            onChange={(event) =>
              update("visualIdentity", event.target.value)
            }
            placeholder="Ej. Bosque de pinos, luz natural, camara estable..."
          />
        </div>

        <div>
          <label htmlFor="reel-notes" style={labelStyle}>
            Observaciones de produccion
          </label>
          <textarea
            id="reel-notes"
            style={fieldStyle}
            rows={3}
            maxLength={2000}
            value={planning.notes}
            onChange={(event) =>
              update("notes", event.target.value)
            }
            placeholder="Requisitos, referencias y detalles importantes..."
          />
        </div>

        <div>
          <button
            type="button"
            onClick={save}
            style={{
              padding: "12px 20px",
              background: "#6657e8",
              border: "none",
              borderRadius: 10,
              color: "#ffffff",
              cursor: "pointer",
              fontWeight: 600,
            }}
          >
            Guardar planificacion
          </button>

          {message && (
            <p
              role="status"
              style={{
                color: "#a29aff",
                marginTop: 12,
              }}
            >
              {message}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
