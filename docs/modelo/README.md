# Modelo de SmartGota

Nueve figuras que describen qué hace el sistema y cómo se mueve su información. Se leen
en dos niveles: primero la vista general, y desde una caja con «continuación» se abre la
figura de detalle.

## Regla de oro

Una etiqueta solo entra en una figura si alguien que nunca leyó el código la puede
entender y decir en voz alta. Lo que no cumple eso —nombres de función, variables,
`localStorage`, `Proxy`, identificadores de pantalla— vive en `04-trazabilidad.md` y en
`versiones-tecnicas/`.

## Nivel 1 — la vista general

| Fig. | Archivo | Qué muestra |
|---|---|---|
| 1 | `01-casos-de-uso.puml` | Qué logra la persona: siete metas y dos relaciones de extensión. |
| 2 | `02-dfd.puml` (nivel 0) | El sistema como una sola transformación, con quien lo usa. |
| 3a | `02-dfd.puml` (nivel 1a) | La casa y su consumo: procesos 1, 2 y 3 —registrar, estimar y priorizar—, con sus dos almacenes. |
| 3b | `02-dfd.puml` (nivel 1b) | El día simulado y el reporte: procesos 4 y 5, con D1, D2 y D3. |
| 4 | `03-estados.puml` (tinaco) | Cómo cambia el agua del tinaco y cuándo la casa ahorra. |
| 5 | `03-estados.puml` (suministro) | De dónde sale el agua a cada hora. |
| 6 | `03-estados.puml` (fuga) | El ciclo de una fuga oculta, desde que se asigna hasta que gotea. |

## Nivel 2 — las continuaciones

| Fig. | Archivo | Se abre desde | Qué desglosa |
|---|---|---|---|
| 7 | `01b-detalle-simulacion.puml` | Fig. 1, «Simular un día» | Las tres metas dentro de una sesión: seguir el día, mirar cada cuarto y cerrar con el resumen. |
| 8 | `02b-dfd-simulacion.puml` | Fig. 3b, «4 Simular el día» | Demanda, entrada, tinaco, reparto y bitácora. |

Los enlaces se declaran en el `.puml` con `url of CU5 is [[01b-detalle-simulacion.svg]]` y
funcionan al abrir el SVG en el navegador: son rutas relativas, sin servidor y sin build,
igual que la aplicación. Hay tres: «Simular un día» (Fig. 1) abre la Fig. 7, «4 Simular el
día» (Fig. 3b) abre la Fig. 8, y «2 Estimar el consumo» (Fig. 3b) vuelve a la Fig. 3a.

La Fig. 3 son dos hojas del mismo nivel, no dos figuras distintas: los procesos siguen
numerados 1 a 5 y los flujos conservan su número; solo se agregaron F20, el plano de la casa,
y F21, las reglas de cálculo que el proceso 4 lee de D3; se numeran al final para no mover
los flujos ya citados en la matriz. Más tarde se sumaron F53, el consumo del día en curso que
el proceso 2 lee de D1 para mostrar «Mi casa» en vivo, y F54, ese mismo consumo devuelto al
proceso 2 desde el nivel 2. Se partió porque el ancho de
un DFD lo dicta el número de columnas, y cinco procesos en fila no entran en una hoja A4 a
tamaño legible. D1 se repite en las dos hojas: un almacén se dibuja donde se lee o escribe.

## Convenciones

1. En PlantUML el nombre del archivo de salida es el **identificador de `@startuml`**, no el
   nombre del `.puml`. Por eso cada bloque se llama como su figura: `01-casos-de-uso`,
   `02-dfd-nivel-1a`, `03-estados-tinaco`. Los enlaces `[[...]]` apuntan a ese nombre.
2. Una figura por hoja A4 horizontal, sin prosa dentro de la figura: el texto explicativo
   va en el `.md`, no en un `note`.
3. Las etiquetas nombran el dato, no la variable: «vivienda elegida», no `perfil`.
4. Cada caja se puede rastrear a una función o a un nodo de la pantalla; la tabla está en
   `04-trazabilidad.md`.
5. Los `.puml` llevan acentos: PlantUML renderiza UTF-8 sin problema y las tildes forman
   parte del texto que se lee. La costumbre anterior de no acentuar era una precaución que
   nadie había comprobado.

## Diccionario

`02-dfd-datos.md` define cada almacén y cada flujo, con la regla inversa a la de las
figuras: una fila por flecha dibujada y ninguna flecha sin fila. Si un flujo no se puede
nombrar con su composición, se borra del diagrama.

## Render

```bash
plantuml -tsvg docs/modelo/*.puml   # figuras navegables
plantuml -tpng docs/modelo/*.puml   # respaldo para el PDF
```

Requiere Java, PlantUML y **Graphviz**: los casos de uso y las máquinas de estado se dibujan
con `dot`, así que sin `graphviz` no salen. Los SVG quedan junto a los `.puml`, con el nombre
del bloque `@startuml`.

## Revisiones y verificación

- `verificacion.md` — qué se comprobó y con qué evidencia, punto por punto.
- `revision-externa.md` — la revisión de un lector externo, hallazgo por hallazgo, con su
  disposición: aceptado, aceptado en parte o rechazado con evidencia.

## Versión anterior

`versiones-tecnicas/` guarda el modelo descriptivo del código (24 casos de uso, 8
procesos, 5 máquinas). No se mantiene: es el respaldo de lo que las figuras describían
antes de pasar a lenguaje funcional.
