# Plan — la alerta “No entra agua” miente con la llave abierta

## Lo que reportó el usuario

«aunque tenga marcado la entrada de agua, me sigue apareciendo el mensaje de “No entra aguaCorte
de agua en la red. El tinaco es la reserva: quedan 1,100 L (≈ 28 horas de consumo al ritmo
actual).”, se quita hasta cuando empieza una hora pico»

Tres datos del reporte que encajan exactamente: 1,100 L es el tinaco de la vivienda Amplia
**lleno**, y las horas pico son las 06–09, 13–15 y 19–22.

## Diagnóstico (reproducido, no deducido)

En `simRender()` la alerta se decide con `f.red <= 0`:

```js
const estado =
  Sim.nivel <= 0 ? 'vacio'
  : Sim.nivel <= limite ? 'critico'
  : f.red <= 0 ? 'sinentrada'
  : f.totalDia === 0 ? 'sinconsumo'
  : 'seguro';
```

`f.red` es lo que `entradaRedLps()` devuelve **en este instante**, y esa función también devuelve 0
cuando el tinaco ya alcanzó su meta de la madrugada o está lleno. Eso no es una falla: es un
llenado terminado, y `AGENTS.md` lo dice con todas las letras —«alcanzada la meta la red se cierra
y el chorro se apaga, pero el vaso no se pinta ámbar: eso es un corte, no un llenado terminado»—.

Con la llave cerrada, `estadoSuministro()` devuelve `llave` y el texto condicional que se agregó en
la llave nombra la causa correcta. Con la llave **abierta**, en cambio, el estado seguía siendo
`sinentrada` y el texto caía en la rama `Sim.entradaActivo ? 'Corte de agua en la red.'`, que es
falso: no hay corte, la red simplemente ya terminó de llenar.

Evidencia del arnés headless sobre la vivienda Amplia (1,100 L), llave abierta y cortes apagados:

```
00:30 tinaco lleno  estado "sinentrada"  causa "red"
                    franja "Madrugada · tinaco a su nivel"
                    alerta "No entra agua · Corte de agua en la red…"
                    vaso cian, píldora oculta
07:30               estado "seguro"      alerta null
14:00               estado "seguro"      alerta null
03:00 tinaco 60 %   estado "seguro"      franja "Madrugada · llenando"
```

El aviso nace a medianoche y desaparece a las 06:00, cuando la red vuelve a entregar la fracción
del día y `f.red` deja de ser 0. Es exactamente el síntoma reportado: «se quita hasta cuando
empieza una hora pico».

Consecuencia: la alerta no solo miente con la llave abierta, **también mentía antes de la llave**,
cuando el texto era genérico («No entra agua», sin causa). La llave solo la volvió visible al
ponerle nombre a la causa.

## Decisión

**La alerta deja de mirar el caudal instantáneo y pasa a mirar la causa.**

`estadoSuministro()` ya es la única fuente de verdad del suministro (`llave` | `corte` | `red`) y de
ella dependen el vaso, la píldora y la franja. La alerta es el único consumidor que se quedó atrás
usando `f.red`. Se alinea:

```js
const causa = estadoSuministro();
const estado =
  Sim.nivel <= 0 ? 'vacio'
  : Sim.nivel <= limite ? 'critico'
  : causa !== 'red' ? 'sinentrada'
  : f.totalDia === 0 ? 'sinconsumo'
  : 'seguro';
```

Con eso, `sinentrada` significa **“hay una falla de suministro”** (llave cerrada o corte en curso) y
no “en este instante no entra agua”. Un tinaco lleno a medianoche, o una meta de la noche ya
alcanzada, no producen alerta: la franja ya lo cuenta (“Madrugada · tinaco a su nivel”) y el vaso
sigue cian. Alarma y píldora no pueden contradecirse porque salen de la misma función.

La precedencia de siempre se conserva: `vacio` y `critico` siguen ganando sobre `sinentrada`, aunque
haya corte. Un tanque seco con corte sigue diciendo “Tanque vacío” y no “No entra agua”.

Y una limpieza obligatoria: `causa` se calcula **una sola vez** al principio de `simRender()` y se
reutiliza en el bloque de la píldora, que hoy la vuelve a llamar. Dos llamadas al mismo cálculo en
la misma función es cómo se desincronizan dos señales que deberían decir lo mismo.

## Especificación

### `app.js` — un solo cambio de fondo

1. En `simRender()`, subir `const causa = estadoSuministro();` arriba del cálculo de `estado` y
   reemplazar la rama `f.red <= 0` por `causa !== 'red'`. Comentario nuevo: el tinaco lleno y la
   meta de la madrugada cierran la red sin ser una falla; la alerta solo habla de llave o corte.
2. En el bloque de la píldora, borrar la redeclaración `const causa = estadoSuministro();` y usar
   la de arriba. `sinEntrada` sigue saliendo de `causa !== 'red'`.
3. `mensajeSim('sinentrada')` no cambia: con el arreglo su texto ya solo puede nombrar una causa
   real. La reescritura condicionada por `estado !== Sim.estado || causa !== Sim.causa` se queda:
   sigue siendo lo que actualiza el texto al pasar de llave a corte sin cambiar de estado.

### `dominio.js` — sin cambios

`entradaRedLps()` está bien: devolver 0 al alcanzar la meta es el comportamiento buscado. El error
estaba en interpretar ese 0 como una falla, y esa interpretación vive en `app.js`.

### HTML y CSS — sin cambios

No hay nodos nuevos. `.tanque.sin-entrada` y `[data-falta]` ya los escribe el bloque de la píldora
con `causa`, que con este arreglo pasa a ser la misma que decide la alerta. Assets se quedan en
`?v=70` (no cambia ningún archivo cacheado más allá de `app.js`, que ya lleva ese parámetro).

### Documentación

- `AGENTS.md`, viñeta de la alerta: aclarar que `sinentrada` exige `estadoSuministro() !== 'red'`
  y que un tinaco lleno o una meta alcanzada **no** generan alerta (antes decía solo que el texto
  cambiaba de causa). Añadir la comprobación numerada.
- `AGENTS.md`, viñeta de la meta de la noche: dejar explícito que la red cerrada por meta no
  levanta la alerta `sinentrada`, solo apaga el chorro.

## Lo que se descartó

- **Dejar `f.red <= 0` y volver al texto genérico sin causa.** Es lo que había antes de la llave:
  el aviso seguía apareciendo cada medianoche con el tinaco lleno, solo que sin nombrar un corte.
  Un aviso falso sigue siendo falso aunque sea vago.
- **Un estado nuevo `nivel`/`lleno` para el caso de la meta alcanzada.** No es una alarma: no hay
  nada que el usuario deba hacer. La franja ya informa “Madrugada · tinaco a su nivel” y el vaso
  sigue cian; una tarjeta de alerta para eso entrena a ignorar las alertas.
- **Comparar `Sim.nivel` contra `metaDeLaNoche()` dentro de `simRender()`.** Duplicaría la regla
  que ya vive en `entradaRedLps()` y daría dos definiciones de “no entra agua” que pueden
  divergir. La causa se pregunta, no se recalcula.
- **Mantener `f.red` como respaldo y mostrar la alerta solo si además hay corte o llave cerrada.**
  Es exactamente el arreglo propuesto escrito al revés, con una condición de más que puede quedar
  desactualizada.

## Verificación

1. Vivienda Amplia, llave abierta, cortes apagados, tinaco lleno a las 00:30 → **sin alerta**,
   franja “Madrugada · tinaco a su nivel”, vaso cian, píldora oculta. (Es el caso reportado.)
2. 03:00 con la meta de la noche ya alcanzada → sin alerta; la franja dice “tinaco a su nivel”.
3. 00:30 con tinaco lleno **y** un corte en curso → alerta “No entra agua · Corte de agua en la
   red”, vaso ámbar, píldora “Corte de agua”.
4. Cualquier hora con la llave cerrada → alerta “No entra agua · La llave de paso está cerrada”,
   vaso ámbar, píldora “Llave cerrada”. La causa manda sobre el nivel del vaso.
5. Corte de día con el tinaco a media altura → alerta de corte; al terminar el corte desaparece en
   el mismo fotograma en que `entradaRedLps()` vuelve a entregar.
6. Tinaco lleno de día → sin alerta.
7. Tinaco ≤ 20 % → gana “Nivel bajo: 20 % o menos”, también con corte en curso.
8. Tinaco en 0 → gana “Tanque vacío”, también con corte.
9. Plano sin dispositivos → “Sin consumo”.
10. Con la alerta visible, desmarcar y volver a marcar la llave no deja texto viejo: pasa de corte
    a llave y de vuelta.
11. `npm test` 49/49, `npm run lint` limpio, `npm run format:check` limpio.
12. Headless con el arnés de cuatro snapshots (00:30 lleno, 07:30, 14:00, 03:00 al 60 %) → los
    cuatro en `seguro`/`sinconsumo` sin alerta, salvo que se fuerce corte o llave.

## Milestones

1. **M1** — `simRender()`: `causa` arriba, rama `sinentrada` por causa, píldora reutilizando la
   misma variable.
2. **M2** — verificación headless de los 12 puntos que se pueden automatizar y cierre del plan con
   evidencia.
3. **M3** — `AGENTS.md` (alerta y meta de la noche) y memoria.

## Estado: implementado y verificado (2026-11-24)

**M1 — `simRender()`.** `const causa = estadoSuministro();` se calculó una sola vez arriba y el
estado pasó a decidirse por causa: `vacio` → `critico` → (`causa !== 'red'` ? `sinentrada`) →
`sinconsumo` → `seguro`. Se borró la redeclaración de `causa` dentro del bloque de la píldora;
`sinEntrada` sigue siendo `causa !== 'red'`. `mensajeSim`, la guarda
`if (estado !== Sim.estado || causa !== Sim.causa)`, `dominio.js`, HTML, CSS y `?v=70` quedaron
intactos. El comentario nuevo en el código explica el porqué: `f.red` también vale 0 cuando la
meta de la madrugada ya se cumplió o el tinaco está lleno, y eso no es una anomalía.

**M2 — verificación headless** (Chrome `--headless --dump-dom`, arnés temporal ya borrado;
vivienda Estándar de 750 L salvo donde se indica):

```
A 00:30, tinaco lleno, sin cortes → seguro / causa red / alerta null,
  franja "Madrugada · tinaco a su nivel", vaso cian, píldora oculta   ← bug corregido
B 03:00, meta cumplida al 60 %    → seguro, alerta null, "Madrugada · llenando"
C1 corte 19–23 h con vaso lleno   → sinentrada / corte, alerta "Corte de agua en la red…",
                                    vaso ámbar, píldora "Corte de agua"
C3 corte en curso + llave cerrada → sinentrada / llave, píldora "Llave cerrada" (gana la llave)
C4 corte terminado                → seguro, alerta null
C5 tinaco lleno sin corte         → seguro, alerta null
D  llave cerrada a las 14:00      → sinentrada / llave, alerta "La llave de paso está cerrada…",
                                    vaso ámbar, píldora "Llave cerrada"
D2 llave abierta de nuevo         → seguro, alerta null, vaso cian, píldora oculta (sin texto viejo)
F  10 % del tinaco                → critico, alerta "Nivel bajo: 20 % o menos…"
G  0 L                            → vacio, alerta "Tanque vacío…"
sin desbordamiento horizontal a 1280 px
```

El caso C2 (corte con el tinaco a media capacidad) conserva los litros del instante en que se
escribió la alerta: es el comportamiento previo y no se tocó, porque la guarda de repintado solo
depende del estado y la causa.

**M3 — documentación y memoria.** `AGENTS.md`: la viñeta de la alerta dice que `sinentrada` exige
`estadoSuministro() !== 'red'` y no `f.red <= 0`; la comprobación de la meta de la noche añade que
tampoco aparece la alerta; la comprobación de la alerta repite el caso del tinaco lleno de
madrugada.

`npm test` 49/49, `npm run lint` limpio, `npm run format:check` limpio.
