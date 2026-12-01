# Plan — “Mi casa” en vivo durante la simulación

## Lo que pidió el usuario

> “mientras se hace la simulacion, en la parte de como va tu casa, las graficas no se van
> actualizando, se quedan estaticas, que se puede hacer? crea un plan”

Es decir: mientras corre la simulación, la vista “Mi casa” debería contar lo que está pasando,
no seguir mostrando el escenario del plano como si nada hubiera empezado.

**Estado: implementado y verificado (30 nov 2026).** M1–M4 cerrados: `npm test` 65/65, ESLint y Prettier limpios, medición en Chrome headless a las 14:00 con la dona, las salas y la banda cuadrando con `Sim.consumoDia`.

## Diagnóstico: por qué no se mueve nada

No es un problema de repintado: **el dashboard no lee el estado de la corrida**. Nunca.

1. `renderDashboard()` (`app.js:796`) arma todas sus cifras con `litrosTotales()` (`app.js:479`),
   que suma `litrosDe(d)` (`app.js:401`) = `litrosConFlujo(d, flujoDe(d))` sobre el plano.
   Eso es el **estimado diario de la vivienda**, una constante: el plano es inmutable.
2. El avance de la simulación vive en `Sim` (`app.js:2209`), un objeto fuera del `Proxy`, para
   no repintar a 60 fps. `simPaso()` (`app.js:2969`) actualiza `Sim.tiempo`, `Sim.nivel`,
   `Sim.consumoAcumulado` y `Sim.aguaPerdida`, y lo único que llama es `simRender()` (la vista
   del simulador).
3. Cuando el usuario vuelve a “Mi casa”, `mostrarVistaAvanzada()` (`app.js:3650`) sí llama a
   `renderDashboard()`… y vuelve a pintar exactamente lo mismo, porque la fuente no cambió.
4. La única cosa que ya es “en vivo” es la fuga sorpresa: `renderDashboard` suma
   `fugasSimPorSala(true)` cuando está revelada (`app.js:807-810`). Es el precedente de que el
   patrón —mezclar corrida y escenario— ya existe y no rompió nada.
5. El usuario que quiere ver movimiento con la vista abierta tampoco lo consigue: `simPaso` no
   repinta el dashboard, así que aunque la simulación siga corriendo detrás, la vista queda
   congelada.

Conclusión: hace falta una **segunda fuente de datos** (lo consumido) y un **ritmo de repintado**.

## Decisión 1 — Dos lecturas, no una mezclada

La vista “Mi casa” pasa a tener dos modos explícitos:

| Modo | Cuándo | Qué dice `#m-litros` |
|---|---|---|
| **Escenario** | `Sim.tiempo === 0` (casa recién creada o recién reiniciada) | Litros al día que pide la vivienda |
| **En vivo** | `Sim.tiempo > 0` (corriendo **o en pausa**) | Litros consumidos hoy, desde las 00:00 simuladas |

La pausa también es “en vivo”: si el usuario pausó a las 14:00, la casa no puede fingir que
nadie gastó nada. `simReiniciar()` vuelve al escenario.

Lo que **no** cambia de significado (y por eso no se toca):

- `#m-pct-tinaco` (“Del tinaco”) y `#m-litros-mes` (“Consumo mensual”) siguen siendo el
  estimado de la vivienda. Son propiedades del plano, no de la corrida.
- La alerta (`renderAlerta`, `app.js:674`) compara la demanda diaria con la capacidad del
  tinaco. Si se le pasara el consumo de la mañana, “el consumo supera lo que el tinaco aguanta”
  se apagaría a media corrida; es un aviso sobre la casa y no debe titilar.
- El PDF y el PNG siguen leyendo `datosReporte()` = escenario. Son el reporte de la vivienda;
  la corrida se cuenta en el simulador y en el resumen de sesión.

## Decisión 2 — De dónde sale el reparto en vivo

No se instrumenta `simPaso()` con acumuladores por aparato: sería estado nuevo que hay que
persistir y que se desincroniza al recargar. El modelo ya dice **cómo** se reparte el día en
`PESOS_HORA` (`app.js:2156`, 24 pesos que suman exactamente 24), y `simFlujos()`
(`app.js:2679`) es quien lo usa. Se aprovecha esa misma regla:

- Aparato de uso humano: su parte del día transcurrido es proporcional al **peso acumulado**
  de las horas ya vividas.
- Aparato `fijo` (fuga): es caudal continuo, así que su parte es proporcional al **tiempo**
  transcurrido del día.

Después el reparto se **normaliza contra lo medido**: el total vivo es el litros que realmente
salieron del tinaco (`Sim.consumoDia`), y las rebanadas se escalan para que sumen ese total.
Así la dona, las barras y el plano coinciden entre sí y con la cifra grande, aunque haya
habido ahorro por tinaco bajo, cortes o escasez — que ya vienen incluidos en lo medido.

Funciones nuevas, puras, en `dominio.js`:

- `pesoAcumulado(pesos, horaConFraccion)` → fracción 0..1 del día ya transcurrido según los
  pesos (hora entera vivida + parte de la hora en curso). `pesoAcumulado(PESOS_HORA, 0)` = 0;
  `..., 24)` = 1; es monótona y no depende de `Estado`.
- `repartirAcumulado(filas, pesos, horaConFraccion)` → para cada fila `{litrosDia, fijo}`
  devuelve sus litros acumulados, con la regla de arriba. La suma de las filas de uso humano
  es el total humano × fracción; las `fijo`, el total fijo × tiempo. Reparto exacto, sin
  residuo flotante (misma disciplina que `repartirCuota`).

Van con tests primero (TDD), como `angulosDona`/`arcoPuntos`.

## Decisión 3 — Dónde se guarda “lo de hoy”

`Sim.consumoAcumulado` es el total de la corrida y puede abarcar varios días (un corte grave
dura 26–36 h). La tarjeta dice “hoy”, así que hace falta un acumulador diario:

- `Sim.consumoDia` (duración de la corrida en `app.js`) y `Estado.simConsumoDia` en `v3`.
- `simPaso()` suma a los dos y, al cruzar la medianoche simulada (ya detecta el cambio de hora
  en `app.js:2992`), reinicia `Sim.consumoDia` y `Estado.simConsumoDia`.
- `simReiniciar()` los pone en 0.
- Es un campo opcional del esquema: un `v3` viejo sin `simConsumoDia` arranca en 0, sin
  migración ni error.
- `Sim.aguaPerdida` no cambia: sigue siendo el total de la corrida para el resumen de sesión.

## Decisión 4 — Ritmo de repintado y costo

La simulación corre con `requestAnimationFrame` aunque la vista “Mi casa” esté visible, así que
el repintado se decide por **hora simulada**, no por fotograma:

- `simPaso()` marca `Sim.dashboardSucio = true` al cambiar de hora simulada (y de día).
- Un `setTimeout`/rAF con throttle de ~500 ms repinta `renderDashboard()` **solo** si
  `vistaAvanzada === 'constructor'`. A 21600× eso es un repintado cada 500 ms de reloj: la casa
  salta de hora en hora, que es justo lo que se quiere ver.
- En los repintados en vivo: `grafico.update('none')` (sin la animación de 400 ms, que a 2 fps
  se encima consigo misma) y las cifras se escriben sin `animarCifra()`.
- `renderDashboard()` ya llama a `simRender()` y `renderSensores()`; el tick en vivo no debe
  volver a llamarlos por su cuenta. Si la medición muestra costo, se parte en
  `renderDashboard({ vivo: true })` y se salta el bloque de sensores (el simulador no está
  visible en ese momento).

## Decisión 5 — Cómo se nota que está en vivo, sin tocar el layout

La banda de resumen tiene altura calibrada (65 px a 1280×720; ver `AGENTS.md`): **no se agrega
ningún nodo nuevo**. El estado se cuenta donde ya hay texto:

- `#m-litros-mes-corta` (la línea gris bajo la cifra) pasa de “≈ 13.4 m³ al mes” a
  “consumido hasta las 14:32 · de 447 L al día”.
- La banda lleva `data-vivo="true"` para que el CSS pueda darle un acento discreto al rótulo
  (“Consumo de hoy”) sin mover nada.
- Al pausar, la misma línea dice “en pausa · 14:32”.

Si en la práctica no alcanza, un segundo paso posible es una píldora “En vivo” junto a
`#kpi-fugas`; queda fuera de este plan por el riesgo de altura.

## Milestones

### M1 — Geometría del día en `dominio.js` (+ tests) ✅

`pesoAcumulado` y `repartirAcumulado` con JSDoc, exportadas en `SmartGotaDominio`, y tests al
final de `dominio.test.js` (fracción 0 y 1, monotonía, media hora, `fijo` por tiempo, suma
exacta, `pesos` vacíos o inválidos). Siete pruebas nuevas: 58 → 65.

### M2 — Capa de datos en vivo (`app.js`) ✅

`Sim.consumoDia` + `Estado.simConsumoDia`, `consumoDiaHoy()` (lee el acumulado del día en
curso), `resumenConsumido()` (mismo shape que `resumenPorSala`/`resumenPorTipo` para no tocar a
los consumidores), `enVivo()` y el cambio de fuente en `renderDashboard()`. `litrosTotales()`
queda intacto: lo usan `simFlujos()`, el PDF y el PNG. La fuga sorpresa entra como fila de
caudal fijo ya escalada a litros, así que no hay que restarla del total por separado.

### M3 — Repintado y estado visible ✅

Bandera de suciedad en `simPaso`, `repintarCasaEnVivo()` con `MS_REPINTADO_CASA` (500 ms),
`grafico.update('none')`, cifras sin animación, línea de estado en `#m-litros-mes-corta`,
`data-vivo` en la banda con su punto esmeralda en CSS y el rótulo “Consumido hoy”.

### M4 — Verificación, documentación y versión ✅

Medición en Chrome headless, `AGENTS.md` (nueva sección “Mi casa en vivo” + esquema `v3` +
viñetas de verificación), `DOCUMENTACION.md` (subsección y conteo de pruebas 58 → 65),
`?v=73`.

## Verificación

- `npm test`: 65 en verde (58 previas + 7 de M1).
- Con la simulación a las 14:00, `#m-litros` = `Sim.consumoDia` redondeado; la suma de la
  leyenda de la dona y de las barras por habitación coincide con esa cifra (±1 L por redondeo).
- A las 00:00 el dashboard vale 0 L y lo dice (“todavía nada consumido”); a las 23:59 se acerca
  al estimado diario pero no lo iguala si hubo cortes o ahorro. Eso es correcto, no un bug.
- Reiniciar devuelve el estimado; pausar a media corrida **no**.
- La alerta, “Del tinaco” y “Consumo mensual” se quedan quietos durante la corrida.
- El PDF y el PNG siguen midiendo 1 página y 184–216 palabras: no cambiaron de fuente.
- A 21600× con “Mi casa” abierta: la vista se actualiza sin congelar el hilo; medir
  `renderDashboard()` en consola (~ms) y confirmar que no arrastra el canvas de Chart.
- Sin desbordamiento horizontal a 390 px y sin cambio de altura de la banda a 1280×720.

Medido en Chrome headless (`_livecheck.html`, ya borrado), avanzando `simPaso()` con `dt` de
0,1 s a 600×:

| Corrida | `Sim.tiempo` | `Sim.consumoDia` | `#m-litros` | suma de salas | dona |
|---|---|---|---|---|---|
| Estándar, 14:00 | 50 400 s | 260,2 L | 260 L | 260 L | 137+69+37+17 = 260 |
| Amplia, sin corrida | 0 | 0 | 937 L | 937 L | 525+150+120+86+43+13 |
| Compacta, 00:36 | 2 160 s | 0,39 L | 0 L | 0 L | vacía |
| Estándar, día 2 a las 01:00 | 90 000 s | 6,5 L | 6 L | 6 L | 6 |

La línea de estado salió “en pausa a las 14:00 · de 447 L al día”, el rótulo “Consumido hoy” y
`data-vivo` en `pausa`.

Los clones se verificaron aparte, porque en la primera pasada los dejé mostrando la cuota diaria
dentro de una sala que ya decía otra cosa (y después en 0 por leer `d.id`, que no existe: el id es
la clave del mapa). Con `porDispositivo` y `refrescarClon(el, litrosVivo)` la suma cuadra:
Cocina “· 5 L” con un clon de 5, Lavandería 7 con 7, Medio baño 19 con 14 + 5. El `title` dice
“5 L hoy” y la nota del plano pasa a “Las cifras de los aparatos son los litros que llevan en el
día”. La medianoche devolvió la cifra a 0 con `Sim.consumoAcumulado` intacto
(260 L de día 1, 6,5 L del día 2), que es el comportamiento buscado.

## Riesgos

- **Dos significados del mismo número.** “447 L” puede ser el estimado o lo consumido. Se
  mitiga con la línea de estado y el rótulo, y nunca mezclando fuentes dentro de un bloque.
- **El dashboard deja de ser un dato del plano.** `AGENTS.md` repetía que “Mi casa” no cambia en
  ningún caso; ya quedó actualizado (la casa cambia, el plano no).
- **Repintado a 60 fps por accidente.** Si se llama `renderDashboard()` dentro de `simPaso` sin
  throttle, el navegador se arrastra a velocidades altas. El throttle no es opcional.
- **Persistencia.** `simConsumoDia` tiene que sobrevivir a la recarga igual que
  `simConsumoAcumulado`, o al recargar la cifra viva salta a 0 con el tanque a media altura.

## Fuera de alcance

- Cambiar la vista “Simulador” (ya es en vivo).
- Llevar la corrida al PDF o al PNG.
- Histórico por día, gráficas nuevas o el recibo mensual (sigue eliminado).
- Que el plano se reacomode durante la corrida: la casa es la misma, solo cambian las cifras.
