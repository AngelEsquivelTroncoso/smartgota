# Plan — el modelo de diagramas (seis planes en uno)

Este archivo comprime la historia de `docs/modelo/`: **casos de uso, DFD y máquinas de
estado** para el Taller de Investigación. Todos los planes están ejecutados; lo que sigue es
el registro de decisiones. El **código PlantUML vigente** de las nueve figuras vive en
`DIAGRAMAS.md`, y la explicación de cada una en `docs/modelo/README.md`.

Planes originales: `PLAN-DIAGRAMAS.md`, `PLAN-DIAGRAMAS-SIMPLIFICADO.md`,
`PLAN-DIAGRAMAS-FUNCIONAL.md`, `PLAN-DFD-NIVEL-1.md`, `PLAN-CORRECCIONES-REVISION.md` y
`PLAN-CORRECCIONES-DIAGRAMAS-2.md`.

## La cadena de devoluciones

Cuatro rondas, cada una con una lección distinta:

| Ronda | Lo que dijo | Lo que se hizo |
| --- | --- | --- |
| 1. Modelo inicial | El profesor pidió funcionalidad, flujos y estados | `PLAN-DIAGRAMAS`: 24 casos de uso, DFD de nivel 0/1/2 con diccionario, cuatro máquinas de estado, glosario y trazabilidad. Todo anclado a funciones reales |
| 2. «Demasiado detallado» | No dijo «está mal», dijo que sobraba detalle | `PLAN-DIAGRAMAS-SIMPLIFICADO` (2026-11-08): de 12 figuras a 7 y cinco reglas de recorte |
| 3. «Se van al diseño» | Simplificar cajas conservando el vocabulario del código dejó menos cajas pero **más densas** | `PLAN-DIAGRAMAS-FUNCIONAL`: reescritura en lenguaje funcional, dos niveles de lectura y navegación entre figuras |
| 4. Revisión externa | Casos de uso ROTO, DFD ROTO, estados FLOJO, legibilidad floja | `PLAN-CORRECCIONES-REVISION` y `PLAN-CORRECCIONES-DIAGRAMAS-2` (2026-11-10): nueve fases con render y revisión visual del PNG |

## Las decisiones que quedaron

1. **La fuente es el código.** Cada caso de uso, flujo y transición se ancla a una función o a un
   nodo concreto (`elegirVivienda`, `simFlujos`, `fugaEnCurso`, `#sim-cortes-activo`…). Si una
   figura no se puede trazar, no entra. La prueba de que el recorte no borró información es
   `04-trazabilidad.md`.
2. **Un solo actor.** «Persona que vive en la casa». No hay administrador, instalador ni técnico,
   y `Navegador` y `CDN` dejan de ser actores: son infraestructura, y su lugar —si hace falta— es
   una entidad externa del DFD.
3. **Lenguaje funcional, no de código.** Las etiquetas dicen «estado de ahorro», no
   `ahorroActivo`; «hora de inicio de la fuga», no `segInicioFuga`. Los nombres de variable, las
   constantes y los números de línea viven en la trazabilidad, nunca dentro del `.puml`.
4. **Cinco reglas de recorte** (siguen vigentes para cualquier figura nueva):
   - **R1** — Una pregunta por figura. Si responde dos cosas, se parte.
   - **R2** — Nada de prosa dentro del `.puml`: ni `note`, ni `legend`, ni comentarios largos. Eso
     vive en el `.md`.
   - **R3** — Etiquetas de dato, no de variable.
   - **R4** — Techo de 9 cajas y 12 flechas: pasado eso el lector escanea en vez de leer.
   - **R5** — Lo que ya está en una tabla no se dibuja: líneas, umbrales, constantes y nombres de
     funciones son trazabilidad, no figura.
5. **Dos niveles de lectura y navegación real.** Las figuras generales se leen completas sin zoom;
   el detalle vive en otra figura y el SVG lleva un `<a>` clickeable (`url of X is [[archivo.svg]]`,
   rutas relativas entre `.svg` del mismo directorio). El PDF es respaldo: en papel navega el
   número de figura.
6. **El DFD de nivel 1 se partió en dos hojas por momento**, no por proceso suelto: 3a «La casa y
   su consumo» (procesos 1, 2, 3 + D1 + D3) y 3b «El día simulado y el reporte» (procesos 4 y 5,
   D1 y D2, con el proceso 2 dibujado como fuente externa marcada «viene de la hoja 1»). Se midió
   antes de decidir: el nivel 1 único medía **1540×675** (83 % en 1280 px, 73 % en A4 horizontal) y
   apretar espaciados solo llegaba al 96–97 %, que sigue siendo zoom. Resultado: 3a mide **988×283**
   y 3b **831×445**.
7. **El nivel 0 son tres intercambios, no dos listas.** Cada ámbito funcional (vivienda,
   simulación, reporte) tiene su entrada y su salida: seis flechas cortas se leen mejor que dos
   etiquetas con listas separadas por puntos medios.
8. **Toda flecha dibujada tiene fila en el diccionario.** Un flujo agrupado tiene fila propia y su
   descomposición documentada; el nivel 2 no puede dejar un almacén sin lector (fue el defecto que
   encontró la revisión en D1 y D3).

## Lo que se descartó

- **Mantener el modelo técnico como entrega principal**, con nombres de variables y notas de cinco
  líneas dentro de la figura: es lo que produjo las dos primeras devoluciones.
- **Seguir reduciendo cajas para responder a «demasiado detallado».** Menos cajas con vocabulario
  técnico quedan más densas; el problema era el lenguaje, no el conteo.
- **Apretar el nivel 1 a 1335 px y aceptar el 96 %.** El pedido era no hacer zoom, y 96 % sigue
  siendo zoom.
- **Un DFD de nivel 1 único.** Es defendible, pero exige decir «esto continúa en la otra hoja»; se
  prefiere que cada hoja se lea sola.
- **Reescribir `revision-externa.md`.** Es el registro fechado de lo que dijo el revisor; si hace
  falta, se agrega una nota al final.

## Estado actual del modelo

| Fig. | Archivo | Bloques | Qué responde |
| --- | --- | --- | --- |
| 1 | `01-casos-de-uso.puml` | 1 | Qué logra la persona (7 metas, un actor) |
| 7 | `01b-detalle-simulacion.puml` | 1 | Qué metas hay dentro de «Simular un día» (S1–S3) |
| 2 | `02-dfd.puml` | `02-dfd-nivel-0` | Con quién habla el sistema y qué entrega |
| 3a | `02-dfd.puml` | `02-dfd-nivel-1a` | La casa y su consumo (10 flujos) |
| 3b | `02-dfd.puml` | `02-dfd-nivel-1b` | El día simulado y el reporte |
| 8 | `02b-dfd-simulacion.puml` | 1 | Qué pasa dentro de «Simular el día» (4.1–4.5, 24 flujos) |
| 4 | `03-estados.puml` | `03-estados-tinaco` | Con reserva / ahorro / vacío, con histeresis |
| 5 | `03-estados.puml` | `03-estados-suministro` | Día / madrugada llenando / en su meta / corte |
| 6 | `03-estados.puml` | `03-estados-fuga` | Apagada / programada / en curso |

Documentos de apoyo: `00-glosario.md` (actores, procesos, almacenes, conceptos), `02-dfd-datos.md`
(diccionario de datos y flujos), `04-trazabilidad.md` (figura ↔ función), `verificacion.md`
(conteos por figura) y `README.md` (índice y comandos).

## Trampas aprendidas

- **Corregir lo que se mide y dejar pasar lo que se mira es el patrón de las dos primeras
  rondas.** Por eso cada fase de corrección cierra abriendo el PNG, no solo comparando tamaños.
- **Agregar una flecha no es un cambio de una línea.** Obliga a abrir fila en el diccionario
  (F53/F54), mover los conteos de `verificacion.md` y del `README.md`, y regenerar SVG y PNG.
  Pasó el 2026-11-30 con «consumo del día».
- **`docs/` no está en git**: no hay `diff`. La integridad se comprueba por contenido (paridad de
  tablas, anclas sin resolver, rangos de flujos) y por fecha de modificación de los archivos.
- **`versiones-tecnicas/` y `versiones-detalladas/` son un congelado por contrato**: su README dice
  «no se mantiene». No hay que sincronizarlas con el modelo vigente.
- **La legibilidad manda sobre la compacidad.** Si una figura se aprieta, primero se sube el
  espaciado y se reacomodan columnas; no se parten ni se borran flechas para ganar lugar.

## Evidencia

- Las nueve figuras renderizan con `/usr/bin/plantuml`; los nueve SVG suman 239 nodos `<text>` y sus
  enlaces resuelven a archivos existentes.
- `verificacion.md` cuenta 10 flujos en la hoja 3a y 24 en el nivel 2, y coincide con recorrer cada
  `.puml` flecha por flecha.
- `04-trazabilidad.md` re-ancló **113 referencias** a número de línea con un script (0 ambiguas) el
  2026-11-30, con la regla de que la pista es la fecha y el contrato es el nombre de la función.
