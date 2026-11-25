# SmartGota — Documentación del proyecto

> **Nombre:** SmartGota (carpeta `TI2`)
> **Tipo:** aplicación web estática / simulador educativo
> **Enfoque de producto:** “El Detective del Agua”
> **Idioma del producto:** español (código, comentarios y textos de interfaz)
> **Estado:** funcional, sin backend, sin build, sin dependencias en tiempo de ejecución

Este documento concentra todo lo necesario para entender, evaluar o citar el proyecto sin abrir el código: qué es, qué problema aborda, con qué tecnologías está hecho, qué cálculos implementa, cómo funciona la simulación y cuáles son sus límites.

---

## 1. Qué es el proyecto

SmartGota es un **simulador educativo del consumo de agua de una vivienda**. Modela una casa (pisos, habitaciones y aparatos) y calcula cuántos litros consume cada aparato al día; luego permite simular un día completo de operación: cómo se vacía y se llena el tinaco, qué pasa cuando el suministro se corta y cómo se detecta una fuga.

El flujo de uso propuesto es:

1. **Elegir una vivienda** (Compacta, Estándar o Amplia) en un onboarding de tres tarjetas.
2. **Ver “Mi casa”**: consumo diario total, plano con el gasto de cada aparato, diagnóstico por tipo de aparato.
3. **Simular el día**: suministro, bomba, tinaco, sensores por habitación y fugas sorpresa.
4. **Finalizar y revisar**: resumen de la sesión, reporte PDF o gráfico PNG.

El objetivo pedagógico es que la persona **entienda el origen del gasto** (qué aparato lo produce), **el efecto del suministro** (red con presión baja, tandeo, corte) y **el costo de una fuga** (litros perdidos sin que nadie use el agua).

---

## 2. Alcance y supuestos

- Es un **modelo educativo**, no una medición real: no sustituye un medidor ni una auditoría hídrica.
- El **plano es inmutable**: la composición de la casa la define una plantilla según el tamaño de vivienda. No se agregan, borran, mueven ni redimensionan habitaciones ni aparatos desde la interfaz. Esto es una decisión de diseño, no una limitación pendiente.
- El **tinaco está simplificado**: un solo depósito, una sola bomba, sin cisterna ni segunda bomba.
- Los **tiempos de “se llena / se vacía”** son del día simulado, no del reloj real (por eso existe el multiplicador de velocidad).
- No se modela **calidad del agua** (química, sedimentos, contaminantes): el simulador mide volumen, no potabilidad.
- El gráfico (Chart.js) y la exportación a PDF (jsPDF) se cargan por CDN: **requieren internet**. Todo lo demás funciona sin conexión y desde `file://`.

---

## 3. Tecnologías utilizadas

| Capa | Tecnología | Nota |
|---|---|---|
| Interfaz | HTML5 + CSS3 | Sin framework (no React, Vue, Angular ni Tailwind) |
| Lógica | JavaScript ES2022 “vanilla” | Dos scripts clásicos: `dominio.js` y `app.js` |
| Estilos | CSS moderno | Custom properties, Grid, Flexbox, `clamp()`, `media queries`, `prefers-reduced-motion` |
| Gráfico | Chart.js 4.4.4 (CDN) | Dona de consumo por tipo de aparato |
| Exportación | jsPDF 2.5.1 (CDN) | Reporte en PDF; el PNG sale de un `<canvas>` |
| Persistencia | `localStorage` | Clave `smartgota:estado:v3` |
| Iconografía | Sprite SVG en línea | `<symbol>` + `<use>`; sin emojis ni imágenes raster |
| Pruebas | `node --test` (módulo nativo) | 31 pruebas del núcleo de cálculo, sin dependencias |
| Calidad | ESLint 8 + Prettier 3 | Solo desarrollo (`devDependencies`) |
| Servidor / backend | **Ninguno** | No hay API, base de datos ni despliegue automatizado |

**No hay:** monorepo, bundler, transpilador, sistema de tipos (TypeScript), framework de pruebas externo, CI, contenedores ni variables de entorno.

### Por qué no hay módulos ES

`dominio.js` se declara como **script clásico** (`var SmartGotaDominio = (function(){…})()`) y se carga antes de `app.js`. Si se convirtiera a `import`/`export`, los módulos ES quedarían bloqueados por CORS con origen `null` y la app dejaría de funcionar al abrir `index.html` con doble clic (`file://`). Es una restricción deliberada del alcance “sin servidor”.

---

## 4. Arquitectura

Separación en dos capas con una frontera explícita:

```
index.html ──┬── dominio.js   Núcleo puro: datos y matemáticas. No toca el DOM ni lee estado global.
             └── app.js       Estado reactivo, plantillas, render, simulación, persistencia, exportación.
```

### `dominio.js` — núcleo puro y testeable (≈470 líneas)

Exporta un único objeto `SmartGotaDominio` con:

- **Tablas de datos:** `CATALOGO` (aparatos, caudales y modos), `TASAS_FUGA`, `PROMEDIOS` (por tamaño de vivienda), `TIPOS_SALA`, `ROLES_SALA`, `PESO_ROL`, `ALIAS_PERFIL`.
- **Funciones puras:** `normalizarPerfil`, `evaluarAhorro`, `tipoSala`, `esTipoSala`, `limitar`, `flujoDe`, `litrosConFlujo`, `repartirCuota`, `baseUso`, `normalizarCasoFuga`, `generarCasoFuga`.

Regla de la capa: **el perfil y los habitantes llegan por parámetro** (`ctx = { perfil, habitantes }`), nunca leyendo estado global. Gracias a eso se puede ejecutar con `node --test`.

### `app.js` — aplicación (≈3 240 líneas)

- `Estado`: objeto reactivo implementado con **`Proxy`**. Cualquier cambio repinta las vistas dependientes y guarda en un `queueMicrotask` (un solo repintado y un solo guardado por evento).
- `Sim`: estado de la simulación **fuera** del Proxy para no repintar a 60 fps (nivel del tinaco, tiempo, fugas, bitácora, histéresis de ahorro).
- Plantillas de vivienda, constructor del plano, diagnóstico, simulación, sensores, exportaciones, accesibilidad.

### Flujo de datos del cálculo

```
CATALOGO[tipo].flujo × modo (eficiencia)
            ↓
PROMEDIOS[tamaño]  →  baseUso(tipo, habitación, ctx)  →  { clave, uso, peso }
            ↓
repartirCuota(total, pesos)  →  uso_personalizado de cada aparato
            ↓
litrosConFlujo(dispositivo, flujo)  →  litrosDe(dispositivo)  [L/día]
            ↓
litrosTotales() / resumenPorSala() / resumenPorTipo()  →  interfaz, gráfico, PDF
```

---

## 5. Estructura de archivos

```
TI2/
├── index.html        Estructura, dos vistas, modales, sprite SVG y controles
├── styles.css        Tema visual completo (19 secciones numeradas) y responsive
├── dominio.js        Núcleo de cálculo puro (cargado antes de app.js)
├── dominio.test.js   31 pruebas del núcleo (node --test)
├── app.js            Estado, plantillas, plano, diagnóstico, simulación
├── package.json      Solo ESLint/Prettier y el runner de pruebas (desarrollo)
├── AGENTS.md         Guía técnica interna para agentes/colaboradores
├── README.md         Guía de uso (parcialmente desactualizada, ver §13)
└── DOCUMENTACION.md  Este documento
```

Los assets se referencian con un parámetro de versión (`?v=63`) para invalidar caché del navegador.

---

## 6. Modelo de datos

### Tamaños de vivienda

| Clave interna | Etiqueta visible | Habitantes fijos | Tinaco |
|---|---|---|---|
| `bajo` | Compacta | 2 | 450 L |
| `medio` | Estándar | 4 | 750 L |
| `alto` | Amplia | 5 | 1 100 L |

Personas y capacidad son **fijas por tipo de vivienda**: no hay campos editables. Las claves antiguas (`basica`, `familiar`, `amplia`) se normalizan a las nuevas mediante `ALIAS_PERFIL`.

### Habitaciones

Cada habitación guarda `{ id, nombre, tipo, rol, piso, cx, cy, cs, rs }`.

- **Tipos** (`TIPOS_SALA`): `recamara`, `bano`, `cocina`, `sala`, `comedor`, `lavanderia`, `patio`, `estudio`.
- **Roles:** `principal` (peso 3), `medio` (peso 2), `secundario` (peso 1).
- El **nombre es solo una etiqueta**: el cálculo depende del tipo y del rol, nunca del texto. (En estados antiguos sin `tipo`/`rol` se aplica una heurística de migración una sola vez, `inferirTipoSala()`, con expresiones regulares sobre el nombre.)

### Persistencia (`localStorage`, clave `smartgota:estado:v3`)

Guarda `version`, `onboardingCompletado`, `perfil`, `habitantes`, `capacidad`, `pisoActivo`, contadores de IDs, `pisos`, `habitaciones`, `dispositivos` y el estado de la simulación (`simNivel`, `simTiempo`, `simCorriendo`, `simVelocidad`, `simCortesActivo`, `simEntradaActivo`, `simSemillaCortes`, `simConsumoAcumulado`, `simCasoFuga`, `simFugasActivas`, `simFugaAncla`, `simFugasActivo`, `simAguaPerdida`).

No hay migración desde `v1`/`v2`: solo se lee `v3`; si no existe, se abre el onboarding. Si `localStorage` falla (modo privado, cupo lleno, bloqueado) la app sigue funcionando en memoria y muestra un aviso discreto. Los datos **no salen del navegador**.

---

## 7. Catálogo de aparatos y caudales

Caudal base por aparato (modo estándar) y modos de eficiencia disponibles:

| Aparato | Unidad | Caudal base | Modos (caudal) | Uso por persona |
|---|---|---|---|---|
| Ducha | L/min | 15 | Estándar 15 · Ecológica 7 · Antigua 20 | Sí |
| Inodoro | L/descarga | 6 | Antiguo 12 · Estándar 6 · Ecológico/dual 4.5 | Sí |
| Lavabo | L/min | 6 | Estándar 6 · Aireador 3.5 | Sí |
| Tina de baño | L/uso | 150 | Llena 150 · Medio llenado 100 | No (hogar) |
| Lavadora | L/carga | 50 | Antigua 80 · Estándar 50 · Eficiente 35 | No (hogar) |
| Lavavajillas | L/carga | 15 | Estándar 15 · Eco 10 | No (hogar) |
| Grifo / manguera | L/min | 20 | Manguera abierta 20 · Pistola 10 | No (hogar) |
| Aire lavado | L/hora | 10 | Estándar 10 · Compacto 6 | No (hogar) |
| Filtro de agua potable | L/L filtrado | 3 | Ósmosis con rechazo 3 · Ultrafiltración 1 | Sí |
| Fuga | L/día | 100 | — (carga fija) | No |

Caudales de fuga continua usados por el caso sorpresa (`TASAS_FUGA`): inodoro 200, ducha 120, grifo 90, tina 80, lavadora 60, lavavajillas 60, lavabo 50 (L/día).

---

## 8. Los cálculos

### 8.1 Litros por aparato

```
litrosDe(d) = litrosConFlujo(d, flujoDe(d))

flujoDe(d)      = CATALOGO[d.tipo].modos[d.modo].flujo   (o el caudal base)
litrosConFlujo  = fijo ? CATALOGO[tipo].flujo            (las fugas son caudal, no demanda)
                       : redondear1(flujo × uso_personalizado / (frecuencia === 'semana' ? 7 : 1))
```

- El resultado está en **litros por día**; el uso semanal se prorratea entre 7 días.
- Los aparatos `fijo` (fugas) ignoran uso y frecuencia: son un caudal continuo.

### 8.2 Promedios por tamaño de vivienda (`PROMEDIOS`)

Los usos no se piden por aparato: los fija una tabla educativa según el tamaño de la vivienda.

| Clave | Compacta (`bajo`) | Estándar (`medio`) | Amplia (`alto`) |
|---|---|---|---|
| ducha (min) | 3.5 | 4 | 7 |
| inodoro (descargas) | 4 | 5 | 5 |
| lavabo baño (min) | 1.5 | 2 | 3 |
| lavabo cocina (min) | 2 | 3 | 5 |
| tina (usos) | 1 | 1 | 2 |
| lavadora (cargas/sem) | 3 | 3 | 5 |
| lavavajillas (cargas/sem) | 2 | 3 | 5 |
| grifo (min/sem) | 15 | 20 | 30 |
| aire (h) | 10 | 10 | 10 |
| aire secundario (h) | 6 | 6 | 6 |
| filtro (L filtrados) | 5 | 5 | 5 |

### 8.3 Cuota única por uso y reparto por rol

Regla central del modelo: **hay una sola cuota por uso para toda la casa**, que se reparte entre los aparatos de ese uso. Añadir un segundo inodoro **no duplica** la demanda: la redistribuye.

`baseUso(tipo, habitación, ctx)` devuelve `{ clave, uso, peso }`:

1. **Clave de uso:** `lavabo` en una cocina usa la clave `lavaboCocina` (uso del hogar); el resto usa la clave del tipo.
2. **Multiplicadores:**
   - Aparatos `porHabitante` (ducha, inodoro, lavabo, filtro) → `uso × habitantes`.
   - Lavadora y lavavajillas → `uso × habitantes / 4` (se prorratean entre cuatro personas).
3. **Peso:** solo los aparatos de uso de baño (`ducha`, `inodoro`, `lavabo`) dentro de una habitación de tipo `bano` reciben el peso del rol (`principal` 3, `medio` 2, `secundario` 1); el resto pesa 1. Así, un baño principal y uno secundario se reparten la ducha 3:1.
4. **Excepciones que no se reparten** (`clave: null`):
   - **Fuga:** caudal fijo.
   - **Aire lavado:** carga puntual; cada aparato conserva sus horas (10 h en espacio principal, 6 h en secundario) y dos aires suman, no se reparten. `baseUso` devuelve `uso = tabla.aire` o `tabla.aireSecundario` según el rol y `fijo: true` en el catálogo evita el reparto.

`recalcularUsosPorNivel()` recorre todos los dispositivos, agrupa por `clave` y llama a `repartirCuota(total, pesos)`.

### 8.4 Reparto entero (`repartirCuota`)

Algoritmo de reparto con resto a la mayor fracción (método Hare con redondeo por residuo):

```
cuota_i = total × peso_i / Σpesos
base_i  = ⌊cuota_i⌋
sobra   = total − Σbase_i
→ se reparte +1 en orden descendente de la fracción decimal (cuota_i − base_i)
```

Propiedades garantizadas y verificadas por pruebas: el reparto es **entero**, **no pierde ni inventa unidades** (`Σ base_i = total`) y es determinista.

### 8.5 Consumo de la casa

```
litrosTotales()    = Σ litrosDe(d)                         [L/día]  (redondeado)
consumo mensual    = litrosTotales() × CONFIG.diasMes      (30 días)
porcentaje tinaco  = litrosTotales() / capacidad × 100
```

`resumenPorSala()` devuelve, por habitación: total, parte de carga fija (fugas), parte humana y marca de presencia de fuga. `resumenPorTipo()` agrega por tipo de aparato y alimenta tanto la lista ordenada del diagnóstico como la dona (mismo orden, mismo color).

**Calibración de referencia** del modelo (litros por habitante y día, con tinaco lleno y sin fugas):

| Vivienda | Estándar | Eficiente |
|---|---|---|
| Compacta | ≈ 92 L/hab/día | ≈ 52 |
| Estándar | ≈ 112 L/hab/día | ≈ 64 |
| Amplia | ≈ 187 L/hab/día | ≈ 102 |

Si se modifican los promedios, estas cuatro cifras deben recalcularse: son la referencia de calibración del proyecto.

---

## 9. Simulación del día

### 9.1 Modelo temporal

- Un día simulado = **86 400 s**. El tiempo avanza con `requestAnimationFrame`; cada paso se limita a 0,1 s reales y se multiplica por la velocidad elegida (**1× a 21 600×**).
- El avance se parte en **fronteras horarias**: la simulación integra tramo por tramo para que los cambios de hora (pico, tandeo, aparición de fuga) ocurran en el instante correcto, incluso a 21 600×.
- El consumo humano no es uniforme: se distribuye con una curva horaria `PESOS_HORA[0..23]` que suma exactamente **24.00**:

```
[0.08, 0.08, 0.08, 0.08, 0.08, 0.6, 2.6, 2.6, 2.6, 0.7, 0.7, 0.7,
 0.7, 2.1, 2.1, 0.65, 0.65, 0.65, 0.65, 1.7, 1.7, 1.7, 0.25, 0.25]
```

### 9.2 Suministro

| Modo | Entrada | Horario |
|---|---|---|
| `normal` | 0.3 L/min | Todo el día |
| `tandeo` | 6 L/min | 06:00–10:00 y 18:00–22:00 |
| `corte` | 0 L/min | Nunca |

La bomba del tinaco toma agua de la red a **15 L/min** y no añade cisterna. Con la red en presión baja el tinaco se vacía con el uso normal; la bomba lo recupera.

### 9.3 Control de bomba

Un solo interruptor (“Bomba automática”, activo por defecto). Encendido, el motor se gobierna por **histéresis**: arranca cuando el nivel baja al **20 %** (`LIMITE_BOMBA`) y se detiene al llenar el tinaco, al agotarse el suministro o al apagarse el interruptor. Apagado, el tinaco solo recibe la presión de la red. No existe modo manual en la interfaz: `Sim.bombaEncendida` es estado interno del motor.

### 9.4 Balance por fotograma (`simFlujos`)

```
ahorro   = evaluarAhorro(nivel, capacidad, ahorroPrevio)      → factor 0.5 o 1
demanda  = (fugasPlano + fugasSorpresa + humanoDía × PESOS_HORA[h] × ahorro) / 86400   [L/s]
red      = entradaRedLps(h)
bomba    = (red > 0 && motor encendido) ? 15/60 : 0
entrada  = max(red, bomba)
escasez  = (nivel ≤ 0 && demanda > entrada) ? entrada / demanda : 1
consumo  = demanda × escasez
neto     = entrada − consumo
nivel   += neto × Δt        (acotado entre 0 y capacidad)
```

**Tope de escasez:** con el tinaco seco no hay colchón; la casa no puede sacar más de lo que entra. Sin este tope el consumo se cortaba de golpe al tocar 0, la red rellenaba un milímetro y el nivel oscilaba en el borde fotograma a fotograma (la bitácora alternaba “se vacía / vuelve a tener agua” y la alerta parpadeaba).

### 9.5 Ahorro con el tinaco bajo

`evaluarAhorro(nivel, capacidad, activoPrevio)`:

- Se **activa** cuando `nivel ≤ 20 %` de la capacidad.
- Se **mantiene** hasta superar el **25 %** (banda de histéresis), para que el nivel no oscile en el umbral ni la bitácora escriba un evento por fotograma.
- Factor resultante: **0.5** sobre el consumo de uso humano. Las **fugas no se ahorran**: una fuga sigue perdiendo su caudal completo, y el agua perdida también se acumula íntegra.
- El factor se aplica igual en `simFlujos()` y en `flujosPorHabitacion()`, de modo que los sensores siguen cuadrando con el consumo real.

### 9.6 Fugas sorpresa

- Un interruptor activa el escenario; el caso se sortea con un **código de cuatro dígitos** (`Estado.simCasoFuga`, guardado en `localStorage`, por defecto `4821`).
- `generarCasoFuga(codigo, elegibles)` es **determinista**:
  - `índice = ⌊código / 10⌋ mod n` → primer aparato afectado.
  - Si el **último dígito es 8 o 9** (≈20 % de los códigos) se añade un segundo aparato → dos fugas.
  - La hora de inicio de cada fuga es `8 + ((⌊código/7⌋ + i·5) mod 11)`: siempre entre **08:00 y 18:00**.
- **Activación diferida:** la fuga no gotea desde el minuto cero. Antes de su hora el caudal es 0 y el sensor se ve normal; al llegar, cambia a “Anómalo” en vivo y la bitácora registra la hora exacta.
- **Revelación incremental:** cada fuga se marca al iniciarse, de forma idempotente. El acordeón de sensores no delata nada antes de empezar (anti-spoiler): si la corrida termina antes de la hora, el resumen dice “La corrida terminó antes de que apareciera una anomalía”.
- Lo perdido se acumula en `Sim.aguaPerdida` y se reporta en el resumen de sesión y en el PDF.

### 9.7 Tinaco vacío

Si el nivel llega a 0 y no hay entrada de agua, la simulación **se pausa** y ofrece dos caminos: encender la bomba (si hay suministro) o “seguir sin agua” (el tiempo avanza con consumo real 0 y sensores en 0 hasta que vuelva el suministro).

### 9.8 Sensores virtuales

Una fila por habitación con el caudal instantáneo en L/min:

```
flujo_sala = ((cargaFija + cargaHumana × PESOS_HORA[h] × ahorro) / 1440) × escasez
```

Incluye las fugas del plano y la fuga sorpresa ya iniciada. Estados: `Normal`, `Pico · <aparato>`, `Anómalo`, `Sin consumo`, `Sin suministro`, `Fuga · sin suministro`. En hora pico la píldora nombra el **aparato de mayor aporte actual** de esa habitación (no siempre el mismo). Horas pico: 06–09, 13–15 y 19–22.

Invariante verificada: la suma de los sensores coincide con `simFlujos().consumo × 60` dentro del redondeo (≤ 0,001 L/min por habitación), también con el tinaco seco.

### 9.9 Bitácora

Registra **transiciones**, no cada fotograma (máximo 30 entradas, la más reciente arriba): llegada/corte de red, arranque/paro de bomba, tinaco vacío/recuperado, inicio/fin de hora pico, activación del ahorro y revelación de fugas. El evento de “vacío” usa histéresis propia: se declara seco en 0 y solo “recuperado” al superar el 20 %.

---

## 10. Interfaz

### 10.1 Onboarding

Selección directa: tres tarjetas (`Compacta`, `Estándar`, `Amplia`) con ilustración SVG en línea (casa que crece con el tamaño, tinaco esmeralda como único acento), y la leyenda de lo que cada vivienda trae: “2 personas · 450 L de tinaco”, etc. Elegir una tarjeta crea la casa al instante. No hay campos de personas ni de metros cúbicos.

### 10.2 Vista “Mi casa”

Se lee en tres bloques, en este orden:

1. **Banda de resumen:** consumo diario (`#m-litros`) con equivalente mensual, un `<dl>` con personas y capacidad del tinaco, la píldora de fugas (con punto rojo cuando hay fuga en el plano o sorpresa revelada) y el botón “Simular el día”.
2. **Plano a ancho completo:** grilla de habitaciones (el color indica consumo), clones de aparatos con su cifra diaria, tabs de piso, catálogo plegado al pie.
3. **Diagnóstico:** mayor consumo, porcentaje del tinaco, consumo mensual y dona de consumo por tipo de aparato con lista del mismo color (sin leyenda aparte). Recomendación plegada para no saturar. Botones “Reporte PDF” y “Gráfico PNG”.

Acción destructiva: **“Cambiar vivienda”** (botón con borde e icono de casa, junto a Personas/Tinaco). Pide confirmación, borra `v3` y recarga con el onboarding abierto.

### 10.3 Vista “Simulador”

Una sola banda con **entrada de agua** (la llave de paso de la casa: cerrada, la red no llena el tinaco y el vaso se pinta ámbar como en un corte, pero la píldora dice “Llave cerrada”), suministro, bomba y fugas; debajo el tanque con marcas cada 25 % y la línea del 20 %, el HUD (nivel, consumo, entrada) y la barra de sesión (estado, tiempo, Iniciar/Pausar, Reiniciar, Finalizar, velocidad). Al pie: bitácora plegada y acordeón de sensores.

### 10.4 Diseño visual

- Tema oscuro (`#080f0d`) con dos radiales muy tenues, tarjetas con sombra y brillo interior.
- Tipografía del sistema (no hay fuente web): garantiza funcionamiento sin conexión.
- Paleta semántica estricta: **cian = agua y nada más** (solo el agua del tanque); **esmeralda = “está bien” y acciones**; ámbar/rojo = avisos.
- Cifras en peso 800 con `tabular-nums`; formato numérico centralizado en `Intl.NumberFormat('es-MX')`.
- 19 secciones numeradas en `styles.css` para facilitar el mantenimiento.

### 10.5 Accesibilidad

Foco atrapado en modales, `role="tab"` con `tabindex` móvil y navegación por flechas/Home/End, `role="status"` en sensores, anillos `:focus-visible`, soporte de `prefers-reduced-motion`, textos con `aria-label`, y aviso del navegador al cerrar con cambios sin guardar. Los nombres de habitación y aparato se pintan con `textContent` (nunca `innerHTML`) porque son texto libre del usuario.

### 10.6 Responsive

Verificado sin desbordamiento horizontal en 360, 500, 768, 1 244 y 1 440 px. Ajustes por altura en ventanas bajas (1 280 × 720) para que la banda de resumen no empuje el plano fuera de pantalla.

---

## 11. Pruebas y verificación

```
npm install          # ESLint y Prettier (solo desarrollo)
npm test             # 31 pruebas del núcleo con node --test
npm run lint         # ESLint sobre app.js y dominio.js
npm run format:check # Prettier
```

Cobertura de `dominio.test.js` (31 pruebas, todas en verde):

- Reparto 3:1 de la ducha entre baño principal y secundario; dos aparatos iguales a la mitad; un solo aparato se queda la cuota.
- Reparto entero sin pérdida ni invención de unidades; resto a la mayor fracción; pesos en cero y listas vacías.
- Crecimiento por habitantes; peso por rol; lavabo de cocina con clave propia y sin multiplicar por personas; lavabo de baño sí multiplicado.
- Aire como carga puntual según rol; fuga como caudal fijo que nunca se divide; tipo desconocido que no rompe el cálculo.
- Prorrateo de lavadora entre cuatro personas; modo ecológico; frecuencia semanal entre siete; aparatos de caudal fijo que ignoran uso y frecuencia.
- Caso de fuga determinista; último dígito 8/9 → dos fugas; hora entre 08:00 y 18:00; sin elegibles no hay caso; todos los elegibles pueden salir; códigos inválidos al valor por defecto.
- Normalización del perfil antiguo; `evaluarAhorro` (borde del 20 %, banda del 25 %, capacidad inválida).
- Invariantes de datos: todo tipo con tasa de fuga existe en el catálogo; todo modo declarado tiene flujo numérico positivo.

La verificación visual y de comportamiento de la interfaz es manual (ver `README.md` y `AGENTS.md`, sección “Verificación”).

---

## 12. Métricas del proyecto

| Métrica | Valor |
|---|---|
| Archivos de código | 4 (`index.html`, `styles.css`, `dominio.js`, `app.js`) |
| Líneas totales | ≈ 7 400 |
| Dependencias en tiempo de ejecución | 0 |
| Librerías externas (CDN, opcionales) | Chart.js, jsPDF |
| Pruebas automatizadas | 31 |
| Backend / base de datos | Ninguno |
| Paso de build | Ninguno |

---

## 13. Notas y discrepancias conocidas

- `README.md` menciona un menú **“Más”** con “Reiniciar casa”. La versión actual usa botones visibles en el diagnóstico (`#btn-pdf`, `#btn-png`) y un botón **“Cambiar vivienda”** en la banda de resumen; ya no existe el menú desplegable. `AGENTS.md` refleja el estado real.
- El concepto de **“recibo mensual”** se eliminó por completo (interfaz, estado y PDF): con un plano inmutable y valores fijos por vivienda, comparar contra un recibo generaba contradicciones matemáticas. Si aparece en documentación antigua, está obsoleto.
- Los usos que declara la plantilla (`n * 10` minutos de ducha, etc.) son **valores de arranque**: `recalcularUsosPorNivel()` los sobrescribe con los promedios del tamaño de vivienda al crear la casa y al cargar.
- No hay migraciones de `v1`/`v2` ni del antiguo asistente de tres pasos. Al arrancar solo se lee `v3`.

---

## 14. Resumen en una frase

> SmartGota es un simulador educativo de escritorio-navegador, escrito íntegramente en HTML, CSS y JavaScript sin dependencias, que reparte una cuota de consumo por uso entre los aparatos de una vivienda según el rol de cada habitación y simula un día de tinaco, suministro, bomba y fugas sorpresa para enseñar de dónde sale el gasto de agua de una casa.
