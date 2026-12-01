# Modelo del sistema — diagramas de entrega

Documentación derivada del código, para el Taller de Investigación. No modifica
la aplicación: `app.js`, `dominio.js`, `index.html` y `styles.css` no se tocan.

## Contenido

| Archivo | Fase | Qué contiene |
|---|---|---|
| `00-glosario.md` | F0 | Actores, procesos, almacenes, conceptos y reglas de negocio |
| `02-dfd.puml` | F2 | DFD nivel 0 y nivel 1 (el nivel 2 pasó al diccionario de datos) |
| `02-dfd-datos.md` | F2 | Diccionario de datos: almacenes, flujos, pasos internos e invariantes |
| `01-casos-de-uso.puml` | F1 | 13 casos de uso en 2 diagramas: general + simulador |
| `03-estados.puml` | F3 | 3 máquinas del sistema simulado: nivel del tinaco, suministro y fuga sorpresa |
| `04-trazabilidad.md` | F4 | Caso de uso ↔ función ↔ pantalla ↔ proceso ↔ estado, invariantes y alcance excluido |
| `versiones-detalladas/` | S0 | Copia íntegra previa a la simplificación: notas, leyendas y las máquinas de vivienda y sesión |

## Cómo renderizar

Los `.puml` son la fuente; los PNG/SVG son artefactos generados (no se editan a
mano y no se versionan si el render es reproducible).

```bash
# Requiere JVM + plantuml.jar
plantuml -tpng docs/modelo/02-dfd.puml
plantuml -tsvg docs/modelo/02-dfd.puml
```

Alternativas sin JVM local: extensión PlantUML de VS Code, o el servidor público
de PlantUML (requiere conexión). En esta máquina no hay Java instalado: el render
queda para F5.

## Convenciones

- Un diagrama por hoja en A4 y **sin prosa dentro de la figura**: ni `note` ni
  `legend`. La explicación vive en el `.md`; la figura solo muestra relaciones.
- Etiquetas de flujo con el dato, no con la variable del código: «estado de
  ahorro», no `ahorroActivo`.
- Techo de 9 cajas y 12 flechas por figura. Las dos excepciones justificadas son
  el mapa de casos de uso (13 cajas consolidadas) y el DFD nivel 1 (6 procesos y
  3 almacenes), que no se pueden recortar sin perder un proceso o un actor.
- Todo elemento trazable a una función o nodo real del código.
- Español en el texto; identificadores de código tal como están en el fuente.

Los `.puml` se simplificaron según `PLAN-MODELO-DIAGRAMAS.md`: fases S0 a
S3 ejecutadas el 2026-11-08, de 12 diagramas a **7**. El detalle retirado no se
perdió: sigue en `versiones-detalladas/`, en `00-glosario.md`, en
`02-dfd-datos.md` y en `04-trazabilidad.md`.
