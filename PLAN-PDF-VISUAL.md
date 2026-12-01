# Plan — reporte PDF visual, una sola página

## Lo que pidió el profesor

El PDF está **lleno de texto** y no se lee. Quiere **gráficas y cosas visuales**. Decisión
tomada: **una sola página, siempre**, mientras menos texto mejor, sin perder lo intuitivo.

**Estado: implementado y verificado (30 nov 2026).** Una página vectorial en las tres
viviendas, con y sin fugas; 184–216 palabras de texto corrido.

## Diagnóstico: por qué el PDF actual es un muro de texto

`exportarPDF()` (`app.js:964`–`1110`) tiene **una sola primitiva de dibujo**: `linea()`
(`app.js:979`), que es `splitTextToSize(txt, 175)` + `doc.text()` + avanzar `y`. Todo el
reporte son oraciones y viñetas:

- “Resumen general” son tres renglones con barras verticales separando datos.
- “Consumo por habitación” son viñetas `- Baño (Planta Baja): 123 L/día (34 %)`.
- “Fugas” es otra lista de viñetas, la recomendación un párrafo de 30–40 palabras y la
  advertencia ambiental 4–5 líneas corridas.
- **Cero gráficas**, aunque la pantalla ya tiene dona con Chart.js (`actualizarGrafico`,
  `app.js:908`) y barras por tipo (`renderTopTipos`, `app.js:736`). El PDF no reutiliza
  nada de eso.
- Los números **no tienen jerarquía**: `Consumo diario: 448 L | Consumo mensual estimado:
  13,440 L (13.44 m³)` pesa lo mismo que la fecha de generación.
- La única imagen posible hoy sería `grafico.toBase64Image()`: raster de un canvas
  **oscuro** pegado en papel blanco, a ~250 dpi. No sirve.

Conclusión: no hay que “pulir” el PDF actual. Hay que **reescribir la composición** con
un kit de dibujo que hoy no existe.

## Decisiones de diseño

### 1. Todo vectorial, nada de capturas

jsPDF 2.5.1 (ya cargado desde CDN) dibuja `rect`, `roundedRect`, `circle`, `line` y
`lines`. Un donut se construye con **polígonos de 2°** entre radio interior y exterior:
nítido a cualquier zoom, sin fondo del tema oscuro, sin peso en el archivo.
**No se agrega ninguna librería** (nada de html2canvas ni Chart.js headless): el reporte
tiene que seguir generándose desde `file://` con lo que ya hay en el CDN.

### 2. Papel blanco, acentos de color

El PDF no es la app. Fondo blanco, texto `#111`, rótulos `#6B7280`; la paleta de
`COLORES` (`app.js:897`) se usa **solo en las series**. El verde de la dona es `#34D399`
y sobre blanco tiene contraste 1.6:1: identifica la serie, nunca carga texto. Toda cifra
y todo rótulo van en tinta oscura. Ámbar y rojo se reservan para un problema real (fugas,
tinaco bajo), igual que en la app.

### 3. Una página, siempre — y entra porque el layout es invariante

La paginación actual es implícita (`if (y > 275) addPage()`): el largo depende de cuánto
texto haya. Aquí se fija la composición y **el alto de cada bloque es constante**, así que
el reporte no puede crecer: la vivienda Amplia y la Compacta ocupan exactamente la misma
página.

A4 usable: 297 − 2 × 15 = **267 mm**.

| Bloque | Alto | Contenido |
|---|---:|---|
| Encabezado + chips | 22 | título + vivienda · personas · tinaco · fecha |
| Cuatro KPI | 24 | L/día · L/hab/día · m³/mes · días de reserva |
| Dona + leyenda | 54 | reparto por tipo (héroe de la página) |
| Barras por habitación | 42 | 5 renglones + “Otras” |
| Perfil de 24 h | 22 | a qué hora se gasta |
| Franjas de fuga y ambiental | 30 | 2 franjas de 1–2 renglones |
| Caja de recomendación | 20 | una sola frase |
| Pie | 5 | “Valores estimados…” |

Contenido: 219 mm. Con 7 separaciones de 5 mm: **254 mm**. Sobran 13 mm de aire, a
propósito: la página respira en vez de llenarse.

### 4. Misma fuente de verdad

Los gráficos se alimentan de `litrosTotales()` (`app.js:479`), `resumenPorSala()`
(`497`), `resumenFugas()` (`485`), `resumenPorTipo()` (`728`) y `PESOS_HORA`
(`app.js:1604`). **No se inventa ningún cálculo de consumo.** El PDF no puede decir un
número distinto al de la pantalla; por eso comparte funciones y no un formato. La reserva
en días es `Estado.capacidad / L`, el inverso de `tinacosDe()` (`app.js:557`).

## Reglas de lectura (esto es lo que la vuelve intuitiva)

1. **Una sola gráfica manda.** La dona ocupa el centro visual; todo lo demás es de apoyo
   y se dibuja más pequeño. Sin eso, cinco gráficas del mismo peso no se leen.
2. **Cada gráfica se explica sola.** Valor y porcentaje siempre visibles junto a la barra
   o al renglón de leyenda. Nunca hay que cruzar colores entre gráficas: cada una tiene su
   propia etiqueta.
3. **Cada gráfica lleva un subtítulo de una línea** con la conclusión, no el nombre del
   eje: “A qué hora gastas más”, “¿En qué se va el agua?”. Máximo 8 palabras.
4. **El color significa lo mismo en toda la página.** Verde/cyan = consumo humano,
   rojo = pérdida por fuga, gris = total de referencia. Un color no cambia de significado
   entre bloques.
5. **Ningún bloque es una lista de texto.** Si un dato se puede comparar, va en barra.

## Composición de la página

```
┌──────────────────────────────────────────────────────────────┐
│ SmartGota · Reporte de consumo                               │
│ [Estándar] [4 personas] [750 L] [30 nov 2026]                │  ← chips, no frases
├───────────────┬───────────────┬───────────────┬──────────────┤
│    448 L      │    112.0      │   13.4 m³     │   1.7 días   │
│   AL DÍA      │  L/HAB/DÍA    │   AL MES      │ DE RESERVA   │
├───────────────────────────────┬──────────────────────────────┤
│  ¿En qué se va el agua?       │ ● Ducha     130 L   29 %     │
│         ╭─────────╮           │ ● Inodoro    89 L   20 %     │
│        │   DONA    │          │ ● Lavadora   60 L   13 %     │
│        │  (héroe)   │         │ ● Lavabo     44 L   10 %     │
│         ╰─────────╯           │ ● Riego      38 L    8 %     │
│                               │ ● Fuga       20 L    4 %  ██ │
├───────────────────────────────┴──────────────────────────────┤
│  Por habitación                                              │
│  Baño principal  ████████████████████░░░░  160 L  · 36 %  PB  │
│  Cocina          ██████████░░░░░░░░░░░░░░   82 L  · 18 %  PB  │
│  Baño 2          ████████░░░░░░░░░░░░░░░░   64 L  · 14 %  PA  │
├──────────────────────────────────────────────────────────────┤
│  A qué hora gastas más                                       │
│  ▁▁▁▁▁▂▇▇▇▂▂▂▂▆▆▂▂▂▂▅▅▅▁▁    06–08 · 13–14 · 19–21          │
├──────────────────────────────────────────────────────────────┤
│ █ 20 L/día se pierden en 1 fuga · Inodoro (Baño 2)           │  ← franja roja
│ ⚠ El agua subterránea de la Comarca Lagunera tiene arsénico  │  ← franja ámbar
│   natural (HACRE); las fugas presionan la extracción.        │
├──────────────────────────────────────────────────────────────┤
│ ┃ La Ducha es tu mayor consumo: reducirla un 20 % ahorra     │
│ ┃ 2,340 L/mes, medio tinaco.                                 │
├──────────────────────────────────────────────────────────────┤
│ Valores estimados con el simulador educativo SmartGota.      │
└──────────────────────────────────────────────────────────────┘
```

| Bloque | Qué reemplaza | Dato de origen |
|---|---|---|
| Encabezado + chips | “Habitantes: … \| Almacenamiento: … \| Consumo per cápita: …” | `Estado.perfil/habitantes/capacidad` |
| Cuatro KPI | “Consumo diario: … \| Consumo mensual estimado: …” | `litrosTotales()`, `Estado.capacidad` |
| Dona + leyenda | “Consumo por tipo” inexistente en el PDF | `resumenPorTipo()` + `COLORES` |
| Barras por habitación | lista `- Nombre (Piso): N L/día (N %)` | `resumenPorSala().porSala` |
| Perfil de 24 h | nada (no existía) | `PESOS_HORA[h]` × consumo |
| Franja de fuga | sección “Fugas y recomendaciones” + lista de viñetas | `resumenFugas()`, `fugasSimPorSala()`, `TASAS_FUGA` |
| Franja ambiental | párrafo de 4–5 líneas | texto actual, recortado |
| Caja de recomendación | párrafo de `generarRecomendacion()` | misma función, texto acortado |

### Qué se pierde, exactamente

Nada de contenido obligatorio, pero dos cosas se comprimen y conviene decirlo:

- El **detalle por aparato** de cada fuga pasa de una lista de viñetas a una sola línea
  con el aparato de mayor caudal. Si hay dos fugas, la línea dice “2 fugas · 260 L/día” y
  nombra la peor. El desglose completo ya existe en el simulador.
- La **advertencia ambiental** pasa de 4–5 líneas a 2. Se conserva HACRE y la relación con
  la extracción, que es lo que evalúa el curso.

Lo que se va del todo: el desglose por piso (`porPiso`), el encabezado “Escenario de fugas
sorpresa”, el renglón de fecha suelto y el pie de página numerado.

## Milestones

### M1 — Geometría pura en `dominio.js` (+ tests)

Dos funciones nuevas, sin jsPDF ni DOM, exportadas en `SmartGotaDominio`:

- `angulosDona(valores)` → `[{ valor, fraccion, desde, hasta }]` en grados, 0 = arriba y
  sentido horario. El último tramo con valor se cierra en 360 exacto, así ninguna suma de
  flotantes deja hueco ni rebanada fantasma.
- `arcoPuntos(cx, cy, rInterior, rExterior, desde, hasta, pasos)` → puntos del trapecio
  anular de una rebanada de dona, listos para cerrar.

El plan original traía `repartirBarra()` (anchos proporcionales con reparto entero), pero al
pasar a una sola página desapareció la barra apilada “humano vs fugas”, que era su único
consumidor. Se sustituyó por `angulosDona()`, que es lo que la dona necesita y donde vive la
invariante “cierra 360° sin hueco”.

Tests en `dominio.test.js`: la dona cierra 360° sin hueco ni traslape, respeta la proporción,
no dibuja con valores en cero o negativos, no deja rebanadas fantasma; `arcoPuntos` empieza
arriba, avanza horario, cierra el anillo completo sobre el radio correcto y descarta entradas
sin área.

### M2 — Kit de dibujo en `app.js`

Constantes y helpers locales al bloque de exportación, en español:

- `PDF_PAGINA = { ancho: 210, alto: 297, margen: 15 }`, `PDF_UTIL = 180` y la paleta
  `PDF_TINTA / PDF_GRIS / PDF_PELO / PDF_FONDO / PDF_AGUA / PDF_VERDE / PDF_VERDE_CLARO /
  PDF_ROJO / PDF_ROJO_CLARO / PDF_AMBAR / PDF_AMBAR_CLARO`.
- `pdfFuente`, `pdfTexto`, `pdfAnchoTexto`, `pdfRecortar` (trunca con “…” midiendo con
  `getTextWidth`), `pdfTituloBloque` (título + conclusión de una línea).
- `pdfChips`, `pdfKpi`, `pdfDona` (usa `arcoPuntos` + `doc.lines(..., 'FD', true)`),
  `pdfLeyenda`, `pdfBarrasSala`, `pdfPerfilHoras`, `pdfFranja`, `pdfCajaRecomendacion`,
  `pdfPie`.

`linea()` desaparece: no queda ninguna primitiva de párrafo corrido.

### M3 — Reescribir `exportarPDF()`

Sustituye el cuerpo completo. Orden fijo de los ocho bloques, alto constante, **sin
`addPage()`**. Los casos degenerados (sin consumo, sin fugas) no cambian el alto de la página:
se sustituye el contenido del bloque, no su espacio. `datosReporte()` hace una sola pasada por
el modelo (`litrosTotales`, `resumenPorTipo`, `resumenPorSala`, `resumenFugas`, `TASAS_FUGA`,
`PESOS_HORA`) y los bloques no vuelven a recorrer dispositivos.

### M4 — Verificación y documentación

`AGENTS.md` (sección de exportaciones: composición, kit de dibujo, regla de una página y qué
no se agrega como librería), `?v=71` en `index.html`.

## Verificación

1. `pdfinfo reporte-smartgota.pdf | grep Pages` → **1** en las tres viviendas (Compacta,
   Estándar, Amplia), con y sin fugas. Es la prueba de que el layout es invariante.
2. `pdftotext reporte-smartgota.pdf - | wc -w` → medido **184 / 195 / 216** palabras
   (Compacta / Estándar / Amplia con fugas). El objetivo era ≤ 180; la Amplia no baja porque
   tiene seis habitaciones y siete tipos, y el tope duro de 220 se respeta en las tres.
   Sirve igual como métrica de “menos texto”: el reporte anterior pasaba de 400.
3. `pdftotext` conserva las cuatro cifras KPI, los renglones de habitación, la
   recomendación, la línea de fugas y la advertencia. Si un dato desaparece, se perdió
   información.
4. Nada cruza los márgenes de 15 mm con la vivienda Amplia (5 personas, 6 habitaciones en el
   plano) ni con la Compacta: “Otras habitaciones” absorbe las habitaciones 6+.
5. La dona del PDF lista los mismos tipos **en el mismo orden** que `#diag-top-salas` en
   pantalla (ambas cuelgan de `resumenPorTipo()` ordenado).
6. Con `L === 0` no se dibuja dona ni barras; el bloque dice “Sin consumo registrado” y la
   página sigue siendo de una hoja.
7. Con una fuga la franja dice “1 fuga pierde N L al día · la peor, <aparato> en <habitación>
   (N L al mes)” y va en rojo; sin fugas va en verde con “Ninguna fuga activa”. Con el
   interruptor apagado, la fuga sorpresa no cuenta: la casa no gasta ese caudal.
8. `npm test`, `npm run lint` y `npm run format:check` limpios.

Evidencia: los PDF se generaron con Chrome headless (`--dump-dom` sobre un arnés temporal que
anula `doc.save`, captura `output('datauristring')` y lo devuelve en base64), y se revisaron
renderizados a 100 dpi con `pdftoppm`.

## Riesgos

- **Contraste de la paleta sobre blanco.** `#34D399`, `#FBBF24` y `#2DD4BF` son claros.
  Regla ya establecida: el color identifica la serie, nunca carga cifras.
- **Rebanadas diminutas.** Con 8 tipos puede haber un 1 %. La leyenda muestra el porcentaje
  redondeado y la rebanada conserva su ángulo real: no se infla para que se vea.
- **Nombres largos.** “Lavandería de la planta alta” no cabe en 40 mm; se trunca con “…” y
  el piso (PB/PA) queda en gris al final del renglón como contexto.
- **Crowding.** Ocho bloques en una hoja es el límite. Si la prueba con la Amplia se ve
  apretada, la salida es recortar el perfil de 24 h, no achicar las barras: el aire es lo
  que hace que se lea.

## Fuera de alcance

- Rediseñar la pantalla del diagnóstico: se sigue igual, y el PDF toma sus datos.
- Capturar el plano como imagen: no hay raster del plano y no hace falta.
- Serie temporal del tanque: `Sim` solo guarda el nivel actual; no hay historial.
- El recibo mensual sigue eliminado (ver `AGENTS.md`): no se reintroduce como gráfica.
