import { useCallback, useEffect, useState } from "react";
import type { CSSProperties } from "react";

type GPUDevice = {
  index: number;
  name: string;
  vendor: string;
  backend: string;
  vram_total_mb: number;
  vram_free_mb: number;
  vram_used_mb: number;
  driver_version: string;
};

type HardwareResponse = {
  platform: string;
  architecture: string;
  nvidia_available: boolean;
  gpu_count: number;
  devices: GPUDevice[];
};

type InventoryResponse = {
  connected: boolean;
  models?: {
    checkpoints?: string[];
    loras?: string[];
    vae?: string[];
    controlnets?: string[];
    upscale_models?: string[];
  };
};

const card: CSSProperties = {
  background: "#171d29",
  border: "1px solid #2a3242",
  borderRadius: 16,
  padding: 22,
};

const muted: CSSProperties = {
  color: "#aab4c8",
};

async function getJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status} en ${url}`);
  }

  return (await response.json()) as T;
}

export default function HardwareModelsCenter() {
  const [hardware, setHardware] = useState<HardwareResponse | null>(null);
  const [inventory, setInventory] = useState<InventoryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async (signal: AbortSignal) => {
    setLoading(true);
    setError("");

    const results = await Promise.allSettled([
      getJson<HardwareResponse>("/api/hardware/devices", signal),
      getJson<InventoryResponse>(
        "/api/generation/comfyui/inventory",
        signal
      ),
    ]);

    if (signal.aborted) return;

    if (results[0].status === "fulfilled") {
      setHardware(results[0].value);
    } else {
      setHardware(null);
    }

    if (results[1].status === "fulfilled") {
      setInventory(results[1].value);
    } else {
      setInventory(null);
    }

    const errors = results
      .filter((result) => result.status === "rejected")
      .map((result) =>
        result.status === "rejected"
          ? String(result.reason)
          : ""
      );

    setError(errors.join(" | "));
    setLoading(false);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    void load(controller.signal);

    return () => controller.abort();
  }, [load]);

  const models = inventory?.models;

  const categories = [
    {
      name: "Checkpoints",
      values: models?.checkpoints ?? [],
    },
    {
      name: "LoRA",
      values: models?.loras ?? [],
    },
    {
      name: "VAE (opciones disponibles)",
      values: models?.vae ?? [],
    },
    {
      name: "ControlNet",
      values: models?.controlnets ?? [],
    },
    {
      name: "Upscalers",
      values: models?.upscale_models ?? [],
    },
  ];

  return (
    <section style={{ marginTop: 28 }}>
      <div style={{ marginBottom: 24 }}>
        <span className="eyebrow">MODULO 14</span>
        <h2>Centro de Hardware y Modelos IA</h2>
        <p style={muted}>
          Consulta el hardware disponible y los recursos
          reconocidos por ComfyUI.
        </p>
      </div>

      {loading && <p style={muted}>Consultando hardware y modelos...</p>}

      {error && (
        <div
          role="alert"
          style={{
            ...card,
            borderColor: "#b45353",
            marginBottom: 20,
          }}
        >
          <strong>Algunos datos no estan disponibles.</strong>
          <p style={muted}>{error}</p>
        </div>
      )}

      {hardware && (
        <div style={{ ...card, marginBottom: 20 }}>
          <h3>Hardware detectado</h3>
          <p style={muted}>
            Sistema: {hardware.platform} | Arquitectura:{" "}
            {hardware.architecture}
          </p>

          {hardware.devices.length === 0 && (
            <p>No se detectaron GPU NVIDIA mediante nvidia-smi.</p>
          )}

          {hardware.devices.map((gpu) => {
            const percent = gpu.vram_total_mb > 0
              ? Math.max(
                  0,
                  Math.min(
                    100,
                    (gpu.vram_free_mb / gpu.vram_total_mb) * 100
                  )
                )
              : 0;

            return (
              <div
                key={gpu.index}
                style={{
                  borderTop: "1px solid #2a3242",
                  paddingTop: 18,
                  marginTop: 18,
                }}
              >
                <h4>{gpu.name}</h4>
                <p style={muted}>
                  {gpu.backend.toUpperCase()} | Driver{" "}
                  {gpu.driver_version}
                </p>

                <p>
                  VRAM libre: {gpu.vram_free_mb} MB /{" "}
                  {gpu.vram_total_mb} MB
                </p>

                <div
                  style={{
                    height: 10,
                    background: "#30394a",
                    borderRadius: 10,
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      width: `${percent}%`,
                      height: "100%",
                      background: "#22c55e",
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div style={card}>
        <h3>Biblioteca de modelos y complementos</h3>

        <p style={muted}>
          ComfyUI:{" "}
          {inventory
            ? inventory.connected
              ? "Conectado"
              : "Desconectado"
            : "Sin informacion"}
        </p>

        {inventory && !inventory.connected && (
          <p style={muted}>
            Inicia ComfyUI para consultar los modelos instalados.
          </p>
        )}

        {inventory?.connected && categories.map((category) => (
          <div
            key={category.name}
            style={{
              padding: "16px 0",
              borderTop: "1px solid #2a3242",
            }}
          >
            <h4>
              {category.name} ({category.values.length})
            </h4>

            {category.values.length === 0 ? (
              <p style={muted}>Sin recursos detectados.</p>
            ) : (
              <ul>
                {category.values.map((name) => (
                  <li key={name}>{name}</li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>

      <p style={{ ...muted, marginTop: 18, fontSize: 13 }}>
        Proximamente: recomendaciones de compatibilidad,
        catalogo de LoRA y descarga de modelos.
      </p>
    </section>
  );
}
