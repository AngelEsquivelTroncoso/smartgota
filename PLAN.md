# Plan — ahorro al 20 %, modo fijo y onboarding ilustrado

Tres cambios sobre el estado actual (`dominio.js` v51 → v61, `app.js` v61). No hay
build, ni framework, ni migración de estado: todo se resuelve en el código
existente y en las plantillas.

## Decisiones de partida

1. **El ahorro solo aplica al consumo de uso humano** (ducha, inodoro, lavabo,
   lavadora, etc.). Las fugas del plano y la fuga sorpresa siguen a caudal
   completo: una fuga no negocia su caudal porque el tinaco baje. Esto mantiene
   `Sim.aguaPerdida` y el desglose de sensores con sentido físico.
2. **Umbral con histéresis**: el ahorro se activa en ≤ 20 % y se desactiva al
   superar 25 %. Sin banda, el nivel puede quedar oscilando en el borde del 20 %
   (el propio `AGENTS.md` ya documenta ese diente de sierra con el tinaco seco).
3. **La ficha de dispositivo se elimina**, no se deja en solo lectura: sin
   selector, un modal que repite las mismas cifras del clon es peso muerto.
   `modo` sigue en el modelo porque `flujoDe()` depende de él.
4. **Las ilustraciones son SVG inline**, no imágenes raster. El proyecto debe
   funcionar con doble clic (`file://`) y sin conexión; un SVG en el documento no
   añade peticiones, no necesita carpeta `assets/` y hereda los tokens de color.

## M1 — Ahorro del 50 % con el tinaco al 20 %

**Estado: implementado y verificado (2026-11-03).** `evaluarAhorro` en
`dominio.js`, factor aplicado en `simFlujos()` y `flujosPorHabitacion()`,
bitácora y alerta actualizadas, 5 tests nuevos en `dominio.test.js`, assets en
`?v=61`. Verificado en Chrome headless: consumo 0.02 → 0.01 L/min al 20 %,
fugas intactas y suma de sensores dentro del redondeo.

### Núcleo (`dominio.js`)

- Añadir `UMBRAL_AHORRO = 0.2` y `UMBRAL_AHORRO_SALIDA = 0.25`.
- Añadir `evaluarAhorro(nivel, capacidad, activoPrevio)` puro que devuelve
  `{ activo, factor }` con `factor` 1 o 0.5. Reglas:
  - `nivel <= capacidad * UMBRAL_AHORRO` → `activo: true`, `factor: 0.5`.
  - `activoPrevio` y `nivel <= capacidad * UMBRAL_AHORRO_SALIDA` → sigue activo.
  - cualquier otro caso → `{ activo: false, factor: 1 }`.
  - `capacidad` 0 o no numérica → inactivo (defensivo).
- Exportar ambas funciones y la constante en el objeto `SmartGotaDominio`.

### Simulación (`app.js`)

- `Sim.ahorroActivo` (fuera del Proxy, como el resto del estado por fotograma).
- En `simFlujos()`:
  - `const ahorro = evaluarAhorro(Sim.nivel, Estado.capacidad, Sim.ahorroActivo)`
    y actualizar `Sim.ahorroActivo = ahorro.activo`.
  - `demanda = (fugasDia + fugasSim + humanoDia * PESOS_HORA[h] * ahorro.factor) / SEG_DIA`.
  - `consumoFuga` se calcula igual que hoy (sin factor).
  - Devolver `ahorro: ahorro.factor` en **las dos** salidas de la función.
- En `flujosPorHabitacion()`: desestructurar `{ escasez, ahorro }` y aplicar el
  factor al tramo humano: `(fijo + humano * factor * ahorro) / 1440 * escasez`.
  Es obligatorio tocar ambos lados en el mismo cambio o se rompe la invariante
  “suma de sensores ≈ consumo × 60”.
- `dispositivoPicoDeSala()` no necesita cambios: compara aportes relativos y el
  factor es común a todos los aparatos humanos.
- `simReiniciar()` deja `Sim.ahorroActivo = false`.
- `detectarEventos()`: añadir `ahorro` a `Sim.logPrev` y registrar dos
  transiciones en la bitácora (“Los aparatos reducen su consumo a la mitad” /
  “El consumo vuelve a la normalidad”). Sin esto el usuario ve caer el caudal sin
  explicación.
- `mensajeSim('critico')` debe nombrar el ahorro además de la bomba, para que la
  tarjeta de alerta explique el 50 %.
- Verificar que `#sim-m-consumo`, `#sim-m-balance` y `#sim-m-vacio` reflejan el
  nuevo caudal sin tocar el render: ya leen `simFlujos()`.

### Pruebas (`dominio.test.js`)

- 20.01: nivel 19 % → `factor 0.5`; nivel 21 % sin historial → `factor 1`.
- 20.02: histéresis: activo a 21 % si `activoPrevio`, inactivo al 26 %.
- 20.03: borde exacto 20 % activa.
- 20.04: capacidad 0 no divide por cero ni activa el ahorro.

### Validación

- `npm test` y `npm run lint`.
- A 3600×, bajar el tinaco por debajo del 20 % con la bomba apagada: el consumo
  debe caer a la mitad, la alerta debe decirlo, la bitácora anotar el cambio una
  sola vez (sin rebotes) y la suma de sensores seguir cuadrando con el consumo.
- Con la bomba automática encendida el nivel sube, el ahorro se apaga y el
  consumo vuelve a 100 %.

## M2 — Quitar el cambio de eficiencia por dispositivo

**Estado: implementado y verificado (2026-11-03).**

- `index.html`: eliminar el bloque `#editor` completo (`#ed-nombre`, `#ed-nota`,
  `#ed-calculo`, `#ed-grupo-modo`, `#ed-modo`, `#ed-cerrar`).
- `app.js`: eliminar `abrirEditor`, `cerrarEditor`, `actualizarCalculoEditor`,
  `editandoId`, el listener `change` de `#ed-modo`, el listener global de clic y
  el de teclado que atrapaba el foco en `#editor`. Quitar la llamada a
  `cerrarEditor()` de `vaciarCasa()` y de `recalcularUsosPorNivel()`.
- Clones: quitar `tabindex`, `role`, el manejador de Enter/Space y el
  `title` que promete cambiar el modo. `refrescarClon()` queda con
  “Ducha: 100 L/día” y sin `modoInfo` en el tooltip (o con el modo como dato
  informativo, sin invitación al clic).
- `styles.css`: borrar la sección del editor (`.editor`, `.editor--hoja`,
  `.clon.editando`, `:focus-visible` asociado) y comprobar la paridad de
  `/*` y `*/` después de borrar.
- Conservar `trapaFoco()` (lo usa `#modal-ayuda`) y el campo `modo` del modelo:
  los dispositivos nuevos siguen naciendo con `modoInicial`.
- Decisión registrada: un `v3` guardado con `modo: 'ecologica'` conserva sus
  cifras; no se normaliza en silencio. Si se prefiere una base educativa única,
  `recalcularUsosPorNivel()` tendría que forzar `c.modoInicial`.

### Validación

- Abrir la app, hacer clic y Enter sobre un clon: no debe abrirse nada ni
  quedar anillo de foco.
- `grep -n "ed-modo\|abrirEditor\|editandoId\|editor--hoja"` sin resultados.
- Recorrer con Tab “Mi casa” y el simulador sin trampas de foco huérfanas; la
  guía de ayuda sigue atrapando y devolviendo el foco.

### Resultado

- `index.html`: el bloque `#editor` desapareció; la pista del plano y la guía de
  uso ya no prometen ajustar la eficiencia.
- `app.js`: se borraron `abrirEditor`, `cerrarEditor`, `actualizarCalculoEditor`,
  `editandoId`, el listener de `#ed-modo`, el de clic global, el de teclado con
  `trapaFoco` y las tres llamadas de mantenimiento (`recalcularUsosPorNivel`,
  `renderDashboard`, `activarPiso`, `vaciarCasa`). `etiquetaPerfil()` quedó sin
  uso y se eliminó (ESLint lo cantó como `no-unused-vars`).
- Clones: `tabIndex = -1` (fuera del orden de Tab, pero enfocables por código
  para que “Ver en el plano” resalte), `cursor: default`, sin manejadores. El
  `title` conserva el modo como dato: “Lavabo (Estándar (6 L/min)): 30 L/día”.
- `styles.css`: se borró la sección 9 (ficha) y se renumeraron las 11 secciones
  siguientes (ahora son 19). `.clon.editando` fuera; `.clon:focus` sustituye a
  `.clon:focus-visible` porque el foco ahora siempre es programático.
- Assets a `?v=62`; `AGENTS.md` y `README.md` actualizados.
- Evidencia: `npm run lint` limpio, `npm run format:check` limpio, `npm test`
  31/31. Chrome headless: `#editor`/`#ed-modo` en `null`, `typeof abrirEditor`
  `undefined`, 0 diálogos tras clic/Enter/Space, 0 clones con `tabIndex >= 0`,
  clon enfocado con anillo de 3 px, “Ver en el plano” abre el piso y enfoca el
  clon de la fuga (`d1`), el simulador corre (0.05 L/min, 6 sensores) y no hay
  desbordamiento a 390 ni 1280 px. Sin errores de consola.

## M3 — Onboarding con ilustración por vivienda

**Estado: implementado y verificado (2026-11-03).**

### Resultado

- Tres SVG en línea dentro de `.perfil-opcion__caja`, como primera fila (la
  ilustración va arriba del nombre y de las cifras, no fuera de la tarjeta).
  ViewBox 320×120, `aria-hidden="true"`, `focusable="false"`,
  `pointer-events: none`. Casas de un volumen (Compacta), dos volúmenes
  (Estándar) y dos volúmenes con jardín (Amplia), creciendo en tamaño.
- Desvíos respecto al borrador, con motivo:
  - **Sin `var(--agua)`**: el cian está reservado al agua del tanque del
    simulador. El tinaco de la azotea es el único acento y usa `--esm`
    (`.fig-tanque`); suelo y jardín van al 45 %.
  - **Sin `grid-template-rows`**: `align-content: start` en la caja basta; con
    el reparto por defecto el sobrante de la tarjeta más alta estiraba el SVG y
    rompía el 8/3.
  - **8/3 también en móvil**: en 390 px la figura mide 314×118 y el modal
    scrollea; no hizo falta 16/5. Medido sin desbordamiento de 360 a 1440 px.
  - **Bump a `?v=63`** (M2 ya había dejado 62).
- `overflow: hidden` en `.perfil-opcion__caja` para que la figura herede las
  esquinas; el padding lateral pasó de la caja a los textos.
- Hover y `:focus-visible` sobre `.perfil-opcion` suben el borde a esmeralda al
  45 % y aclaran el fondo.

### Validación

- 1280×900: tres tarjetas de 191×158, figura 189×71, proporción 2.67 exacta,
  `scrollWidth === clientWidth`, modal sin scroll.
- 390×844: figura 314×118, modal scrollea, sin scroll horizontal.
- Clic **sobre la ilustración** de Compacta crea la casa (2 personas, 450 L,
  perfil `bajo`, 2 habitaciones, 4 dispositivos).
- El SVG no es focable (`tabIndex` -1, `focusable="false"`) y no captura el
  puntero (`pointer-events: none`).
- `abrirOnboarding()` de nuevo: aviso ámbar visible y las tres figuras presentes.
- Consola sin errores. `npm run lint`, `npm test` (31/31) y
  `npm run format:check` limpios.

- En cada `<button class="perfil-opcion">`, antes de `.perfil-opcion__caja`,
  insertar un `<svg class="perfil-opcion__figura" viewBox="0 0 320 120"
  aria-hidden="true" focusable="false">` con una escena distinta: casa compacta
  de un volumen, casa de dos volúmenes con lavandería, casa amplia con jardín.
  Trazo con `currentColor` y acentos con `var(--agua)` únicamente en el agua
  (tinaco), respetando la regla de color del proyecto.
- `styles.css`:
  - `.perfil-opcion__figura { display:block; width:100%; aspect-ratio: 8/3;
    border-radius: var(--r-8); overflow:hidden; pointer-events:none;
    background: linear-gradient(180deg, rgba(255,255,255,.05), transparent); }`
  - `svg` interno a `width:100%; height:100%`.
  - `.perfil-opcion__caja` pasa a `grid-template-rows: auto auto 1fr auto` para
    que las tres tarjetas queden alineadas aunque el texto ocupe distinto.
  - Mantener hover y `:focus-visible` sobre el botón, no sobre la figura.
- Revisar el apilado de `.onboarding__opciones` (media query de la línea ~2518):
  en una columna la figura a 8/3 ocupa mucho alto; ahí se puede bajar a 16/5.
- Subir `?v=60` a `?v=61` en `dominio.js` y `app.js` (y en el sprite si cambia).

### Validación

- Onboarding en 1280×800, 768 y 390 px: tres tarjetas alineadas, sin
  desbordamiento (`scrollWidth <= clientWidth`) y con el botón de elegir
  alcanzable sin desplazarse en escritorio.
- Las tres imágenes se ven sin conexión y sin peticiones nuevas en la pestaña
  Red.
- Seleccionar cada tarjeta sigue creando la casa con 2/450, 4/750 y 5/1100.
- Contraste y foco: la tarjeta enfocada con Tab muestra el anillo esmeralda y la
  ilustración no captura el puntero.

## Orden, riesgos y cierre

Orden: M1 (núcleo y pruebas) → M2 (menos superficie que validar) → M3 (visual).

Riesgos:

- **Invariante de sensores**: es el punto frágil. Si se aplica el factor en
  `simFlujos()` y no en `flujosPorHabitacion()`, la suma deja de cuadrar y los
  sensores mienten. Tocar ambos en el mismo commit y medir en el borde del 20 %.
- **Oscilación del umbral**: mitigada con histéresis; si se quita, la bitácora
  vuelve a escribir eventos en cada fotograma.
- **Código muerto tras M2**: revisar también `README.md` y `AGENTS.md`, que
  documentan `#ed-modo`, la “ficha solo-modo” y sus pasos de verificación.
- **Alto del modal**: tres ilustraciones pueden empujar el onboarding fuera de
  la ventana; el modal ya scrollea, pero hay que medirlo en 600 px de alto.

Cierre: actualizar `README.md` y `AGENTS.md` (simulador, sensores, onboarding,
sección de verificación), `npm run lint`, `npm test`, `npm run format`, y
recorrido manual onboarding → Mi casa → simulador.

---

# Parte 2 — Viviendas predeterminadas: habitaciones y aparatos

Segunda tanda del pedido. Las casas por defecto se sienten incompletas: no tienen
recámaras ni sala, hay aparatos del catálogo que jamás aparecen en una vivienda y
falta el aire central de Torreón. Aquí van el diagnóstico, las palancas que se
pueden mover y los pasos.

## 1. Diagnóstico: qué hay hoy

| Vivienda | Hab. | Tinaco | Habitaciones | Aparatos | L/día | L/hab/día | % del tinaco |
| -------- | ---- | ------ | ------------ | -------- | ----- | --------- | ------------ |
| Compacta | 2    | 450 L  | 2            | 4        | 183   | 92        | 41 %         |
| Estándar | 4    | 750 L  | 4            | 7        | 447   | 112       | 60 %         |
| Amplia   | 5    | 1100 L | 6            | 12       | 935   | 187       | 85 %         |

Habitaciones reales de cada plantilla: Compacta = Baño + Cocina. Estándar =
Cocina, Lavandería, Medio baño, Baño completo. Amplia = las anteriores + Jardín y
un segundo baño. **Cero recámaras, cero sala, cero comedor, cero estudio.**

Aparatos del catálogo que no existen en ninguna vivienda: `tina`, `filtro` y
`aire` (más `fuga`, que solo aparece por el caso sorpresa, no como aparato
colocado). Como el plano es inmutable, hoy son catálogo muerto: se listan, se
pueden abrir en su ficha informativa y no se pueden usar nunca.

### Hallazgos que condicionan el plan

- **F1 — Los `uso:` de `generarPlantilla()` son decorativos.** Cada
  `agregarDispositivo()` llama a `recalcularUsosPorNivel()`, que a su vez llama a
  `aplicarPromedioDispositivo()` y **sobrescribe** `uso_personalizado` y
  `frecuencia` con `PROMEDIOS[perfil]` + `CATALOGO[tipo].frecuenciaInicial`. Los
  `uso: n * 10` y los `frecuencia: 'semana'` de la plantilla nunca llegan a
  pantalla. Cambiar `uso: n * 10` por `uso: 1` no mueve un solo litro. Lo que
  manda es `PROMEDIOS`, el peso del rol y `frecuenciaInicial`.
- **F2 — Faltan tipos de habitación que el modelo ya soporta.** `TIPOS_SALA`
  declara `recamara`, `sala`, `comedor` y `estudio`, y el sprite tiene
  `#ico-recamara`, `#ico-sala`, `#ico-comedor` y `#ico-estudio`. Nada de eso se
  usa en una plantilla.
- **F3 — No hay aire central.** `aire` es una carga puntual por sala
  (`clave: null`, 10 h en espacio principal, 6 h en secundario) y no se reparte.
- **F4 — La recomendación quedó desfasada desde M2.** `generarRecomendacion()`
  sigue proponiendo “Cambiar a *Con aireador ahorrador*” o “*Ciclo eco*”, pero ya
  no existe ninguna forma de cambiar el modo en la interfaz. Es un consejo que el
  usuario no puede ejecutar.

## 2. Qué se puede modificar (palancas)

| Palanca | Dónde | Cambia | Cuidado |
| --- | --- | --- | --- |
| Composición de la casa | `generarPlantilla(perfil, n)` en `app.js` | Habitaciones, piso, tamaño de celda y qué aparato va en cada una | `#plano` es `auto-fill minmax(140px)` y `MAX_FILAS` 8; una casa grande crece en alto, sobre todo en móvil |
| Cuota por uso | `PROMEDIOS[perfil]` en `dominio.js` | Los litros/día de cada tipo en cada nivel | Es una cuota **por uso para toda la casa**; subirla no duplica al agregar aparatos |
| Tipo nuevo de aparato | `CATALOGO` + `baseUso()` | Aparatos que hoy no existen (aire central) | Necesita icono del sprite, grupo en `GRUPOS_PALETA` y entrada en `PROMEDIOS` |
| Personas y tinaco | `HABITANTES_SUGERIDOS`, `CAPACIDAD_POR_PERFIL` | La reserva y el consumo por persona | Las tres etiquetas `.perfil-opcion__datos` de `index.html` son texto estático: hay que tocarlas a mano |
| Tipo de habitación | `TIPOS_SALA` (ya completo) | Icono y género del rótulo | No hace falta tocar nada |

Lo que **no** se puede tocar sin romper el producto: el plano sigue siendo
inmutable y el usuario sigue sin poder agregar ni mover aparatos. Todo cambio de
composición es contenido de la plantilla, no interfaz.

## 3. Decisiones de diseño

1. **Solo aire lavado.** No hay —ni hubo— ningún minisplit en el plan: el
   proyecto mide **agua** y un equipo de refrigeración consume cero litros, así
   que sería un aparato de 0 L/día, una mentira en el diagnóstico. `CATALOGO.aire`
   ya es aire lavado, pero **portátil y de un solo espacio** (10 L/h, 10 h). Lo
   que falta es su versión **central con ductos**, y eso es lo único que se
   agrega: una unidad por casa, en la Sala, en Estándar (8 h) y Amplia (10 h).
   Compacta no lleva.
2. **La potencia del aire sale del número de habitaciones, y la potencia manda el
   agua.** Se cuentan los **espacios acondicionados** (recámara, sala, comedor,
   estudio) — un baño, la cocina, la lavandería o el jardín no se ventilan por
   ducto, así que no suman potencia. La unidad se elige del catálogo real, por
   escalones discretos: dos casas parecidas compran el mismo equipo.

   | Espacios acondicionados | Potencia | Caudal de agua |
   | --- | --- | --- |
   | hasta 5 | 3 000 m³/h | 12 L/h |
   | 6–7 | 4 000 m³/h | 16 L/h |
   | 8–9 | 5 000 m³/h | 20 L/h |
   | 10 o más | 6 000 m³/h | 24 L/h |

   El caudal es de 0,4 L/h por cada 100 m³/h, lo que deja al aire lavado portátil
   de 10 L/h en unos 2 500 m³/h: el catálogo queda coherente consigo mismo. Más
   habitaciones → más m³/h → más litros por hora, y encima más horas en la casa
   grande, así que la diferencia se ve.
3. **Composición propuesta** (respetando tu criterio: aire central en Estándar y
   Amplia, nunca en Compacta):

   | Vivienda | Planta Baja | Planta Alta |
   | --- | --- | --- |
   | Compacta | Recámara · Baño (ducha, inodoro, lavabo) · Cocina (lavabo) · Sala | — |
   | Estándar | Sala (aire central) · Comedor · Cocina (lavabo) · Lavandería (lavadora) · Medio baño (inodoro, lavabo) | Recámara 1 · Recámara 2 · Baño completo (ducha, inodoro, lavabo) |
   | Amplia | Sala (aire central) · Comedor · Cocina (lavabo, lavavajillas, filtro) · Lavandería (lavadora) · Jardín (grifo) · Medio baño | Recámara principal · Recámara 2 · Recámara 3 · Estudio · Baño principal (ducha, inodoro, lavabo, tina) · Baño 2 (ducha, inodoro, lavabo) |

   Con eso la Estándar acondiciona 4 espacios (sala, comedor y 2 recámaras) →
   3 000 m³/h → 12 L/h × 8 h = 96 L/día. La Amplia acondiciona 6 (sala, comedor,
   3 recámaras y estudio) → 4 000 m³/h → 16 L/h × 10 h = 160 L/día.
4. **Cómo se implementa la potencia sin inventar campos nuevos**: los cuatro
   escalones se declaran como `modos` del aparato (`'3000'`, `'4000'`, `'5000'`,
   `'6000'`, cada uno con su `nombre` y su `flujo`), y `flujoDe()` ya resuelve
   `c.modos[d.modo].flujo`. Una función pura `potenciaAire(espacios)` en
   `dominio.js` decide el escalón; `contextoPerfil()` gana `espacios` (el dominio
   no lee `Estado`) y `recalcularUsosPorNivel()` fija `d.modo` según la casa. El
   usuario no elige nada: la potencia es consecuencia del plano.
5. **El número de habitaciones se ve en el plano.** Encima del plano, junto al
   título, un conteo explícito: “8 habitaciones · 4 con aire”. Va en
   `.seccion-cab` del plano y **no** en la banda de resumen: esa banda tiene el
   alto medido a 720 px (~65 px) y meterle un dato más rompe la medición. Con eso
   el usuario puede leer de dónde sale la potencia; el detalle (m³/h y L/h) queda
   en el `title` del clon y en la ficha.
6. **Totales con la propuesta**: Compacta 183 L/día (92/hab, 41 % del tinaco, sin
   aire), Estándar 543 (136/hab, 72 %), Amplia 1213 (243/hab, **110 %**). Con el
   escalón de potencia la Amplia se pasa de su tinaco. Propuesta: **subir
   `CAPACIDAD_POR_PERFIL.alto` a 1500 L** (queda en 81 %) y actualizar la etiqueta
   “5 · 1500 L” del onboarding, que es texto estático. Alternativa anotada:
   dejar 1100 L y aceptar que esa casa vive en ahorro permanente.
7. **Las recámaras y la sala aparecen en sensores como “Sin consumo”.** Es la
   verdad del modelo: ahí no hay agua. Se acepta el coste de un acordeón más
   largo; la alternativa (inventar caudal en habitaciones sin aparatos) rompería
   la invariante de sensores.
8. **Se limpian los `uso`/`frecuencia` fantasma de `generarPlantilla()`** (F1):
   la plantilla pasa a declarar solo tipos por sala. Menos datos que parecen
   configurar algo y no configuran nada.

## 4. M4 — Habitaciones que faltan

Sin aparatos nuevos: solo composición. Los totales de la tabla de hoy no se
mueven (verificado con el núcleo: agregar Recámara y Sala a la Compacta la deja en
183 L/día).

- `generarPlantilla()` declara Recámara y Sala en Compacta; Sala, Comedor,
  Recámara 1 y Recámara 2 en Estándar; Sala, Comedor, Recámara principal,
  Recámara 2, Recámara 3 y Estudio en Amplia.
- El rol (`principal`/`medio`/`secundario`) solo importa en baños; el resto va
  `principal` y no altera cuotas.
- Tamaños de celda (`cs`): sala y comedor de 2 columnas, recámaras de 1 o 2 según
  lo que pida el alto del plano; se decide midiendo en M4, no antes.
- Conteo visible en `.seccion-cab` del plano: `#plano-conteo` con
  “8 habitaciones · 4 con aire”. Se calcula en `renderPlano()`/`renderDashboard()`
  desde `Estado.habitaciones` y `espaciosAcondicionados()`, con `plural()` para no
  escribir “1 habitaciones”. Los espacios sin aire solo aparecen si la casa tiene
  aire central.
- Limpieza de F1 en el mismo milestone.
- `?v=63` → `?v=64`.

## 5. M5 — Aire lavado central

- `CATALOGO.aireCentral`: nombre “Aire lavado central”, `icono: 'aire'`,
  descripción con ductos a las recámaras, `medida: 'L/hora'`, `unidad: 'Horas'`,
  `frecuenciaInicial: 'dia'`, `sugerido: 8`, `modoInicial: '3000'`, grupos
  de potencia en `modos`:

  | Clave del modo | `nombre` | `flujo` |
  | --- | --- | --- |
  | `3000` | 3 000 m³/h | 12 |
  | `4000` | 4 000 m³/h | 16 |
  | `5000` | 5 000 m³/h | 20 |
  | `6000` | 6 000 m³/h | 24 |

  El `nombre` es lo que ya muestra el `title` del clon entre paréntesis, así que
  el plano lee “Aire lavado central (4 000 m³/h): 160 L/día” sin tocar la interfaz.
- `dominio.js`: `potenciaAire(espacios)` pura, con la tabla de escalones y
  `clamp` a 3 000–6 000; devuelve `{ clave, m3h, caudal }`. Tests de los cuatro
  escalones y de los bordes (0, 5, 6, 9, 10).
- `baseUso()`: rama propia, como `aire`, devolviendo `clave: null` y
  `PROMEDIOS[perfil].aireCentral` (horas). Sin reparto: es carga puntual.
- `PROMEDIOS`: `aireCentral: 8` en medio, `10` en alto. En `bajo` no se declara
  (la Compacta no lleva aire).
- `contextoPerfil()` en `app.js` gana `espacios: espaciosAcondicionados()`, que
  cuenta `recamara | sala | comedor | estudio`. `recalcularUsosPorNivel()` fija
  `d.modo = potenciaAire(ctx.espacios).clave` para `aireCentral`; el resto de los
  aparatos no se toca.
- `GRUPOS_PALETA`: entra en “Casa y exterior”, junto a `aire`.
- Ficha informativa: explica que enfría por evaporación, que el agua es el costo y
  que su potencia depende de cuántos espacios atiende, sin inventar datos de
  calidad del aire.

## 6. M6 — Aparatos huérfanos y recomendación

- `tina` en el Baño principal de la Amplia (2 usos/semana, 150 L/uso).
- `filtro` en la Cocina de la Amplia (ósmosis: 3 L rechazados por litro
  filtrado). Su descripción actual no afirma contaminación y así se queda.
- Con esto el catálogo deja de tener aparatos inalcanzables: `tina`, `filtro` y
  `aire` aparecen al menos en una vivienda.
- Arreglo de F4: `generarRecomendacion()` deja de proponer cambiar de modo y
  pasa a proponer bajar el uso, revisar fugas o cambiar de vivienda cuando el
  consumo no cierra con el tinaco. Se toca también el texto del PDF.

## 7. Riesgos

- **Alto del plano en móvil**: la Amplia pasa de 6 a 12 habitaciones; a 390 px
  son 2 columnas y muchas filas. Hay que medir el alto del plano y el hueco bajo
  el plano, no solo el `scrollWidth`.
- **Tinaco al 110 %**: en `normal` la red entrega 432 L/día y la Amplia demanda
  1213, así que el ahorro del 20 % se activaría casi todos los días. Por eso la
  propuesta sube su tinaco a 1500 L (81 %); si se deja en 1100 L hay que ver una
  corrida completa antes de darlo por bueno, porque la casa viviría en ahorro
  permanente.
- **El modo dejó de ser libre**: `recalcularUsosPorNivel()` escribe `d.modo` en
  `aireCentral`. Cualquier otro aparato conserva su modo guardado; no tocar el
  resto al escribir el del aire.
- **Invariante de sensores**: las habitaciones sin aparatos no deben romper la
  suma. Se verifica con la tolerancia de 0,001 L/min.
- **Catálogo y grupos**: si `aireCentral` no entra en `GRUPOS_PALETA`, la paleta
  no lo pinta y parece que no existe.
- **Calibración documentada**: `AGENTS.md` cita 92/112/187 L/hab/día. Con M4 esas
  cifras no se mueven, pero M5 y M6 las llevan a 92/136/243, así que hay que
  recalcular y reescribir esa frase (y la capacidad de la Amplia si se sube).

## 8. Verificación

- `npm test`, `npm run lint`, `npm run format:check` (incluye
  `potenciaAire` en los tests del núcleo).
- Cada vivienda creada desde el onboarding: número de habitaciones, tipos con su
  icono correcto y aparatos por sala.
- Compacta sin aire central; Estándar y Amplia con una sola unidad en la Sala.
- El conteo del plano coincide con la casa: “8 habitaciones · 4 con aire” en la
  Estándar, “12 habitaciones · 6 con aire” en la Amplia, y sin la segunda cifra en
  la Compacta.
- Potencia y agua del aire: Estándar 3 000 m³/h → 12 L/h → 96 L/día; Amplia
  4 000 m³/h → 16 L/h → 160 L/día. Se ve en el `title` del clon, no solo en el
  estado.
- Totales por vivienda medidos con `litrosTotales()`: 183 / 543 / 1213.
- Invariante de sensores en las tres viviendas, con el tinaco lleno y con el
  tinaco seco.
- Sin desbordamiento horizontal ni hueco raro en 390, 500, 768, 1244 y 1440 px.
- La recomendación ya no menciona modos y su texto coincide con lo que se puede
  hacer en la interfaz.
- El catálogo muestra `aireCentral` en “Casa y exterior” y abre su ficha.
