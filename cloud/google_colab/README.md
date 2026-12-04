# LIA-REELMAKER CLOUD GPU — Colab Free / T4

## Objetivo
Integrar un trabajador temporal de producción audiovisual con el repositorio LIA-REELMAKER, usando Google Colab Free cuando conceda una NVIDIA T4.

## Arquitectura aprobada
1. **Windows / LIA-REELMAKER:** centro de control de proyectos, series, temporadas, episodios y estado de producción.
2. **Google Colab Free:** ejecución interactiva y temporal del notebook; GPU verificada al inicio; ComfyUI local al runtime.
3. **Google Drive:** almacenamiento persistente de modelos autorizados, manifiestos, escenas, audio y entregables.
4. **ComfyUI + workflow existente:** reutiliza `templates/legacy/LIA-Reels_SD15_Terreno_Original.json` y `engine/comfyui/workflow_adapter.py`, `generation_parameters.py` y `prompt_validator.py`.
5. **FFmpeg:** montaje vertical 1080x1920, 24 fps, duración objetivo 45–60 s, subtítulos y audio opcional.
6. **Plataformas:** exportaciones preparadas para YouTube Shorts, TikTok e Instagram Reels. Publicación automática no incluida en esta primera versión.

## Notebook
Abrir en Google Colab: `LIA_CLOUD_GPU.ipynb`
Rama: `cloud-gpu/colab-free-t4`

## Preparación en Drive
Colocar el checkpoint referenciado por el workflow en:
`MyDrive/LIA_REELMAKER_CLOUD_GPU/models/checkpoints/v1-5-pruned-emaonly-fp16.safetensors`

El notebook no descarga modelos de terceros ni presupone licencias. El usuario debe disponer legalmente del archivo y verificar sus condiciones de uso.

## Alcance real de la primera versión
El workflow existente genera **imágenes fijas** con Stable Diffusion 1.5. El notebook produce un episodio de 9 escenas y 54 segundos aplicando movimiento de cámara simulado (Ken Burns) y montaje FFmpeg. No es todavía generación temporal de video por IA. La siguiente etapa evaluará un modelo de video compatible con la VRAM realmente disponible.

## Reanudación y límites
- Cada escena se guarda inmediatamente en Drive.
- `manifest.json` conserva estado y referencias a los trabajos.
- Al reiniciar Colab, vuelve a ejecutar las celdas en orden: las escenas ya guardadas se omiten.
- Colab Free no garantiza GPU T4 ni sesiones persistentes. El notebook no intenta mantener un runtime despierto.
- No abrir túneles públicos ni exponer ComfyUI; no convertir el runtime en un servidor 24/7.
- Revisar manualmente el video antes de publicar. No guardar credenciales de redes sociales en el notebook.

## Próximas fases
- Fase 2: guion/storyboard estructurado, continuidad de personajes/escenarios y prompts versionados.
- Fase 3: modelo de generación de video, interpolación y control de movimiento según VRAM.
- Fase 4: contrato API seguro entre backend Windows y trabajador temporal, con tareas reanudables.
- Fase 5: integración oficial de publicación, OAuth, políticas por plataforma y aprobación humana.
