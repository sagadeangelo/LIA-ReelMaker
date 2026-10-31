
import { useEffect, useRef, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import ProjectVisualProfile from "./ProjectVisualProfile";

type Settings = {
  positive_prompt: string;
  negative_prompt: string;
  seed: number;
  steps: number;
  cfg: number;
  sampler_name: string;
  scheduler: string;
};

type Validation = {
  valid: boolean;
  checked_nodes: number;
  checked_connections: number;
  errors: string[];
};

type PreviewResponse = {
  submitted: boolean;
  mode: string;
  workflow: string;
  validation: Validation;
  parameters: Settings & {
    width: number;
    height: number;
    batch_size: number;
  };
};

type SubmissionResponse = {
  submitted: boolean;
  prompt_id: string;
  validation: Validation;
};

type JobResponse = {
  prompt_id: string;
  status: string;
  completed?: boolean;
  images?: Array<{
    filename: string;
    subfolder: string;
    node_id: string;
    type: string;
  }>;
};

type Props = {
  onJobCompleted: (
    promptId: string,
    sceneNumber: number | null,
    projectId: string
  ) => void;
  targetSceneNumber?: number | null;
  generationProjectId?: string;
  incomingPrompt?: string;
  promptRevision?: number;
};

const DEFAULT_SETTINGS: Settings = {
  positive_prompt:
    "Photorealistic cinematic aerial oblique view of an untouched forest clearing prepared for underground bunker construction, detailed pine trees, natural uneven terrain, distant mountains, warm late afternoon sunlight, realistic textures, fixed elevated camera, clear central construction area, vertical composition",
  negative_prompt:
    "cartoon, anime, illustration, blurry, low resolution, distorted perspective, repeated textures, watermark, oversaturated colors",
  seed: 42,
  steps: 28,
  cfg: 6.5,
  sampler_name: "dpmpp_2m",
  scheduler: "karras",
};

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
  marginBottom: 8,
  color: "#aab4c8",
  fontSize: 13,
};

const buttonStyle: CSSProperties = {
  padding: "12px 18px",
  border: "none",
  borderRadius: 10,
  background: "#6657e8",
  color: "#ffffff",
  fontWeight: 600,
  cursor: "pointer",
};

function getErrorMessage(data: unknown): string {
  if (
    typeof data === "object" &&
    data !== null &&
    "detail" in data
  ) {
    const detail = (data as { detail: unknown }).detail;
    return typeof detail === "string"
      ? detail
      : JSON.stringify(detail);
  }

  return JSON.stringify(data);
}

async function postSettings(
  path: string,
  settings: Settings,
  signal: AbortSignal
) {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(settings),
    signal,
  });

  const data: unknown = await response.json();

  if (!response.ok) {
    throw new Error(getErrorMessage(data));
  }

  return data;
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException("Cancelado", "AbortError"));
      return;
    }

    const timer = window.setTimeout(() => {
      signal.removeEventListener("abort", abort);
      resolve();
    }, ms);

    function abort() {
      window.clearTimeout(timer);
      reject(new DOMException("Cancelado", "AbortError"));
    }

    signal.addEventListener("abort", abort, { once: true });
  });
}

export default function GenerationPanel({
  onJobCompleted,
  targetSceneNumber,
  generationProjectId,
  incomingPrompt,
  promptRevision,
}: Props) {
  const [settings, setSettings] =
    useState<Settings>(DEFAULT_SETTINGS);

  useEffect(() => {
    if (!incomingPrompt || promptRevision === undefined) return;

    setSettings((current) => ({
      ...current,
      positive_prompt: incomingPrompt,
    }));
    setPreview(null);
  }, [incomingPrompt, promptRevision]);

  const [preview, setPreview] =
    useState<PreviewResponse | null>(null);

  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("Listo");
  const [error, setError] = useState("");
  const [activeJobId, setActiveJobId] = useState("");

  const controllerRef = useRef<AbortController | null>(null);
  const busyRef = useRef(false);

  useEffect(() => {
    return () => controllerRef.current?.abort();
  }, []);

  function update<K extends keyof Settings>(
    key: K,
    value: Settings[K]
  ) {
    setSettings((current) => ({
      ...current,
      [key]: value,
    }));
    setPreview(null);
  }

  async function handlePreview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busyRef.current) return;

    const controller = new AbortController();
    controllerRef.current = controller;
    busyRef.current = true;

    setBusy(true);
    setError("");
    setPreview(null);
    setStatus("Validando configuración...");

    try {
      const data = (await postSettings(
        "/api/generation/jobs/preview",
        settings,
        controller.signal
      )) as PreviewResponse;

      if (!data.validation.valid) {
        throw new Error(
          data.validation.errors.join("; ") ||
          "El workflow no es válido."
        );
      }

      setPreview(data);
      setStatus("Configuración válida");
    } catch (err) {
      if (!controller.signal.aborted) {
        setStatus("Error de validación");
        setError(
          err instanceof Error ? err.message : "Error desconocido"
        );
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function handleGenerate() {
    if (busyRef.current) return;
    const sceneNumberForJob = targetSceneNumber ?? null;
    const projectIdForJob = generationProjectId ?? '';

    const controller = new AbortController();
    controllerRef.current = controller;
    busyRef.current = true;

    setBusy(true);
    setError("");
    setPreview(null);
    setActiveJobId("");
    setStatus("Enviando trabajo a ComfyUI...");

    try {
      const submission = (await postSettings(
        "/api/generation/jobs/custom",
        settings,
        controller.signal
      )) as SubmissionResponse;

      if (!submission.submitted || !submission.prompt_id) {
        throw new Error("ComfyUI no aceptó el trabajo.");
      }

      const promptId = submission.prompt_id;
      setActiveJobId(promptId);
      setStatus("Trabajo enviado. Esperando imagen...");

      // Hasta 5 minutos de seguimiento.
      // La espera no bloquea la interfaz.
      const deadline = Date.now() + 300000;

      while (Date.now() < deadline) {
        await sleep(2500, controller.signal);

        const response = await fetch(
          `/api/generation/jobs/${encodeURIComponent(promptId)}`,
          { signal: controller.signal }
        );

        if (!response.ok) {
          throw new Error(
            `Error consultando el trabajo: HTTP ${response.status}`
          );
        }

        const job = (await response.json()) as JobResponse;

        if (job.status === "error") {
          throw new Error("ComfyUI reportó un error de ejecución.");
        }

        if (job.completed) {
          if (job.status !== "success" || !job.images?.length) {
            throw new Error(
              "El trabajo terminó sin imágenes disponibles."
            );
          }

          setStatus("Imagen generada correctamente");
          onJobCompleted(promptId, sceneNumberForJob, projectIdForJob);
          return;
        }

        setStatus(`Procesando... ${job.status}`);
      }

      throw new Error(
        "El seguimiento superó los 5 minutos. " +
        "El trabajo puede continuar en ComfyUI. " +
        "Conserva el identificador para consultarlo."
      );
    } catch (err) {
      if (!controller.signal.aborted) {
        setStatus("No se confirmó la finalización");
        setError(
          err instanceof Error ? err.message : "Error desconocido"
        );
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  return (
    <section
      style={{
        marginTop: 24,
        padding: 24,
        borderRadius: 16,
        border: "1px solid #30394a",
        background: "#171d29",
      }}
    >
      <span className="eyebrow">MÓDULO 08</span>
      <h3>Configuración de generación</h3>

      <p style={{ color: "#aab4c8" }}>
        Configura y genera imágenes reales con ComfyUI.
      </p>


      <ProjectVisualProfile projectId={generationProjectId} />

      <form onSubmit={handlePreview}>
        <div style={{ marginBottom: 18 }}>
          <label htmlFor="positive" style={labelStyle}>
            Prompt positivo
          </label>
          <textarea
            id="positive"
            rows={5}
            required
            maxLength={4000}
            disabled={busy}
            style={fieldStyle}
            value={settings.positive_prompt}
            onChange={(event) =>
              update("positive_prompt", event.target.value)
            }
          />
        </div>

        <div style={{ marginBottom: 18 }}>
          <label htmlFor="negative" style={labelStyle}>
            Prompt negativo
          </label>
          <textarea
            id="negative"
            rows={3}
            maxLength={4000}
            disabled={busy}
            style={fieldStyle}
            value={settings.negative_prompt}
            onChange={(event) =>
              update("negative_prompt", event.target.value)
            }
          />
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(160px, 1fr))",
            gap: 16,
            marginBottom: 18,
          }}
        >
          <div>
            <label htmlFor="seed" style={labelStyle}>
              Semilla
            </label>
            <input
              id="seed"
              type="number"
              min={0}
              max={4294967295}
              step={1}
              required
              disabled={busy}
              style={fieldStyle}
              value={settings.seed}
              onChange={(event) =>
                update("seed", Number(event.target.value))
              }
            />
          </div>

          <div>
            <label style={labelStyle}>
              Variaciones
            </label>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                const values = new Uint32Array(1);
                crypto.getRandomValues(values);
                update("seed", values[0]);
              }}
              style={{
                ...buttonStyle,
                width: "100%",
                background: "#344765",
              }}
            >
              Generar nueva semilla
            </button>
          </div>

          <div>
            <label htmlFor="steps" style={labelStyle}>
              Steps
            </label>
            <input
              id="steps"
              type="number"
              min={1}
              max={40}
              step={1}
              required
              disabled={busy}
              style={fieldStyle}
              value={settings.steps}
              onChange={(event) =>
                update("steps", Number(event.target.value))
              }
            />
          </div>

          <div>
            <label htmlFor="cfg" style={labelStyle}>
              CFG
            </label>
            <input
              id="cfg"
              type="number"
              min={1}
              max={15}
              step={0.5}
              required
              disabled={busy}
              style={fieldStyle}
              value={settings.cfg}
              onChange={(event) =>
                update("cfg", Number(event.target.value))
              }
            />
          </div>

          <div>
            <label htmlFor="sampler" style={labelStyle}>
              Sampler
            </label>
            <select
              id="sampler"
              disabled={busy}
              style={fieldStyle}
              value={settings.sampler_name}
              onChange={(event) =>
                update("sampler_name", event.target.value)
              }
            >
              <option value="dpmpp_2m">DPM++ 2M</option>
              <option value="euler">Euler</option>
              <option value="euler_ancestral">
                Euler ancestral
              </option>
            </select>
          </div>

          <div>
            <label htmlFor="scheduler" style={labelStyle}>
              Scheduler
            </label>
            <select
              id="scheduler"
              disabled={busy}
              style={fieldStyle}
              value={settings.scheduler}
              onChange={(event) =>
                update("scheduler", event.target.value)
              }
            >
              <option value="karras">Karras</option>
              <option value="normal">Normal</option>
              <option value="simple">Simple</option>
            </select>
          </div>
        </div>

        <p
          style={{
            padding: 14,
            borderRadius: 10,
            background: "#0c1018",
            color: "#aab4c8",
          }}
        >
          Perfil RTX 3050 4 GB · 512 × 768 · Batch 1
        </p>

        <div
          style={{
            display: "flex",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <button
            type="submit"
            disabled={busy}
            style={{
              ...buttonStyle,
              opacity: busy ? 0.5 : 1,
            }}
          >
            Validar configuración
          </button>

          <button
            type="button"
            disabled={busy || !settings.positive_prompt.trim()}
            onClick={() => void handleGenerate()}
            style={{
              ...buttonStyle,
              background: "#237a62",
              opacity: busy ? 0.5 : 1,
            }}
          >
            {busy ? "Procesando..." : "Generar imagen"}
          </button>
        </div>
      </form>

      <div
        aria-live="polite"
        style={{
          marginTop: 20,
          padding: 16,
          borderRadius: 10,
          background: "#0c1018",
          border: "1px solid #30394a",
        }}
      >
        <strong>Estado: {status}</strong>

        {activeJobId && (
          <p
            style={{
              fontSize: 12,
              color: "#aab4c8",
              overflowWrap: "anywhere",
            }}
          >
            Trabajo: {activeJobId}
          </p>
        )}

        {preview && (
          <>
            <p style={{ color: "#a29aff" }}>
              ✓ Configuración válida
            </p>
            <p>
              Nodos: {preview.validation.checked_nodes}
              {" · "}
              Conexiones: {preview.validation.checked_connections}
            </p>
            <p>
              Resolución: {preview.parameters.width} ×{" "}
              {preview.parameters.height}
            </p>
            <p style={{ color: "#aab4c8" }}>
              Vista previa: no se utilizó la GPU.
            </p>
          </>
        )}

        {error && (
          <p role="alert" style={{ color: "#ff9b9b" }}>
            {error}
          </p>
        )}
      </div>
    </section>
  );
}
