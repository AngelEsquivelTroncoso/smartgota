# Registro de la revisión externa

Una inteligencia artificial externa revisó los cinco `.puml`, el diccionario, la matriz y los
nueve `.png` sin acceso al código. Fecha de la revisión: 2026-11-10. Este registro guarda su
veredicto y lo que se hizo con cada hallazgo, para que la segunda revisión no repita lo ya
discutido.

**Método:** cada hallazgo se contrastó contra el archivo antes de aceptarlo. Un hallazgo solo
pasa a «rechazado» con la evidencia en la mano.

## Veredicto por punto

| Punto | Veredicto | Estado tras la verificación |
|---|---|---|
| Casos de uso | ROTO | Confirmado |
| DFD | ROTO | Confirmado, y con dos desbalances más que la revisión no vio |
| Máquinas de estado | FLOJO | Confirmado |
| Legibilidad sin zoom | FLOJO | Confirmado en dos figuras; el SVG de la Fig. 8 sí tiene texto |
| Vocabulario | FLOJO | Confirmado; las tildes sí renderizan |
| Coherencia entre documentos | ROTO | Confirmado |
| Granularidad | FLOJO | Confirmado |

## Hallazgos y disposición

### Casos de uso (Figs. 1 y 7)

| ID | Hallazgo | Disposición |
|---|---|---|
| R-01 | La Fig. 7 convierte los botones «Iniciar», «Pausar», «Cambiar velocidad» y «Reiniciar» en casos de uso | Aceptado. La figura baja de seis cajas a tres metas; las cuatro acciones pasan a la letra de «Continuar el día a mi ritmo» |
| R-02 | El `<<extend>>` de la Fig. 7 apunta a «Iniciar la simulación» y en la Fig. 1 apunta a «Simular un día» | Aceptado. Apunta a la caja base que está dibujada en esa figura: «Continuar el día a mi ritmo» |
| R-03 | `CU2 ..> CU1 : <<include>>`: ver la casa no incluye elegir la vivienda | Aceptado. Se elimina: elegir es una precondición, no un paso incluido |
| R-04 | `CU7 ..> CU5 : <<include>>` está invertido: descubrir una fuga es condicional | Aceptado. Se convierte en `<<extend>>` |
| R-05 | La meta de cerrar la sesión se llama distinto en la Fig. 1 y en la Fig. 7 | Aceptado. Un solo texto: «Cerrar la sesión y llevarme el resumen» |

### DFD (Figs. 2, 3a, 3b y 8)

| ID | Hallazgo | Disposición |
|---|---|---|
| R-06 | El nivel 2 no está balanceado con el proceso 4 de la hoja 3b: cambia el origen de la demanda de proceso 2 a D1, omite la orden de fugas, la escritura a D1 y el resumen al usuario | Aceptado |
| R-07 | Al proceso 3 no le entra la estructura de la casa y, sin embargo, entrega «plano» | Aceptado. F08 pierde «plano»; el plano sale del proceso 2 con su propia flecha |
| R-08 | Existen escrituras en D1 y D2 sin lector | Aceptado. D2 ahora alimenta al proceso 5 (fugas) y al resumen; D1 recibe el consumo de la corrida |
| R-09 | «3 Mostrar el consumo» es un proceso de pintado | Aceptado en parte. No se elimina porque ordena, elige el mayor y redacta la recomendación; se renombra a «Priorizar y recomendar» |
| R-10 | El nivel 2 no recibe el nivel del tinaco en el proceso 4.2 | **Hallazgo propio.** La entrada de agua compara el nivel con la meta y ese dato no llegaba |
| R-11 | Las salidas al usuario no suman lo mismo en los tres niveles | **Hallazgo propio.** Se igualan F13 con la unión de F37, F42 y F43 |

### Máquinas de estado (Figs. 4 y 5)

| ID | Hallazgo | Disposición |
|---|---|---|
| R-12 | Falta `EnMeta → Llenando` cuando se consume agua de madrugada | Aceptado. Es lo que hace el sistema: el grifo se reabre al bajar de la meta |
| R-13 | La guarda de la meta ignora las noches secas | Aceptado. El texto pasa a nombrar la meta de esa noche y el caso sin agua |
| R-14 | El estado de ahorro dice «20 % o menos» y sigue activo hasta el 25 % | Aceptado. El paréntesis sale del nombre del estado y los dos umbrales viven en las transiciones |

### Legibilidad

| ID | Hallazgo | Disposición |
|---|---|---|
| R-15 | La Fig. 2 tacha etiquetas con sus arcos | Aceptado, y es peor de lo reportado: los siete arcos se cruzan sobre toda la fila de etiquetas |
| R-16 | La Fig. 1 cruza los estereotipos con la línea del actor | Aceptado |
| R-17 | La Fig. 8 cruza «caudal por habitación» con «entrada de agua» | Aceptado |
| R-18 | «`02b-dfd-simulacion.svg` se exportó sin texto» | **Rechazado.** El archivo tiene 21 nodos `<text>` con `font-family="sans-serif"` y los PNG muestran el texto. Verificación: `grep -c '<text' 02b-dfd-simulacion.svg` → 21 |

### Vocabulario

| ID | Hallazgo | Disposición |
|---|---|---|
| R-19 | Todas las figuras van sin tildes | Aceptado. Se acentúan las cinco. **PlantUML 1.2020.02 renderiza UTF-8**, comprobado con un archivo de prueba |
| R-20 | Unidades mezcladas: L/min, L/s y L/día | Aceptado. Regla única: caudal instantáneo en L/min, consumo y demanda en L/día; L/s no se usa |
| R-21 | Formatos técnicos en las etiquetas («reporte PDF o gráfico PNG») | Aceptado. Pasa a «reporte descargable» |
| R-22 | Jerga de implementación: «la corrida», «caso sorteado», «de un salto a velocidad alta» | Aceptado |

### Coherencia

| ID | Hallazgo | Disposición |
|---|---|---|
| R-23 | El diccionario omite las siete flechas del nivel 0 | Aceptado. Nueva sección con el flujo agrupado y su descomposición |
| R-24 | La matriz contradice a las figuras en F13/F19 (CU-8), F15 (CU-4) y F32 | Aceptado con una corrección: en F15 el error era de la matriz, no del diccionario; se agrega F15 a la fila del proceso 5 |
| R-25 | CU-8 apunta a F13 (caudal) cuando cerrar la sesión entrega F19 (resumen) | Aceptado |

## Lo que no se cambia

- El nivel 1 partido en dos hojas: la revisión lo aprueba y no toca el criterio.
- Un solo actor: no hay administrador, instalador ni técnico.
- El CDN no es entidad externa del sistema.
- La Fig. 7 sigue existiendo aunque tenga tres cajas: es el zoom que se pidió.

## Lección de método

Las dos rondas anteriores corrigieron lo que se mide y dejaron pasar lo que se mira. El nivel 0
entraba en 1122 px y se dio por bueno sin abrir el PNG; adentro eran siete arcos con las
etiquetas atravesadas. **Entrar no es leerse.** Desde esta revisión, el criterio de legibilidad
se comprueba abriendo la imagen, no leyendo el `viewBox`.
