# F2 — Diccionario de datos

Define cada almacén y cada flujo que aparece en `02-dfd.puml` (niveles 0 y 1) y en
`02b-dfd-simulacion.puml` (nivel 2). Regla: **una fila por flecha dibujada**. Si un
flujo no se puede nombrar con su composición, es una flecha decorativa y se borra
del diagrama; si se documenta, se dibuja. No hay excepciones.

Los nombres de esta capa son funcionales: describen la información, no la forma en
que está guardada. Dónde vive cada dato en el código se anota en §10 y se detalla en
`04-trazabilidad.md`.

## 1. D1 — Vivienda y sesión

Es el almacén que sobrevive entre visitas: la casa elegida y la última instantánea
de la simulación. Al abrir la aplicación se lee completo; después se reescribe con
cada cambio de la vivienda y al cerrar la pestaña.

| Campo | Tipo | Unidad / rango | Nota |
|---|---|---|---|
| `version` | entero | 3 | Fijo |
| `onboardingCompletado` | booleano | — | En falso se pide elegir vivienda |
| `perfil` | texto | `bajo` \| `medio` \| `alto` | Se muestra Compacta / Estándar / Amplia |
| `habitantes` | entero | 2 \| 4 \| 5 | Fijo por vivienda |
| `capacidad` | número | 300 \| 750 \| 1100 L | Fijo por vivienda |
| `pisos` | colección | — | 1–2 pisos por plantilla |
| `habitaciones` | colección | — | `{nombre, tipo, rol, piso, celda}` |
| `dispositivos` | colección | — | `{tipo, sala, uso, frecuencia, modo, origen}` |
| `pisoActivo` | id | — | Piso visible al volver |
| `simNivel` | número \| nulo | 0…capacidad L | Nulo = tinaco sin inicializar |
| `simTiempo` | número | segundos ≥ 0 | Reloj de la simulación |
| `simCorriendo` | booleano | — | Se reanuda al volver |
| `simVelocidad` | entero | 1…21600 | Multiplicador del reloj |
| `simCortesActivo` | booleano | — | Si hay cortes programados |
| `simSemillaCortes` | entero | ≥ 1 | 7314 por defecto; fija qué cortes caen |
| `simConsumoAcumulado` | número | L ≥ 0 | Consumo de la simulación |
| `simConsumoDia` | número | L ≥ 0 | Litros del día simulado en curso; se reinicia a medianoche |
| `simCasoFuga` | entero | 4 dígitos | 4821 por defecto |
| `simFugasActivas` | lista | — | Aparatos del caso |
| `simFugaAncla` | número | segundos ≥ 0 | Instante en que se armó el caso |
| `simFugasActivo` | booleano | — | Interruptor de fugas |
| `simAguaPerdida` | número | L ≥ 0 | Pérdida acumulada de la simulación |

## 2. D2 — Simulación en curso

Valor vivo de la simulación: se reescribe muchas veces por segundo y solo se copia a
D1 cuando hace falta conservarlo. Es el mismo tipo de información que la parte de
simulación de D1; la diferencia no es de contenido sino de ritmo: D1 es el guardado,
D2 es el instante.

| Campo | Tipo | Unidad | Nota |
|---|---|---|---|
| `nivel` | número \| nulo | L | Acotado a `[0, capacidad]` |
| `tiempo` | número | s | Avanza por tramos que nunca cruzan una hora |
| `corriendo` | booleano | — | — |
| `velocidad` | entero | 1…21600 | — |
| `cortesActivo`, `semillaCortes` | booleano, entero | — | Determinan los cortes |
| `casoFuga`, `fugasActivas`, `fugaAncla` | varios | — | `segInicioFuga` es un mapa aparato → segundos |
| `fugasActivo` | booleano | — | Manda en la regla de la fuga en curso |
| `fugasReveladas`, `sensoresAvisados` | booleano | — | Evitan repetir avisos |
| `aguaPerdida`, `consumoAcumulado` | número | L | Acumuladores de la sesión |
| `consumoDia`, `escasez` | número | L, fracción | Consumo del día en curso y tope aplicado con el tinaco seco |
| `ahorroActivo` | booleano | — | Memoria de la histéresis 20/25 % |
| `bitacora` | lista | — | `{hora, texto, tono}`, máximo 30, lo nuevo arriba |
| `logPrev` | objeto | — | Estado anterior para detectar transiciones |
| `estado` | texto | — | `vacio` \| `critico` \| `sinentrada` \| `sinconsumo` \| `seguro` |

## 3. D3 — Catálogo y promedios

Solo lectura. Son datos del sistema, no del usuario: qué aparatos existen, cuánto
gasta cada uno según el tamaño de la vivienda y cuánto pierde una fuga.

- `CATALOGO[tipo]` → nombre, icono, descripción, flujo, medida, unidad y modo.
- `PROMEDIOS[perfil]` → valor educativo por uso: ducha, inodoro, lavabo, lavabo de
  cocina, tina, lavadora, lavavajillas, grifo, aire, aire secundario y filtro.
- `TASAS_FUGA[tipo]` → litros por día de una fuga continua.
- Roles de habitación y su peso: principal 3, medio 2, secundario 1.
- Constantes del suministro: 6 L/min de madrugada, 70 % de la demanda de día, cortes
  de 2–12 h, corte grave de 24 h adicionales, ahorro al 20 % con salida al 25 %.
- `PESOS_HORA`: 24 pesos que reparten el consumo humano a lo largo del día.

## 4. Flujos del nivel 0

El nivel 0 separa los intercambios por ámbito funcional: tres entradas y tres salidas,
seis flechas cortas en lugar de dos etiquetas con listas. Cada una declara a qué flujos
del nivel 1 descompone, y el diccionario los sigue teniendo uno por uno.

| ID | Flujo | Descompone en |
|---|---|---|
| F0-I1 | Vivienda elegida | F01 |
| F0-O1 | Plano, consumo y recomendación | F07, F08, F20 |
| F0-I2 | Órdenes de la simulación | F11 |
| F0-O2 | Tinaco, caudales, avisos y resumen | F13, F19 |
| F0-I3 | Solicitud de reporte | F17 |
| F0-O3 | Reporte descargable | F18 |

## 5. Flujos del nivel 1

Unidad: los caudales instantáneos van en **L/min**, el consumo y la demanda en
**L/día**, los volúmenes en **L** y el tiempo en **s**. En ninguna figura se usa L/s.

F20 se agregó en la revisión posterior y se dibuja en la hoja 1a, entre F07 y F08;
se numera al final para no mover los flujos ya citados en la matriz. F21 se agregó en
la segunda ronda, en la hoja 1b, y cierra el catálogo que el proceso 4 necesitaba leer.
F53 también se numera al final: describe el consumo medido del día, así que F07 sirve
el desglose del día en curso cuando hay corrida y el estimado cuando no.

| ID | Flujo | Composición | Unidad | Origen → Destino |
|---|---|---|---|---|
| F01 | Vivienda elegida o cambio confirmado | perfil + confirmación | — | Usuario → P1 |
| F02 | Plantilla y capacidad | composición de la vivienda + capacidad | L | D3 → P1 |
| F03 | Vivienda armada | pisos, habitaciones y aparatos con su celda | — | P1 → D1 |
| F04 | Vivienda y habitantes | casa + número de personas | — | D1 → P2 |
| F05 | Promedios por uso | consumo educativo por aparato | según uso | D3 → P2 |
| F06 | Consumo por aparato | uso y frecuencia de cada aparato; lo lee F10 | L/día | P2 → D1 |
| F07 | Consumo por tipo y por habitación | litros por tipo y por cuarto | L/día | P2 → P3 |
| F08 | Cifras priorizadas y recomendación | mayor consumidor, porcentaje del tinaco y consejo | L/día, % | P3 → Usuario |
| F09 | Demanda del día | consumo humano de la casa | L/día | P2 → P4 |
| F10 | Vivienda, capacidad y consumo por aparato | capacidad del tinaco, personas y consumo estimado | L, L/día | D1 → P4 |
| F11 | Órdenes de la simulación | iniciar, pausar, velocidad, cortes y fugas | — | Usuario → P4 |
| F12 | Estado de la simulación | nivel, tiempo, consumo y pérdidas | L, s, L/min | P4 → D2 |
| F13 | Tinaco, caudal por habitación y avisos | nivel del tinaco, caudal y estado de cada cuarto | L, L/min | P4 → Usuario |
| F14 | Consumo de la simulación | litros acumulados | L | P4 → D1 |
| F15 | Desglose por tipo | litros por tipo, mayor consumidor y % del tinaco | L/día, % | P2 → P5 |
| F16 | Fugas de la simulación | aparatos, hora, litros por día y litros perdidos | L, L/día | D2 → P5 |
| F17 | Solicitud de reporte | formato pedido | — | Usuario → P5 |
| F18 | Reporte descargable | archivo con el diagnóstico y la sesión | — | P5 → Usuario |
| F19 | Resumen de la sesión | balance, pérdidas y aparatos de la simulación | L, L/día | P4 → Usuario |
| F20 | Plano de la casa con el consumo por aparato | cada aparato en su habitación y sus litros | L/día | P2 → Usuario |
| F21 | Reglas de cálculo | pesos por hora, tasas de fuga, umbral de ahorro y constantes | — | D3 → P4 |
| F53 | Consumo del día | litros consumidos desde las 00:00 simuladas y hora en curso | L, h | D1 → P2 |

## 6. Flujos del nivel 2

| ID | Flujo | Composición | Unidad | Origen → Destino |
|---|---|---|---|---|
| F30 | Demanda del día | consumo humano de la casa | L/día | P2 → 4.1 |
| F31 | Nivel del tinaco | nivel actual y capacidad | L | 4.3 → 4.1 |
| F32 | Demanda del instante | consumo humano y fugas de ese instante | L/min | 4.1 → 4.3 |
| F33 | Cortes activados | sí/no y semana de cortes | — | Usuario → 4.2 |
| F34 | Agua que entra | caudal de la red en ese instante | L/min | 4.2 → 4.3 |
| F35 | Pausa y velocidad | detener, reanudar, multiplicador | — | Usuario → 4.3 |
| F36 | Consumo y escasez | consumo efectivo y factor de escasez | L/min, — | 4.3 → 4.4 |
| F37 | Caudal por habitación | caudal y estado de cada cuarto | L/min | 4.4 → Usuario |
| F38 | Nivel y consumo | nivel resultante y consumo del tramo | L, L/min | 4.3 → D2 |
| F39 | Estado del instante | nivel, entrada, hora pico y ahorro | — | 4.3 → 4.5 |
| F40 | Entrada de agua | caudal y si hay corte | L/min, — | 4.2 → 4.5 |
| F41 | Eventos de la simulación | `{hora, texto, tono}` | — | 4.5 → D2 |
| F42 | Nivel del tinaco | nivel actual y capacidad | L | 4.3 → Usuario |
| F43 | Avisos de la simulación | corte, tinaco vacío o bajo, hora pico | — | 4.5 → Usuario |
| F44 | Resumen de la sesión | balance, pérdidas y aparatos | L, L/día | 4.5 → Usuario |
| F45 | Consumo de la simulación | litros acumulados | L | 4.3 → D1 |
| F46 | Fugas activadas | sí/no y aparatos del caso | — | Usuario → 4.1 |
| F47 | Nivel y capacidad para comparar con la meta | nivel actual y capacidad | L | 4.3 → 4.2 |
| F48 | Totales de la sesión | tiempo, consumo acumulado y pérdidas | s, L | D2 → 4.5 |
| F49 | Vivienda y capacidad | casa y capacidad del tinaco | L | D1 → 4.3 |
| F50 | Pesos por hora, tasas de fuga y umbral | reglas de cálculo del consumo | — | D3 → 4.1 |
| F51 | Constantes de suministro y cortes | horarios, duración y caudal de la red | — | D3 → 4.2 |
| F52 | Aparatos y su consumo | aparatos del plano y litros de cada uno | L/día | D1 → 4.4 |
| F54 | Consumo del día hacia el proceso 2 | litros del día en curso y la hora alcanzada | L, h | 4.3 → P2 |

### Cómo suman los tres niveles

| Hacia la persona | Nivel 0 | Nivel 1 | Nivel 2 |
|---|---|---|---|
| Consumo y plano | «plano, consumo y recomendación» | F07, F08, F20 | F37, F42 |
| Recomendación | «plano, consumo y recomendación» | F08 | — (la produce el proceso 3) |
| Tinaco y avisos | «tinaco, caudales, avisos y resumen» | F13 | F37, F42, F43 |
| Resumen de la sesión | «tinaco, caudales, avisos y resumen» | F19 | F44 |
| Reporte | «reporte descargable» | F18 | — (el proceso 5 no se descompone) |

## 7. Lo que ya no es un proceso

- **Sensores y bitácora** no son procesos propios: se calculan en el mismo instante
  que el consumo. Aparecen como flujos de salida de 4.4 y 4.5.
- **Recordar la sesión** no es un proceso: es una propiedad de D1, que se lee al
  abrir y se guarda al cerrar. Se retiró del diagrama para no dibujar un proceso que
  solo copia datos.
- **CDN** no es una entidad externa: que el gráfico se dibuje con una librería es una
  decisión de implementación, no un intercambio de información del sistema. Estaba
  en el nivel 0 y desaparecía en el nivel 1; ahora no está en ninguno.
- El **borrado de la vivienda anterior** al cambiarla deja de documentarse como flujo:
  no se dibuja, así que no se lista.

## 8. Reglas de cálculo

- `consumo = demanda × escasez`; la demanda ya incluye el factor de ahorro en el
  tramo humano y **no** en las fugas.
- `demandaBaseDia = litrosTotales − fugas del plano`: la entrada de día no cubre las
  fugas del plano.
- `flujoDia = 0,7 × demanda humana / 86400`.
- `metaNoche(día, semilla)`: 68–100 % de la capacidad, sesgada a lleno; 6 % de días
  sin agua y una semana de cada ocho con dos noches secas.
- `corteDelDia(día, semilla)`: 0, 1, 2 o 3 cortes por semana (umbrales 0,3 / 0,66 /
  0,88); duración 2–12 h; grave en 12 % de las semanas y 25 % de sus días, sumando
  24 h y empezando entre 18:00 y 20:00; por eso se consulta el día y el anterior.
- `evaluarAhorro(nivel, capacidad, activoPrevio)`: activo en ≤ 20 %, se apaga al
  superar el 25 %; capacidad inválida ⇒ inactivo.
- `fugaEnCurso(activo, inicio, ahora)`: falso con el interruptor apagado; verdadero
  desde el instante de inicio.
- `repartirAcumulado(filas, PESOS_HORA, hora)`: con la corrida andando reparte el día
  ya transcurrido; el uso humano acumula por el peso de las horas completas más la
  parte de la hora en curso, el caudal fijo (fugas) por reloj, y el resultado se
  **escala a `Sim.consumoDia`**, de modo que ahorro, escasez y fugas sorpresa quedan
  incluidos. El residuo del redondeo va a la fila mayor.

## 9. Invariantes verificables

1. La suma de caudales por habitación × 60 ≈ consumo, con ahorro y escasez
   aplicados (tolerancia 0,001 L/min).
2. `0 ≤ nivel ≤ capacidad` en todo instante.
3. La entrada de día supera el consumo con ahorro activo en las tres viviendas; si
   no, el tinaco queda clavado en el 20 %.
4. La entrada de madrugada es 0 al alcanzar la meta y eso **no** es un corte.
5. Una misma semilla y un mismo día producen los mismos cortes y la misma meta.
6. `simAguaPerdida` solo crece con fugas iniciadas, nunca con el ahorro.
7. Con la corrida andando, la dona y las barras suman `consumoDia` (±1 L por
   redondeo) y coinciden con la cifra grande; sin corrida suman la demanda diaria.

## 10. Notas de implementación

Aquí vive lo que la figura no debe decir.

- D1 es un `Proxy` sobre `Map` para las colecciones: cada escritura repinta y guarda
  en un `queueMicrotask`.
- D1 se escribe por dos rutas con contenido distinto: `guardarEstado()` no incluye
  el ancla del caso de fuga; `persistirSimulacion()`, que corre al ocultar o cerrar
  la pestaña, sí. El ancla solo sobrevive a una recarga limpia.
- D2 vive fuera del `Proxy` a propósito: el nivel cambia decenas de veces por
  segundo y no puede repintar la vista en cada fotograma. `Sim.consumoDia` se suma
  ahí mismo, en `simPaso()`, y la vista de la casa se repinta como mucho cada
  `MS_REPINTADO_CASA` (500 ms) y solo si está abierta.
- Si el almacenamiento falla (cupo lleno, modo privado, bloqueado), la aplicación
  avisa en pantalla y sigue funcionando sin guardar.
