import { useState } from "react";
import type { CSSProperties } from "react";

export const VISUAL_STYLES = [
  {
    id: "spectacular_construction",
    name: "Construcci\u00f3n espectacular",
    icon: "",
  },
  {
    id: "mystery_secrets",
    name: "Misterio y secretos",
    icon: "",
  },
  {
    id: "science_fiction",
    name: "Ciencia ficci\u00f3n",
    icon: "",
  },
  {
    id: "luxury_architecture",
    name: "Arquitectura de lujo",
    icon: "",
  },
  {
    id: "hyperreal_documentary",
    name: "Documental hiperrealista",
    icon: "",
  },
] as const;

export type VisualStyleId =
  (typeof VISUAL_STYLES)[number]["id"];

export type VisualSelection = {
  enabled: boolean;
  styles: VisualStyleId[];
};

export type VisualPreview = {
  success: boolean;
  submitted: boolean;
  positive_prompt: string;
  negative_prompt: string;
  selected_styles: string[];
  quality_profile: string;
};

type Props = {
  value: VisualSelection;
  onChange: (value: VisualSelection) => void;
  positivePrompt: string;
  negativePrompt: string;
  disabled?: boolean;
};

const panelStyle: CSSProperties = {
  padding: 20,
  borderRadius: 14,
  background: "#111827",
  border: "1px solid #414b61",
  marginBottom: 20,
};

const buttonStyle: CSSProperties = {
  padding: "11px 16px",
  borderRadius: 10,
  border: "none",
  background: "#6657e8",
  color: "#fff",
  cursor: "pointer",
  fontWeight: 600,
};

export default function VisualStyleSelector({
  value,
  onChange,
  positivePrompt,
  negativePrompt,
  disabled = false,
}: Props) {
  const [preview, setPreview] =
    useState<VisualPreview | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function toggleStyle(style: VisualStyleId) {
    const styles = value.styles.includes(style)
      ? value.styles.filter((item) => item !== style)
      : [...value.styles, style];

    onChange({ ...value, styles });
    setPreview(null);
    setError("");
  }

  async function previewStyles() {
    setLoading(true);
    setError("");
    setPreview(null);

    try {
      const response = await fetch(
        "/api/generation/visual/preview",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            positive_prompt: positivePrompt,
            negative_prompt: negativePrompt,
            styles: value.styles,
          }),
        }
      );

      const data: unknown = await response.json();

      if (!response.ok) {
        const detail =
          typeof data === "object" &&
          data !== null &&
          "detail" in data
            ? (data as { detail: unknown }).detail
            : "Error desconocido";

        throw new Error(
          typeof detail === "string"
            ? detail
            : JSON.stringify(detail)
        );
      }

      setPreview(data as VisualPreview);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo obtener la vista previa."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <section style={panelStyle}>
      <h3 style={{ marginTop: 0 }}>
        LIA Visual Engine 2.0
      </h3>

      <p style={{ color: "#aab4c8", fontSize: 13 }}>
        Combina estilos cinematogr\u00e1ficos para tus reels.
      </p>

      <label
        style={{
          display: "flex",
          gap: 10,
          alignItems: "center",
          marginBottom: 18,
        }}
      >
        <input
          type="checkbox"
          checked={value.enabled}
          disabled={disabled || loading}
          onChange={(event) => {
            onChange({
              ...value,
              enabled: event.target.checked,
            });
            setPreview(null);
            setError("");
          }}
        />
        Activar motor cinematogr\u00e1fico
      </label>

      {value.enabled && (
        <>
          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit, minmax(210px, 1fr))",
              gap: 10,
              marginBottom: 18,
            }}
          >
            {VISUAL_STYLES.map((style) => (
              <label
                key={style.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: 12,
                  borderRadius: 10,
                  background: value.styles.includes(style.id)
                    ? "#252342"
                    : "#0c1018",
                  border: value.styles.includes(style.id)
                    ? "1px solid #7868ff"
                    : "1px solid #30394a",
                  cursor: disabled ? "default" : "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={value.styles.includes(style.id)}
                  disabled={disabled || loading}
                  onChange={() => toggleStyle(style.id)}
                />
                <span>{style.name}</span>
              </label>
            ))}
          </div>

          <p style={{ color: "#aab4c8", fontSize: 12 }}>
            {value.styles.length} de 5 estilos seleccionados.
            Perfil equilibrado RTX 3050 4 GB.
          </p>

          <button
            type="button"
            style={buttonStyle}
            disabled={
              disabled ||
              loading ||
              value.styles.length === 0 ||
              !positivePrompt.trim()
            }
            onClick={() => void previewStyles()}
          >
            {loading
              ? "Preparando..."
              : "Vista previa cinematogr\u00e1fica"}
          </button>

          {preview && (
            <div
              style={{
                marginTop: 18,
                padding: 14,
                background: "#0c1018",
                borderRadius: 10,
              }}
            >
              <strong>Prompt cinematogr\u00e1fico</strong>

              <p style={{ overflowWrap: "anywhere" }}>
                {preview.positive_prompt}
              </p>

              <strong>Prompt negativo</strong>

              <p
                style={{
                  color: "#aab4c8",
                  overflowWrap: "anywhere",
                }}
              >
                {preview.negative_prompt}
              </p>

              <small>
                Vista previa solamente. No se utiliz? GPU.
              </small>
            </div>
          )}

          {error && (
            <p role="alert" style={{ color: "#ff9b9b" }}>
              {error}
            </p>
          )}
        </>
      )}
    </section>
  );
}
