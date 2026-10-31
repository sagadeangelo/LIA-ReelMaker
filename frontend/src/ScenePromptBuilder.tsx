
import { useState } from "react";
import type { CSSProperties } from "react";

type SceneConfig = {
  sceneNumber: number;
  title: string;
  description: string;
  duration: number;
  cameraMovement: string;
  continuity: string;
};

type StoredConfigs = Record<string, SceneConfig[]>;

type Props = {
  projectId: string;
  onUsePrompt: (prompt: string, sceneNumber: number) => void;
};

const CONFIG_KEY = "lia-reelmaker-scene-configs";

const fieldStyle: CSSProperties = {
  boxSizing: "border-box",
  width: "100%",
  padding: 12,
  borderRadius: 10,
  border: "1px solid #414b61",
  background: "#0c1018",
  color: "#f3f5fa",
  font: "inherit",
};

const cameraDescriptions: Record<string, string> = {
  fixed: "fixed elevated camera, identical framing",
  zoom_in: "subtle cinematic push-in, stable perspective",
  zoom_out: "subtle cinematic pull-back, stable perspective",
  pan_left: "slow controlled camera pan to the left",
  pan_right: "slow controlled camera pan to the right",
};

function readConfigs(): StoredConfigs {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (!raw) return {};

    const data: unknown = JSON.parse(raw);

    if (
      typeof data !== "object" ||
      data === null ||
      Array.isArray(data)
    ) {
      return {};
    }

    return data as StoredConfigs;
  } catch {
    return {};
  }
}

function makePrompt(
  scene: SceneConfig,
  visualIdentity: string
): string {
  const camera =
    cameraDescriptions[scene.cameraMovement] ??
    cameraDescriptions.fixed;

  return [
    "Photorealistic cinematic architectural documentary.",
    "Vertical 2:3 composition.",
    "PROJECT VISUAL IDENTITY:",
    visualIdentity.trim(),
    "SCENE:",
    scene.title.trim(),
    scene.description.trim(),
    "CAMERA:",
    camera,
    "CONTINUITY REQUIREMENTS:",
    scene.continuity.trim(),
    "Preserve consistent terrain geometry,",
    "environmental landmarks, material appearance,",
    "lighting direction, scale and architectural layout.",
    "High-detail realistic textures, natural lighting,",
    "physically plausible construction progress.",
    "No unexplained object movement or scene changes.",
  ].join(" ");
}

export default function ScenePromptBuilder({
  projectId,
  onUsePrompt,
}: Props) {
  const [visualIdentity, setVisualIdentity] = useState(
    "The same forest clearing surrounded by pine trees, " +
    "distant mountains, realistic soil, warm late-afternoon " +
    "sunlight, fixed elevated oblique camera angle."
  );

  const [scenes, setScenes] = useState<SceneConfig[]>([]);
  const [message, setMessage] = useState("");

  function loadScenes() {
    const stored = readConfigs();
    const projectScenes = stored[projectId] ?? [];

    setScenes(
      Array.isArray(projectScenes)
        ? [...projectScenes].sort(
            (a, b) => a.sceneNumber - b.sceneNumber
          )
        : []
    );

    setMessage(
      projectScenes.length
        ? "Escenas cargadas correctamente."
        : "Todavia no hay escenas configuradas y guardadas."
    );
  }

  function copyPrompt(prompt: string) {
    void navigator.clipboard
      .writeText(prompt)
      .then(() => setMessage("Prompt copiado."))
      .catch(() =>
        setMessage("No se pudo copiar el prompt.")
      );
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
      <span className="eyebrow">MODULO 10</span>
      <h3>Constructor de prompts por escena</h3>

      <p style={{ color: "#aab4c8" }}>
        Combina la identidad visual del proyecto con
        las instrucciones de cada escena.
      </p>

      <label
        htmlFor="visual-identity"
        style={{
          display: "block",
          marginBottom: 8,
          color: "#aab4c8",
        }}
      >
        Identidad visual compartida
      </label>

      <textarea
        id="visual-identity"
        rows={5}
        maxLength={3000}
        value={visualIdentity}
        onChange={(event) =>
          setVisualIdentity(event.target.value)
        }
        style={fieldStyle}
      />

      <button
        type="button"
        onClick={loadScenes}
        style={{
          marginTop: 16,
          padding: "12px 18px",
          background: "#6657e8",
          border: "none",
          borderRadius: 10,
          color: "#ffffff",
          cursor: "pointer",
        }}
      >
        Cargar escenas guardadas
      </button>

      {message && (
        <p aria-live="polite" style={{ color: "#a29aff" }}>
          {message}
        </p>
      )}

      <div
        style={{
          display: "grid",
          gap: 18,
          marginTop: 20,
        }}
      >
        {scenes.map((scene) => {
          const prompt = makePrompt(
            scene,
            visualIdentity
          );

          return (
            <article
              key={scene.sceneNumber}
              style={{
                padding: 18,
                border: "1px solid #30394a",
                borderRadius: 12,
                background: "#0c1018",
              }}
            >
              <h4>
                Escena {scene.sceneNumber}: {scene.title}
              </h4>

              <p style={{ color: "#aab4c8" }}>
                Duracion prevista: {scene.duration} segundos
              </p>

              <textarea
                readOnly
                rows={8}
                value={prompt}
                style={fieldStyle}
                aria-label={`Prompt de escena ${scene.sceneNumber}`}
              />

              <button
                type="button"
                onClick={() => onUsePrompt(prompt, scene.sceneNumber)}
                style={{
                  marginTop: 12,
                  marginRight: 10,
                  padding: "10px 16px",
                  border: "none",
                  borderRadius: 8,
                  background: "#237a62",
                  color: "#ffffff",
                  cursor: "pointer",
                }}
              >
                Usar en generador
              </button>

              <button
                type="button"
                onClick={() => copyPrompt(prompt)}
                style={{
                  marginTop: 12,
                  padding: "10px 16px",
                  border: "1px solid #414b61",
                  borderRadius: 8,
                  background: "#242c3b",
                  color: "#ffffff",
                  cursor: "pointer",
                }}
              >
                Copiar prompt
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
