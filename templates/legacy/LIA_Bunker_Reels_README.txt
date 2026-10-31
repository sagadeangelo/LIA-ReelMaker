LIA BUNKER REELS v3 - README
============================================================

ARCHIVOS
- LIA_Bunker_Reels_Hybrid_4GB_v3.json  : workflow principal (20 escenas + montaje RIFE + mp4)
- LIA_Bunker_SceneBuilder_v3.json      : una escena a la vez, con imagen de referencia
- LIA_Bunker_ReelAssembler_v3.json     : monta los keyframes guardados en una carpeta
- LIA_Bunker_Reels_README.txt          : este documento

1. QUE SE MODIFICO (respecto a LIA-Reels_SD15_Bunkers_4GB_v2.json)
- De 8 etapas a 20 escenas, una por fase de la obra (terreno -> bunker funcional).
- Cada escena tiene: prompt propio, negativo propio, ANCLA (estilo/camara/lugar) y NEGATIVO BASE
  combinados con ConditioningConcat.
- Dos anclas: EXTERIOR (S01-S07) e INTERIOR (S08-S20). Un solo punto de edicion para cada una.
- Cada keyframe se guarda por separado: output/LIA-Reels/bunker/Sxx_nombre_00001_.png
- Un grupo de color por escena (titulo con id, nombre, denoise y seed).
- Salida a 30 fps (antes 15). RIFE x12 por defecto (antes x10).
- Se agregaron SceneBuilder (repetir/continuar una escena) y Assembler (montar por bloques).

2. QUE SE CONSERVO DEL ORIGINAL
- Checkpoint v1-5-pruned-emaonly-fp16.safetensors.
- Generacion 432x768 y escalado posterior a 720x1280 (lanczos).
- Encadenamiento latente (img2img) entre etapas, VAEDecodeTiled (512/64), dpmpp_2m + karras, 20 pasos.
- Correcciones del v2: seed distinta por escena (seed0 + 1013*n), cfg 5.5, denoise moderado.
- Nodo TEMA (ahora aplicado en S12-S20), rama opcional de foto propia, RIFE VFI rife47, VHS_VideoCombine h264.

3. NODOS PERSONALIZADOS NECESARIOS
- Ruta de keyframes (generar y guardar las 20 imagenes): SOLO nodos core de ComfyUI.
- Montaje (RIFE + mp4), en el principal y en el Assembler:
  * ComfyUI-VideoHelperSuite (VHS_VideoCombine, VHS_LoadImagesPath)
  * ComfyUI-Frame-Interpolation (RIFE VFI) + modelo rife47.pth
  * ffmpeg disponible para VHS (ver instrucciones de instalacion anteriores)
- Si faltan, los keyframes igual se generan y guardan; solo falla el montaje.

4. MODELOS
- ComfyUI/models/checkpoints/v1-5-pruned-emaonly-fp16.safetensors
- ComfyUI/custom_nodes/ComfyUI-Frame-Interpolation/ckpts/rife/rife47.pth (se descarga solo)

5. QUE FUNCIONA CON SD1.5 Y QUE NO
- SD1.5 genera IMAGENES CLAVE. No genera video ni acciones (excavadora moviendose, etc.).
- RIFE solo interpola entre dos keyframes: produce un efecto de morph/fundido. NO es generacion de video.
- La continuidad entre escenas es img2img (denoise bajo conserva composicion), NO esta garantizada.
  Muebles, puertas y distribucion pueden cambiar entre escenas. Se mitiga con anclas y seeds, no se elimina.
- S08 es un CORTE de exterior a interior (denoise 0.72): ahi la continuidad es solo conceptual.
- Resultado real del workflow principal: una secuencia de 20 imagenes + un mp4 corto con transiciones.

6. DURACION: LO QUE SE PUEDE Y NO SE PUEDE LOGRAR
- Frames de salida RIFE = (n_keyframes - 1) * multiplicador + 1. Segundos = frames / fps.
- 20 keyframes, x12, 30 fps -> 229 frames = 7.6 s
- 20 keyframes, x24, 30 fps -> 457 frames = 15.2 s (mas RAM)
- 20 keyframes, x48, 30 fps -> 913 frames = 30.4 s (usa montaje por bloques)
- RAM aprox. de la salida a 720x1280: ~11 MB por frame (float32) antes de exportar.
- Llegar a 2-3 minutos con SOLO keyframes + RIFE no es realista (seria una presentacion casi estatica).
  Para 2-3 min hacen falta clips reales (ver seccion 7). Duraciones objetivo por escena si hubiera clips:
  total = 144 s = 2:24 min (columna 'dur' de la tabla).

7. VIDEO REAL (FASE OPCIONAL, NO INCLUIDA EN LOS JSON)
- No incluyo un generador de video: no hay garantia de que ningun modelo moderno corra en 4 GB.
- Candidatos a evaluar por tu cuenta (SIN verificar en tu GPU): AnimateDiff para SD1.5 (menor consumo,
  baja resolucion y pocos frames), o modelos imagen-a-video cuantizados (GGUF). Lo mas seguro: generarlos en
  otra maquina o servicio con mas VRAM usando tus keyframes como imagen inicial.
- Integracion: genera keyframes aqui -> usalos como imagen inicial en un workflow de imagen-a-video aparte ->
  guarda un clip por escena (S01.mp4 ... S20.mp4) -> unelos con ffmpeg o un editor (CapCut, DaVinci).
- Unir clips con ffmpeg (misma resolucion/fps/codec): crea lista.txt con lineas  file 'S01.mp4'  (una por clip)
  y ejecuta:  ffmpeg -f concat -safe 0 -i lista.txt -c copy reel_final.mp4

8. LIMITACIONES CON 4 GB DE VRAM
- Solo un modelo SD1.5 fp16 a 432x768, batch 1, decodificado VAE por bloques. No subas la resolucion de generacion.
- Arranca ComfyUI con --lowvram si hay errores de memoria (OOM). ComfyUI descarga/carga modelos por si solo;
  no existe un nodo fiable de 'liberar VRAM' en core, por eso no agregue uno.
- RIFE y el escalado trabajan sobre muchos frames: el limite suele ser la RAM, no la VRAM. Usa montaje por bloques.

9. COMO GENERAR UNA ESCENA
- Principal: ejecuta todo (Queue Prompt). Las 20 escenas se generan en orden y se guardan una por una.
- Para una sola escena: SceneBuilder (seccion 10). Para cambiar solo un prompt en el principal, edita el nodo
  'Sxx · ... — prompt' y vuelve a ejecutar (ComfyUI re-ejecuta esa escena y las siguientes).

10. COMO CONTINUAR UNA ESCENA CON REFERENCIAS (SceneBuilder)
1) Copia el keyframe de la escena anterior a ComfyUI/input y elijelo en 'IMAGEN DE REFERENCIA'.
2) Pega el 'prompt completo' y el negativo de la escena (tabla de abajo).
3) Ajusta denoise (0.45-0.62; 0.70-0.75 si es un corte) y la seed. Ejecuta: genera 2 candidatos.
4) Cambia el prefijo de guardado a Sxx_nombre y copia el elegido a output/LIA-Reels/bunker/ con ese nombre.
   Es un paso MANUAL.

11. COMO MONTAR Y EXPORTAR EL REEL
- Automatico: el principal ya monta y exporta output/LIA-Reels/reel_hybrid_xxxxx.mp4 (720x1280, 30 fps).
- Manual / por bloques: ReelAssembler. Edita la ruta de la carpeta de keyframes. Para bloques usa
  image_load_cap y skip_first_images. Antes de un proyecto nuevo vacia output/LIA-Reels/bunker (los nombres
  llevan contador y se mezclarian).

12. PASOS MANUALES
- Instalar nodos y ffmpeg; elegir/ajustar TEMA; editar prompts; revisar keyframes antes de montar;
  copiar candidatos del SceneBuilder; vaciar la carpeta entre proyectos; unir bloques/clips.

13. VALIDACION: QUE SE COMPROBO Y QUE NO
COMPROBADO (con un script, sobre los archivos entregados):
- JSON valido; ids de nodos y de links unicos; todos los links apuntan a nodos/salidas existentes;
- tipos de salida = tipos de entrada; ninguna entrada sin conectar; nodos de salida conectados;
- KSampler con 7 valores y denoise (0,1]; latente 432x768 (9:16); salida 720x1280; 30 fps.
- La ruta de keyframes usa solo clases core: CheckpointLoaderSimple, CLIPTextEncode, ConditioningConcat,
  EmptyLatentImage, KSampler, VAEDecodeTiled, SaveImage, ImageBatch.
NO COMPROBADO (requiere tu instalacion):
- Carga real en ComfyUI y disponibilidad de nodos; ejecucion real y consumo de VRAM/RAM en tu RTX 3050.
- Orden de widgets de VHS_LoadImagesPath, RIFE VFI y VHS_VideoCombine en TU version (RIFE y VHS_VideoCombine
  ya funcionaron en el v2 que ejecutaste; VHS_LoadImagesPath y RepeatLatentBatch son nuevos).
- Calidad visual y coherencia entre escenas: depende de seeds/denoise y habra que iterar.

14. TABLA DE ESCENAS
Columnas: id | nombre | etapa | denoise | seed | dur objetivo (s)
Debajo de cada una: continuidad, prompt completo (escena + ancla) y negativo (extra + base).

[S01] Terreno baldío sucio | 1. Terreno baldío | denoise 1.0 | seed 424242 | 5 s | orden 1
  entrada: latente vacio   salida: S01_terreno_baldio_*.png
  continuidad: Escena base: fija geometría del terreno, horizonte y encuadre para todas las demás.
  prompt completo: abandoned empty plot covered with trash, plastic bottles, weeds, dry soil, litter scattered, no people, no buildings, photorealistic cinematic photo, same rural plot of land, distant low mountains, natural daylight, fixed camera, eye-level wide angle, vertical composition, realistic textures, highly detailed
  negativo: people, buildings, machinery, excavation, cartoon, anime, illustration, painting, 3d render, blurry, low resolution, lowres, distorted perspective, deformed, bad anatomy, extra limbs, text, watermark, logo, oversaturated colors, jpeg artifacts

[S02] Inspección del terreno | 2. Inspección y preparación | denoise 0.55 | seed 425255 | 6 s | orden 2
  entrada: latente de S01   salida: S02_inspeccion_*.png
  continuidad: Misma parcela y horizonte; solo se añade el topógrafo y el trípode. La basura sigue presente.
  prompt completo: a surveyor in a hard hat and orange vest standing on the plot inspecting the ground with a tablet, surveying tripod, trash still visible, photorealistic cinematic photo, same rural plot of land, distant low mountains, natural daylight, fixed camera, eye-level wide angle, vertical composition, realistic textures, highly detailed
  negativo: buildings, machinery, excavation, cartoon, anime, illustration, painting, 3d render, blurry, low resolution, lowres, distorted perspective, deformed, bad anatomy, extra limbs, text, watermark, logo, oversaturated colors, jpeg artifacts

[S03] Retirada de vegetación y limpieza | 3. Retirada de vegetación | denoise 0.58 | seed 426268 | 8 s | orden 3
  entrada: latente de S02   salida: S03_limpieza_*.png
  continuidad: Reduce la basura y la maleza; el suelo empieza a verse limpio. Mismo horizonte.
  prompt completo: workers clearing weeds and trash into bags, a small excavator pushing brush into piles, half cleaned soil, photorealistic cinematic photo, same rural plot of land, distant low mountains, natural daylight, fixed camera, eye-level wide angle, vertical composition, realistic textures, highly detailed
  negativo: buildings, excavation pit, concrete, cartoon, anime, illustration, painting, 3d render, blurry, low resolution, lowres, distorted perspective, deformed, bad anatomy, extra limbs, text, watermark, logo, oversaturated colors, jpeg artifacts

[S04] Marcado del área de construcción | 4. Marcado del área | denoise 0.55 | seed 427281 | 6 s | orden 4
  entrada: latente de S03   salida: S04_marcado_*.png
  continuidad: Terreno ya limpio; aparece el rectángulo marcado que define la excavación posterior.
  prompt completo: clean bare leveled soil with a white spray painted rectangle outline, wooden stakes and orange string marking the building area, photorealistic cinematic photo, same rural plot of land, distant low mountains, natural daylight, fixed camera, eye-level wide angle, vertical composition, realistic textures, highly detailed
  negativo: trash, weeds, buildings, excavation pit, cartoon, anime, illustration, painting, 3d render, blurry, low resolution, lowres, distorted perspective, deformed, bad anatomy, extra limbs, text, watermark, logo, oversaturated colors, jpeg artifacts

[S05] Excavación progresiva | 5. Excavación progresiva | denoise 0.62 | seed 428294 | 8 s | orden 5
  entrada: latente de S04   salida: S05_excavacion_*.png
  continuidad: La excavación ocupa el rectángulo marcado en S04; montones de tierra junto al foso.
  prompt completo: yellow excavator digging a shallow rectangular pit inside the marked area, piles of excavated earth beside it, dust, photorealistic cinematic photo, same rural plot of land, distant low mountains, natural daylight, fixed camera, eye-level wide angle, vertical composition, realistic textures, highly detailed
  negativo: trash, weeds, buildings, finished concrete, cartoon, anime, illustration, painting, 3d render, blurry, low resolution, lowres, distorted perspective, deformed, bad anatomy, extra limbs, text, watermark, logo, oversaturated colors, jpeg artifacts

[S06] Ampliación y nivelación | 6. Ampliación y nivelación | denoise 0.6 | seed 429307 | 8 s | orden 6
  entrada: latente de S05   salida: S06_ampliacion_*.png
  continuidad: Mismo foso, más profundo y con fondo plano; aparece la rampa de acceso.
  prompt completo: large deep rectangular excavation pit with flat bottom, excavator on the edge, dump truck, earth ramp, level floor, photorealistic cinematic photo, same rural plot of land, distant low mountains, natural daylight, fixed camera, eye-level wide angle, vertical composition, realistic textures, highly detailed
  negativo: trash, weeds, buildings, finished concrete, cartoon, anime, illustration, painting, 3d render, blurry, low resolution, lowres, distorted perspective, deformed, bad anatomy, extra limbs, text, watermark, logo, oversaturated colors, jpeg artifacts

[S07] Paredes y estructura | 7. Paredes y estructura | denoise 0.62 | seed 430320 | 8 s | orden 7
  entrada: latente de S06   salida: S07_estructura_*.png
  continuidad: Último plano exterior: las paredes de hormigón crecen dentro del foso de S06.
  prompt completo: rebar cages and concrete formwork walls rising inside the excavation pit, workers, concrete pump, partially built reinforced concrete walls, photorealistic cinematic photo, same rural plot of land, distant low mountains, natural daylight, fixed camera, eye-level wide angle, vertical composition, realistic textures, highly detailed
  negativo: trash, weeds, finished interior, furniture, cartoon, anime, illustration, painting, 3d render, blurry, low resolution, lowres, distorted perspective, deformed, bad anatomy, extra limbs, text, watermark, logo, oversaturated colors, jpeg artifacts

[S08] Impermeabilización y aislamiento | 8. Impermeabilización | denoise 0.72 | seed 431333 | 6 s | orden 8
  entrada: latente de S07   salida: S08_impermeabilizacion_*.png
  continuidad: CORTE a interior: denoise alto a propósito. La continuidad es de concepto (hormigón + obra), no de píxeles.
  prompt completo: bare concrete walls being coated with black waterproofing membrane and insulation panels, workers with rollers, work lights on tripods, photorealistic cinematic photo inside a long rectangular underground concrete bunker, camera fixed at one end at eye level, central perspective, vertical composition, realistic materials, highly detailed
  negativo: outdoor, sky, grass, trees, furniture, cartoon, anime, illustration, painting, 3d render, blurry, low resolution, lowres, distorted perspective, deformed, bad anatomy, extra limbs, text, watermark, logo, oversaturated colors, jpeg artifacts

[S09] Conductos, ventilación y refrigeración | 9. Ventilación | denoise 0.55 | seed 432346 | 7 s | orden 9
  entrada: latente de S08   salida: S09_ventilacion_*.png
  continuidad: Mismo pasillo y perspectiva; los conductos recorren el techo.
  prompt completo: silver spiral ventilation ducts and air conditioning units mounted on the ceiling and walls, installer on a ladder, photorealistic cinematic photo inside a long rectangular underground concrete bunker, camera fixed at one end at eye level, central perspective, vertical composition, realistic materials, highly detailed
  negativo: outdoor, sky, grass, furniture, cartoon, anime, illustration, painting, 3d render, blurry, low resolution, lowres, distorted perspective, deformed, bad anatomy, extra limbs, text, watermark, logo, oversaturated colors, jpeg artifacts

[S10] Instalación eléctrica e iluminación | 10. Eléctrica e iluminación | denoise 0.52 | seed 433359 | 7 s | orden 10
  entrada: latente de S09   salida: S10_electrica_*.png
  continuidad: Conserva los conductos de S09; se añaden bandejas de cables y luces.
  prompt completo: electricians installing conduits, cable trays and LED strip lights, junction boxes, some lights turned on, photorealistic cinematic photo inside a long rectangular underground concrete bunker, camera fixed at one end at eye level, central perspective, vertical composition, realistic materials, highly detailed
  negativo: outdoor, sky, grass, furniture, cartoon, anime, illustration, painting, 3d render, blurry, low resolution, lowres, distorted perspective, deformed, bad anatomy, extra limbs, text, watermark, logo, oversaturated colors, jpeg artifacts

[S11] Tuberías y drenaje | 11. Tuberías y drenaje | denoise 0.52 | seed 434372 | 7 s | orden 11
  entrada: latente de S10   salida: S11_tuberias_*.png
  continuidad: Conserva ventilación y electricidad; se añaden tuberías en pared y suelo.
  prompt completo: blue and gray PVC water pipes and drainage pipes running along the wall and floor, plumber working, pipe brackets, photorealistic cinematic photo inside a long rectangular underground concrete bunker, camera fixed at one end at eye level, central perspective, vertical composition, realistic materials, highly detailed
  negativo: outdoor, sky, grass, furniture, cartoon, anime, illustration, painting, 3d render, blurry, low resolution, lowres, distorted perspective, deformed, bad anatomy, extra limbs, text, watermark, logo, oversaturated colors, jpeg artifacts

[S12] Habitaciones y zonas interiores | 12. Habitaciones | denoise 0.55 | seed 435385 | 7 s | orden 12
  entrada: latente de S11   salida: S12_habitaciones_*.png
  continuidad: Aparecen tabiques y marcos de puerta a lo largo del mismo pasillo.
  prompt completo: plasterboard partition walls dividing rooms, open door frames, metal studs, construction in progress, photorealistic cinematic photo inside a long rectangular underground concrete bunker, camera fixed at one end at eye level, central perspective, vertical composition, realistic materials, highly detailed, [TEMA]
  negativo: outdoor, sky, grass, cartoon, anime, illustration, painting, 3d render, blurry, low resolution, lowres, distorted perspective, deformed, bad anatomy, extra limbs, text, watermark, logo, oversaturated colors, jpeg artifacts

[S13] Suelos, paredes y acabados | 13. Acabados | denoise 0.55 | seed 436398 | 7 s | orden 13
  entrada: latente de S12   salida: S13_acabados_*.png
  continuidad: Misma distribución; superficies terminadas y limpias.
  prompt completo: polished concrete floor, painted white walls, finishing work, tiles, clean interior, photorealistic cinematic photo inside a long rectangular underground concrete bunker, camera fixed at one end at eye level, central perspective, vertical composition, realistic materials, highly detailed, [TEMA]
  negativo: outdoor, sky, grass, bare rebar, mess, cartoon, anime, illustration, painting, 3d render, blurry, low resolution, lowres, distorted perspective, deformed, bad anatomy, extra limbs, text, watermark, logo, oversaturated colors, jpeg artifacts

[S14] Puertas, accesos y escaleras | 14. Puertas y escaleras | denoise 0.52 | seed 437411 | 7 s | orden 14
  entrada: latente de S13   salida: S14_puertas_escaleras_*.png
  continuidad: Se añaden puerta blindada y escalera; acabados de S13 intactos.
  prompt completo: heavy steel bunker door, interior wooden doors, metal staircase leading up to the surface hatch, photorealistic cinematic photo inside a long rectangular underground concrete bunker, camera fixed at one end at eye level, central perspective, vertical composition, realistic materials, highly detailed, [TEMA]
  negativo: outdoor, sky, grass, mess, cartoon, anime, illustration, painting, 3d render, blurry, low resolution, lowres, distorted perspective, deformed, bad anatomy, extra limbs, text, watermark, logo, oversaturated colors, jpeg artifacts

[S15] Instalación de muebles | 15. Muebles | denoise 0.52 | seed 438424 | 7 s | orden 15
  entrada: latente de S14   salida: S15_muebles_*.png
  continuidad: Muebles dentro de las habitaciones ya definidas.
  prompt completo: bunk beds, table, chairs, shelves with supplies, storage cabinets, cozy lived-in room, photorealistic cinematic photo inside a long rectangular underground concrete bunker, camera fixed at one end at eye level, central perspective, vertical composition, realistic materials, highly detailed, [TEMA]
  negativo: outdoor, sky, grass, mess, bare rebar, cartoon, anime, illustration, painting, 3d render, blurry, low resolution, lowres, distorted perspective, deformed, bad anatomy, extra limbs, text, watermark, logo, oversaturated colors, jpeg artifacts

[S16] Sistemas hidropónicos | 16. Hidroponía | denoise 0.55 | seed 439437 | 8 s | orden 16
  entrada: latente de S15   salida: S16_hidroponia_*.png
  continuidad: Racks hidropónicos en una zona del pasillo; el resto se conserva.
  prompt completo: hydroponic grow racks with white PVC tubes, green lettuce seedlings, pink purple grow lights, nutrient water reservoirs, photorealistic cinematic photo inside a long rectangular underground concrete bunker, camera fixed at one end at eye level, central perspective, vertical composition, realistic materials, highly detailed, [TEMA]
  negativo: outdoor, sky, mess, bare rebar, cartoon, anime, illustration, painting, 3d render, blurry, low resolution, lowres, distorted perspective, deformed, bad anatomy, extra limbs, text, watermark, logo, oversaturated colors, jpeg artifacts

[S17] Plantas convencionales y vegetación | 17. Plantas convencionales | denoise 0.52 | seed 440450 | 7 s | orden 17
  entrada: latente de S16   salida: S17_plantas_*.png
  continuidad: Más verde sobre el espacio hidropónico de S16.
  prompt completo: potted plants, soil planters with tomatoes and herbs, green leaves everywhere, vegetation along the walls under grow lights, photorealistic cinematic photo inside a long rectangular underground concrete bunker, camera fixed at one end at eye level, central perspective, vertical composition, realistic materials, highly detailed, [TEMA]
  negativo: outdoor, sky, mess, bare rebar, cartoon, anime, illustration, painting, 3d render, blurry, low resolution, lowres, distorted perspective, deformed, bad anatomy, extra limbs, text, watermark, logo, oversaturated colors, jpeg artifacts

[S18] Equipos técnicos | 18. Equipos técnicos | denoise 0.52 | seed 441463 | 7 s | orden 18
  entrada: latente de S17   salida: S18_equipos_*.png
  continuidad: Equipos junto a las plantas; luces indicadoras.
  prompt completo: water filtration tanks, battery bank, control panel with monitors, generator, server rack, blinking indicator lights, photorealistic cinematic photo inside a long rectangular underground concrete bunker, camera fixed at one end at eye level, central perspective, vertical composition, realistic materials, highly detailed, [TEMA]
  negativo: outdoor, sky, mess, bare rebar, cartoon, anime, illustration, painting, 3d render, blurry, low resolution, lowres, distorted perspective, deformed, bad anatomy, extra limbs, text, watermark, logo, oversaturated colors, jpeg artifacts

[S19] Pruebas de sistemas | 19. Pruebas | denoise 0.5 | seed 442476 | 8 s | orden 19
  entrada: latente de S18   salida: S19_pruebas_*.png
  continuidad: Mismo espacio con todo encendido; técnico probando sistemas.
  prompt completo: all lights turned on, technician checking a tablet and a control panel, ventilation fans spinning, glowing indicators, clean air, photorealistic cinematic photo inside a long rectangular underground concrete bunker, camera fixed at one end at eye level, central perspective, vertical composition, realistic materials, highly detailed, [TEMA]
  negativo: outdoor, sky, mess, bare rebar, cartoon, anime, illustration, painting, 3d render, blurry, low resolution, lowres, distorted perspective, deformed, bad anatomy, extra limbs, text, watermark, logo, oversaturated colors, jpeg artifacts

[S20] Búnker terminado y funcional | 20. Búnker terminado | denoise 0.45 | seed 443489 | 10 s | orden 20
  entrada: latente de S19   salida: S20_final_*.png
  continuidad: Plano final: mismo encuadre, todo terminado e iluminado.
  prompt completo: completed fully equipped bunker interior, warm lighting, plants, furniture, clean and organized, cinematic wide shot, glowing, no people, photorealistic cinematic photo inside a long rectangular underground concrete bunker, camera fixed at one end at eye level, central perspective, vertical composition, realistic materials, highly detailed, [TEMA]
  negativo: outdoor, sky, mess, bare rebar, construction, cartoon, anime, illustration, painting, 3d render, blurry, low resolution, lowres, distorted perspective, deformed, bad anatomy, extra limbs, text, watermark, logo, oversaturated colors, jpeg artifacts
