# Plan — interruptor para permitir la entrada de agua

## Lo que pidió el profesor

Un interruptor que **permita la entrada de agua**: apagado no entra agua, encendido sí
entra. Y que el tinaco se vea como ya se ve cuando no entra agua (ámbar), no que quede
igual que si estuviera llenándose.

## El problema real

Hoy el agua que entra al tinaco la decide **una sola puerta** (`entradaRedLps()`) y esa
puerta solo se cierra por dos motivos internos:

1. `hayCorte()` — un corte sorteado por la red.
2. La **meta de la madrugada** ya alcanzada (`metaDeLaNoche`).

No existe ninguna forma de que el usuario cierre la entrada. Y el aviso visual ya está
bien resuelto: `#sim-tanque` recibe `.sin-entrada` y `#sim-pildora-entrada` dice “Corte
de agua”, pero **hoy se activan únicamente con `hayCorte()`**. Si solo se pusiera el
interruptor, apagarlo dejaría el vaso cian, sin chorro y sin píldora: el agua no entra
pero la interfaz diría que todo está normal. Eso es exactamente lo que hay que evitar.

## Decisión

**Se agrega una llave de paso, separada del interruptor de cortes.**

- `#sim-entrada-activo` (“Entrada de agua”, marcado por defecto) es la **llave de la
  casa**: una acción del usuario, arriba del medidor. Cerrada, no entra agua aunque la
  red tenga presión.
- `#sim-cortes-activo` (“Cortes de agua”) sigue siendo el **escenario de la red**: fallas
  ajenas a la casa, sorteadas por semana.

Son dos causas distintas de “no entra agua” y conviene poder distinguirlas: la llave es
lo que el usuario controla (y lo que enseña cuánto aguanta la reserva), el corte es lo
que le pasa a la colonia. **No se reemplaza el interruptor de cortes**: perderlo tiraría
la simulación de fallas, que es donde el tinaco demuestra para qué sirve.

Consecuencia de diseño: el **color no cambia**, cambia la **etiqueta**. El vaso se pinta
ámbar en ambos casos porque el hecho físico es el mismo (no entra agua); pintar dos
colores distintos sugeriría una gravedad que no existe. Lo que sí no puede pasar es
mentir con la píldora: con la llave cerrada **no hay corte**, así que debe decir
“Llave cerrada” y no “Corte de agua”.

### Enclavamiento: sin entrada no hay cortes

Con la llave cerrada el escenario de cortes no tiene sentido —no hay agua que cortar— y
dejarlo encendido permitiría una contradicción visible: el tinaco ámbar por llave
mientras la nota anuncia el próximo corte de la semana. Por eso:

- Al cerrar la llave, `#sim-cortes-activo` **se pinta apagado y deshabilitado** (no se
  puede marcar), y `#sim-cortes-nota` pasa a `Entrada cerrada · cortes en pausa`.
- Al abrirla, el interruptor **vuelve a como el usuario lo tenía**. No se fuerza a
  encendido ni a apagado.

Y una decisión importante de implementación: el enclavamiento es **de presentación**, no
del modelo. `Sim.cortesActivo` conserva su valor mientras la llave está cerrada; lo que
cambia es lo que se pinta (`checked = cortesActivo && entradaActivo`) y que `hayCorte()`
es irrelevante porque `entradaRedLps()` ya devolvió 0. Así la preferencia del usuario
sobrevive a cerrar la llave, a recargar y a reiniciar sin agregar un campo nuevo que
guarde “cómo estaba antes”. La verdad del modelo no se falsea: un corte solo existe si
entra agua, y sin llave no entra.

## Semántica

`estadoSuministro()` devuelve una sola causa, en este orden:

| Condición | Estado | Vaso | Píldora | `#sim-m-franja` | `#sim-alerta` |
| --- | --- | --- | --- | --- | --- |
| Llave cerrada | `llave` | ámbar | `Llave cerrada` | `Llave cerrada · sin entrada` | “No entra agua” · “La llave de paso está cerrada.” |
| Llave abierta y corte en curso | `corte` | ámbar | `Corte de agua` | `Corte de agua · hasta …` | “No entra agua” · “Corte de agua en la red.” |
| Llave abierta y sin corte | `red` | normal (o rojo si ≤ 20 %) | oculta | madrugada o día | según nivel |

En las tres filas, `#sim-cortes-activo` está habilitado solo cuando la llave está abierta;
cerrada, se pinta apagado y deshabilitado.

La llave **gana sobre el corte** en la etiqueta porque está aguas arriba: si además hay
corte, lo que el usuario ve es que su llave está cerrada. El corte se descubre al abrirla
y entonces aparece la píldora correcta.

El agua sigue siendo cian. El ámbar es del vaso y del tubo, como ya está declarado en
`.tanque.sin-entrada`: el agua no está mal, lo que falta es la entrada.

## Especificación

### `dominio.js` — sin cambios

La llave es una decisión de la interfaz, no física nueva: la consecuencia (entrada 0)
sale sola de `entradaRedLps()` devolviendo 0. `dominio.test.js` no se toca y debe seguir
en 49/49. No se agrega un predicado de una línea solo para poder testearlo; lo que hay
que probar es el estado visible, y eso se verifica en el navegador.

### `app.js` — modelo y puerta única

1. **Estado**: `simEntradaActivo: true` en el objeto inicial de `Estado` (junto a
   `simCortesActivo`, línea ~179) y en `guardarEstado()` (~212). En `cargarEstado()`,
   `Estado.simEntradaActivo = g.simEntradaActivo !== false;` (~292) — `!== false` es lo
   que hace que un `v3` viejo, sin el campo, arranque con la llave abierta. En la rama
   limpia (~363) vuelve a `true`. **No se sube la versión del esquema.**
2. **`Sim`**: `entradaActivo: Estado.simEntradaActivo !== false,` (junto a
   `cortesActivo`, ~1641).
3. **Puerta**: en `entradaRedLps()` (~1625), primera línea:

   ```js
   if (!Sim.entradaActivo) {
     return 0;
   }
   ```

   Antes de `hayCorte()`. No se toca la meta de la madrugada ni `flujoDiaLps`.
4. **Causa** (nueva, junto a `hayCorte`):

   ```js
   // Una sola causa por vez: la llave está aguas arriba de la red.
   function estadoSuministro(horaAbs = Sim.tiempo / 3600) {
     if (!Sim.entradaActivo) return 'llave';
     return hayCorte(horaAbs) ? 'corte' : 'red';
   }
   ```

5. **Persistencia**: `Estado.simEntradaActivo = Sim.entradaActivo;` en
   `persistirSimulacion()` (~2669) y `Sim.entradaActivo = Estado.simEntradaActivo !==
   false;` en `sincronizarSimDesdeEstado()` (~2690), junto a `cortesActivo`.
6. **Handler**:

   ```js
   function cambiarEntrada(activo) {
     Sim.entradaActivo = Boolean(activo);
     Estado.simEntradaActivo = Sim.entradaActivo;
     renderEntradaToggle();
     renderCortes();
     renderNotaCortes(true);
     simRender();
   }
   ```

   No sortea semilla, no reinicia tiempo, no toca las fugas. `renderEntradaToggle()` es
   el gemelo de `renderCortes()` y pinta `checked` desde `Sim.entradaActivo`. Las dos
   llamadas a `renderCortes()`/`renderNotaCortes()` son obligatorias: los dos controles
   dependen ahora de la llave.
7. **`simReiniciar()`** (~2431): `Sim.entradaActivo = Estado.simEntradaActivo !== false;`
   y `renderEntradaToggle()` junto a `renderCortes()`. La llave **se conserva** al
   reiniciar, igual que los cortes: es una preferencia, no un dato de la corrida.
8. **`simRender()`** (~2301), reemplazando el booleano único:

   ```js
   const causa = estadoSuministro();
   const sinEntrada = causa !== 'red';
   tanqueEl.classList.toggle('sin-entrada', sinEntrada);
   tanqueEl.dataset.falta = sinEntrada ? causa : '';
   const pildora = $('sim-pildora-entrada');
   pildora.hidden = !sinEntrada;
   pildora.textContent = causa === 'llave' ? 'Llave cerrada' : 'Corte de agua';
   ```

   El chorro no necesita cambios: ya se decide con `f.red > 0`, y con la llave cerrada
   vale 0. El tubo se queda, como en un corte, porque es la boca que se cerró.
9. **`etiquetaSuministro()`** (~1707): una rama nueva antes de la del corte.

   ```js
   if (!Sim.entradaActivo) {
     base = 'Llave cerrada · sin entrada';
   } else if (corte) { … }
   ```

   El sufijo de hora pico se sigue agregando al final.
10. **`mensajeSim('sinentrada')`** (~1755): el texto deja de afirmar un corte.

    ```js
    texto:
      (Sim.entradaActivo ? 'Corte de agua en la red.' : 'La llave de paso está cerrada.') +
      ' El tinaco es la reserva: quedan ' + … ,
    ```

    El título sigue siendo “No entra agua” en ambos casos.
11. **`renderEntradaSuministro()`** (~2037): `const entrando = Sim.corriendo &&
    !hayCorte() && Sim.entradaActivo;`. Con la llave cerrada el título se queda en
    “Suministro”; “Suministro · entrando” solo cuando de verdad entra.
12. **`detectarEventos()`** (~1959): la bitácora necesita distinguir las dos causas.
    `logPrev` pasa a `{ entrada, red, vacio, pico, ahorro }`.

    ```js
    const entrada = Boolean(Sim.entradaActivo);
    const red = !hayCorte();
    …
    if (prev.entrada !== null && entrada !== prev.entrada) {
      registrarEvento(
        entrada ? 'Se abre la entrada de agua' : 'Se cierra la entrada de agua',
        entrada ? 'agua' : 'alerta'
      );
    } else if (entrada && prev.red !== null && red !== prev.red) {
      registrarEvento(red ? 'Llega agua de la red' : 'Se corta el suministro', red ? 'agua' : 'alerta');
    }
    prev.entrada = entrada;
    ```

    El `else if` evita dos eventos en el mismo fotograma; la condición `entrada` evita
    anunciar cortes de una red que está desconectada. `prev.red` se sigue actualizando
    siempre, así que al abrir la llave no se vomita un atraso. Se ajustan también los dos
    sitios que inicializan `logPrev` (`Sim` ~1655 y `simReiniciar` ~2447) y el estado
    inicial de `simIniciar()` (~2396).

13. **Enclavamiento con “Cortes de agua”**:

    ```js
    function renderCortes() {
      const toggle = $('sim-cortes-activo');
      if (!toggle) return;
      const llave = Boolean(Sim.entradaActivo);
      toggle.checked = Boolean(Sim.cortesActivo) && llave;
      toggle.disabled = !llave;
    }
    ```

    - `notaCortes()`, primera rama: `if (!Sim.entradaActivo) return 'Entrada cerrada · cortes en pausa';`.
      Va antes de `Cortes desactivados`, que describe al interruptor, no a la llave.
    - `cambiarCortes(activo)`, guarda de entrada:

      ```js
      if (!Sim.entradaActivo) {
        renderCortes();
        return;
      }
      ```

      Un `change` no debería llegar con el control deshabilitado, pero la guarda evita
      que un clic programático o un navegador raro sortee una semilla con la llave
      cerrada.
    - `Sim.cortesActivo` **no** se modifica al cerrar la llave (ver “Enclavamiento”):
      la preferencia se conserva y vuelve sola al abrir.

### `index.html` — un interruptor más en el suministro

En el primer `.sim__seg` de `.sim__banda` (~449), **antes** de “Cortes de agua”:

```html
<label class="sim__switch">
  <input type="checkbox" id="sim-entrada-activo" checked />
  <span>Entrada de agua</span>
</label>
<small class="sim__entrada-nota" id="sim-entrada-nota">
  La llave de paso de la casa. Cerrada, la red no llena el tinaco.
</small>
```

Los dos interruptores van apilados en el mismo segmento, separados por un hairline
(`.sim__interruptores`, `display: grid; gap: 4px`) para que no se lean como si fueran la
misma cosa. La nota de la llave es **estática y verdadera en ambos estados** (a
diferencia de `#sim-cortes-nota`, que se calcula), porque no depende de la semilla ni del
reloj: no hace falta una función que la reescriba.

Assets a `?v=70`.

### `styles.css`

- La nota nueva comparte reglas con la existente: `.sim__cortes-nota, .sim__entrada-nota
  { … }` (una línea, sin renombrar clases ni tocar el HTML actual).
- `.sim__interruptores` con el hairline entre llave y cortes.
- Interruptor bloqueado: `.sim__switch:has(input:disabled) { opacity: 0.45; cursor:
  not-allowed; }` y `cursor: not-allowed` en el input. El `:has` es solo adorno: si un
  navegador no lo soporta, el control sigue deshabilitado y funcional, solo no se ve
  atenuado. No se usa `pointer-events: none` en el label: el texto debe seguir siendo
  legible y seleccionable.
- `.tanque[data-falta='llave']` **no** lleva color propio: el ámbar es el mismo. El
  `data-falta` existe para poder afirmar la causa en consola y en las pruebas; si algún
  día se quiere distinguir, el gancho ya está puesto.
- No se toca `.tanque.sin-entrada`, ni `.tanque.critico`, ni el orden de la sección 12:
  rojo (crítico) sigue ganando sobre ámbar (sin entrada).

### Documentación

- `AGENTS.md`: viñeta de `#sim-entrada-activo` (llave, no corte, persistida en
  `simEntradaActivo`, conservada al reiniciar), el enclavamiento de “Cortes de agua”
  (apagado y deshabilitado con la llave cerrada, sin tocar `Sim.cortesActivo`),
  `estadoSuministro()` como causa única, píldora dinámica con sus dos textos, y las
  comprobaciones nuevas en “Verificación”. También la fila del esquema de estado.
- `DOCUMENTACION.md`: la llave en la descripción del simulador y en la tabla de estado.
- `#modal-ayuda`, sección del suministro: un párrafo corto que diferencie llave y corte
  (“la llave es tuya; el corte es de la red”) y diga que sin llave no se pueden activar
  los cortes.

## Lo que se descartó

- **Reemplazar “Cortes de agua” por la llave.** Es más simple de leer, pero borra el
  escenario de fallas y con él la razón de tener un tinaco. La llave cerrada y un corte
  se parecen por fuera; por dentro son cosas distintas y el simulador debe poder mostrar
  las dos.
- **Pintar el vaso de gris con la llave cerrada.** El gris no está en el sistema de color
  para estados; ámbar ya significa “no entra agua” y no hay que inventar un segundo
  lenguaje.
- **Que la llave también vacíe el tinaco o corte el consumo.** No: la llave está antes
  del tinaco. Lo que ya existe —`escasez` cuando el nivel llega a 0— cubre el caso “llave
  cerrada y tinaco vacío” sin código nuevo: la casa consume lo que entra, o sea nada.
- **Un modo “tanque al 100 % siempre”.** Nada que ver con lo pedido.

## Verificación

1. Arranque limpio: la llave nace marcada, el vaso cian, a las 00:30 hay chorro grueso y
   `#sim-m-franja` dice “Madrugada · llenando”.
2. Con la simulación corriendo y el tinaco al ~80 %, desmarcar la llave: el chorro
   desaparece en el acto, el vaso pasa a ámbar, `#sim-pildora-entrada` dice “Llave
   cerrada”, `#sim-m-entrada` marca 0.00 L/min, la franja dice “Llave cerrada · sin
   entrada”, `#sim-alerta` dice “No entra agua” con la reserva en litros y horas, y la
   bitácora anota “Se cierra la entrada de agua”. El título `#sim-suministro-titulo`
   vuelve a “Suministro”.
3. Volver a marcarla: el chorro regresa con el grosor de la fuente que toque, la píldora
   se oculta, el vaso vuelve a cian (salvo nivel ≤ 20 % o corte) y la bitácora anota “Se
   abre la entrada de agua”.
4. Con la llave cerrada **y** un corte en curso, la píldora dice “Llave cerrada”, no
   “Corte de agua”. Al abrir la llave, pasa a “Corte de agua” y la alerta cambia a “Corte
   de agua en la red”.
5. Con la llave cerrada y el tinaco vacío: consumo 0.00 L/min, sensores en 0.00 / “Sin
   suministro”, sin oscilación en el borde (una sola entrada “El tinaco se vacía” a
   21600×) y `#sim-estado-sesion` nunca dice “Tanque vacío”.
6. Con la llave cerrada la simulación sigue corriendo, el tiempo avanza y nada se pausa.
7. Recargar con la llave cerrada: sigue cerrada, el vaso sigue ámbar, no hay chorro y no
   se sortea semilla nueva.
8. “Reiniciar”: conserva la llave como estaba, vacía la bitácora y deja el tinaco lleno.
9. “Cambiar vivienda”: la llave vuelve a marcada.
10. Los cortes no cambian de comportamiento con la llave abierta (semilla, nota y
    transiciones idénticas a hoy).
11. **Enclavamiento**: con la llave cerrada, `#sim-cortes-activo` aparece apagado y
    deshabilitado, `#sim-cortes-nota` dice “Entrada cerrada · cortes en pausa”, y no se
    puede marcar ni con Tab + Space. Al abrir la llave vuelve **marcado** si el usuario
    lo tenía marcado, y **apagado** si lo tenía apagado; no se sortea semilla en ninguno
    de los dos tránsitos.
12. Recargar con la llave cerrada y `simCortesActivo: true` guardado: la llave sigue
    cerrada, el de cortes se ve apagado, y al abrir la llave reaparece marcado con la
    misma semilla. Cerrar la llave no debe haber reescrito `simCortesActivo` en
    `localStorage`.
13. Sin desbordamiento horizontal en 390, 500, 768 y 1280 px; en 1280×720 la banda crece
    una fila (~30 px) y el plano del simulador no se recorta. El control deshabilitado
    conserva el alto de la fila (no colapsa la banda).
14. `npm test` 49/49, `npm run lint` limpio, `npm run format:check` limpio, ninguna
    comilla angular nueva, `grep` de `hayCorte` sin usos sueltos que debieran pasar por
    `estadoSuministro()`.

## Milestones

1. **M1** — modelo y puerta: `Estado.simEntradaActivo`, `Sim.entradaActivo`,
   `entradaRedLps`, `estadoSuministro`, persistencia, `sincronizarSimDesdeEstado`,
   `simReiniciar`.
2. **M2** — estado visible: `simRender` (píldora + `data-falta`), `etiquetaSuministro`,
   `mensajeSim`, `renderEntradaSuministro`.
3. **M3** — HTML + CSS + `cambiarEntrada` + `renderEntradaToggle` + enclavamiento de
   “Cortes de agua” (`renderCortes`, `notaCortes`, guarda de `cambiarCortes`), `?v=70`.
4. **M4** — bitácora: `detectarEventos` con dos causas y `logPrev.entrada`.
5. **M5** — `AGENTS.md`, `DOCUMENTACION.md`, guía, verificación headless y cierre del
   plan.

## Estado: implementado y verificado (2026-11-24)

**M1 — modelo y puerta.** `Estado.simEntradaActivo` (initial `true`, `guardarEstado`, `cargarEstado` con `!== false`, rama limpia) y `Sim.entradaActivo`. `entradaRedLps()` devuelve 0 en su primera línea, antes de `hayCorte()` y de la madrugada. Nueva `estadoSuministro(horaAbs = Sim.tiempo / 3600)` → `llave` | `corte` | `red`. `persistirSimulacion()` y `sincronizarSimDesdeEstado()` copian el campo; `simReiniciar()` lo rearma desde `Estado`. `dominio.js` y `dominio.test.js` intactos.

**M2 — estado visible.** `simRender()` decide con `estadoSuministro()`: `.tanque.sin-entrada`, `#sim-tanque[data-falta]`, píldora oculta o con “Llave cerrada” / “Corte de agua”. `etiquetaSuministro()` gana la rama “Llave cerrada · sin entrada”; `mensajeSim('sinentrada')` cambia la causa (“La llave de paso está cerrada.” / “Corte de agua en la red.”); `renderEntradaSuministro()` exige `Sim.entradaActivo`. La alerta se reescribe también cuando cambia `Sim.causa`, porque el estado (`sinentrada`) es el mismo con llave y con corte.

**M3 — controles.** `#sim-entrada-activo` y `#sim-cortes-activo` apilados en `.sim__interruptores` con hairline; `#sim-entrada-nota` estática. `renderEntradaToggle()` y `cambiarEntrada()`. `renderCortes()` pinta `checked = cortesActivo && llave` y `disabled = !llave`; `notaCortes()` devuelve “Entrada cerrada · cortes en pausa”; `cambiarCortes()` sale temprano con la llave cerrada. `Sim.cortesActivo` no se toca al cerrar la llave. CSS: `.sim__cortes-nota, .sim__entrada-nota` comparten reglas, `.sim__switch:has(input:disabled)` atenúa al 45 % con `cursor: not-allowed`. Assets a `?v=70`.

**M4 — bitácora.** `Sim.logPrev` gana `entrada`; `detectarEventos()` anota “Se abre/cierra la entrada de agua” y solo registra transiciones de red con la llave abierta (`else if`, para no escribir dos eventos en el mismo fotograma).

**M5 — documentación.** `AGENTS.md` (llave separada del escenario, píldora de dos textos, `data-falta`, enclavamiento de presentación, `simRender` comparando `Sim.causa`, franja, bitácora, `persistirSimulacion`, esquema de estado y tres comprobaciones nuevas), `DOCUMENTACION.md` (persistencia y banda) y la guía `#modal-ayuda` (párrafo que separa llave propia de corte ajeno y avisa que sin llave no hay cortes).

Evidencia headless (Chrome `--headless --dump-dom`, arnés temporal borrado):

```
inicial:   llave marcada, cortes habilitados, estado "red",
           nota "Esta semana no hay cortes"
cerrada:   estado "llave", entradaRedLps 0, vaso ámbar, data-falta "llave",
           píldora "Llave cerrada", franja "Llave cerrada · sin entrada",
           alerta "No entra agua · La llave de paso está cerrada…",
           cortes apagado y deshabilitado, nota "Entrada cerrada · cortes en pausa",
           HUD "0.00 L/min", título "Suministro"
abierta:   estado "red", vaso cian, píldora oculta, cortes marcado y habilitado
con corte: cerrada → píldora "Llave cerrada";
           abierta → píldora "Corte de agua", data-falta "corte",
           franja "Corte de agua · hasta mañana las 23:00",
           alerta "Corte de agua en la red…"
anchos:    485, 753, 885 y 1280 px → overflow 0;
           banda 211 px (una fila más que antes) y 268 px apilada a ≤700;
           con la llave cerrada la banda conserva su alto;
           interruptor bloqueado con opacity 0.45 y cursor not-allowed
```

`npm test` 49/49, `npm run lint` limpio, `npm run format:check` limpio, cero comillas angulares nuevas en `index.html`, `styles.css` y el diff de `app.js`.
