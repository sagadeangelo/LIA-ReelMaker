
import React, { useState } from "react";
import ReactDOM from "react-dom/client";

import HardwareModelsCenter from "./HardwareModelsCenter";
import PlanningPanel from "./PlanningPanel";
import GenerationPanel from "./GenerationPanel";
import MasterImagePanel from "./MasterImagePanel";
import ImageViewer from "./ImageViewer";
import SceneGallery from "./SceneGallery";
import SceneEditor from "./SceneEditor";
import ScenePromptBuilder from "./ScenePromptBuilder";

import "./style.css";
import { assignGeneratedImage } from "./sceneAssignments";

type Project = {
  id: string;
  icon: string;
  name: string;
  description: string;
};

type Phase = {
  name: string;
  description: string;
};

type HistoryRecord = {
  promptId: string;
  projectId: string;
  createdAt: string;
};

const HISTORY_KEY = "lia-reelmaker-generation-history";

const projects: Project[] = [
  {
    id: "construction",
    icon: "🏗️",
    name: "Construcción",
    description: "Búnkeres, casas y obras realistas",
  },
  {
    id: "transformations",
    icon: "✨",
    name: "Transformaciones",
    description: "Antes y después cinematográficos",
  },
  {
    id: "suspense",
    icon: "🎭",
    name: "Suspenso",
    description: "Misterios con desenlaces sorprendentes",
  },
  {
    id: "science-fiction",
    icon: "🚀",
    name: "Ciencia ficción",
    description: "Mundos futuristas y aventuras",
  },
];

const phases: Phase[] = [
  {
    name: "Planificación",
    description:
      "Definir la idea, el estilo visual y la duración del reel.",
  },
  {
    name: "Guion y escenas",
    description:
      "Crear la historia y organizar sus escenas.",
  },
  {
    name: "Generación visual",
    description:
      "Configurar prompts, generar imágenes y revisar su calidad.",
  },
  {
    name: "Animación",
    description:
      "Preparar movimiento, transiciones, narración y audio.",
  },
  {
    name: "Exportación",
    description:
      "Revisar el resultado y preparar el reel final.",
  },
];

function loadHistory(): HistoryRecord[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);

    if (!raw) return [];

    const data: unknown = JSON.parse(raw);

    if (!Array.isArray(data)) return [];

    return data.filter(
      (item): item is HistoryRecord =>
        typeof item === "object" &&
        item !== null &&
        typeof item.promptId === "string" &&
        typeof item.projectId === "string" &&
        typeof item.createdAt === "string"
    );
  } catch {
    return [];
  }
}

function App() {
  const [selectedProject, setSelectedProject] =
    useState<string | null>(null);

  const [activeSection, setActiveSection] = useState<"studio" | "hardware">("studio");

  const [selectedPhase, setSelectedPhase] = useState(0);

  const [history, setHistory] =
    useState<HistoryRecord[]>(loadHistory);

  const [selectedJobId, setSelectedJobId] = useState("");

  const [scenePrompt, setScenePrompt] = useState("");
  const [targetSceneNumber, setTargetSceneNumber] = useState<number | null>(null);
  const [scenePromptRevision, setScenePromptRevision] = useState(0);

  function useScenePrompt(prompt: string, sceneNumber: number) {
    setTargetSceneNumber(sceneNumber);
    setScenePrompt(prompt);
    setScenePromptRevision((current) => current + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const project = projects.find(
    (item) => item.id === selectedProject
  );

  const projectHistory = history.filter(
    (item) => item.projectId === selectedProject
  );

  function selectProject(id: string) {
    setSelectedProject(id);
    setSelectedPhase(0);

    const lastJob = history.find(
      (item) => item.projectId === id
    );

    setSelectedJobId(lastJob?.promptId ?? "");
  }

  function nextPhase() {
    setSelectedPhase((current) => Math.min(current + 1, 4));
  }

  async function handleJobCompleted(
    promptId: string,
    sceneNumber: number | null,
    projectId: string
  ) {
    console.info('Completed job scene:', sceneNumber);

    if (sceneNumber !== null && projectId) {
      try {
        const response = await fetch(
          `/api/generation/jobs/${encodeURIComponent(promptId)}`
        );

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const job = await response.json();

        if (
          job.status === 'success' &&
          job.completed === true &&
          Array.isArray(job.images) &&
          job.images.length > 0
        ) {
          assignGeneratedImage(
            projectId,
            sceneNumber,
            promptId,
            job.images[0]
          );
          console.info('Scene image assigned:', sceneNumber);
        }
      } catch (error) {
        console.error('Automatic scene assignment failed:', error);
      }
    }
    if (!projectId) return;

    const record: HistoryRecord = {
      promptId,
      projectId,
      createdAt: new Date().toISOString(),
    };

    setHistory((current) => {
      const updated = [
        record,
        ...current.filter(
          (item) => item.promptId !== promptId
        ),
      ];

      try {
        localStorage.setItem(
          HISTORY_KEY,
          JSON.stringify(updated)
        );
      } catch {
        // El historial sigue disponible durante esta sesion.
      }

      return updated;
    });

    setSelectedJobId(promptId);
  }

  return (
    <main className="app">
      <header className="header">
        <div className="logo">LIA</div>

        <div>
          <h1>LIA-REELMAKER</h1>
          <p>Estudio de producción audiovisual con IA</p>
        </div>
        <nav
          aria-label="Navegacion principal"
          style={{
            display: "flex",
            gap: 10,
            marginTop: 18,
            flexWrap: "wrap",
          }}
        >
          <button
            type="button"
            onClick={() => setActiveSection("studio")}
            aria-pressed={activeSection === "studio"}
            style={{
              padding: "11px 16px",
              borderRadius: 10,
              border: "1px solid #414b61",
              background:
                activeSection === "studio" ? "#6657e8" : "#242c3b",
              color: "#ffffff",
              cursor: "pointer",
            }}
          >
            Estudio creativo
          </button>

          <button
            type="button"
            onClick={() => setActiveSection("hardware")}
            aria-pressed={activeSection === "hardware"}
            style={{
              padding: "11px 16px",
              borderRadius: 10,
              border: "1px solid #414b61",
              background:
                activeSection === "hardware" ? "#6657e8" : "#242c3b",
              color: "#ffffff",
              cursor: "pointer",
            }}
          >
            Hardware y Modelos IA
          </button>
        </nav>
      </header>

      {activeSection === "hardware" && <HardwareModelsCenter />}

      <div
        style={{
          display: activeSection === "studio" ? "contents" : "none",
        }}
      >

      <section className="welcome">
        <span className="eyebrow">ESTUDIO CREATIVO</span>

        <h2>Selecciona tu proyecto.</h2>

        <p>
          Elige qué tipo de reel deseas producir.
          Cada proyecto está organizado en cinco fases.
        </p>
      </section>

      <section className="projects">
        {projects.map((item) => {
          const isSelected = selectedProject === item.id;

          return (
            <button
              type="button"
              key={item.id}
              onClick={() => selectProject(item.id)}
              aria-pressed={isSelected}
              style={{
                textAlign: "left",
                cursor: "pointer",
                color: "inherit",
                fontFamily: "inherit",
                border: isSelected
                  ? "2px solid #7868ff"
                  : "1px solid #2a3242",
                background: isSelected
                  ? "#252342"
                  : "#171d29",
                borderRadius: 18,
                padding: 25,
                minHeight: 180,
              }}
            >
              <span style={{ fontSize: 32 }}>
                {item.icon}
              </span>

              <h3>{item.name}</h3>

              <p style={{ color: "#aab4c8" }}>
                {item.description}
              </p>
            </button>
          );
        })}
      </section>

      {project && (
        <section
          style={{
            marginTop: 36,
            padding: 28,
            borderRadius: 18,
            background: "#171d29",
            border: "1px solid #2a3242",
          }}
        >
          <span className="eyebrow">
            PROYECTO SELECCIONADO
          </span>

          <h2 style={{ fontSize: 30 }}>
            {project.icon} {project.name}
          </h2>

          <h3>Fases del proyecto</h3>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 10,
              margin: "20px 0",
            }}
          >
            {phases.map((phase, index) => (
              <button
                type="button"
                key={phase.name}
                onClick={() => setSelectedPhase(index)}
                aria-pressed={selectedPhase === index}
                style={{
                  padding: "12px 16px",
                  borderRadius: 10,
                  border: "1px solid #414b61",
                  color: "#ffffff",
                  cursor: "pointer",
                  background:
                    selectedPhase === index
                      ? "#6657e8"
                      : "#242c3b",
                }}
              >
                Fase {index + 1}
              </button>
            ))}
          </div>

          <div
            style={{
              padding: 22,
              borderRadius: 12,
              background: "#0c1018",
            }}
          >
            <span className="eyebrow">
              FASE {selectedPhase + 1} DE 5
            </span>

            <h3>{phases[selectedPhase].name}</h3>

            <p style={{ color: "#aab4c8" }}>
              {phases[selectedPhase].description}
            </p>

            {project.id === "suspense" &&
              selectedPhase === 1 && (
                <p style={{ color: "#a29aff" }}>
                  Incluye gancho inicial, pistas, tensiÃ³n,
                  giro argumental y un desenlace coherente.
                </p>
              )}

            {selectedPhase === 0 && (
              <PlanningPanel projectId={project.id} />
            )}

            {selectedPhase === 2 && (
              <>
                <MasterImagePanel
                  projectId={project.id}
                />

                <GenerationPanel
                  onJobCompleted={handleJobCompleted}
                  generationProjectId={selectedProject ?? undefined}
                  targetSceneNumber={targetSceneNumber}
                  incomingPrompt={scenePrompt}
                  promptRevision={scenePromptRevision}
                />

                <section
                  style={{
                    marginTop: 24,
                    padding: 20,
                    background: "#171d29",
                    border: "1px solid #30394a",
                    borderRadius: 14,
                  }}
                >
                  <span className="eyebrow">
                    MÓDULO 09
                  </span>

                  <h3>Historial de generaciones</h3>

                  <p style={{ color: "#aab4c8" }}>
                    {projectHistory.length} generaciones
                    registradas para este tipo de proyecto.
                  </p>

                  {projectHistory.length === 0 ? (
                    <p style={{ color: "#aab4c8" }}>
                      TodavÃ­a no hay generaciones guardadas
                      desde este panel.
                    </p>
                  ) : (
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: 10,
                      }}
                    >
                      {projectHistory.map((record, index) => (
                        <button
                          type="button"
                          key={record.promptId}
                          onClick={() =>
                            setSelectedJobId(record.promptId)
                          }
                          aria-pressed={
                            selectedJobId === record.promptId
                          }
                          style={{
                            padding: "12px 16px",
                            borderRadius: 10,
                            border:
                              selectedJobId === record.promptId
                                ? "2px solid #7868ff"
                                : "1px solid #414b61",
                            background:
                              selectedJobId === record.promptId
                                ? "#252342"
                                : "#242c3b",
                            color: "#ffffff",
                            cursor: "pointer",
                            textAlign: "left",
                          }}
                        >
                          <strong>
                            Generación {projectHistory.length - index}
                          </strong>

                          <div
                            style={{
                              fontSize: 12,
                              marginTop: 5,
                              color: "#aab4c8",
                            }}
                          >
                            {new Date(
                              record.createdAt
                            ).toLocaleString()}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </section>

                <SceneGallery
  projectId={project.id}
  history={projectHistory}
  selectedJobId={selectedJobId}
  onSelectJob={setSelectedJobId}
/>

<ImageViewer promptId={selectedJobId} />

                <SceneEditor projectId={project.id} />

                <ScenePromptBuilder
                  projectId={project.id}
                  onUsePrompt={useScenePrompt}
                />
              </>
            )}

            <button
              type="button"
              disabled={selectedPhase === 4}
              onClick={nextPhase}
              style={{
                marginTop: 24,
                padding: "12px 20px",
                border: "none",
                borderRadius: 10,
                background:
                  selectedPhase === 4
                    ? "#414b61"
                    : "#6657e8",
                color: "#ffffff",
                cursor:
                  selectedPhase === 4
                    ? "not-allowed"
                    : "pointer",
              }}
            >
              Siguiente fase →
            </button>
          </div>
        </section>
      )}

      <footer>
        LIA-REELMAKER · React + Vite · Motor ComfyUI
      </footer>
      </div>
    </main>
  );
}

ReactDOM.createRoot(
  document.getElementById("root")!
).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

