# 04 · Matriz de trazabilidad

Fase F4. Cierra el conjunto: todo lo dibujado en F1, F2 y F3 se amarra aquí
contra una función real de `app.js`/`dominio.js` y contra una región del DOM.

**Regla de la matriz:** si una fila no puede citar función y nodo, el diagrama
está inventando algo y hay que corregir el diagrama, no la fila.

Los números de línea corresponden al código al 2026-11-08 y se mueven con
cualquier refactor. Son una pista para el profesor, no un contrato: la fuente
de verdad es el nombre de la función. Para localizarla de nuevo:

```
grep -nE '^(async )?function (renderDashboard|simPaso|...)' app.js
```

---

## 1. Casos de uso ↔ función ↔ pantalla ↔ proceso ↔ estado

`UC-nn` remite a `01-casos-de-uso.puml`; `P#` a `02-dfd.puml`; `E#` a
`03-estados.puml`. «Pantalla» es la región del DOM que el caso produce, no una
ruta: la app es una sola página con dos vistas alternadas por `hidden`.

### Los 13 casos de uso de la figura

La figura dibuja **13 cajas** que agrupan los 24 casos originales por intención
del usuario, no por botón. Las filas de abajo siguen usando `UC-nn` para que el
detalle siga siendo verificable: cada caja consolidada absorbe estas.

| Caja en la figura | Absorbe |
|---|---|
| Elegir o cambiar vivienda | UC-01, UC-02 |
| Consultar el resumen de la casa | UC-03 |
| Consultar el plano y su gasto | UC-04 |
| Consultar el diagnóstico | UC-07, UC-08 |
| Consultar catálogo e información | UC-05, UC-06 |
| Exportar reporte o gráfico | UC-09, UC-10 |
| Consultar la guía de uso | UC-11 |
| Ir al simulador | UC-12 |
| Controlar la simulación | UC-13, UC-14, UC-15, UC-16 |
| Configurar cortes y fugas | UC-17, UC-18 |
| Consultar sensores y bitácora | UC-19, UC-20, UC-21 |
| Finalizar sesión y ver el resumen | UC-22, UC-23 |
| Persistir y restaurar | UC-24 |

Se fusionaron porque veinticuatro cajas no informan: marean. La única que se
mantuvo separada pese a no ser del usuario es **UC-24**, porque la ejecuta el
Navegador y quitarla dejaba al actor sin ninguna asociación.


### Módulo A — Vivienda

| UC | Caso de uso | Disparador | Función(es) | Pantalla | DFD | Estado |
|---|---|---|---|---|---|---|
| UC-01 | Elegir vivienda en el onboarding | `.perfil-opcion[data-perfil]` | `elegirVivienda` 2672 → `crearCasa` 2695 → `generarPlantilla`, `recalcularUsosPorNivel`, `simReiniciar` | `#modal-onboarding` → `#vista-constructor` | P1, P2 | E1 |
| UC-02 | Cambiar vivienda con confirmación | `#btn-cambiar-casa` 3054 | `cambiarVivienda` 2921 → `modalConfirm` 1227 → `abrirOnboarding` 2679 → `location.reload()` | `.banda-resumen` → modal → onboarding | P1, P8 | E1 |
| UC-03 | Consultar resumen de la vivienda | pasivo (repintado del `Proxy`) | `renderDashboard` 784 → `renderAlerta` 662 → `generarRecomendacion` 561 | `.banda-resumen` | P2, P3 | E3 |
| UC-04 | Consultar plano y gasto por aparato | pasivo | `crearClon` 1543, `litrosTotales` 474 | `#plano` | P2, P3 | — |

`UC-03` incluye a `UC-08` porque `renderDashboard` llama a `renderAlerta`, y
`renderAlerta` llama a `generarRecomendacion`. La recomendación no es un caso
aparte en la práctica: es parte del resumen y se vuelve a generar dentro del PDF.

### Módulo B — Consulta y diagnóstico

| UC | Caso de uso | Disparador | Función(es) | Pantalla | DFD | Estado |
|---|---|---|---|---|---|---|
| UC-05 | Consultar catálogo | `details#catalogo` | `construirPaleta` 1430 | `#paleta` | P3 | — |
| UC-06 | Consultar información de un dispositivo | `.item__info` | `abrirInfoDispositivo` 1481 | `#modal-info` | P3 | — |
| UC-07 | Consultar diagnóstico de consumo | pasivo | `renderTopTipos` 731, `actualizarGrafico` 903 (Chart.js) | `#diag-consumo` | P3 | — |
| UC-08 | Consultar recomendación | incluido en UC-03/UC-07 | `generarRecomendacion` 561 | `#alerta` + `#alerta-rec-detalle` | P3 | — |
| UC-09 | Exportar reporte PDF | `#btn-pdf` 1106 | `exportarPDF` 959 (jsPDF, CDN) | descarga de archivo | P7 | — |
| UC-10 | Exportar gráfico PNG | `#btn-png` 1120 | `exportarPNG` 1108 (canvas de Chart.js) | descarga de archivo | P7 | — |
| UC-11 | Consultar guía de uso | `#btn-ayuda` 3087 | `trapaFoco` 3071 + cierre con Escape/fondo | `#modal-ayuda` | P3 | — |

`UC-09` incluye a `UC-07`: el PDF no captura la pantalla, vuelve a calcular el
diagnóstico y a generar su propia recomendación con los mismos datos.

### Módulo C — Simulación

| UC | Caso de uso | Disparador | Función(es) | Pantalla | DFD | Estado |
|---|---|---|---|---|---|---|
| UC-12 | Ir al simulador | `#btn-ir-simulador` 3106 | `mostrarVistaAvanzada` 2963 | `#vista-simulador` | P4 | E2 |
| UC-13 | Iniciar la simulación | `#sim-play` 2504 | `simIniciar` 2336 | barra de sesión | P4 | E2 |
| UC-14 | Pausar la simulación | `#sim-play` 2504 | `simPausar` 2357 | barra de sesión | P4 | E2 |
| UC-15 | Ajustar la velocidad | `#sim-vel` 2510 | `Sim.velocidad` + `Estado.simVelocidad` (1× a 21600×); `simPaso` la relee en cada fotograma, no reinicia el bucle | barra de sesión | P4 | — |
| UC-16 | Reiniciar la simulación | `#sim-reset` 2505 | `simReiniciar` 2368 | barra de sesión, tanque, bitácora | P4 | E2, E5 |
| UC-17 | Activar o desactivar cortes | `#sim-cortes-activo` 2514 | `cambiarCortes` 1850 → `corteDelDia` 358, `enCorte` 398, `corteActivo` 1687 | franja de suministro | P4 | E4 |
| UC-18 | Activar o desactivar fugas sorpresa | `#sim-fugas-activo` 2541 | `aplicarCasoFuga` 1820 → `casoFugaAleatorio` 1812, `inicioFugaDesde` 513, `fugaEnCurso` 490 | franja de suministro y fugas | P4 | E5 |
| UC-19 | Consultar sensores | pasivo | `renderSensores` 2094, `flujosPorHabitacion` 2067, `dispositivoPicoDeSala` | `#sensores-panel` | P5 | E3 |
| UC-20 | Consultar bitácora | `details#bitacora` | `detectarEventos` 1907, `registrarEvento` 1890 | `#bitacora` | P6 | E3, E4 |
| UC-21 | Consultar la nota de fugas | `#sim-fugas-ayuda` | `notaDe` 2526, `cerrarNotasSim` 2530 | `#sim-nota` | P3 | — |
| UC-22 | Finalizar sesión y ver resumen | `#sim-finalizar` 2506 | `simPausar` 2357 → `mostrarResumenSimulacion` 2408 | `#modal-resumen` | P3, P6 | E2, E5 |
| UC-23 | Ver la fuga en el plano | `#resumen-ver-plano` 3123 | abre el piso de la fuga y enfoca el clon (`.destacado`) | `#plano` | P3 | — |
| UC-24 | Persistir y restaurar | cambio del `Proxy` · `beforeunload` · `visibilitychange` | `guardarEstado` 191, `persistirSimulacion` 2606, `cargarEstado` 258, `sincronizarSimDesdeEstado` 2634 | ninguna (invisible) | P8 | E1, E2 |

`UC-23` extiende a `UC-22`: sin resumen abierto no existe el botón.

---

## 2. Procesos del DFD ↔ funciones

Sirve de control cruzado con `00-glosario.md` §2: si un proceso no tiene al
menos dos funciones detrás, es un proceso inventado.

| P | Proceso | Funciones | Disparado por |
|---|---|---|---|
| P1 | Gestionar vivienda | `elegirVivienda`, `crearCasa`, `generarPlantilla`, `vaciarCasa`, `cambiarVivienda` | UC-01, UC-02 |
| P2 | Calcular demanda | `baseUso`, `repartirCuota`, `recalcularUsosPorNivel`, `litrosTotales`, `resumenPorSala` | UC-03, UC-04, P4 |
| P3 | Presentar diagnóstico | `resumenPorTipo`, `renderTopTipos`, `actualizarGrafico`, `generarRecomendacion`, `renderAlerta`, `crearClon` | UC-03 a UC-08, UC-11, UC-21, UC-22 |
| P4 | Simular el día | `simPaso`, `simFlujos`, `entradaRedLps`, `metaDeLaNoche`, `evaluarAhorro`, `fugaEnCurso`, `simRender` | UC-13 a UC-18 |
| P5 | Repartir a sensores | `flujosPorHabitacion`, `renderSensores`, `dispositivoPicoDeSala` | UC-19 |
| P6 | Registrar eventos | `detectarEventos`, `registrarEvento`, `marcarFugasReveladas` | UC-20, UC-22 |
| P7 | Exportar | `exportarPDF`, `exportarPNG`, `textoPlano` | UC-09, UC-10 |
| P8 | Persistir y restaurar | `guardarEstado`, `persistirSimulacion`, `cargarEstado`, `sincronizarSimDesdeEstado` | UC-24 |

---

## 3. Máquinas de estado ↔ guarda

Cada transición de `03-estados.puml` se apoya en una guarda concreta. Esta es
la lista para responder «¿y esto dónde se decide?».

| E | Máquina | Guarda de la transición | Dónde |
|---|---|---|---|
| E1 | Vivienda | `onboardingCompletado` al cargar | `cargarEstado` 258 → `iniciarApp` 2940 |
| E1 | Vivienda | borrado de `v3` + recarga | `cambiarVivienda` 2921 |
| E2 | Sesión | `simCorriendo` al restaurar | `sincronizarSimDesdeEstado` 2634 |
| E2 | Sesión | etiquetas «Listo / En marcha / En pausa» | `renderEstadoSesion` 2180 |
| E2 | Sesión | el botón Finalizar se oculta al pausar | `simPausar` 2357 (`#sim-finalizar` 2364) |
| E3 | Tinaco | entrada en 20 %, salida en 25 % | `evaluarAhorro` `dominio.js` 260 |
| E3 | Tinaco | `escasez = entrada / demanda` | `simFlujos` 2012 |
| E3 | Tinaco | vacío con histéresis (0 → recupera en 20 %) | `detectarEventos` 1907 |
| E4 | Suministro | `nivel < meta − 0,5` durante la madrugada | `entradaRedLps` 1625 |
| E4 | Suministro | meta del día desde la semilla | `metaDeLaNoche` 1619, `metaNoche` `dominio.js` 330 |
| E4 | Suministro | corte en curso (hoy y ayer) y ámbar | `enCorte` `dominio.js` 398, `hayCorte` 1612 |
| E5 | Fuga | instante absoluto de inicio por aparato | `aplicarCasoFuga` 1820, `inicioFugaDesde` `dominio.js` 513 |
| E5 | Fuga | interruptor manda sobre el caso sorteado | `fugaEnCurso` `dominio.js` 490 |

---

## 4. Invariantes ↔ dónde se verifican

| Regla | Enunciado corto | Se verifica en |
|---|---|---|
| B1 | Suma de sensores = consumo × 60 (± 0,001 L/min) | `flujosPorHabitacion` 2067 vs `simFlujos` 2012; multiplica ambos por `escasez` |
| B2 | Repartir no cambia el total de la casa | `repartirCuota` `dominio.js` 534 + `dominio.test.js` |
| B3 | Las fugas no se ahorran ni se reparten | `simFlujos` 2012 (el factor 0,5 no toca `fugasDia`) |
| B4 | Entrada de día (0,7) > factor de ahorro (0,5) | `flujoDiaLps` `dominio.js` 422 + test con 184/448/935 L/día |
| B5 | Corte ≠ tinaco lleno | `simRender` 2204 (`estado`), ámbar solo con `hayCorte` 1612 |
| B6 | Tinaco seco no detiene la sesión | `simPaso` 2293 + `escasez` en `simFlujos` 2012 |
| B7 | La meta de la noche no se persiste | `persistirSimulacion` 2606 no la escribe; se deriva de `simSemillaCortes` |
| B8 | Nada de `Math.random` en el núcleo | `mezclarSemilla` `dominio.js` 308; `casoFugaAleatorio` 1812 usa el código guardado |

---

## 5. Lo que la matriz NO cubre, a propósito

Sirve para defender el alcance: estos casos **no existen** y por eso no hay
diagrama que los muestre. Si aparecen en una pregunta, la respuesta es «se
eliminó», no «falta».

| Ausente | Por qué |
|---|---|
| Agregar, mover, borrar o configurar aparatos | El plano es inmutable: viene de la plantilla y no se edita |
| Elegir eficiencia por aparato | La cuota la decide `PROMEDIOS` por nivel de vivienda |
| Recibo mensual o comparativa de consumo | Comparar un plano inmutable contra una cifra fija daba contradicciones |
| Modo de suministro (`normal`/`tandeo`/`corte`) y bomba | Un solo régimen: red de día al 70 % y madrugada hasta la meta |
| Estado «Tanque vacío» como pausa | La corrida sigue; la escasez topa el consumo |
| Inicio de sesión, cuentas, servidor | Todo vive en `localStorage` del navegador |

---

## 6. Cómo se comprueba la matriz

1. Cada función citada existe: `grep -nE 'function (renderDashboard|simPaso|fugaEnCurso)' app.js dominio.js`.
2. Cada nodo citado existe en la vista: `grep -n 'id="sim-fugas-activo"' index.html`.
3. Cada `UC-nn` de `01-casos-de-uso.puml` aparece una sola vez en §1.
4. Cada `P#` del DFD aparece en §2 con al menos dos funciones.
5. Cada transición de `03-estados.puml` tiene guarda en §3.

Si un diagrama y esta tabla se contradicen, gana la tabla y se corrige el
diagrama: la tabla se puede ejecutar contra el código, el dibujo no.
