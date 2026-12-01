# Plan — el suministro de agua (siete planes en uno)

Este archivo comprime siete planes del mismo tema: **de dónde sale el agua, cuándo entra,
cuánto entra y con qué se ve que no entra**. Todos están implementados y verificados; lo que
sigue es el registro de decisiones, no trabajo pendiente. La descripción vigente del
comportamiento está en `AGENTS.md`, sección «Simulador y tanque».

Los planes originales eran `PLAN-SUMINISTRO-UNICO.md`, `PLAN-SIN-BOMBA.md`,
`PLAN-SUMINISTRO-VARIABLE.md`, `PLAN-ENTRADA-TANQUE.md`, `PLAN-COPY-CORTES.md`,
`PLAN-LLAVE-ENTRADA.md` y `PLAN-ALERTA-SIN-ENTRADA.md`.

## Lo que se pidió

La cadena empezó con una queja sobre los botones de suministro:

> «en el suministro normal, cuando es de madrugada se llenan los tinacos, como en tandeo, por
> el día puede surgir un evento tipo corte de agua, en el cual el tinaco se va a tornar de un
> color naranja que indica que no entra agua, en sí lo que quiero es unificar los botones, pero
> tienes que nerfear el suministro de tandeo, solamente que sea de madrugada».

Y siguió con la bomba:

> «que la bomba sea fija al flujo de agua entrante, si no entra agua, no funciona, si es mejor
> quitarla de la UI/UX mejor […] si no hay entrada de agua: tinaco naranja y muestra alerta de
> que no hay entrada de agua […] que el flujo de agua entrante por el día sea suficiente como
> para que no se estanque en 20 % y no salga de ahí sin ayuda de la bomba».

Después, el profesor pidió ver la entrada (un chorro) y, más tarde, un interruptor que
**permita o niegue** la entrada, con el tinaco en ámbar cuando está cerrado.

## Orden de trabajo (por dependencia, no por fecha)

| # | Plan original | Qué decidió | ¿Sigue vigente? |
| --- | --- | --- | --- |
| 1 | `PLAN-SUMINISTRO-UNICO` | Un solo régimen de madrugada 00–05 a 6 L/min y cortes sorteados; fuera los tres botones `normal`/`tandeo`/`corte` | Sí el régimen y los cortes; **no** su caudal de día (0.1 L/min), ni la bomba, ni el aviso de vacío |
| 2 | `PLAN-ENTRADA-TANQUE` | Chorro visible en el tanque y vaso ámbar cuando no entra agua | Sí, con otro repertorio de grosores (sin bomba) |
| 3 | `PLAN-SIN-BOMBA` | Fuera la bomba; la entrada de día es el **70 %** de la demanda; alerta «No entra agua» | Sí: es la regla que evita el estancamiento en 20 % |
| 4 | `PLAN-SUMINISTRO-VARIABLE` | Meta de llenado por noche (68–100 %), cortes semanales de 2–12 h, corte grave que cruza la medianoche; Compacta a 300 L con lavandería | Sí |
| 5 | `PLAN-COPY-CORTES` | La nota del interruptor se **calcula**, no se escribe | Sí |
| 6 | `PLAN-LLAVE-ENTRADA` (2026-11-24) | Llave de paso separada del escenario de cortes; `estadoSuministro()` como causa única | Sí |
| 7 | `PLAN-ALERTA-SIN-ENTRADA` (2026-11-24) | La alerta mira la causa, no el caudal del instante | Sí |

## Las decisiones que quedaron

1. **Una sola puerta y dos presiones.** `entradaRedLps(horaAbs)` decide todo: de 00:00 a 05:00,
   6 L/min **solo hasta la meta de esa noche**; el resto del día, `flujoDiaLps(demandaBaseDia())`,
   o sea el 70 % de la demanda. Al alcanzar la meta la red se cierra y el chorro se apaga, pero
   el vaso **no** se pinta ámbar: eso es una meta cumplida, no un corte.
2. **Por qué el 70 % y no otro número.** Por debajo del 20 % el consumo humano cae a la mitad,
   así que una fracción de entrega ≤ 0.5 iguala entrada y consumo y el tinaco se queda clavado
   en el umbral para siempre. Cualquier fracción > 0.5 lo saca; 0.7 lo hace con margen en las
   tres viviendas. Un caudal fijo no sirve: deja clavada a la Amplia o siempre llena a la
   Compacta. `dominio.test.js` lo cubre con 184, 448 y 935 L/día.
3. **Sin bomba, para siempre.** Con `entrada = max(red, bomba)`, una bomba acotada por la entrada
   es un no-op y una bomba por encima **inventa agua**. Se borraron `CAUDAL_BOMBA_LMIN`,
   `actualizarBomba()`, `#sim-bomba-*` y `#sim-aviso-vacio`; el tinaco se llena solo de madrugada.
4. **Variación determinista.** `metaNoche(dia, semilla)` (68–100 %, 6 % de noches sin agua y una
   sequía de dos noches en una de cada ocho semanas) y `corteDelDia(dia, semilla)` (0–3 cortes
   por semana, 2–12 h, uno de cada ocho semanas grave de 24 h más su duración, empezando entre
   las 18 y las 20, así que cruza la medianoche). Nada de `Math.random` en el núcleo: la misma
   semilla reproduce la misma corrida.
5. **La llave es del usuario, el corte es de la red.** `#sim-entrada-activo` («Entrada de agua»)
   devuelve 0 en la primera línea de `entradaRedLps()`; `#sim-cortes-activo` sortea fallas.
   `estadoSuministro()` devuelve **una sola causa** (`llave` | `corte` | `red`) y la llave gana
   porque está aguas arriba. Todo lo visible (vaso ámbar, píldora, franja, alerta) se decide con
   esa causa. `dominio.js` no se tocó: la consecuencia física sale sola de devolver 0.
6. **Enclavamiento de presentación.** Con la llave cerrada, `#sim-cortes-activo` se ve apagado y
   **deshabilitado**, y `cambiarCortes()` sale temprano. `Sim.cortesActivo` **no** se toca: la
   preferencia vuelve sola al abrir la llave, sin un campo extra que recuerde «cómo estaba antes».
7. **La alerta mira la causa, no el caudal.** `sinentrada` exige `estadoSuministro() !== 'red'`.
   Con `f.red <= 0` la alerta aparecía cada medianoche con el tinaco lleno —la meta alcanzada cierra
   la red— y desaparecía al empezar una hora pico. El texto cambia según la causa («La llave de
   paso está cerrada.» / «Corte de agua en la red.»).
8. **La nota del interruptor se calcula.** `notaCortes()` lee la semilla y escribe la verdad de
   *esa* corrida: «Esta semana: 2 cortes · el próximo, mañana a las 14:00», «Esta semana no hay
   cortes», «Corte en curso · hasta mañana las HH:00», «Cortes desactivados» y «Entrada cerrada ·
   cortes en pausa». Un texto fijo mentiría en alguna esquina.

## Lo que se descartó y por qué

- **Un botón «cortar ahora»** para forzar la demo: es un control aparte que fija un corte
  temporal sin tocar el calendario; nadie lo pidió.
- **Modelar la presión como variable continua**: el corte es todo o nada y el chorro es simbólico.
- **Pintar el vaso de gris con la llave cerrada**: el gris no está en el sistema de color; el
  ámbar ya significa exactamente «no entra agua» y `data-falta` guarda la causa sin darle color.
- **Un estado nuevo `lleno`/`nivel`** para la meta alcanzada: no hay nada que el usuario deba
  hacer; la franja ya dice «Madrugada · tinaco a su nivel».
- **Un caudal de día fijo** (0.1 L/min): estanca a la vivienda grande o desborda a la chica.
- **Conservar `f.red <= 0` con texto genérico**: un aviso falso sigue siendo falso aunque sea vago.

## Trampas aprendidas

- **El chorro habla de la fuente, no del caudal.** A 1× el día entrega una fracción mínima; un
  chorro proporcional sería invisible. El grosor dice *de dónde viene* el agua (día fino,
  madrugada grueso) y el número exacto vive en `#sim-m-entrada`.
- **La fuente se lee de `f.red`, nunca de `f.entrada`**: con el vaso lleno `simFlujos()` fuerza
  `entrada = consumo` y afirmaría que entra agua que no entra.
- **El ámbar no aparece sin corte ni por el tinaco lleno.** En pausa tampoco: la señal depende
  de la causa, no del reloj.
- **El tinaco seco no oscila.** La simulación no se pausa ni dice «Tanque vacío»: `escasez` topa
  el consumo en lo que entra y los sensores suman eso.
- **Cambiar el texto de una nota fija es cambiar una mentira por otra.** Si el dato depende de la
  semilla, se calcula.

## Evidencia

- `npm test` cubre `evaluarAhorro` (borde del 20 %, banda del 25 %), la invariante del día
  (`flujoDiaLps` > 0.5 × demanda para 184/448/935 L/día), `metaNoche`, `corteDelDia`, `enCorte`
  y `fugaEnCurso`.
- Verificación manual de cada plan en su momento, con las comprobaciones que quedaron como
  viñetas en `AGENTS.md` § Verificación: entrada de 6.00 L/min a las 00:00, corte con el vaso
  lleno, meta alcanzada sin alerta, llave cerrada con y sin corte, enclavamiento del interruptor
  de cortes y reinicio que sortea otra semilla.
