# Plan — las fugas sorpresa (dos bugs, una regla)

Comprime dos planes del mismo tema, ambos implementados y verificados el **2026-11-07**:
`PLAN-FUGAS-SORPRESA.md` y `PLAN-FUGA-ENCENDIDO-TARDIO.md`. El comportamiento vigente está en
`AGENTS.md`, sección «Fugas sorpresa».

## Bug 1 — la fuga se delataba con el interruptor apagado

### Síntoma

Con «Fugas sorpresa» desmarcado, la corrida seguía mostrando la anomalía:

- **No** aparecía en «Sensores por habitación» (ninguna sala pasaba a «Anómalo»).
- **Sí** aparecía en el plano (el clon se resaltaba como fuga) y **sí** en la bitácora
  («Anomalía detectada»).

### Diagnóstico

Había dos caminos para responder «¿hay fuga ahora?» y no consultaban lo mismo:

1. **El agua y los sensores** pasaban por `fugaSimDe()`, que sí respetaba el interruptor.
2. **El plano y la bitácora** preguntaban a `fugasIniciadas()`, que solo miraba la hora.

Y `simPaso()`, al cruzar la hora del caso, llamaba `marcarFugasReveladas()` sin mirar el
interruptor. Resultado: el agua no se gastaba, pero el clon brillaba.

### Decisión

**Una sola fuente de verdad en el núcleo.** La condición `activo && hora alcanzada` vive en
`fugaEnCurso(activo, hora, segundos)` de `dominio.js`, y `fugaIniciada(id)` delega en ella. No se
parchean `marcarFugasReveladas()` y `simPaso()` por separado: serían dos parches que dejan vivos
a `crearClon()` y a cualquier consumidor futuro de `fugasIniciadas()`.

### Trampa

Apagar el check **no vacía** `Sim.fugasActivas`: el caso se conserva para poder volver a
encenderlo. Todo lo que lea `fugasIniciadas()` hereda la regla; no la vuelvas a comprobar en
cada llamador.

## Bug 2 — encender a media corrida revelaba al instante

### Síntoma

Con la corrida a las 20:00, marcar «Fugas sorpresa» mostraba la anomalía en el acto.

### Diagnóstico

Las horas del caso son fijas, entre 08:00 y 18:00 (`generarCasoFuga`, `8 + ((floor(base/7) +
i*5) % 11)`), y `fugaIniciada()` comparaba la hora del caso contra el tiempo absoluto: a las
20:00 cualquier hora 8–18 «ya pasó», así que la fuga nacía vencida.

### Decisión

**La hora sigue siendo del caso; el día se elige al armarlo.** `generarCasoFuga()` queda puro y
determinista devolviendo horas del día; `inicioFugaDesde(hora, ancla)` de `dominio.js` calcula el
**instante absoluto** de arranque: la próxima vez que el reloj simulado marque esa hora, con día
de por medio si ya pasó.

- `Sim.segInicioFuga` es un `Map<id, segundos>` (antes `horaInicioFuga`), y `fugaIniciada(id)`
  compara `Sim.tiempo` contra ese instante. No se rearma a medianoche.
- `aplicarCasoFuga()` guarda `Sim.fugaAncla` con el `Sim.tiempo` del momento y publica
  `Estado.simFugaAncla`.
- **El ancla se persiste** (`persistirSimulacion`). Si se derivara del tiempo actual, recargar con
  la fuga ya revelada la reprogramaría al día siguiente y la borraría. Sin ancla guardada vale 0,
  que deja las horas del caso como antes.

## Lo que se descartó

- **Comprobar `Sim.fugasActivo` en cada consumidor.** Fue el bug 1: tres copias de la misma
  condición, una olvidada.
- **Sortear un caso nuevo al encender a media corrida**, para que siempre haya una hora por
  delante. Cambia el caso que el usuario ya vio y rompe la reproducibilidad por semilla.
- **Reprogramar a «en N minutos»**. Las horas del caso son parte del contrato determinista (y del
  código de cuatro dígitos); el ancla conserva esa hora y solo elige el día.

## Verificación

- `fugaEnCurso` (apagado, antes/después de la hora, sin hora) e `inicioFugaDesde` están en
  `dominio.test.js`: el primer arreglo llevó la suite a 35 pruebas y el segundo a 39.
- Navegador a 21600×: con el check apagado, correr hasta después de las 18:00 no produce
  `.clon--fuga`, ni «Anomalía detectada», ni «alerta» en los sensores; `#m-fugas` solo cuenta las
  fugas del plano.
- Encender a las 20:00 programa la fuga para el día siguiente; a las 07:00 con un caso de hora 08
  la deja esa misma mañana. La bitácora anota la hora exacta del inicio, también a 3600× y 21600×.
- Recargar antes de la hora reconstruye el mismo `Sim.segInicioFuga`; recargar con la fuga
  revelada no la reprograma.
