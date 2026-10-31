import { useEffect, useState } from "react";
import type { ChangeEvent, CSSProperties } from "react";

type MasterImage = {
  filename: string;
  subfolder: string;
  format: string;
  size_bytes: number;
};

type Props = {
  projectId: string;
};

const STORAGE_KEY = "lia-reelmaker-master-images";
const MAX_SIZE = 10 * 1024 * 1024;

const panelStyle: CSSProperties = {
  marginTop: 24,
  padding: 24,
  borderRadius: 16,
  border: "1px solid #30394a",
  background: "#171d29",
};

const buttonStyle: CSSProperties = {
  padding: "12px 18px",
  borderRadius: 10,
  border: "none",
  background: "#6657e8",
  color: "#ffffff",
  fontWeight: 600,
  cursor: "pointer",
};

function loadMaster(projectId: string): MasterImage | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;

    const data: unknown = JSON.parse(raw);

    if (!data || typeof data !== "object") return null;

    const record = (data as Record<string, unknown>)[projectId];

    if (!record || typeof record !== "object") return null;

    const item = record as Record<string, unknown>;

    if (
      typeof item.filename !== "string" ||
      typeof item.subfolder !== "string" ||
      typeof item.format !== "string" ||
      typeof item.size_bytes !== "number"
    ) {
      return null;
    }

    return {
      filename: item.filename,
      subfolder: item.subfolder,
      format: item.format,
      size_bytes: item.size_bytes,
    };
  } catch {
    return null;
  }
}

function saveMaster(projectId: string, image: MasterImage) {
  let data: Record<string, MasterImage> = {};

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (
        parsed &&
        typeof parsed === "object" &&
        !Array.isArray(parsed)
      ) {
        data = parsed as Record<string, MasterImage>;
      }
    }
  } catch {
    data = {};
  }

  data[projectId] = image;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export default function MasterImagePanel({ projectId }: Props) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [master, setMaster] = useState<MasterImage | null>(
    () => loadMaster(projectId)
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setMaster(loadMaster(projectId));
    setSelectedFile(null);
    setMessage("");
    setError("");
  }, [projectId]);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl("");
      return;
    }

    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);

    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;

    setError("");
    setMessage("");
    setSelectedFile(null);

    if (!file) return;

    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setError("Formato no permitido. Usa PNG, JPG o WebP.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_SIZE) {
      setError("La imagen supera el limite de 10 MB.");
      event.target.value = "";
      return;
    }

    setSelectedFile(file);
  }

  async function uploadImage() {
    if (!selectedFile || busy) return;

    const currentProjectId = projectId;
    const form = new FormData();
    form.append("image", selectedFile);

    setBusy(true);
    setError("");
    setMessage("Cargando imagen maestra...");

    try {
      const response = await fetch(
        "/api/generation/images/upload",
        {
          method: "POST",
          body: form,
        }
      );

      const data = await response.json();

      if (!response.ok || !data.uploaded) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : "No se pudo cargar la imagen."
        );
      }

      const record: MasterImage = {
        filename: data.filename,
        subfolder: data.subfolder ?? "",
        format: data.format,
        size_bytes: data.size_bytes,
      };

      saveMaster(currentProjectId, record);
      setMaster(record);
      setSelectedFile(null);
      setMessage("Imagen maestra registrada correctamente.");
    } catch (err) {
      setMessage("");
      setError(
        err instanceof Error ? err.message : "Error desconocido."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section style={panelStyle}>
      <span className="eyebrow">MODULO 11</span>
      <h3>Imagen Maestra</h3>

      <p style={{ color: "#aab4c8" }}>
        Carga una fotografia de referencia para conservar
        la ubicacion visual durante las transformaciones.
      </p>

      <label
        htmlFor="master-image-file"
        style={{
          display: "block",
          marginBottom: 10,
          color: "#aab4c8",
        }}
      >
        Seleccionar fotografia
      </label>

      <input
        id="master-image-file"
        type="file"
        accept=".png,.jpg,.jpeg,.webp"
        onChange={handleFileChange}
        disabled={busy}
        style={{ marginBottom: 16, maxWidth: "100%" }}
      />

      {previewUrl && (
        <div style={{ marginBottom: 18 }}>
          <p>Vista previa antes de cargar</p>
          <img
            src={previewUrl}
            alt="Fotografia seleccionada"
            style={{
              width: "100%",
              maxWidth: 520,
              maxHeight: 420,
              objectFit: "contain",
              borderRadius: 12,
            }}
          />
        </div>
      )}

      {selectedFile && (
        <div style={{ marginBottom: 18 }}>
          <p style={{ color: "#aab4c8" }}>
            {selectedFile.name} -{" "}
            {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
          </p>

          <button
            type="button"
            onClick={() => void uploadImage()}
            disabled={busy}
            style={{
              ...buttonStyle,
              opacity: busy ? 0.5 : 1,
            }}
          >
            {busy ? "Cargando..." : "Cargar imagen maestra"}
          </button>
        </div>
      )}

      {master && (
        <div
          style={{
            marginTop: 20,
            padding: 16,
            background: "#0c1018",
            borderRadius: 12,
            border: "1px solid #30394a",
          }}
        >
          <h4>Imagen maestra registrada</h4>
          <p
            style={{
              color: "#aab4c8",
              overflowWrap: "anywhere",
            }}
          >
            {master.filename}
          </p>

          <p style={{ color: "#aab4c8" }}>
            Formato: {master.format}
          </p>

          <p style={{ color: "#aab4c8", fontSize: 13 }}>
            La referencia se guarda para este tipo de proyecto.
            La generacion img2img se conectara en el siguiente paso.
          </p>
        </div>
      )}

      {message && (
        <p role="status" style={{ color: "#8ee5ba" }}>
          {message}
        </p>
      )}

      {error && (
        <p role="alert" style={{ color: "#ff9b9b" }}>
          {error}
        </p>
      )}
    </section>
  );
}
