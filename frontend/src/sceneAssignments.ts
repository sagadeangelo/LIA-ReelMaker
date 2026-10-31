
export type SceneAssignment = {
  sceneNumber: number;
  promptId: string;
  filename: string;
  subfolder: string;
};

export type GeneratedImage = {
  node_id: string;
  filename: string;
  subfolder: string;
  type: string;
};

export const SCENE_STORAGE_KEY =
  "lia-reelmaker-scene-assignments";

export const SCENE_ASSIGNMENTS_UPDATED =
  "lia-reelmaker-scene-assignments-updated";

type AssignmentStore = Record<string, SceneAssignment[]>;

export function loadSceneAssignments(): AssignmentStore {
  try {
    const raw = localStorage.getItem(SCENE_STORAGE_KEY);

    if (!raw) return {};

    const parsed: unknown = JSON.parse(raw);

    if (
      typeof parsed !== "object" ||
      parsed === null ||
      Array.isArray(parsed)
    ) {
      return {};
    }

    return parsed as AssignmentStore;
  } catch {
    return {};
  }
}

export function assignGeneratedImage(
  projectId: string,
  sceneNumber: number,
  promptId: string,
  image: GeneratedImage
): SceneAssignment {
  if (!projectId.trim()) {
    throw new Error("Project ID is required.");
  }

  if (
    !Number.isInteger(sceneNumber) ||
    sceneNumber < 1 ||
    sceneNumber > 20
  ) {
    throw new Error("Scene number must be between 1 and 20.");
  }

  if (!promptId.trim() || !image.filename.trim()) {
    throw new Error("A valid generated image is required.");
  }

  const assignment: SceneAssignment = {
    sceneNumber,
    promptId,
    filename: image.filename,
    subfolder: image.subfolder ?? "",
  };

  const current = loadSceneAssignments();
  const existing = Array.isArray(current[projectId])
    ? current[projectId]
    : [];

  const updated = [
    ...existing.filter(
      (item) => item.sceneNumber !== sceneNumber
    ),
    assignment,
  ].sort((a, b) => a.sceneNumber - b.sceneNumber);

  const next: AssignmentStore = {
    ...current,
    [projectId]: updated,
  };

  localStorage.setItem(
    SCENE_STORAGE_KEY,
    JSON.stringify(next)
  );

  window.dispatchEvent(
    new CustomEvent(SCENE_ASSIGNMENTS_UPDATED, {
      detail: {
        projectId,
        sceneNumber,
        promptId,
      },
    })
  );

  return assignment;
}
