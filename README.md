# SmartGota (TI2)

Simulador educativo de consumo de agua de una vivienda. La app propone el flujo **“El Detective del Agua”**: crear una casa inicial, ver cuánto consume por tipo de aparato y simular cómo se vacía y se llena el tinaco a lo largo del día, cazando fugas sorpresa.

Es un proyecto web estático: `index.html` + `styles.css` + `dominio.js` + `app.js`. No requiere servidor, build ni backend; la interfaz y el código están en español.

## Cómo ejecutar

1. Abre `index.html` directamente en el navegador (`file://` funciona).
2. Si no existe una casa guardada, la app muestra el onboarding para crear una.
3. Para empezar de cero, usa **Cambiar vivienda** (el botón con borde junto a Personas y Tinaco en “Mi casa”). La app borra también los datos antiguos y vuelve a abrir el onboarding.

Internet solo es necesario para el gráfico (Chart.js) y la exportación PDF (jsPDF), que se cargan desde CDN. El resto funciona sin conexión.

Para instalar el proyecto en otra computadora (o pasárselo a un compañero), la guía paso a paso está en [`GUIA-EQUIPO.md`](GUIA-EQUIPO.md).

## Qué puedes hacer

- Crear una vivienda inicial eligiendo el tamaño (Compacta, Estándar o Amplia): la casa nace con personas y capacidad del tinaco ya preconfiguradas y fijas (no se editan).
- Ver el plano de la casa (inmutable): pisos, habitaciones y dispositivos vienen de la plantilla según el tamaño elegido.
- Consultar el catálogo de dispositivos (ducha, inodoro, lavabo, tina, lavadora, lavavajillas, filtro, grifo, aire lavado y fugas) y ver en el plano el consumo estimado de cada aparato; el consumo se estima según el tamaño de la vivienda y el tipo de habitación.
- Revisar el consumo por tipo de dispositivo, el mayor gasto y el porcentaje del tinaco.
- Simular el suministro de agua y el tinaco en tiempo real.
- Revisar sensores virtuales de flujo por habitación.
- Exportar un reporte PDF o descargar el gráfico como PNG.

## Las dos vistas

### Mi casa

Reúne el resumen, el constructor y el diagnóstico:

- **Resumen:** consumo diario (con su equivalente mensual) y pérdida por fugas. Personas y capacidad del tinaco se muestran fijas, definidas por el tipo de vivienda.
- **Constructor:** catálogo informativo de dispositivos agrupado en **Baño**, **Cocina y lavandería** y **Casa y exterior**, y el plano inmutable con pisos, habitaciones y dispositivos; el color de cada habitación indica su consumo.
- **Diagnóstico:** vista única, sin pestañas: mayor consumo, porcentaje del tinaco, consumo mensual, y la dona de consumo por tipo de dispositivo con su lista del mismo color (la dona no lleva leyenda aparte).
- **Acciones:** al pie del diagnóstico, dos botones visibles exportan el **Reporte PDF** y descargan el **Gráfico PNG**. Para empezar de cero (o cambiar de tamaño de vivienda) está **Cambiar vivienda**, el botón con borde de la banda de resumen.
- **En vivo:** con la simulación corriendo, las cifras, el plano, la dona y las barras muestran lo consumido **hoy** desde las 00:00 simuladas, no el estimado diario. Reiniciar la simulación devuelve el estimado.

La recomendación principal aparece plegada para no saturar la pantalla. El botón **Simular el día** cambia a la vista del simulador.

### Simulador

- **Suministro:** un solo régimen. De madrugada la red entra a 6 L/min hasta llenar el tinaco a la meta de esa noche (entre 68 % y 100 %, y a veces no hay agua); el resto del día entrega el 70 % de la demanda diaria, así que el nivel baja con el uso y se recupera por la noche.
- **Dos interruptores, no modos:** **Entrada de agua** es la llave de paso (cerrada, no entra nada) y **Cortes de agua** sortea cortes deterministas por semana, incluidos los graves de más de un día. El estado del agua se lee al pie de la banda, y la nota del interruptor anuncia cuándo es el próximo corte.
- **Tanque:** vaso con marcas de nivel cada 25 % y la línea del 20 %, con las tres cifras (nivel, consumo y entrada) pegadas debajo. La simulación se puede iniciar, pausar, reiniciar o finalizar.
- **Ahorro con el tinaco bajo:** con el nivel al 20 % o menos los aparatos consumen la mitad (vuelve a la normalidad al superar el 25 %). Las fugas no se reducen: una fuga sigue perdiendo su caudal completo. La alerta y la bitácora explican el cambio.
- **Velocidad:** de 1× a 21600× para recorrer el día simulado.
- **Fugas sorpresa:** un interruptor en el simulador esconde una o dos fugas en aparatos al azar; el botón “?” explica cómo funciona y apagarlo deja una corrida limpia.
- **Hallazgo:** la primera anomalía abre los sensores y marca el aparato en el plano; el resumen de sesión lista la fuga, lo perdido y un botón para verla.
- **Sensores:** fila por habitación con flujo normal, hora pico, fuga, sin suministro o sin consumo.
- **Tanque vacío:** la simulación **no** se pausa. Con el tinaco seco la casa consume solo lo que la red alcanza a entregar y los sensores siguen sumando ese consumo; el tiempo sigue corriendo.
- **Resumen de sesión:** se abre con **Finalizar** y usa el consumo acumulado, no solo la diferencia de nivel del tanque.

## Onboarding y plantillas

El onboarding es de selección directa: muestra solo tres tarjetas de vivienda (Compacta, Estándar, Amplia), cada una con una ilustración de la casa y del tinaco, y al elegir una crea la casa al instante con valores preconfigurados:

- **Personas:** 2, 4 o 5 según el tamaño.
- **Capacidad del tinaco:** según la cantidad de personas.

La casa inicial se genera con una plantilla. El tamaño define tanto la vivienda inicial como los promedios de consumo: minutos de ducha, descargas del inodoro, cargas de lavadora o lavavajillas, etc. No se piden esos valores por dispositivo y la eficiencia no se edita: el plano solo muestra la cifra estimada de cada aparato. Si cambias las personas, los usos se recalculan: cada uso (ducha, inodoro, lavabo de baño) es una sola cuota para la casa que se reparte entre los aparatos según el rol de su baño (principal, secundario o medio); el lavabo de cocina es un uso aparte del hogar.

Cada habitación guarda su tipo (recámara, baño, cocina, sala, comedor, lavandería, patio, estudio) y su rol (principal, secundario o medio en los baños). El nombre es solo una etiqueta: el cálculo del consumo depende del tipo y del rol, no de cómo se llame la habitación.

La capacidad del tinaco es fija por vivienda: Compacta 300 L, Estándar 750 L, Amplia 1100 L. El consumo mensual estimado usa 30 días por defecto.

## Persistencia

Todo el estado se guarda en `localStorage` con la clave:

```text
smartgota:estado:v3
```

- Los cambios se guardan automáticamente.
- La simulación guarda nivel, tiempo, consumo del día, la llave de paso, el escenario de cortes con su semilla y el caso de fuga al ocultar o cerrar la pestaña.
- Si no hay un `v3` válido, se abre el onboarding; los datos de `v1` o `v2` no se migran.
- Un `v3` anterior con perfil de vivienda (`basica`, `familiar` o `amplia`) se normaliza al tamaño equivalente (`bajo`, `medio` o `alto`); al cargar, todos los dispositivos sincronizan su uso y frecuencia con los promedios del tamaño y los contextos de la habitación.
- Para reiniciar de forma soportada, usa **Cambiar vivienda**. Borrar la clave con la pestaña abierta puede no ser suficiente: la simulación se vuelve a guardar al recargar o cerrar.
- Si `localStorage` no está disponible (modo privado, cupo lleno o bloqueado), la app sigue funcionando en memoria y muestra un aviso.
- Los datos no salen del navegador.

## Estructura del proyecto

```text
TI2/
├── index.html      # Estructura, vistas, modales y controles
├── styles.css      # Tema visual y estilos responsive
├── app.js          # Estado, plantillas, constructor, diagnóstico y simulación
├── package.json    # Solo ESLint y Prettier de desarrollo
├── AGENTS.md       # Instrucciones para agentes que trabajen en el proyecto
└── README.md       # Este documento
```

No hay código compartido con otras carpetas del repositorio, ni paso de build, tests, tipado o CI.

## Herramientas de desarrollo (opcional)

```bash
npm install            # instalar ESLint y Prettier
npm run lint           # revisar app.js y dominio.js
npm run lint:fix       # autocorregir problemas de estilo
npm test               # tests del núcleo de cálculo (node --test)
npm run format         # formatear app.js, dominio.js, styles.css e index.html
npm run format:check   # verificar formateo
```

Si un cambio de CSS o JavaScript no se ve en el navegador, actualiza el parámetro `?v=62` de los assets o limpia la caché.

## Verificación manual

- Completar el onboarding y comprobar que se crea la casa inicial.
- Verificar que personas y tinaco aparecen fijos según el tamaño elegido (2/4/5 personas · 300/750/1100 L) y que no hay inputs editables ni indicador de recibo.
- Revisar el diagnóstico: dona y lista de consumo por tipo de dispositivo, sin pestañas.
- Revisar el catálogo de dispositivos (icono, flujo base y descripción) y comprobar que un clic sobre un aparato del plano no abre ficha ni selector: solo se lee su cifra.
- Revisar los botones **Reporte PDF** y **Gráfico PNG** con teclado y ratón, y la guía de uso con Escape.
- Probar la llave de paso, el escenario de cortes y el tinaco seco (la simulación no se pausa).
- Comprobar que la suma de los sensores por habitación coincide con el consumo real dentro del redondeo. Cada fila muestra el estado en una píldora corta (`Normal`, `Pico`, `Anómalo`) y el número usa el mismo formato que el resto (`1,133 L`).
- Bajar el tinaco al 20 % o menos y comprobar que el consumo se reduce a la mitad, que la alerta lo explica y que la bitácora anota el cambio una sola vez; al recuperar el 25 % vuelve el consumo normal. Las fugas y el agua perdida no cambian.
- Recargar la página y confirmar que se conserva la casa y la simulación.
- Usar **Cambiar vivienda**, confirmar y verificar que vuelve el onboarding sin recrear la casa anterior.
- Revisar 360, 500, 768, 1244 y 1440 px sin desbordamiento horizontal.

## Alcance y notas

- Es un modelo educativo; no sustituye una medición real.
- El suministro y el tinaco están simplificados: la red entrega una fracción de la demanda diaria, la madrugada llena hasta una meta y no hay bomba ni cisterna.
- Los tiempos de “se llena” o “se vacía” son de la vivienda simulada, no del reloj real.
- El gráfico y el PDF requieren conexión a internet para cargar sus librerías desde CDN.

## Planes y documentación

Los planes de trabajo están comprimidos por tema; cada uno conserva las decisiones y lo que se
descartó, no el día a día de la implementación.

| Archivo | Qué cubre |
| --- | --- |
| `PLAN.md` | Ahorro al 20 %, fuera el selector de eficiencia, onboarding ilustrado y huecos de la plantilla |
| `PLAN-SUMINISTRO.md` | Régimen de suministro, bomba eliminada, cortes, llave de paso y alerta «No entra agua» |
| `PLAN-FUGAS.md` | Los dos bugs de las fugas sorpresa y la regla única `fugaEnCurso` |
| `PLAN-MODELO-DIAGRAMAS.md` | La historia de `docs/modelo`: cuatro devoluciones y las reglas que quedaron |
| `DIAGRAMAS.md` | El código PlantUML de las nueve figuras y si cambió con los ajustes recientes |
| `PLAN-PDF-VISUAL.md` | El reporte PDF vectorial de una página |
| `PLAN-CASA-EN-VIVO.md` | «Mi casa» leyendo el consumo del día en curso |

El modelo completo (glosario, DFD con su diccionario de datos, trazabilidad y verificación) vive en
`docs/modelo/`; su índice y los comandos de regeneración están en `docs/modelo/README.md`.

## Licencia

Proyecto educativo (TI2).
