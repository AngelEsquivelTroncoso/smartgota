# F4 — Trazabilidad

Puente entre las figuras funcionales y el código. Cada caja de cada figura tiene aquí su
función y su lugar en la pantalla; cada fila apunta a una caja que existe.

**Regla de conflicto:** si esta tabla y una figura se contradicen, gana la tabla y la
figura se corrige. Las líneas son una pista fechada (2026-11-30), no un contrato: el
contrato es el nombre de la función. Al mover código, se actualiza la línea, no la fila.

El vocabulario técnico vive aquí y en el anexo, nunca en las figuras.

---

## 1. Fig. 1 — Mapa de funcionalidad

| Meta | Absorbe | Funciones | Pantalla | DFD | Estado |
|---|---|---|---|---|---|
| CU-1 Elegir mi vivienda | UC-01, UC-02 | `elegirVivienda` 3583, `crearCasa` 3606, `generarPlantilla` 3670, `vaciarCasa` 3638, `cambiarVivienda` 3832, `abrirOnboarding` 3590 | `#modal-onboarding`, `#btn-cambiar-casa` | P1, F01–F03 | — |
| CU-2 Ver mi casa y cuánta agua consumo | UC-03, UC-04 | `renderDashboard` 926, `litrosTotales` 483, `resumenPorSala` 501, `resumenFugas` 489, `resumenConsumido` 828, `enVivo` 807 | `#m-litros`, `#plano`, `#plano-nota`, `#m-fugas` | P2, P3, F07–F08, F20, F53 | Tinaco: entrada |
| CU-3 Entender en qué se va el agua | UC-05 a UC-08 | `resumenPorTipo` 739, `renderTopTipos` 747, `actualizarGrafico` 1098, `generarRecomendacion` 583, `renderAlerta` 678 | `#diag-consumo`, `#grafico-consumo`, `#alerta` | P3, F07–F08 | — |
| CU-4 Llevarme un reporte | UC-09, UC-10 | `exportarPDF` 1568, `exportarPNG` 1704 | `#btn-pdf`, `#btn-png` | P5, F15–F18 | — |
| CU-5 Simular un día | UC-12 a UC-16 | `simIniciar` 3229, `simPausar` 3251, `simPaso` 3173, `simRender` 3075, `simReiniciar` 3262 | `#sim-play`, `#sim-reset`, `#sim-vel`, `#sim-tanque` | P4, F09–F14 | Tinaco, suministro |
| CU-6 Programar cortes de agua | UC-17 | `cambiarCortes` 2688, `notaCortes` 2568, `corteActivo` 2459 | `#sim-cortes-activo`, `#sim-cortes-nota` | P4, F33 | Suministro: corte |
| CU-7 Descubrir una fuga oculta | UC-18 a UC-21, UC-23 | `aplicarCasoFuga` 2658, `casoFugaAleatorio` 2650, `fugaIniciada` 530, `marcarFugasReveladas` 2618, `renderSensores` 2965, `notaDe` 3430 | `#sim-fugas-activo`, `#sim-fugas-ayuda`, `#sensores-lista` | Nivel 1: P4, F13. Nivel 2: F37, F43, F46 | Fuga |

Relaciones del mapa:

| Relación | Por qué es cierta | Dónde |
|---|---|---|
| `CU-6 ..> CU-5 : <<extend>>` | Los cortes solo afectan al día que se está simulando: sin simulación no hay nada que cortar | `cambiarCortes` 2688, `corteActivo` 2459 |
| `CU-7 ..> CU-5 : <<extend>>` | La fuga oculta solo aparece si el día se está simulando: es condicional, no obligatoria | `simPaso` 3173, `marcarFugasReveladas` 2618 |

**CU-2 ya no incluye a CU-1.** Ver la casa no incluye elegirla: la vivienda es
precondición, y si no hay ninguna el sistema abre el onboarding antes de mostrar nada. Un
`include` ahí afirmaría que cada consulta vuelve a elegir la casa, y eso es falso.

**El cierre de la sesión vive en un solo nivel.** La Fig. 1 ya no declara «Cerrar la
sesión»: sería una octava meta que extiende «Simular un día», mientras la Fig. 7 la dibuja
como S3. Se deja S3 con su `<<extend>>` en el detalle y la matriz conserva
`mostrarResumenSimulacion` en esa fila, sin duplicar la meta en la vista general.

El caso de uso de la guía queda fuera del mapa: es ayuda, no un objetivo. Su código vive en
`#btn-ayuda` → `trapaFoco` 3929 y se documenta en el anexo.

## 2. Figs. 2, 3a y 3b — Flujo de la información

| Hoja | Proceso | Funciones | Almacén que escribe | Flechas |
|---|---|---|---|---|
| 3a | 1 Registrar la vivienda | `elegirVivienda` 3583, `crearCasa` 3606, `generarPlantilla` 3670, `vaciarCasa` 3638 | D1 | F01–F03 |
| 3a y 3b | 2 Estimar el consumo | `recalcularUsosPorNivel` 455, `baseUso` 718 (dominio), `repartirCuota` 534 (dominio), `litrosTotales` 483, `resumenPorSala` 501, `resumenFugas` 489, `resumenConsumido` 828, `repartirAcumulado` 683 (dominio), `pesoAcumulado` 652 (dominio) | D1 | F04–F07, F09, F15, F20, F53 |
| 3a | 3 Priorizar y recomendar | `renderDashboard` 926, `renderAlerta` 678, `resumenPorTipo` 739, `renderTopTipos` 747, `actualizarGrafico` 1098, `generarRecomendacion` 583 | — | F07 → F08 |
| 3b | 4 Simular el día | `simPaso` 3173, `simFlujos` 2883, `entradaRedLps` 2386, `metaDeLaNoche` 2380, `corteActivo` 2459, `evaluarAhorro` 260 (dominio), `flujosPorHabitacion` 2938, `renderSensores` 2965, `detectarEventos` 2768, `registrarEvento` 2751 | D2, D1 | F10–F14, F19, F21 |
| 3b | 5 Generar el reporte | `exportarPDF` 1568, `exportarPNG` 1704 | — | F15–F18 |

La hoja 3a dibuja F01–F08 y F20; la 3b, F09–F19 y F21. D1 se repite en las dos porque en 3a se
escribe y en 3b se lee; el proceso 2 también aparece en 3b, marcado como «viene de la hoja 1»,
porque es quien entrega la demanda del día al simulador. El proceso 3 se llama **Priorizar y
recomendar** y no «Mostrar el consumo»: sí transforma —ordena los tipos, elige el mayor y
redacta el consejo—, y «mostrar» describía la pantalla.

Almacenes:

| Almacén | Dónde vive | Quién lo escribe |
|---|---|---|
| D1 Vivienda y sesión | `Estado` (Proxy) + `localStorage['smartgota:estado:v3']` | `guardarEstado` 195, `persistirSimulacion` 3510 |
| D2 Simulación en curso | objeto `Sim`, fuera del Proxy | `simPaso` 3173, `renderSensores` 2965 |
| D3 Catálogo y promedios | `CATALOGO`, `PROMEDIOS`, `TASAS_FUGA`, `PESOS_HORA` | nadie: solo lectura |

La lectura al arrancar es `cargarEstado` 264 → `sincronizarSimDesdeEstado` 3540. La
asimetría del ancla (D1 recibe `simFugaAncla` solo al cerrar la pestaña) se explica en
`02-dfd-datos.md` §10.

## 3. Fig. 7 — Detalle de «Simular un día»

La figura bajó de seis cajas a tres: las cuatro acciones del reloj persiguen un solo
objetivo y un botón no es un caso de uso.

| Sub-meta | Absorbe | Funciones | Pantalla |
|---|---|---|---|
| S1 Continuar el día a mi ritmo | iniciar, pausar, reanudar, cambiar velocidad y reiniciar | `simIniciar` 3229, `simPausar` 3251, `simPaso` 3173, `simReiniciar` 3262, `pintarBotonPlay` 3224 | `#sim-play`, `#sim-vel`, `#sim-reset` |
| S2 Enterarme de lo que pasa en cada habitación | ver el caudal por cuarto | `flujosPorHabitacion` 2938, `renderSensores` 2965, `dispositivoPicoDeSala` 2863 | `#sensores-lista` |
| S3 Cerrar la sesión y llevarme el resumen | terminar la simulación | `mostrarResumenSimulacion` 3311 | `#sim-finalizar`, `#modal-resumen-simulacion` |

Relaciones internas: `S2 ..> S1 : <<include>>` (los caudales solo existen mientras el día
corre) y `S3 ..> S1 : <<extend>>` (cerrar es opcional y extiende al día que se está
simulando). Esta última se dibuja solo aquí: la Fig. 1 ya no repite la meta de cierre.

## 4. Fig. 8 — Detalle de «Simular el día» en el DFD

| Proceso del nivel 2 | Funciones | Entra | Sale |
|---|---|---|---|
| 4.1 Estimar la demanda del día | `simFlujos` 2883 (tramo humano), `evaluarAhorro` 260 (dominio) | F30, F31, F46, F50 | F32 |
| 4.2 Calcular el agua que entra | `entradaRedLps` 2386, `metaDeLaNoche` 2380, `corteActivo` 2459, `flujoDiaLps` 422 (dominio) | F33, F47, F51 | F34, F40 |
| 4.3 Actualizar el tinaco | `simPaso` 3173, `simFlujos` 2883 (escasez), `simRender` 3075 | F32, F34, F35, F49 | F31, F36, F38, F39, F42, F45, F47 |
| 4.4 Repartir el consumo por habitación | `flujosPorHabitacion` 2938, `renderSensores` 2965 | F36, F52 | F37 |
| 4.5 Anotar y resumir la sesión | `detectarEventos` 2768, `registrarEvento` 2751, `renderBitacora` 2825, `mostrarResumenSimulacion` 3311 | F39, F40, F48 | F41, F43, F44 |

Las cuatro flechas que salen hacia la persona (F37, F42, F43 y F44) suman lo mismo que las
flechas F13 y F19 de la hoja 3b: caudal, tinaco, avisos y resumen. El reporte (F18) no
aparece aquí porque el proceso 5 no se descompone.

La capacidad que la hoja 3b entrega en F10 llega al nivel 2 por F49 (`D1 → 4.3`) y sigue
hacia 4.2 dentro de F47: así el proceso 4.2 compara el nivel con la meta sin una flecha
directa que duplique el dato. F50 y F51 sacan de D3 las reglas que antes solo estaban en el
diccionario; F52 conecta el consumo por aparato de D1 con el reparto por habitación.

## 5. Figs. 4, 5 y 6 — Estados

### Tinaco (Fig. 4)

| Estado o guarda | Dónde se ve o se decide |
|---|---|
| Con reserva | `#sim-pct`, clase `.tanque` sin `critico` |
| Nivel bajo: la casa ahorra | `evaluarAhorro` 260 (dominio) se activa en ≤ 20 %; `simRender` 3075 marca `critico` |
| Sale del ahorro | `evaluarAhorro` con `activoPrevio`: no se apaga hasta superar el 25 %, y esa banda es la histéresis |
| Sin agua | `simFlujos` 2883 con nivel 0 y `escasez`; estado `vacio` |
| Salto a velocidad alta | `simPaso` 3173 integra tramos de hasta una hora simulada |

### Suministro (Fig. 5)

| Estado o guarda | Dónde se ve o se decide |
|---|---|
| De día | `entradaRedLps` 2386 devuelve la fracción del día; `etiquetaSuministro` 2478 |
| Madrugada llenando | `entradaRedLps` 2386 en 00:00–05:00 con nivel bajo la meta |
| Madrugada en su meta | `metaDeLaNoche` 2380: alcanzada la meta la red devuelve 0, sin corte |
| Noche sin meta (0 %) | `metaDeLaNoche` 2380 devuelve 0 en una de cada diecisiete noches; el tinaco ya está en meta y pasa de `Dia` a `EnMeta` sin entrar a `Llenando` |
| Vuelve a llenar de madrugada | `entradaRedLps` 2386 reabre el grifo mientras el nivel esté por debajo de la meta: si se gasta agua, la red regresa |
| Corte | `corteActivo` 2459, `hayCorte` 2364; `enCorte` 398 (dominio) mira el día y el anterior |
| Empieza un corte | `corteDelDia` 358 (dominio): arranca entre 07:00 y 21:00, nunca de madrugada |
| Termina de madrugada | `enCorte` 398 con el corte grave de 24 h adicionales |

### Fuga (Fig. 6)

| Estado o guarda | Dónde se ve o se decide |
|---|---|
| Apagada | `Sim.fugasActivo` en falso; `limpiarFugasReveladas` 2637 |
| Programada | `aplicarCasoFuga` 2658, `casoFugaAleatorio` 2650, `inicioFugaDesde` 513 (dominio) |
| En curso | `fugaIniciada` 530, `fugaEnCurso` 490 (dominio), `marcarFugasReveladas` 2618 |
| Segunda fuga | `generarCasoFuga` 766 (dominio): último dígito 8 o 9 deja dos fugas |
| Reiniciar con el interruptor apagado | `simReiniciar` 3262 solo arma el caso si el interruptor está encendido |

## 6. Invariantes y dónde se comprueban

| # | Invariante | Comprobación |
|---|---|---|
| B1 | La suma de sensores coincide con el consumo | `flujosPorHabitacion` 2938 multiplica por `escasez` y el mismo factor de ahorro; `dominio.test.js` |
| B2 | Repartir no cambia el total | `repartirCuota` 534 (dominio), `dominio.test.js` |
| B3 | Las fugas no se ahorran ni se reparten | `simFlujos` 2883 aplica el factor solo al tramo humano |
| B4 | La entrada de día supera el consumo con ahorro | `dominio.test.js` con 184, 448 y 935 L/día |
| B5 | La red cerrada no es un corte | `etiquetaSuministro` 2478 y `data-entrada`; el ámbar solo con `hayCorte` |
| B6 | El tinaco seco no detiene la simulación | `simFlujos` 2883 con `escasez`; no hay estado «pausado por vacío» |
| B7 | La meta no se guarda | `guardarEstado` 195 no escribe la meta; se recalcula con semilla y día |
| B8 | El núcleo no usa azar | `dominio.js` sin `Math.random`; `dominio.test.js` |
| B9 | La vista no mezcla dos números | con corrida, la dona, las barras y las habitaciones suman `Sim.consumoDia`; sin corrida suman la demanda (`resumenConsumido` 828) |

## 7. Nodos citados

Todos existen hoy en `index.html`: `#modal-onboarding`, `#btn-cambiar-casa`, `#m-litros`, `#plano`,
`#plano-nota`, `#m-fugas`, `#diag-consumo`, `#grafico-consumo`, `#alerta`, `#btn-pdf`, `#btn-png`,
`#sim-play`, `#sim-reset`, `#sim-vel`, `#sim-tanque`, `#sim-pct`, `#sim-cortes-activo`, `#sim-cortes-nota`,
`#sim-fugas-activo`, `#sim-fugas-ayuda`, `#sensores-lista`, `#sim-finalizar`,
`#modal-resumen-simulacion`, `#btn-ayuda`.

## 8. Alcance excluido

No se documenta como funcionalidad, y su lugar es el anexo técnico:

- La guía de uso y el atrapado de foco de los modales.
- La persistencia como proceso: es una propiedad del almacén D1.
- El detalle de la retícula del plano y el catálogo, que son presentación.
- Los modos de fallo del almacenamiento, salvo la frase «la aplicación sigue funcionando
  sin guardar» del diccionario.
