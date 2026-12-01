# F2 — Diccionario de datos

Define cada flujo y cada almacén que aparece en `02-dfd.puml`. Regla de estilo:
un flujo se documenta con **nombre · composición · unidad · origen → destino**.
Si un flujo no se puede nombrar con su composición, es una flecha decorativa y
debe borrarse del diagrama.

## 1. Almacén D1 — Estado

Memoria del proceso. Es un `Proxy` sobre `Map` (las colecciones) con manejador
`set`/`deleteProperty`; cada escritura dispara `notificar()` → repintado y
guardado en un `queueMicrotask`.

| Campo | Tipo | Unidad / rango | Nota |
|---|---|---|---|
| `version` | entero | 3 | Fijo |
| `onboardingCompletado` | booleano | — | `false` abre el onboarding |
| `perfil` | texto | `bajo` \| `medio` \| `alto` | Se muestra Compacta / Estándar / Amplia |
| `habitantes` | entero | 2 \| 4 \| 5 | Fijo por perfil |
| `capacidad` | número | 300 \| 750 \| 1100 L | Fijo por perfil |
| `pisoActivo` | id | — | Piso visible |
| `siguienteId`, `siguienteSala`, `siguientePiso` | entero | ≥ 1 | Contadores de id |
| `pisos` | `Map<id, {id, nombre}>` | — | 1–2 pisos por plantilla |
| `habitaciones` | `Map<id, {id, nombre, tipo, rol, piso, cx, cy, cs, rs}>` | — | `cx/cy/cs/rs` = columna, fila, ancho y alto en la retícula |
| `dispositivos` | `Map<id, {tipo, sala, fx, fy, uso_personalizado, frecuencia, modo, origen}>` | — | `fx/fy` = posición relativa dentro de la sala |
| `simNivel` | número \| `null` | 0…capacidad L | `null` = tinaco sin inicializar |
| `simTiempo` | número | segundos simulados ≥ 0 | — |
| `simCorriendo` | booleano | — | Reanuda al recargar |
| `simVelocidad` | entero | 1…21600 | Multiplicador |
| `simCortesActivo` | booleano | — | Interruptor de cortes |
| `simSemillaCortes` | entero | ≥ 1 | 7314 por defecto |
| `simConsumoAcumulado` | número | L ≥ 0 | Consumo de la corrida |
| `simCasoFuga` | entero | 4 dígitos | 4821 por defecto |
| `simFugasActivas` | id[] | — | Aparatos del caso |
| `simFugaAncla` | número | segundos ≥ 0 | Instante en que se armó el caso |
| `simFugasActivo` | booleano | — | Interruptor de fugas |
| `simAguaPerdida` | número | L ≥ 0 | Pérdida acumulada de la corrida |

## 2. Almacén D2 — `localStorage['smartgota:estado:v3']`

Objeto JSON plano con los campos de D1 y las colecciones serializadas como
arreglos de pares `[id, valor]`. Es la única persistencia del sistema.

Dos rutas de escritura, con contenido distinto:

| Ruta | Cuándo | Campos |
|---|---|---|
| `guardarEstado()` | tras cada cambio del `Proxy` | Todos menos `simFugaAncla` |
| `persistirSimulacion()` | al ocultar o cerrar la pestaña (`visibilitychange`, `beforeunload`) | Los de simulación, **incluido** `simFugaAncla` |

Consecuencia a documentar: el ancla del caso de fuga solo sobrevive a la recarga
si la pestaña se ocultó o cerró limpiamente. No es un defecto del diagrama; es una
asimetría real que el modelo debe reflejar.

Modos de fallo: cupo lleno, modo privado o almacenamiento bloqueado →
`guardarEstado()` captura la excepción, muestra un aviso en pantalla y la app
sigue funcionando sin guardar. **D2 es opcional por diseño**: la app nunca deja
de operar por él.

## 3. Almacén D3 — Sim (runtime)

Estado volátil de la corrida, fuera del `Proxy` a propósito: el nivel se reescribe
60 veces por segundo y no puede repintar la vista en cada fotograma.

| Campo | Tipo | Unidad | Nota |
|---|---|---|---|
| `nivel` | número \| `null` | L | Se acota a `[0, capacidad]` en `simRender` |
| `tiempo` | número | s | Avanza por tramos que nunca cruzan una hora |
| `corriendo` | booleano | — | — |
| `velocidad` | entero | 1…21600 | — |
| `cortesActivo`, `semillaCortes` | booleano, entero | — | Determinan los cortes |
| `casoFuga`, `fugasActivas`, `fugaAncla`, `segInicioFuga` | varios | — | `segInicioFuga` es `Map<id, segundos>` |
| `fugasActivo` | booleano | — | Manda en la primitiva `fugaEnCurso` |
| `fugasReveladas`, `sensoresAvisados` | booleano | — | Evitan repetir avisos |
| `aguaPerdida`, `consumoAcumulado` | número | L | Acumuladores |
| `ahorroActivo` | booleano | — | Memoria de la histéresis 20/25 % |
| `bitacora` | `{hora, texto, tono}[]` | — | Máximo 30, más reciente primero |
| `logPrev` | `{red, vacio, pico, ahorro}` | — | Estado anterior para detectar transiciones |
| `estado` | texto | `vacio` \| `critico` \| `sinentrada` \| `sinconsumo` \| `seguro` | Señal derivada que elige el mensaje de alerta |
| `ultimo`, `raf`, `ultimoSensores`, `bitacoraSucia`, `bitacoraAbierta` | varios | — | Control de render y animación |

## 4. Almacén D4 — Plantillas y promedios (solo lectura)

Constantes de `dominio.js`. Son datos del modelo, no del usuario:

- `CATALOGO[tipo]` → `{nombre, icono, descripcion, flujo, medida, unidad,
  sugerido, frecuenciaInicial, modoInicial, porHabitante, modos, fijo?}`.
- `PROMEDIOS[perfil]` → valor educativo por clave de uso: `ducha`, `inodoro`,
  `lavabo`, `lavaboCocina`, `tina`, `lavadora`, `lavavajillas`, `grifo`, `aire`,
  `aireSecundario`, `filtro`. La unidad la da la clave del catálogo
  (minutos, descargas, cargas, horas, usos).
- `TASAS_FUGA[tipo]` → L/día de una fuga continua por tipo de aparato.
- `TIPOS_SALA`, `ROLES_SALA`, `PESO_ROL` (`principal` 3, `medio` 2,
  `secundario` 1), `ALIAS_PERFIL`.
- Constantes de suministro: `ENTRADA_MADRUGADA_LMIN` 6, `MADRUGADA` 00–05,
  `ENTREGA_DIA_FRACCION` 0,7, `DURACIONES_CORTE`, `CORTE_GRAVE_HORAS` 24,
  `SEG_DIA` 86400, `UMBRAL_AHORRO` 0,2, `UMBRAL_AHORRO_SALIDA` 0,25,
  `FACTOR_AHORRO` 0,5.
- `PESOS_HORA` (en `app.js`): 24 pesos que integran 1 en el día y reparten el
  consumo humano por hora.

## 5. Flujos — nivel 1

Numeración vigente del diagrama: **P1** gestionar vivienda, **P2** calcular demanda,
**P3** presentar diagnóstico, **P4** simular el día, **P5** exportar y **P6**
persistir y restaurar. El reparto a sensores y el registro de eventos —que antes
eran procesos 5 y 6— corren en el mismo fotograma que P4, así que no se dibujan
aparte: sus flujos aparecen como **internos de P4**.

| ID | Flujo | Composición | Unidad | Origen → Destino |
|---|---|---|---|---|
| F01 | Perfil elegido | `perfil` | — | Usuario → P1 |
| F02 | Confirmación de cambio | booleano | — | Usuario → P1 |
| F03 | Casa creada | `pisos`, `habitaciones`, `dispositivos` | — | P1 → D1 |
| F04 | Borrado de estado | elimina clave `v3` | — | P1 → D2 *(no se dibuja)* |
| F05 | Plantilla y capacidad | composición del perfil + capacidad | L | D4 → P1 |
| F06 | Casa y habitantes | D1 (casa) + `habitantes` | — | D1 → P2 |
| F07 | Promedios | `PROMEDIOS[perfil]` | según clave | D4 → P2 |
| F08 | Cuota y frecuencia por aparato | `uso_personalizado`, `frecuencia` | L/día o min/día | P2 → D1 |
| F09 | L/día por tipo y por sala | mapa tipo → L, sala → {humano, fijo} | L/día | P2 → P3 |
| F10 | Demanda humana | `litrosTotales() − resumenFugas().litros` | L/día | P2 → P4 |
| F11 | Comandos de simulación | iniciar/pausar, velocidad, cortes, fugas | — | Usuario → P4 |
| F12 | Estado de la corrida | `nivel`, `tiempo`, `consumo`, `aguaPerdida` | L, s | P4 → D3 |
| F13 | Consumo del instante | `consumo`, `consumoFuga`, `escasez`, `ahorro` | L/s | interno de P4 |
| F14 | Caudal por habitación | `{id, flujo, estado, picoNombre}` | L/min | P4 → Usuario |
| F15 | Transiciones del instante | `{red, vacio, pico, ahorro}` | — | interno de P4 |
| F16 | Eventos | `{hora, texto, tono}` | — | P4 → D3 y Usuario |
| F17 | Estado completo | objeto serializable | — | D1 → P6 |
| F18 | Estado restaurado | JSON de `v3` | — | D2 → P6 → D1 |
| F19 | Desglose para reporte | por tipo, mayor, % del tinaco | L/día, % | P3 → P5 |
| F20 | Escenario de fugas | `{ids, hora, L/día, L perdidos}` | L | D3 → P5 |

## 6. Descomposición del proceso 4 (sin diagrama)

El nivel 2 se retiró de la entrega: repetía el nivel 1 y sus cinco pasos son una
secuencia, no una red de procesos. El orden real de ejecución dentro de `simFlujos()`
es este, y es lo que sustituye a la figura:

1. **4.1 Resolver el ahorro** — `evaluarAhorro(nivel, capacidad, ahorroActivo)`
   decide si el factor es 1 o 0,5, con histéresis 20/25 %.
2. **4.2 Resolver la demanda** — demanda humana del día repartida por hora, más
   las fugas del plano y la fuga sorpresa ya iniciada.
3. **4.3 Resolver la entrada** — `entradaRedLps()` consulta la hora: madrugada
   hasta la meta de la noche, o 70 % de la demanda humana repartido en el día.
4. **4.4 Integrar nivel y escasez** — aplica `escasez = entrada / demanda` solo con
   el tinaco en 0, integra el nivel y acumula consumo y agua perdida.
5. **4.5 Destilar eventos** — compara con el fotograma anterior y emite las
   transiciones que van a la bitácora.

| ID | Flujo | Composición | Unidad | Origen → Destino |
|---|---|---|---|---|
| F21 | Factor de ahorro | `{activo, factor}` con `factor` 1 o 0,5 | adimensional | P4.1 → P4.2 |
| F22 | Demanda humana por hora | `demandaHumana × PESOS_HORA[hora]` | L/s | P4.2 → P4.4 |
| F23 | Caudal de fuga vigente | suma de `TASAS_FUGA` de las fugas ya iniciadas | L/s | P4.2 → P4.4 |
| F24 | Entrada de red | 6 L/min en madrugada hasta la meta; 70 % de la demanda humana en el día; 0 en corte | L/s | P4.3 → P4.4 |
| F25 | Escasez | `entrada / demanda` con tinaco en 0; 1 en otro caso | adimensional | P4.4 → consumo efectivo (interno) |
| F26 | Neto | `entrada − consumo` | L/s | P4.4 → D3 |
| F27 | Transición detectada | cambio en `{red, vacio, pico, ahorro}` | — | P4.5 → bitácora de D3 (interno) |

## 7. Definiciones de cálculo que el diccionario debe dejar explícitas

- `consumo = demanda × escasez`; `demanda` ya incluye el factor de ahorro en su
  tramo humano y **no** en las fugas.
- `demandaBaseDia() = litrosTotales() − resumenFugas().litros`: la entrada de día
  no cubre las fugas del plano.
- `flujoDiaLps = 0,7 × demandaHumana / 86400`.
- `metaNoche(dia, semilla)`: 0,68–1,0 con densidad sesgada a lleno; 6 % de días
  sin agua y una semana de cada ocho con dos noches secas.
- `corteDelDia(dia, semilla)`: 0, 1, 2 o 3 cortes por semana (umbrales 0,3 /
  0,66 / 0,88); duración 2–12 h; grave en 12 % de las semanas y 25 % de sus días,
  sumando 24 h y arrancando entre 18:00 y 20:00.
- `enCorte` consulta el día y el anterior: el corte grave cruza la medianoche.
- `evaluarAhorro(nivel, capacidad, activoPrevio)`: activo en ≤ 20 %, se apaga al
  superar el 25 %; capacidad inválida ⇒ inactivo.
- `fugaEnCurso(activo, inicioSegundos, segundos)`: `false` con el interruptor
  apagado; `true` desde el instante de inicio.

## 8. Invariantes verificables

1. `Σ flujoPorHabitacion × 60 ≈ consumo` (tolerancia 0,001 L/min), con ahorro y
   escasez aplicados; se rompe si P5 no recibe los mismos factores que P4.
2. `0 ≤ nivel ≤ capacidad` en todo instante.
3. `flujoDiaLps > FACTOR_AHORRO × demanda` para las tres viviendas: sin eso el
   tinaco queda clavado en el 20 %.
4. La entrada de madrugada es 0 al alcanzar la meta y eso **no** es un corte.
5. Un mismo `(semilla, día)` produce los mismos cortes y la misma meta.
6. `simAguaPerdida` solo crece con fugas iniciadas, nunca con el ahorro.
