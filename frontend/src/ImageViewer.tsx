
import { useEffect, useState } from "react";

const INITIAL_JOB_ID =
  "8ac0c23b-2451-4baf-b2c9-e89273907272";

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

type Props = {
  promptId?: string;
};

function imageUrl(image: GeneratedImage): string {
  const params = new URLSearchParams({
    filename: image.filename,
    subfolder: image.subfolder,
  });

  return `/api/generation/images/view?${params.toString()}`;
}

export default function ImageViewer({ promptId }: Props) {
  const jobId = promptId || INITIAL_JOB_ID;

  const [images, setImages] = useState<GeneratedImage[]>([]);
  const [status, setStatus] = useState("Cargando...");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshCount, setRefreshCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError("");
      setImages([]);
      setStatus("Cargando...");

      try {
        const response = await fetch(
          `/api/generation/jobs/${encodeURIComponent(jobId)}`,
          { signal: controller.signal }
        );

        if (!response.ok) {
          throw new Error(
            `FastAPI respondió HTTP ${response.status}`
          );
        }

        const data = (await response.json()) as JobResponse;

        if (controller.signal.aborted) return;

        setStatus(data.status);
        setImages(data.images ?? []);

        if (!data.images?.length) {
          setError(
            "Este trabajo todavía no tiene imágenes disponibles."
          );
        }
      } catch (err) {
        if (controller.signal.aborted) return;

        setError(
          err instanceof Error
            ? err.message
            : "No se pudo cargar la galería."
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => controller.abort();
  }, [jobId, refreshCount]);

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
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <div>
          <span className="eyebrow">
            VISOR DE RESULTADOS
          </span>

          <h3>Imágenes generadas</h3>

          <p style={{ color: "#aab4c8" }}>
            Resultado recuperado desde ComfyUI.
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => setRefreshCount((count) => count + 1)}
          style={{
            padding: "12px 18px",
            borderRadius: 10,
            border: "1px solid #414b61",
            background: "#252e40",
            color: "#ffffff",
            cursor: loading ? "wait" : "pointer",
          }}
        >
          {loading ? "Cargando..." : "Actualizar"}
        </button>
      </div>

      <p style={{ color: "#aab4c8", fontSize: 13 }}>
        Estado: {status}
      </p>

      {error && (
        <p role="alert" style={{ color: "#ff9b9b" }}>
          {error}
        </p>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(min(100%, 250px), 1fr))",
          gap: 18,
          marginTop: 20,
        }}
      >
        {images.map((image) => (
          <article
            key={`${image.node_id}-${image.filename}`}
            style={{
              border: "1px solid #30394a",
              borderRadius: 12,
              overflow: "hidden",
              background: "#0c1018",
            }}
          >
            <img
              src={imageUrl(image)}
              alt={`Imagen generada: ${image.filename}`}
              loading="lazy"
              style={{
                width: "100%",
                maxHeight: 480,
                objectFit: "contain",
                display: "block",
              }}
            />

            <div style={{ padding: 14 }}>
              <p style={{ overflowWrap: "anywhere" }}>
                {image.filename}
              </p>

              <a
                href={imageUrl(image)}
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: "#a29aff" }}
              >
                Abrir imagen completa
              </a>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
