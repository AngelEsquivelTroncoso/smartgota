# Los diagramas del modelo: código PlantUML y estado

Este archivo reúne **todo** el código PlantUML del modelo funcional, en el orden de los
archivos fuente de `docs/modelo/`. La figura renderizada (SVG y PNG) vive al lado del
`.puml`, y la explicación larga de cada una está en `docs/modelo/README.md` y
`docs/modelo/00-glosario.md`.

Cada diagrama lleva, **fuera del bloque de código**, una línea de estado: si su código
cambió con los ajustes recientes (2026-11-30) o no. El estado se basa en la fecha de
modificación de cada archivo y en el contenido de los bloques, porque `docs/` no está
versionado en git y no hay `diff` que consultar.

## Cómo se regeneran

```bash
cd "docs/modelo"
plantuml -tsvg *.puml     # figuras navegables (los enlaces entre hojas solo viven en el SVG)
plantuml -tpng *.puml     # respaldo para el PDF
file *.png                # el ancho debe ser ≤ 1122 px para entrar en A4 horizontal
```

Regenerar **solo** el archivo que se tocó: `plantuml -tsvg 02b-dfd-simulacion.puml`.
El binario está en `/usr/bin/plantuml` y necesita Java.

## Resumen de cambios recientes

| Archivo | Bloques | ¿Cambió el 2026-11-30? | Qué cambió |
| --- | --- | --- | --- |
| `01-casos-de-uso.puml` | 1 | No | — |
| `01b-detalle-simulacion.puml` | 1 | No | — |
| `02-dfd.puml` | 3 | **Sí** (solo el nivel 1a) | Flecha `D1 --> P2 : consumo del día` |
| `02b-dfd-simulacion.puml` | 1 | **Sí** | Flecha `P43 --> P2 : consumo del día` |
| `03-estados.puml` | 3 | No | — |

Nadie cambió una transición de estado ni un caso de uso: el cambio fue **una flecha de
datos** que faltaba en cada hoja, porque «Mi casa» ahora lee el consumo del día en curso.
Los documentos que acompañan a las figuras sí se movieron: el diccionario sumó F53 y F54,
la trazabilidad se re-ancló completa y el glosario estrenó el concepto «Consumo del día»
(ver `PLAN-MODELO-DIAGRAMAS.md`).

---

## 1. Casos de uso — Fig. 1 (`01-casos-de-uso.puml`)

**Cambios recientes: ninguno.** El archivo está como se entregó el 2026-11-10. Un solo
actor y siete metas; `Descubrir una fuga oculta` y `Programar cortes` extienden a
`Simular un día` porque solo ocurren con la corrida andando.

```plantuml
@startuml 01-casos-de-uso
title Funcionalidad: lo que la persona logra
skinparam shadowing false
skinparam defaultFontName sans-serif
skinparam defaultFontSize 11
skinparam nodesep 14
skinparam ranksep 28
skinparam usecase {
  BackgroundColor #F4F9F7
  BorderColor #2F6F5E
}

actor "Persona que vive\nen la casa" as U

rectangle "SmartGota" {
  ' El clúster con relaciones queda al centro; los casos sin relación van a
  ' los extremos para que las líneas no crucen hacia el primero.
  usecase "Elegir mi vivienda" as CU1
  usecase "Ver mi casa y\ncuánta agua consumo" as CU2
  usecase "Descubrir una fuga\noculta" as CU7
  usecase "Simular un día" as CU5
  usecase "Programar cortes\nde agua" as CU6
  usecase "Entender en qué\nse va el agua" as CU3
  usecase "Llevarme un reporte" as CU4
}

U --> CU1
U --> CU2
U --> CU3
U --> CU4
U --> CU5
U --> CU6
U --> CU7

' Descubrir una fuga es condicional: solo ocurre si el caso asignado llega a
' su hora mientras el día corre. Por eso extiende, no incluye.
CU7 ..> CU5 : <<extend>>\nsi el caso llega a su hora
' Los cortes son una variante de la simulación: solo afectan al día que corre.
CU6 ..> CU5 : <<extend>>\nlos cortes solo afectan al día

' El cierre de la sesión no se dibuja aquí: su nivel es la Fig. 7 (S3), para
' no afirmar dos veces cosas distintas sobre la misma meta.
' Navegación entre figuras: abre el SVG en el navegador y esta caja lleva a
' su detalle. Elegir vivienda ya no tiene relación: es la precondición del
' arranque, no un paso que se repita en cada visita.
url of CU5 is [[01b-detalle-simulacion.svg]]
@enduml
```

**Ojo con `CU2`:** «Ver mi casa y cuánta agua consumo» es el caso que cambió de
significado con la corrida en vivo, sin tocar el diagrama: la misma meta ahora muestra
el consumo del día cuando hay simulación. La trazabilidad lo refleja con `resumenConsumido`
y `enVivo`; la figura no necesitó una caja nueva.

---

## 2. Detalle de «Simular un día» — Fig. 7 (`01b-detalle-simulacion.puml`)

**Cambios recientes: ninguno.** Sigue en tres metas (S1, S2, S3) y el archivo conserva la
fecha del 2026-11-10.

```plantuml
@startuml 01b-detalle-simulacion
title Detalle de "Simular un día"
skinparam shadowing false
skinparam defaultFontName sans-serif
skinparam defaultFontSize 12
skinparam nodesep 20
skinparam ranksep 30
skinparam usecase {
  BackgroundColor #F4F9F7
  BorderColor #2F6F5E
}
left to right direction

actor "Persona que vive\nen la casa" as U

rectangle "El día simulado" {
  ' Dentro de esta meta viven iniciar, pausar, reanudar, cambiar la velocidad
  ' y reiniciar: cinco controles, un solo objetivo de la persona.
  usecase "Continuar el día\na mi ritmo" as S1
  usecase "Enterarme de lo que\npasa en cada habitación" as S2
  usecase "Cerrar la sesión\ny llevarme el resumen" as S3
}

U --> S1
U --> S2
U --> S3

' Los caudales solo existen con el día corriendo: verlos incluye continuarlo.
S2 ..> S1 : <<include>>
' Cerrar es opcional y al final: extiende a la meta base, que es S1.
S3 ..> S1 : <<extend>>
@enduml
```

---

## 3. DFD nivel 0 — Fig. 2 (`02-dfd.puml`, bloque `02-dfd-nivel-0`)

**Cambios recientes: ninguno.** El bloque quedó igual; el archivo cambió de fecha solo por
el bloque del nivel 1a que vive en el mismo archivo.

```plantuml
@startuml 02-dfd-nivel-0
title DFD nivel 0: el sistema y quien lo usa
skinparam shadowing false
skinparam defaultFontName sans-serif
skinparam ArrowFontSize 11
skinparam defaultFontSize 12
skinparam nodesep 24
skinparam ranksep 90
left to right direction

actor "Persona que vive\nen la casa" as U
rectangle "0\nSistema de consumo\nde agua" as S

' Tres intercambios, cada uno con su entrada y su salida. Seis flechas cortas
' se leen mejor que dos etiquetas con listas separadas por puntos medios; el
' detalle atómico vive en el nivel 1 y en el diccionario.
U --> S : vivienda elegida
S --> U : plano, consumo y recomendación

U --> S : órdenes de la simulación
S --> U : tinaco, caudales, avisos y resumen

U --> S : solicitud de reporte
S --> U : reporte descargable
@enduml
```

---

## 4. DFD nivel 1a — Fig. 3a (`02-dfd.puml`, bloque `02-dfd-nivel-1a`)

**Cambios recientes: SÍ (2026-11-30).** Se agregó `D1 --> P2 : consumo del día`, entre
«vivienda y habitantes» y «promedios por uso». Es el flujo **F53**: el proceso 2 reparte
el día transcurrido cuando hay corrida, así que necesita leer de D1 los litros del día en
curso y la hora alcanzada. La hoja se regeneró y se revisó el PNG: la flecha nueva sale
como arco inferior, etiquetada, sin cruzar procesos.

```plantuml
@startuml 02-dfd-nivel-1a
title DFD nivel 1a: la casa y su consumo (hoja 1 de 2)
skinparam shadowing false
skinparam defaultFontName sans-serif
skinparam ArrowFontSize 10
skinparam defaultFontSize 12
skinparam nodesep 16
skinparam ranksep 24
skinparam padding 4
left to right direction

actor "Persona que vive\nen la casa" as U

rectangle "1\nRegistrar la\nvivienda" as P1
rectangle "2\nEstimar el\nconsumo" as P2
rectangle "3\nPriorizar y\nrecomendar" as P3

database "D1\nVivienda\ny sesión" as D1
database "D3\nCatálogo y\npromedios" as D3

U --> P1 : vivienda elegida\no cambio confirmado
D3 --> P1 : plantilla y capacidad
P1 --> D1 : vivienda armada

D1 --> P2 : vivienda y habitantes
D1 --> P2 : consumo del día
D3 --> P2 : promedios por uso
P2 --> D1 : consumo por aparato

P2 --> P3 : consumo por tipo\ny por habitación
P2 --> U : plano de la casa\ncon el consumo por aparato
P3 --> U : cifras priorizadas\ny recomendación
@enduml
```

---

## 5. DFD nivel 1b — Fig. 3b (`02-dfd.puml`, bloque `02-dfd-nivel-1b`)

**Cambios recientes: ninguno.** La hoja del día simulado y el reporte no se tocó: el
proceso 4 ya devolvía `consumo de la simulación` a D1 y esa flecha no cambió de nombre ni
de destino. Lo único nuevo de ese camino vive en la figura de nivel 2 (siguiente).

```plantuml
@startuml 02-dfd-nivel-1b
title DFD nivel 1b: el día simulado y el reporte (hoja 2 de 2)
skinparam shadowing false
skinparam defaultFontName sans-serif
skinparam ArrowFontSize 10
skinparam defaultFontSize 12
skinparam nodesep 16
skinparam ranksep 24
skinparam padding 4
left to right direction

actor "Persona que vive\nen la casa" as U

rectangle "2\nEstimar el\nconsumo\n(viene de la hoja 1)" as P2
rectangle "4\nSimular el\ndía" as P4
rectangle "5\nGenerar el\nreporte" as P5

database "D1\nVivienda\ny sesión" as D1
database "D2\nSimulación\nen curso" as D2
database "D3\nCatálogo y\npromedios" as D3

P2 --> P4 : demanda del día
' La simulación parte de la vivienda y de la estimación por aparato que dejó
' el proceso 2. Sin leer ese consumo, F06 escribiría en D1 sin lector.
D1 --> P4 : vivienda, capacidad\ny consumo por aparato
' Las reglas de cálculo viven en D3 y el proceso 4 las necesita para simular.
D3 --> P4 : reglas de cálculo
U --> P4 : órdenes de la simulación
P4 --> D2 : estado de la simulación
P4 --> D1 : consumo de la simulación
P4 --> U : tinaco, caudal por habitación\ny avisos
P4 --> U : resumen de la sesión

P2 --> P5 : desglose por tipo
D2 --> P5 : fugas de la simulación
U --> P5 : solicitud de reporte
P5 --> U : reporte descargable

' Continuación: el detalle del proceso 4 vive en su propia figura.
url of P4 is [[02b-dfd-simulacion.svg]]
' Vuelta a la hoja anterior por el proceso que la origina.
url of P2 is [[02-dfd-nivel-1a.svg]]
@enduml
```

---

## 6. DFD nivel 2 de la simulación — Fig. 8 (`02b-dfd-simulacion.puml`)

**Cambios recientes: SÍ (2026-11-30).** Se agregó `P43 --> P2 : consumo del día`, justo
debajo de `P43 --> D1 : consumo de la simulación`. Es el flujo **F54**: el proceso 4.3
actualiza el tinaco y de paso deja en D1 los litros del día en curso; el proceso 2 los
vuelve a leer para mostrar «Mi casa» en vivo. La figura se regeneró y se revisó: la flecha
queda en el centro, entre 4.3 y 2, y el diagrama no se rompe.

```plantuml
@startuml 02b-dfd-simulacion
title DFD nivel 2: qué pasa dentro de "Simular el día"
skinparam shadowing false
skinparam defaultFontName sans-serif
skinparam defaultFontSize 11
skinparam nodesep 10
skinparam ranksep 18
skinparam ArrowFontSize 9
skinparam padding 4
left to right direction

actor "Persona que vive\nen la casa" as U

rectangle "2\nEstimar el\nconsumo" as P2
rectangle "4.1\nEstimar la demanda\ndel día" as P41
rectangle "4.2\nCalcular el agua\nque entra" as P42
rectangle "4.3\nActualizar\nel tinaco" as P43
rectangle "4.4\nRepartir el consumo\npor habitación" as P44
rectangle "4.5\nAnotar y resumir\nla sesión" as P45

database "D1\nVivienda\ny sesión" as D1
database "D2\nSimulación\nen curso" as D2
database "D3\nCatálogo y\npromedios" as D3

P2 --> P41 : demanda del día
P43 --> P41 : nivel del tinaco
D3 --> P41 : pesos por hora,\ntasas de fuga y umbral
U --> P41 : fugas activadas

U --> P42 : cortes activados
D3 --> P42 : constantes de suministro\ny cortes
P43 --> P42 : nivel y capacidad\npara comparar con la meta

P41 --> P43 : demanda del instante
P42 --> P43 : agua que entra
D1 --> P43 : vivienda y capacidad
U --> P43 : pausa y velocidad

P43 --> P44 : consumo y escasez
D1 --> P44 : aparatos\ny su consumo
P44 --> U : caudal por habitación

P43 --> U : nivel del tinaco
P43 --> D2 : nivel y consumo
P43 --> D1 : consumo de la simulación
P43 --> P2 : consumo del día
P43 --> P45 : estado del instante

P42 --> P45 : entrada de agua
D2 --> P45 : totales de la sesión
P45 --> U : avisos de la simulación
P45 --> U : resumen de la sesión
P45 --> D2 : eventos de la simulación
@enduml
```

---

## 7. Estados del agua en el tinaco — Fig. 4 (`03-estados.puml`, bloque `03-estados-tinaco`)

**Cambios recientes: ninguno.** El ahorro sigue teniendo histeresis (entra al 20 %, sale
al 25 %) y el archivo conserva la fecha del 2026-11-10. La corrida en vivo no agrega
estados: cambia qué se muestra de la casa, no cómo se comporta el agua.

```plantuml
@startuml 03-estados-tinaco
title Estados del agua en el tinaco
skinparam shadowing false
skinparam defaultFontName sans-serif
skinparam defaultFontSize 11
skinparam nodesep 10
skinparam ranksep 20
skinparam ArrowFontSize 10

state "Con reserva" as Normal
' El estado no lleva el umbral en el nombre: se entra al 20 % y se sale al
' 25 %, así que decir "20 % o menos" sería falso mientras dura.
state "Nivel bajo:\nla casa ahorra" as Ahorro
state "Sin agua (0 %)" as Vacio

[*] --> Normal : se crea la casa o se reinicia la simulación\n(el tinaco arranca lleno)
Normal --> Ahorro : el nivel baja al 20 % de la capacidad
Ahorro --> Normal : el nivel vuelve a pasar el 25 %
Ahorro --> Vacio : el nivel llega a 0
Vacio --> Ahorro : entra agua y el nivel queda bajo el 25 %
Vacio --> Normal : entra agua y de un salto pasa el 25 %\n(cuando el tiempo avanza muy rápido)
Normal --> Vacio : se agota de un salto\n(cuando el tiempo avanza muy rápido)
@enduml
```

---

## 8. Estados del suministro — Fig. 5 (`03-estados.puml`, bloque `03-estados-suministro`)

**Cambios recientes: ninguno.** La llave de paso y el corte ya estaban representados por
sus efectos; la máquina sigue igual porque el hecho físico no cambió: o entra agua o no.

```plantuml
@startuml 03-estados-suministro
title Estados del suministro: de dónde sale el agua
skinparam shadowing false
skinparam defaultFontName sans-serif
skinparam defaultFontSize 11
skinparam nodesep 10
skinparam ranksep 20
skinparam ArrowFontSize 10

state "De día:\nla red aporta parte del consumo" as Dia
state "Madrugada llenando\n(6 litros por minuto)" as Llenando
state "Madrugada en su meta\n(la red se cierra)" as EnMeta
state "Corte de agua\n(no entra nada)" as Corte

[*] --> Dia : la casa se abre entre las 05:00\ny la medianoche
[*] --> Llenando : se abre de madrugada\ny falta para la meta
[*] --> EnMeta : se abre de madrugada\nya en su meta

Dia --> Llenando : es medianoche y el tinaco\nestá por debajo de su meta
Dia --> EnMeta : es medianoche y el tinaco\nya está en su meta\n(una de cada diecisiete noches la meta es 0 %)
Llenando --> EnMeta : el tinaco alcanza la meta de esa noche\n(entre el 68 % y el 100 %)
Llenando --> Dia : amanece (05:00) sin llegar a la meta
EnMeta --> Dia : amanece (05:00)
' El agua se sigue usando de madrugada: si el nivel baja de la meta, el
' grifo se reabre. Sin esta flecha la máquina diría que la noche no consume.
EnMeta --> Llenando : se usa agua de madrugada\ny el nivel baja de la meta

Dia --> Corte : empieza un corte programado
Corte --> Dia : termina el corte y es de día
Corte --> Llenando : termina de madrugada\ny falta agua para la meta
Corte --> EnMeta : termina de madrugada\ny ya está en su meta
@enduml
```

---

## 9. Estados de una fuga oculta — Fig. 6 (`03-estados.puml`, bloque `03-estados-fuga`)

**Cambios recientes: ninguno.** `Programada` ya incluye «caso asignado, antes de su hora»,
que es justo la regla del ancla que se corrigió en su momento: encender el interruptor a
media corrida programa la fuga para la próxima vez que el reloj marque su hora.

```plantuml
@startuml 03-estados-fuga
title Estados de una fuga oculta
skinparam shadowing false
skinparam defaultFontName sans-serif
skinparam defaultFontSize 11
skinparam nodesep 10
skinparam ranksep 20
skinparam ArrowFontSize 10

state "Apagada" as Apagada
state "Programada\n(caso asignado, antes de su hora)" as Programada
state "En curso\n(la fuga está gastando agua)" as EnCurso

[*] --> Programada : la casa se abre con\nel interruptor de fugas encendido
[*] --> Apagada : la casa se abre con\nel interruptor de fugas apagado

Apagada --> Programada : se enciende el interruptor\n(se asigna un caso nuevo)
Programada --> Apagada : se apaga el interruptor\no se reinicia con el interruptor apagado
EnCurso --> Apagada : se apaga el interruptor\no se reinicia con el interruptor apagado

Programada --> EnCurso : el reloj llega a la hora del caso
EnCurso --> EnCurso : llega la hora de la segunda fuga\n(solo si el caso trae dos)
Programada --> Programada : se reinicia con el interruptor encendido\n(caso nuevo)
EnCurso --> Programada : se reinicia con el interruptor encendido\n(caso nuevo)
@enduml
```

---

## Lo que no es un diagrama pero viaja con ellos

- **`00-glosario.md`** — actores, procesos P1–P8, almacenes D1–D3 y conceptos del dominio.
  Cambió el 2026-11-30: almacenes renumerados a la convención de las figuras, P2 y P3 con
  las anclas nuevas y el concepto «Consumo del día» junto a «Demanda humana».
- **`02-dfd-datos.md`** — diccionario de datos. Cambió: `simConsumoDia` en D1, `consumoDia`
  y `escasez` en D2, flujos **F53** y **F54**, la regla de normalización del consumo del
  día y la invariante 7.
- **`04-trazabilidad.md`** — cada figura contra su función. Cambió: 113 anclas re-numeradas,
  CU-2 y el proceso 2 con las funciones nuevas, invariante B9 y `#plano-nota`.
- **`verificacion.md` y `README.md`** — conteos de flujos actualizados (10 en la hoja 3a, 24
  en el nivel 2).

Los respaldos `versiones-tecnicas/` y `versiones-detalladas/` **no se mantienen**: son el
congelado del modelo técnico anterior, por contrato. No hay que sincronizarlos.
