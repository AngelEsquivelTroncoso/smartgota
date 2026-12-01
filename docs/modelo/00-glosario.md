# F0 — Glosario del modelo

Vocabulario común para los diagramas de casos de uso, DFD y estados. Todo término
de este documento tiene una correspondencia con `app.js` o `dominio.js`; si algo
no la tiene, no entra al modelo.

**Alcance:** aplicación web estática, sin backend, sin cuentas de usuario, sin
base de datos remota. El único almacenamiento es `localStorage`.

## 1. Actores y entidades externas

| Actor | Tipo | Qué aporta o consume |
|---|---|---|
| **Usuario** | primario | Elige vivienda, consulta el diagnóstico, opera el simulador, exporta reportes |
| **Navegador** | secundario (sistema) | Guarda y restaura el estado en `localStorage['smartgota:estado:v3']` |
| **CDN** | secundario (servicio) | Entrega Chart.js (gráfico de dona) y jsPDF (reporte); solo en los casos de exportación |

No hay actores administrativos, ni multiusuario, ni roles: no existe login.

## 2. Procesos

| ID | Proceso | Responsabilidad | Ancla |
|---|---|---|---|
| P1 | Gestionar vivienda | Crear la casa desde la plantilla del perfil elegido; borrarla al cambiar de vivienda | `elegirVivienda`, `crearCasa`, `generarPlantilla`, `vaciarCasa` |
| P2 | Calcular demanda | Derivar la cuota de cada uso y repartirla entre los aparatos que lo consumen; con la corrida andando, repartir el día ya transcurrido | `baseUso`, `repartirCuota`, `recalcularUsosPorNivel`, `litrosTotales`, `resumenConsumido`, `repartirAcumulado`, `pesoAcumulado` |
| P3 | Presentar diagnóstico | Cifras de la casa y del día en curso, dona por tipo, top de tipos, recomendación y alerta | `resumenPorTipo`, `renderDashboard`, `renderTopTipos`, `actualizarGrafico`, `generarRecomendacion` |
| P4 | Simular el día | Integrar el balance del tinaco fotograma a fotograma | `simPaso`, `simFlujos`, `simRender` |
| P5 | Repartir a sensores | Distribuir el consumo real entre habitaciones y clasificar el estado del sensor | `flujosPorHabitacion`, `renderSensores`, `dispositivoPicoDeSala` |
| P6 | Registrar eventos | Destilar transiciones (red, nivel, pico, ahorro, fuga) a la bitácora | `detectarEventos`, `registrarEvento`, `renderBitacora` |
| P7 | Exportar | Generar el reporte PDF y el gráfico PNG | `exportarPDF`, `exportarPNG` |
| P8 | Persistir y restaurar | Guardar el estado tras cada cambio y reconstruirlo al arrancar | `guardarEstado`, `cargarEstado`, `persistirSimulacion`, `sincronizarSimDesdeEstado` |

## 3. Almacenes

| ID | Almacén | Naturaleza | Contenido |
|---|---|---|---|
| D1 | **Estado** | memoria, `Proxy` sobre `MapReactivo`; su copia plana vive en `localStorage['smartgota:estado:v3']` | Casa, perfil, habitantes, capacidad, simulación persistible y consumo del día |
| D2 | **Sim** | memoria volátil, fuera del Proxy | Nivel, tiempo, semilla, caso de fuga, bitácora, contadores de la corrida |
| D3 | **Plantillas y promedios** | solo lectura, constante de código | `CATALOGO`, `PROMEDIOS`, `TIPOS_SALA`, `ROLES_SALA`, `PESO_ROL`, `TASAS_FUGA`, `CAPACIDAD_POR_PERFIL` |

Por qué D2 existe separado de D1: el nivel cambia 60 veces por segundo y D1 es
reactivo (cada escritura repinta y guarda). D1 conserva solo lo que debe
sobrevivir a una recarga.

## 4. Conceptos del dominio

| Término | Definición precisa |
|---|---|
| **Perfil de vivienda** | `bajo` \| `medio` \| `alto`, mostrados como Compacta \| Estándar \| Amplia. Fija habitantes (2/4/5) y capacidad del tinaco (300/750/1100 L). |
| **Plantilla** | Composición fija de pisos, habitaciones y aparatos para un perfil. El plano es **inmutable**: no se agrega, mueve ni borra nada desde la interfaz. |
| **Cuota por uso** | Litros o minutos diarios que la casa asigna a un tipo de uso (ducha, inodoro, lavabo…). Es única por uso: añadir un segundo inodoro no duplica la demanda, la redistribuye. |
| **Reparto por rol** | División entera de la cuota entre los aparatos de ese uso según el peso del rol de su habitación (`principal` 3, `medio` 2, `secundario` 1). El resto va a la mayor fracción. |
| **Demanda humana** | `litrosTotales() − resumenFugas().litros`: el consumo diario **estimado** atribuible a las personas y sus aparatos, sin las fugas del plano. Es la base del cálculo de entrada de día y lo que muestran la alerta y los reportes. |
| **Consumo del día** | Litros que la casa gastó de verdad desde las 00:00 simuladas al instante actual. Vive en `Sim.consumoDia` (persistido en `Estado.simConsumoDia`), crece en cada paso del reloj y se reinicia al cruzar la medianoche. Se reparte por aparato con `repartirAcumulado()` y después se escala a lo medido, así el ahorro, la escasez y las fugas sorpresa quedan incluidos. Es un número **medido**, no estimado: solo existe con la corrida andando (`Sim.tiempo > 0`); sin corrida, «Mi casa» muestra la demanda diaria. |
| **Fuga** | Caudal continuo, no demanda repartible. Dos clases: **fuga del plano** (estática, declarada por el aparato) y **fuga sorpresa** (caso determinista que aparece a una hora). Las fugas nunca se benefician del ahorro. |
| **Caso de fuga** | Código de cuatro dígitos que determina qué aparatos pierden agua y a qué hora (8–18 h). Último dígito 8 o 9 ⇒ dos fugas. |
| **Ancla** | Instante de simulación en que se armó el caso de fuga. La hora del caso se interpreta como la **próxima** ocurrencia, no como hora de pared. |
| **Semilla de cortes** | Entero que hace deterministas los cortes y las metas de la madrugada. Misma semilla ⇒ misma historia; se sortea al encender los cortes y al reiniciar. |
| **Meta de la noche** | Fracción (0,68–1,0) a la que la red llena el tinaco entre 00:00 y 05:00. Alcanzada la meta, la red se cierra: no es un corte. Algunas noches la meta es 0 (sin agua). |
| **Entrega de día** | 70 % de la demanda humana repartido en 24 h. Es una **fracción**, no un caudal fijo: un caudal fijo dejaría clavada a la vivienda grande o siempre llena a la pequeña. |
| **Corte** | Ventana sin suministro sorteada por semana (0–3 por semana, 2–12 h). Una de cada ocho semanas trae un **corte grave** de 26–36 h que cruza la medianoche. |
| **Ahorro** | Con el tinaco en ≤ 20 % la demanda humana se multiplica por 0,5. Se apaga al superar el 25 % (**histéresis**). Las fugas no se reducen. |
| **Escasez** | Con el tinaco en 0, factor `entrada / demanda` que limita el consumo a lo que realmente entra. Evita el diente de sierra del nivel en el borde. |
| **Sensor** | Vista por habitación del caudal que le corresponde en el instante, con estado: normal, pico, anómalo, sin consumo, sin suministro. |
| **Bitácora** | Registro de transiciones (máximo 30, lo más reciente arriba), no de fotogramas. |
| **Revelación** | Marca visible de una fuga sorpresa (clon resaltado, sensor anómalo, evento). Ocurre una sola vez por fuga, cuando su hora llega con el interruptor encendido. |
| **Onboarding** | Modal de selección directa de vivienda: tres tarjetas, sin campos. Es la única puerta de entrada a una casa. |

## 5. Reglas de negocio (invariantes)

Son las afirmaciones que los diagramas deben poder sostener ante una pregunta:

- **B1.** La suma de los caudales por habitación (P5) es igual al consumo de la
  casa (P4) por 60, con tolerancia de redondeo ≤ 0,001 L/min. Incluye ahorro y
  escasez en ambos lados.
- **B2.** El total diario de la casa no cambia al repartir la cuota entre varios
  aparatos del mismo uso: solo cambia la distribución.
- **B3.** Las fugas no se ahorran y no se reparten: son caudal continuo.
- **B4.** La entrada de día es una fracción (0,7) de la demanda humana, siempre
  mayor que el factor de ahorro (0,5); si no, el tinaco quedaría clavado en el
  20 % para siempre.
- **B5.** «Sin entrada» (corte) y «tinaco lleno» son estados distintos: solo el
  corte pinta el vaso ámbar y muestra la píldora.
- **B6.** El tinaco seco no detiene la simulación ni cambia el estado de la
  sesión: la escasez topa el consumo y la corrida sigue.
- **B7.** El estado guardado es la única fuente al recargar; la meta de la noche
  no se persiste porque se deriva de la semilla.
- **B8.** Ningún cálculo del núcleo usa `Math.random`: todo lo aleatorio es
  determinista por semilla y por código.
- **B9.** Con la corrida andando, la dona, las barras y las habitaciones suman
  el **consumo del día** (`Sim.consumoDia`), no la demanda diaria; sin corrida
  suman la demanda. La cifra grande y el desglose nunca cuentan cosas distintas.

## 6. Vocabulario prohibido en los diagramas

Términos que existieron y se eliminaron. Si aparecen en una figura, la figura
está describiendo otra versión del sistema:

| Prohibido | Por qué |
|---|---|
| **Bomba** | Se eliminó: con `entrada = max(red, bomba)` una bomba acotada es un no-op y una mayor inventa agua |
| **Tandeo / modo de suministro** | Hay un solo régimen de suministro; no hay modos |
| **Modo de eficiencia por aparato** | El editor de aparato se eliminó; el plano es inmutable |
| **Recibo mensual / comparativa** | Se eliminó por contradicciones con el plano fijo |
| **Agregar / mover / borrar aparato o habitación** | No existen como casos de uso: la plantilla manda |
| **Estado de sesión «Tanque vacío»** | El tinaco seco no pausa ni termina la simulación |
