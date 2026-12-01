# Guía rápida para el equipo

SmartGota es una página web estática: no hay servidor, no hay que compilar nada y no hay que instalar dependencias para usarla. Solo necesitas un navegador.

## Qué necesitas

- Windows 10 u 11 con Chrome, Edge o Firefox (cualquiera sirve).
- Conexión a internet **solo** para el gráfico de consumo y el botón “Reporte PDF”. Todo lo demás —simulador, plano, sensores, “Gráfico PNG”— funciona sin conexión.
- Opcional: Git, si vas a clonar y después actualizar con `git pull`.

## Paso 1 — Descargar el proyecto

### Opción A (recomendada, con Git)

1. Instala Git para Windows desde <https://git-scm.com/download/win> y acepta todas las opciones por defecto.
2. Abre **Git Bash** desde el menú Inicio.
3. Pega esto:

```bash
cd ~/Desktop
git clone https://github.com/AngelEsquivelTroncoso/smartgota.git
```

Se crea la carpeta `smartgota` en el Escritorio.

### Opción B (sin instalar nada)

1. Abre <https://github.com/AngelEsquivelTroncoso/smartgota>
2. Botón verde **Code** → **Download ZIP**.
3. Descomprime el ZIP. **No abras los archivos desde dentro del ZIP**: extráelo primero.
4. Si quieres tenerlo en el Escritorio, mueve la carpeta `smartgota-master` ahí.

> Usa siempre la URL `https://…`, no la de `git@github.com:…`. La segunda pide llaves SSH que probablemente no tengas.

## Paso 2 — Abrir la app

1. Entra a la carpeta `smartgota`.
2. Haz **doble clic en `index.html`**.

Eso es todo: se abre en el navegador y ya está funcionando. No hace falta ningún comando. Si Windows pregunta con qué programa abrirlo, elige Chrome o Edge.

## Paso 3 — Usarla

1. Aparece la pantalla de inicio con tres tarjetas: **Compacta**, **Estándar** y **Amplia**. Elige una: se crea la casa al instante con su número de personas y su tinaco.
2. En **Mi casa** ves el consumo diario, el plano de la vivienda y el diagnóstico con la dona de consumo.
3. Botón **Simular el día** → arranca el simulador: el tinaco, los cortes de agua, las fugas sorpresa y los sensores por habitación.
4. Vuelve a **Mi casa** con la simulación corriendo: las cifras y la dona muestran lo que se ha consumido **hoy**, no el estimado.

Tu casa queda guardada en el navegador. Para empezar de cero: botón **Cambiar vivienda** (el que tiene borde, junto a *Personas* y *Tinaco*).

## Paso 4 — Exportar (opcional)

Al pie del diagnóstico hay tres botones:

- **Reporte PDF**: una página con la dona, las barras por habitación y el perfil del día.
- **Gráfico PNG**: una imagen de 1600×1200 lista para pegar en un documento.

Si el PDF o el gráfico no cargan, revisa tu internet: esas dos dependen de librerías que vienen de un CDN.

## Si vas a tocar el código

Solo para esto necesitas **Node.js 18 o superior** (<https://nodejs.org>, versión LTS).

```bash
cd ~/Desktop/smartgota
npm install
npm test          # 65 pruebas del núcleo de cálculo
npm run lint      # revisa app.js y dominio.js
npm run format    # ordena el formato
```

Para traer los cambios más recientes:

```bash
git pull
```

## Problemas comunes

| Síntoma | Causa | Solución |
| --- | --- | --- |
| `git: command not found` | Terminal abierta antes de instalar Git | Cierra y abre Git Bash otra vez |
| Sale “El gráfico de consumo no está disponible” | Sin internet o CDN bloqueado | Conéctate y recarga con `Ctrl + Shift + R` |
| El botón “Reporte PDF” no hace nada | Misma causa que arriba (jsPDF no cargó) | Lo mismo |
| Los acentos se ven raros | Abriste el archivo con el Bloc de notas | Abre `index.html` con el navegador |
| Cambiaste algo y no se ve | El navegador guardó el archivo viejo | `Ctrl + Shift + R`, o sube el `?v=73` de los `<script>` y el `<link>` de `index.html` |
| No guarda la casa al cerrar | Modo privado o `localStorage` bloqueado por política | Usa una ventana normal |
| `npm test` falla con un error raro | Node viejo (menos de 18) | Instala la LTS actual |

## Reglas del proyecto

- Todo está en español: interfaz, comentarios y nombres de funciones.
- No hace falta instalar nada para **usar** la app; solo para tocar el núcleo y correr pruebas.
- Los `PLAN-*.md` de la raíz y `DIAGRAMAS.md` son la documentación de las decisiones; `docs/modelo/` tiene los diagramas del modelo en PlantUML, SVG y PNG.
- La rama por defecto es **`master`**, no `main`.
