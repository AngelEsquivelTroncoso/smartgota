# Verificación del modelo

Cada punto dice qué se comprobó, con qué y qué salió. Render del 2026-11-10 con PlantUML
1.2020.02, Graphviz 2.43 y OpenJDK 21; las medidas son el `viewBox` de los SVG generados.

Fecha: 2026-11-10. Comando base: `cd docs/modelo`.

Actualización 2026-11-30: se agregaron F53 (consumo del día, `D1 → P2`) y F54 (ese consumo
devuelto al proceso 2 desde el nivel 2), ambas por «Mi casa» en vivo. Se regeneraron
`02-dfd.puml` y `02b-dfd-simulacion.puml`; la tabla de la sección 6 ya cuenta las dos.

---

## 1. Vocabulario prohibido en las figuras — PASA

```bash
grep -nE 'Sim\.|Estado\.|Proxy|localStorage|simReiniciar|crearCasa|evaluarAhorro|#sim-|meta \*|mapReactivo|CDN|Navegador|Gestionar|Persistir|corrida|sorte|PDF|PNG|L/s' *.puml
```

Sin coincidencias en los cinco archivos. Tampoco hay `note` ni `legend`: el texto
explicativo vive en los `.md`.

Los acentos sí están: 4, 6, 9, 9 y 2 apariciones de «día», «sesión» y «habitación» en los
cinco archivos. PlantUML renderiza UTF-8 sin problema, así que la costumbre de escribir sin
tildes se retiró.

## 2. Tamaño de las figuras — PASA

| Figura | SVG | Tamaño |
|---|---|---|
| 1 Casos de uso | `01-casos-de-uso` | 952×336 |
| 2 DFD nivel 0 | `02-dfd-nivel-0` | 518×276 |
| 3a DFD nivel 1, hoja 1 | `02-dfd-nivel-1a` | 1044×319 |
| 3b DFD nivel 1, hoja 2 | `02-dfd-nivel-1b` | 886×508 |
| 4 Tinaco | `03-estados-tinaco` | 756×321 |
| 5 Suministro | `03-estados-suministro` | 1077×461 |
| 6 Fuga | `03-estados-fuga` | 622×349 |
| 7 Detalle de la simulación | `01b-detalle-simulacion` | 571×243 |
| 8 DFD nivel 2 | `02b-dfd-simulacion` | 1118×582 |

Las nueve caben sin tocar el zoom. El tope real es el ancho de una hoja A4 horizontal menos
márgenes: 1122 px, y ninguna lo supera. En A4 las nueve entran sin escalar; son vectoriales,
así que el PDF tampoco pierde nitidez.

La Fig. 3 llegó a medir 1540×675 con cinco procesos en una hoja. Se probaron seis variantes
—apretar espaciados, bajar la letra, acortar etiquetas, `linetype ortho`, girarla y fusionar
procesos— y ninguna bajaba de 1313, porque el ancho de un DFD lo dicta el número de columnas.
Se partió en dos hojas por momento: 1044×319 y 886×508. El detalle está en
`PLAN-MODELO-DIAGRAMAS.md`.

**Entrar no es leerse.** El nivel 0 medía 986×241 y entraba, pero al abrir el PNG se veían
siete arcos entre las mismas dos cajas con las etiquetas atravesadas. Se reagrupó dos veces:
primero en dos flechas con listas separadas por puntos medios (452×270), y en esta ronda en
seis flechas de una línea, tres pares de entrada y salida (518×276). Las etiquetas de una
sola línea son deliberadas: al partirlas en dos, PlantUML encoge el ancho y vuelve a curvar
los arcos. Desde entonces el criterio de este punto incluye abrir cada PNG y comprobar que
ninguna etiqueta queda cortada por una línea.

La fuente de los cinco `.puml` es `sans-serif`, en minúsculas y con guion. Los SVG ya
incluían nodos `<text>` —el síntoma de «SVG sin texto» no se reprodujo—, pero el alias
interno `SansSerif` no es portable entre visores y se cambió por explicitud.

Se generaron con:

```bash
plantuml -tsvg *.puml && plantuml -tpng *.puml
```

## 3. Enlaces — PASA

```bash
grep -ho 'xlink:href="[^"]*"' *.svg | sort -u
# 01b-detalle-simulacion.svg
# 02-dfd-nivel-1a.svg
# 02b-dfd-simulacion.svg
```

Los tres destinos existen, comprobado con `test -f` sobre cada `href` extraído de los SVG.
El tercero es la vuelta: el proceso 2 de la hoja 3b lleva al proceso 2 de la hoja 3a.

**Corrección de una premisa equivocada:** PlantUML nombra la salida con el identificador de
`@startuml`, no con el nombre del `.puml`. La regla adoptada es que cada bloque se llame como
su figura, y así fuente, SVG y enlace coinciden sin sufijos `_1`/`_2`.

## 4. Cada caja de la vista general tiene destino o justificación — PASA

| Caja | Destino | Justificación cuando no hay continuación |
|---|---|---|
| Elegir mi vivienda | — | Elegir y cambiar caben en el mapa; una hoja de dos cajas repetiría el error de granularidad. |
| Ver mi casa y cuánta agua consumo | — | Todo se lee en una sola pantalla. |
| Entender en qué se va el agua | — | El desglose vive en la misma vista de diagnóstico. |
| Llevarme un reporte | — | Dos botones, sin pasos intermedios. |
| Simular un día | Fig. 7 | Tres metas dentro de una sesión: es la única que no cabe. |
| Programar cortes de agua | Fig. 7 (extensión de «Simular un día») | Los cortes solo afectan al día que corre; sin simulación no hay nada que programar. |
| Descubrir una fuga oculta | Fig. 7 (S2) y Fig. 6 | Su comportamiento es un estado, no una secuencia de metas. |

## 5. Toda guarda de estado es algo que se ve — PASA

| Guarda | Dónde la ve la persona |
|---|---|
| El nivel baja al 20 % | El porcentaje del tinaco y el aviso rojo de ahorro |
| El nivel vuelve a pasar el 25 % | El aviso de ahorro desaparece y el consumo vuelve |
| El nivel llega a 0 | El tinaco se dibuja vacío |
| La red entrega de día | La franja dice «Día · presión baja» |
| La red entrega en la madrugada | La franja dice «Madrugada · llenando» y el chorro es el más grueso |
| La meta de la noche se alcanzó | La franja dice «Madrugada · tinaco a su nivel»; el chorro se apaga |
| Se gasta agua de madrugada y el nivel baja de la meta | El chorro vuelve a salir: la red reabre |
| Empieza un corte | El tinaco se pinta ámbar, la píldora dice «Corte de agua» y la franja da la hora de regreso |
| Termina un corte | Lo anterior desaparece y la entrada vuelve a marcar caudal |
| Llega la hora de la fuga | El caudal de esa habitación pasa a «Anómalo» y la bitácora anota la anomalía |
| Se apaga el interruptor de fugas | El resaltado del aparato desaparece y el sensor vuelve a normal |

Ninguna guarda depende de un valor interno que no se muestre en pantalla.

## 6. Diccionario y DFD, flecha por flecha — PASA

| Nivel | Hoja | Flechas dibujadas | Filas del diccionario |
|---|---|---|---|
| 1 | 3a | 10 | F01–F08, F20 y F53 |
| 1 | 3b | 12 | F09–F19 y F21 |
| 2 | 8 | 24 | F30–F54 |

El nivel 0 dibuja seis flechas en tres pares de entrada y salida, que descomponen en flujos
del nivel 1:

| Flecha del nivel 0 | Flujos del nivel 1 |
|---|---|
| Vivienda elegida | F01 |
| Plano, consumo y recomendación | F07, F08, F20 |
| Órdenes de la simulación | F11 |
| Tinaco, caudales, avisos y resumen | F13, F19 |
| Solicitud de reporte | F17 |
| Reporte descargable | F18 |

Y las salidas hacia la persona suman lo mismo en los tres niveles:

| Hacia la persona | Nivel 0 | Nivel 1 | Nivel 2 |
|---|---|---|---|
| Consumo y plano | «plano, consumo y recomendación» | F07, F08, F20 | F37, F42 |
| Tinaco y avisos | «tinaco, caudales, avisos y resumen» | F13 | F37, F42, F43 |
| Resumen de la sesión | «tinaco, caudales, avisos y resumen» | F19 | F44 |
| Reporte | «reporte descargable» | F18 | — (el proceso 5 no se descompone) |

**Hallazgos corregidos en esta ronda:** el resumen de la sesión salía en el nivel 0 y faltaba
en el nivel 1 (se agregó F19); el nivel 2 dibujaba `D1 → 4.1` cuando la demanda viene del
proceso 2, no llevaba la orden de fugas, no escribía el consumo en D1, no entregaba el
resumen a la persona y no recibía el nivel del tinaco para compararlo con la meta. Y F08
hablaba de un plano que nunca entraba al proceso 3: el plano ahora sale del proceso 2 (F20).
También se cerraron los flujos huérfanos: F06 (consumo por aparato) se lee en F10, y F21
lleva las reglas de cálculo de D3 al proceso 4. En el nivel 2, F49 entrega la capacidad a
4.3, F50 y F51 llevan las reglas de D3 a 4.1 y 4.2, y F52 entrega los aparatos de D1 a 4.4;
F47 amplía su etiqueta a «nivel y capacidad».

## 7. La matriz no cita nodos inexistentes — PASA

```bash
grep -oE '#[a-z-]+' 04-trazabilidad.md | sort -u   # cada id contra index.html
```

Todos los identificadores citados existen en `index.html`. Los dos fantasmas que aparecieron
durante el trabajo quedaron fuera: `#modal-resumen` (el real es `#modal-resumen-simulacion`)
y `#diag-grafico` (el real es `#grafico-consumo`).

## Lo que queda pendiente

1. Abrir `01-casos-de-uso.svg` en el navegador, pulsar «Simular un día» y comprobar que abre
   la figura 7; «atrás» debe volver. El `href` está y el archivo existe: falta el clic humano.
2. Generar el PDF de respaldo con una figura por página y el pie de continuidad.
3. Escribir `docs/modelo/LEEME.md` con el índice y el mapa de enlaces.
