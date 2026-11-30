// Eventos da cena 3D, sem importar o Three.js (para não pesar nos formulários).
export type SceneEvent = "focus" | "blur" | "type" | "error" | "success";

export function emitScene(e: SceneEvent) {
  window.dispatchEvent(new CustomEvent<SceneEvent>("ts:scene", { detail: e }));
}
