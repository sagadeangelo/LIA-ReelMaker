# LIA-REELMAKER V2 — Prueba 3D independiente para Colab T4

Notebook: [Abrir directamente en Google Colab](https://colab.research.google.com/github/sagadeangelo/LIA-ReelMaker/blob/lia-v2-3d-poc-colab-t4/cloud/google_colab/LIA_V2_3D_POC_T4.ipynb)

Rama: `lia-v2-3d-poc-colab-t4`

## Qué valida
- Montaje de Google Drive y detección de GPU.
- Instalación aislada de Blender 4.2.3 y FFmpeg.
- Construcción procedural de un robot 3D original llamado Lumi.
- Animación de entrada/caminata, giro de cabeza, sonrisa y movimiento de boca.
- Voz en español mediante Edge TTS.
- Render vertical 720x1280 a 24 FPS y exportación MP4.

## Seguridad del proyecto
Esta prueba vive en una rama separada y en un notebook nuevo. No reemplaza ni modifica el notebook V1 `LIA_CLOUD_GPU_T4.ipynb`.

## Limitaciones conocidas
Es una prueba técnica de animación procedural, no una película de calidad de estudio. El modelo es una base geométrica estilizada, la caminata es una animación simple y la boca no tiene sincronización fonética. La T4/Colab Free puede variar en disponibilidad y tiempo de render.

## Ejecución
Abrir el notebook, seleccionar Runtime > Change runtime type > T4 GPU (si está disponible), ejecutar las celdas de arriba hacia abajo y revisar el MP4 en:

`MyDrive/LIA_REELMAKER_V2_POC/LIA_V2_LUMI_3D_POC.mp4`
