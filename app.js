/* SmartGota — app.js (v52) */
'use strict';

// Núcleo de cálculo compartido con dominio.js (script clásico previo)
const {
  CATALOGO,
  TASAS_FUGA,
  ROLES_SALA,
  normalizarPerfil,
  esTipoSala,
  tipoSala,
  flujoDe,
  litrosConFlujo,
  baseUso,
  repartirCuota,
  normalizarCasoFuga,
  generarCasoFuga,
  fugaEnCurso,
  inicioFugaDesde,
  evaluarAhorro,
  UMBRAL_AHORRO,
  ENTRADA_MADRUGADA_LMIN,
  enMadrugada,
  corteDelDia,
  enCorte,
  metaNoche,
  flujoDiaLps,
  angulosDona,
  arcoPuntos,
  repartirAcumulado,
  FACTOR_AHORRO,
} = SmartGotaDominio;

const CONFIG = {
  diasMes: 30,
  tamClon: 44,
};

// Formateador único para cifras y plurales en español
const NUM_ES = new Intl.NumberFormat('es-MX');

// Iconos del sprite (index.html). Devuelve un <svg><use href="#ico-…"></svg>
// listo para insertar; el trazo lo aporta la clase .ico del CSS.
const SVG_NS = 'http://www.w3.org/2000/svg';

function crearIcono(clave, clase = 'ico') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', clase);
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const use = document.createElementNS(SVG_NS, 'use');
  use.setAttribute('href', '#ico-' + clave);
  svg.appendChild(use);
  return svg;
}

function litrosTexto(n) {
  return NUM_ES.format(Math.round(n)) + ' L';
}

function plural(n, singular, pluralText) {
  return NUM_ES.format(n) + ' ' + (n === 1 ? singular : pluralText);
}

// Marcas invisibles para resaltar texto con <strong> usando textContent (sin innerHTML)
const MARCA_INI = '\u0001';
const MARCA_FIN = '\u0002';

const marcar = (texto) => MARCA_INI + texto + MARCA_FIN;

function pintarDestacado(el, texto) {
  if (!el) {
    return;
  }
  el.textContent = '';
  const trozos = String(texto || '').split(MARCA_INI);
  trozos.forEach((trozo, i) => {
    if (i === 0) {
      el.append(trozo);
      return;
    }
    const corte = trozo.indexOf(MARCA_FIN);
    if (corte < 0) {
      el.append(MARCA_INI + trozo);
      return;
    }
    const fuerte = document.createElement('strong');
    fuerte.textContent = trozo.slice(0, corte);
    el.append(fuerte, trozo.slice(corte + 1));
  });
}

const HABITANTES_SUGERIDOS = { bajo: 2, medio: 4, alto: 5 };
const CAPACIDAD_POR_PERFIL = { bajo: 300, medio: 750, alto: 1100 };

// Estado reactivo (Proxy) y persistencia en localStorage
const CLAVE_LS = 'smartgota:estado:v3';
const CLAVES_LEGADO = ['smartgota:estado:v1', 'smartgota:estado:v2', 'smartgota:wizard:v1'];

let pausado = false,
  pendiente = false,
  lsFallido = false,
  cambiosPendientes = false,
  reiniciandoCasa = false,
  temporizadorCambios = null;

function notificar() {
  if (pausado || pendiente) {
    return;
  }
  pendiente = true;
  cambiosPendientes = true;
  if (temporizadorCambios) {
    clearTimeout(temporizadorCambios);
  }
  temporizadorCambios = setTimeout(() => {
    cambiosPendientes = false;
    temporizadorCambios = null;
  }, 3000);
  queueMicrotask(() => {
    pendiente = false;
    renderDashboard();
    guardarEstado();
  });
}

const manejador = {
  set(t, k, v) {
    const igual = t[k] === v;
    t[k] = v;
    if (!igual) {
      notificar();
    }
    return true;
  },
  deleteProperty(t, k) {
    delete t[k];
    notificar();
    return true;
  },
};

class MapaReactivo extends Map {
  set(k, v) {
    super.set(k, new Proxy(v, manejador));
    notificar();
    return this;
  }
  delete(k) {
    const r = super.delete(k);
    if (r) {
      notificar();
    }
    return r;
  }
  clear() {
    super.clear();
    notificar();
  }
}

const Estado = new Proxy(
  {
    version: 3,
    onboardingCompletado: false,
    perfil: 'bajo',
    habitantes: 4,
    capacidad: 750,
    pisoActivo: null,
    pisos: new MapaReactivo(),
    habitaciones: new MapaReactivo(),
    dispositivos: new MapaReactivo(),
    siguienteId: 1,
    siguienteSala: 1,
    siguientePiso: 1,
    simNivel: null,
    simTiempo: 0,
    simCorriendo: false,
    simVelocidad: 3600,
    simCortesActivo: true,
    simEntradaActivo: true,
    simSemillaCortes: 7314,
    simConsumoAcumulado: 0,
    simConsumoDia: 0,
    simCasoFuga: 4821,
    simFugasActivas: [],
    simFugaAncla: 0,
    simFugasActivo: true,
    simAguaPerdida: 0,
  },
  manejador
);

function guardarEstado() {
  try {
    localStorage.setItem(
      CLAVE_LS,
      JSON.stringify({
        version: 3,
        onboardingCompletado: Estado.onboardingCompletado,
        perfil: Estado.perfil,
        capacidad: Estado.capacidad,
        habitantes: Estado.habitantes,
        pisoActivo: Estado.pisoActivo,
        siguienteId: Estado.siguienteId,
        siguienteSala: Estado.siguienteSala,
        siguientePiso: Estado.siguientePiso,
        pisos: [...Estado.pisos],
        habitaciones: [...Estado.habitaciones],
        dispositivos: [...Estado.dispositivos],
        simNivel: Estado.simNivel,
        simTiempo: Estado.simTiempo,
        simCorriendo: Estado.simCorriendo,
        simVelocidad: Estado.simVelocidad,
        simCortesActivo: Estado.simCortesActivo,
        simEntradaActivo: Estado.simEntradaActivo,
        simSemillaCortes: Estado.simSemillaCortes,
        simConsumoAcumulado: Estado.simConsumoAcumulado,
        simConsumoDia: Math.round(Estado.simConsumoDia),
        simCasoFuga: Estado.simCasoFuga,
        simFugasActivas: Estado.simFugasActivas,
        simFugasActivo: Estado.simFugasActivo,
        simAguaPerdida: Estado.simAguaPerdida,
      })
    );
    lsFallido = false;
    ocultarAvisoLS();
  } catch (_) {
    if (!lsFallido) {
      lsFallido = true;
      mostrarAvisoLS();
    }
  }
}

function mostrarAvisoLS() {
  let aviso = $('aviso-ls');
  if (!aviso) {
    aviso = document.createElement('div');
    aviso.id = 'aviso-ls';
    aviso.className = 'alerta critica';
    aviso.style.position = 'fixed';
    aviso.style.top = '10px';
    aviso.style.left = '50%';
    aviso.style.transform = 'translateX(-50%)';
    aviso.style.zIndex = '200';
    aviso.style.maxWidth = '90%';
    aviso.style.boxSizing = 'border-box';
    document.body.appendChild(aviso);
  }
  aviso.innerHTML =
    '<svg class="ico ico--sm" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#ico-aviso"/></svg> ' +
    '<strong>Almacenamiento no disponible:</strong> Los cambios no se guardarán. Libera espacio en localStorage o desactiva el modo privado.';
}

function ocultarAvisoLS() {
  const aviso = $('aviso-ls');
  if (aviso) {
    aviso.remove();
  }
}

function cargarEstado() {
  let g = null;
  try {
    g = JSON.parse(localStorage.getItem(CLAVE_LS));
  } catch (_) {
    // Funciona en memoria si localStorage está bloqueado
  }

  const valido =
    g && [g.pisos, g.habitaciones, g.dispositivos].every(Array.isArray) && g.pisos.length;

  pausado = true;
  try {
    if (valido) {
      Estado.version = 3;
      Estado.onboardingCompletado = Boolean(g.onboardingCompletado);
      Estado.perfil = normalizarPerfil(g.perfil);
      Estado.habitantes = entero(g.habitantes, 1, 50);
      Estado.capacidad = CAPACIDAD_POR_PERFIL[Estado.perfil] || 750;
      Estado.siguienteId = Number(g.siguienteId) || 1;
      Estado.siguienteSala = Number(g.siguienteSala) || 1;
      Estado.siguientePiso = Number(g.siguientePiso) || 1;

      const nivelGuardado = Number(g.simNivel);
      Estado.simNivel =
        g.simNivel === null || typeof g.simNivel === 'undefined' || !Number.isFinite(nivelGuardado)
          ? null
          : nivelGuardado;

      Estado.simTiempo = Number(g.simTiempo) || 0;
      Estado.simCorriendo = Boolean(g.simCorriendo);
      Estado.simVelocidad = [1, 60, 600, 3600, 21600].includes(Number(g.simVelocidad))
        ? Number(g.simVelocidad)
        : 3600;
      Estado.simCortesActivo = g.simCortesActivo !== false;
      // `!== false` para que un v3 anterior a la llave arranque con ella abierta.
      Estado.simEntradaActivo = g.simEntradaActivo !== false;
      Estado.simSemillaCortes =
        Number.isFinite(Number(g.simSemillaCortes)) && Number(g.simSemillaCortes) > 0
          ? Math.floor(Number(g.simSemillaCortes))
          : 7314;
      Estado.simConsumoAcumulado = Math.max(0, Number(g.simConsumoAcumulado) || 0);
      Estado.simCasoFuga = normalizarCasoFuga(g.simCasoFuga);
      Estado.simFugasActivo = g.simFugasActivo !== false;
      Estado.simFugasActivas = Array.isArray(g.simFugasActivas)
        ? g.simFugasActivas.filter((id) => typeof id === 'string')
        : [];
      Estado.simAguaPerdida = Math.max(0, Number(g.simAguaPerdida) || 0);

      g.pisos.forEach(([k, v]) => Estado.pisos.set(k, v));
      Estado.pisoActivo = Estado.pisos.has(g.pisoActivo)
        ? g.pisoActivo
        : Estado.pisos.keys().next().value;
      const vistos = new Set();
      g.habitaciones.forEach(([k, v]) => {
        if (!Estado.pisos.has(v.piso)) {
          return;
        }
        if (typeof v.cx !== 'number' || typeof v.cy !== 'number') {
          const libre = primerHuecoLibre(v.piso, v.cs || 1, v.rs || 1);
          v.cx = libre.cx;
          v.cy = libre.cy;
        }
        if (!esTipoSala(v.tipo)) {
          const inf = inferirTipoSala(v.nombre);
          v.tipo = inf.tipo;
          v.rol = inf.rol;
        }
        if (!ROLES_SALA.includes(v.rol)) {
          v.rol = null;
        }
        if (!v.rol) {
          v.rol = vistos.has(v.tipo) ? 'secundario' : 'principal';
        }
        vistos.add(v.tipo);
        Estado.habitaciones.set(k, v);
        montarHabitacion(Estado.habitaciones.get(k));
      });
      g.dispositivos.forEach(([k, v]) => {
        const c = CATALOGO[v.tipo];
        if (!Estado.habitaciones.has(v.sala) || !c) {
          return;
        }
        if (!v.frecuencia) {
          v.frecuencia = 'dia';
        }
        if (!v.modo || (c.modos && !c.modos[v.modo])) {
          v.modo = c.modoInicial || 'estandar';
        }
        Estado.dispositivos.set(k, v);
        montarDispositivo(k);
      });
      Estado.simFugasActivas = Estado.simFugasActivas.filter((id) => Estado.dispositivos.has(id));
      recalcularUsosPorNivel();
    } else {
      Estado.onboardingCompletado = false;
      Estado.perfil = 'bajo';
      Estado.habitantes = 4;
      Estado.capacidad = 750;
      Estado.pisoActivo = null;
      Estado.siguienteId = 1;
      Estado.siguienteSala = 1;
      Estado.siguientePiso = 1;
      Estado.simNivel = null;
      Estado.simTiempo = 0;
      Estado.simCorriendo = false;
      Estado.simVelocidad = 3600;
      Estado.simCortesActivo = true;
      Estado.simEntradaActivo = true;
      Estado.simSemillaCortes = 7314;
      Estado.simConsumoAcumulado = 0;
      Estado.simCasoFuga = 4821;
      Estado.simFugasActivas = [];
      Estado.simFugasActivo = true;
      Estado.simAguaPerdida = 0;
    }
  } finally {
    pausado = false;
  }

  $('capacidad').textContent = Estado.capacidad + ' L';
  $('habitantes').textContent = Estado.habitantes;
  renderTabs();
  if (Estado.pisoActivo && Estado.pisos.has(Estado.pisoActivo)) {
    activarPiso(Estado.pisoActivo);
  } else {
    $('plano').innerHTML = '';
  }
  notificar();
}

const $ = (id) => document.getElementById(id);
const salaEl = (id) => document.querySelector('.sala[data-sala="' + id + '"]');
const entero = (v, min, max) => {
  let n = parseInt(v, 10);
  if (isNaN(n)) {
    n = min;
  }
  return Math.min(Math.max(n, min), max);
};

const litrosDe = (d) => litrosConFlujo(d, flujoDe(d));

function inferirTipoSala(nombre) {
  const n = String(nombre || '').toLowerCase();
  if (/cocina/.test(n)) {
    return { tipo: 'cocina', rol: null };
  }
  if (/ba[ñn]o|sanitario|\bwc\b/.test(n)) {
    if (/medio/.test(n)) {
      return { tipo: 'bano', rol: 'medio' };
    }
    if (/ba[ñn]o\s*(2|dos)\b|secundari|visitas/.test(n)) {
      return { tipo: 'bano', rol: 'secundario' };
    }
    return { tipo: 'bano', rol: 'principal' };
  }
  if (/lavander|lavadero/.test(n)) {
    return { tipo: 'lavanderia', rol: null };
  }
  if (/jard|patio|terraza|exterior/.test(n)) {
    return { tipo: 'patio', rol: null };
  }
  if (/comedor/.test(n)) {
    return { tipo: 'comedor', rol: null };
  }
  if (/sala|estancia|\bestar\b/.test(n)) {
    return { tipo: 'sala', rol: null };
  }
  if (/estudio|oficina|despacho/.test(n)) {
    return { tipo: 'estudio', rol: null };
  }
  return { tipo: 'recamara', rol: null };
}

// Contexto de vivienda que el dominio puro necesita para calcular cuotas
const contextoPerfil = () => ({ perfil: Estado.perfil, habitantes: Estado.habitantes });

function usoPromedio(tipo, salaId = null) {
  return baseUso(tipo, Estado.habitaciones.get(salaId), contextoPerfil()).uso;
}

function aplicarPromedioDispositivo(d, uso = null) {
  const c = CATALOGO[d.tipo];
  if (!c) {
    return;
  }
  d.uso_personalizado = uso === null ? usoPromedio(d.tipo, d.sala) : uso;
  d.frecuencia = c.frecuenciaInicial || 'dia';
}

function recalcularUsosPorNivel() {
  const grupos = new Map();
  Estado.dispositivos.forEach((d) => {
    const { clave, uso, peso } = baseUso(d.tipo, Estado.habitaciones.get(d.sala), contextoPerfil());
    if (!clave) {
      aplicarPromedioDispositivo(d, uso);
      return;
    }
    if (!grupos.has(clave)) {
      grupos.set(clave, { total: uso, items: [] });
    }
    grupos.get(clave).items.push({ d, peso: peso || 1 });
  });
  grupos.forEach(({ total, items }) => {
    const cuotas = repartirCuota(
      total,
      items.map((it) => it.peso)
    );
    items.forEach((it, i) => aplicarPromedioDispositivo(it.d, cuotas[i]));
  });
  Estado.dispositivos.forEach((d, id) => {
    const el = $(id);
    if (el) {
      refrescarClon(el);
    }
  });
}

function litrosTotales() {
  let t = 0;
  Estado.dispositivos.forEach((d) => (t += litrosDe(d)));
  return Math.round(t);
}

function resumenFugas() {
  let litros = 0,
    cantidad = 0;
  Estado.dispositivos.forEach((d) => {
    if (CATALOGO[d.tipo].fijo) {
      litros += litrosDe(d);
      cantidad++;
    }
  });
  return { litros: Math.round(litros), cantidad };
}

function resumenPorSala() {
  const porSala = {},
    fijoPorSala = {},
    humanoPorSala = {},
    fugaEnSala = {},
    porPiso = {};
  Estado.dispositivos.forEach((d) => {
    const litros = litrosDe(d);
    const c = CATALOGO[d.tipo];
    const hab = Estado.habitaciones.get(d.sala);
    porSala[d.sala] = Math.round(((porSala[d.sala] || 0) + litros) * 10) / 10;
    if (c && c.fijo) {
      fijoPorSala[d.sala] = Math.round(((fijoPorSala[d.sala] || 0) + litros) * 10) / 10;
      fugaEnSala[d.sala] = true;
    } else {
      humanoPorSala[d.sala] = Math.round(((humanoPorSala[d.sala] || 0) + litros) * 10) / 10;
    }
    if (hab) {
      porPiso[hab.piso] = Math.round(((porPiso[hab.piso] || 0) + litros) * 10) / 10;
    }
  });
  return { porSala, fijoPorSala, humanoPorSala, fugaEnSala, porPiso };
}

// Fugas sorpresa de la simulación (independientes del plano estático)
// El interruptor manda aquí, en la primitiva: plano, bitácora y resumen cuelgan
// de fugasIniciadas(). Si la condición viviera solo en fugaSimDe() —como
// antes— la casa no perdía agua pero el clon se resaltaba y la bitácora
// anunciaba una anomalía con el check apagado.
function fugaIniciada(id) {
  return fugaEnCurso(Sim.fugasActivo, Sim.segInicioFuga.get(id), Sim.tiempo);
}

function fugaSimDe(d, id, enVivo) {
  if (!Sim.fugasActivo || !Sim.fugasActivas.includes(id)) {
    return 0;
  }
  if (enVivo && !fugaIniciada(id)) {
    return 0;
  }
  return TASAS_FUGA[d.tipo] || 0;
}

function fugasSimPorSala(enVivo) {
  const porSala = {};
  let total = 0;
  Estado.dispositivos.forEach((d, id) => {
    const litros = fugaSimDe(d, id, enVivo);
    if (litros > 0) {
      porSala[d.sala] = (porSala[d.sala] || 0) + litros;
      total += litros;
    }
  });
  return { porSala, total };
}

function fugasIniciadas() {
  return Sim.fugasActivas.filter((id) => fugaIniciada(id));
}

function tinacosDe(litros) {
  const n = litros / Math.max(1, Estado.capacidad);
  if (n < 0.1) {
    return 'menos de 0.1 tinacos llenos';
  }
  const txt = n >= 10 ? String(Math.round(n)) : n.toFixed(1);
  return txt + (txt === '1' ? ' tinaco lleno' : ' tinacos llenos');
}

// Aparato de mayor consumo de la casa. Lo comparten la recomendación en
// pantalla y el reporte PDF, para que nunca digan cosas distintas.
function dispositivoMayorConsumo() {
  let mayor = null;
  Estado.dispositivos.forEach((d, id) => {
    const l = litrosDe(d);
    if (l > 0 && (!mayor || l > mayor.litros)) {
      mayor = { id, d, litros: l };
    }
  });
  return mayor;
}

function generarRecomendacion() {
  const mayor = dispositivoMayorConsumo();
  if (!mayor) {
    return '';
  }

  const { d, litros } = mayor,
    c = CATALOGO[d.tipo],
    hab = (Estado.habitaciones.get(d.sala) || {}).nombre || 'la vivienda';

  if (c.fijo) {
    const mesL = Math.round(litros * CONFIG.diasMes);
    return (
      'Reparar la fuga en ' +
      marcar(hab) +
      ' ahorraría ' +
      NUM_ES.format(Math.round(mesL)) +
      ' L/mes, equivalente a ' +
      tinacosDe(mesL) +
      '.'
    );
  }

  const fActual = flujoDe(d);
  let mejorModo = null;
  if (c.modos) {
    Object.entries(c.modos).forEach(([clave, info]) => {
      if (info.flujo < fActual && (!mejorModo || info.flujo < mejorModo.flujo)) {
        mejorModo = { clave, ...info };
      }
    });
  }

  const ahorro20MesL = Math.round(litros * 0.2 * CONFIG.diasMes);

  if (mejorModo) {
    const lEco = litrosConFlujo(d, mejorModo.flujo),
      ahorroEcoMesL = Math.round((litros - lEco) * CONFIG.diasMes);
    return (
      marcar(c.nombre) +
      ' en ' +
      marcar(hab) +
      ' es tu mayor consumo (' +
      litros +
      ' L/día). Cambiar a ' +
      marcar(mejorModo.nombre) +
      ' ahorraría ' +
      NUM_ES.format(Math.round(ahorroEcoMesL)) +
      ' L/mes (' +
      tinacosDe(ahorroEcoMesL) +
      '), o reducir su uso un 20 % ahorraría ' +
      NUM_ES.format(Math.round(ahorro20MesL)) +
      ' L/mes (' +
      tinacosDe(ahorro20MesL) +
      ').'
    );
  }

  return (
    marcar(c.nombre) +
    ' en ' +
    marcar(hab) +
    ' es tu mayor consumo (' +
    litros +
    ' L/día). Reducir su uso un 20 % ahorraría ' +
    NUM_ES.format(Math.round(ahorro20MesL)) +
    ' L/mes, equivalente a ' +
    tinacosDe(ahorro20MesL) +
    '.'
  );
}

// Dashboard y diagnóstico
function animarCifra(el, fin, fmt) {
  const ini = el._v || 0;
  const t0 = performance.now();
  cancelAnimationFrame(el._raf);
  clearTimeout(el._to);
  el.textContent = fmt(ini);
  const paso = (t) => {
    const k = Math.max(0, Math.min((t - t0) / 500, 1));
    el._v = ini + (fin - ini) * (1 - Math.pow(1 - k, 3));
    el.textContent = fmt(el._v);
    if (k < 1) {
      el._raf = requestAnimationFrame(paso);
    }
  };
  el._raf = requestAnimationFrame(paso);
  el._to = setTimeout(() => {
    cancelAnimationFrame(el._raf);
    el._v = fin;
    el.textContent = fmt(fin);
  }, 700);
}

function renderAlerta(L, desborde, fugas, pct) {
  const alertaEl = $('alerta');
  if (!alertaEl) {
    return;
  }

  let nivel = '';
  let titulo;
  const lineas = [];

  if (L === 0) {
    titulo = 'Sin consumo registrado';
    lineas.push(
      'El plano no tiene aparatos con consumo. Cambia tu vivienda para generar uno nuevo.'
    );
  } else if (desborde) {
    nivel = 'critica';
    titulo = 'Almacenamiento agotado';
    lineas.push(
      'El consumo diario supera la capacidad del tinaco. Cambia la eficiencia de los aparatos con más consumo.'
    );
  } else if (fugas.cantidad) {
    nivel = 'riesgo';
    titulo = 'Eficiencia comprometida';
    lineas.push(
      'Hay ' +
        fugas.cantidad +
        ' fuga(s): se pierden ' +
        fugas.litros +
        ' L/día (' +
        Math.round((fugas.litros / L) * 100) +
        ' % del consumo).'
    );
  } else if (pct >= 80) {
    nivel = 'riesgo';
    titulo = 'Margen ajustado';
    lineas.push('Queda poca reserva en el tinaco para el consumo estimado.');
  } else {
    titulo = 'Consumo estable';
    lineas.push('Queda reserva suficiente en el tinaco para el consumo estimado.');
  }

  alertaEl.className = 'alerta ' + nivel;
  alertaEl.innerHTML = '';
  const st = document.createElement('strong');
  st.textContent = titulo;
  alertaEl.appendChild(st);
  alertaEl.appendChild(document.createTextNode(lineas.join(' ')));

  const recTexto = generarRecomendacion();
  const recDetalle = $('alerta-rec-detalle');
  const recEl = $('alerta-rec');
  if (recDetalle && recEl) {
    pintarDestacado(recEl, recTexto || '');
    recDetalle.hidden = !recTexto;
    if (!recTexto) {
      recDetalle.open = false;
    }
  }
}

function resumenPorTipo() {
  const porTipo = {};
  Estado.dispositivos.forEach((d) => {
    porTipo[d.tipo] = (porTipo[d.tipo] || 0) + litrosDe(d);
  });
  return porTipo;
}

function renderTopTipos(porTipo) {
  const cont = $('diag-top-salas');
  if (!cont) {
    return;
  }

  cont.innerHTML = '';
  const filas = Object.entries(porTipo)
    .filter(([, litros]) => litros > 0)
    .sort((a, b) => b[1] - a[1]);

  if (!filas.length) {
    const vacio = document.createElement('p');
    vacio.className = 'pista';
    vacio.textContent = 'Aún no hay consumo registrado.';
    cont.appendChild(vacio);
    return;
  }

  const maximo = filas[0][1] || 1;
  filas.forEach(([tipo, litros], i) => {
    const color = COLORES[i % COLORES.length];
    const fila = document.createElement('div');
    fila.className = 'diag-top__fila';

    const cab = document.createElement('div');
    cab.className = 'diag-top__cab';
    const nombre = document.createElement('span');
    nombre.className = 'diag-top__nombre';
    const punto = document.createElement('i');
    punto.className = 'diag-top__punto';
    punto.style.background = color;
    const texto = document.createElement('span');
    texto.className = 'diag-top__texto';
    texto.textContent = (CATALOGO[tipo] && CATALOGO[tipo].nombre) || tipo;
    nombre.append(punto, texto);

    const valor = document.createElement('strong');
    valor.textContent = NUM_ES.format(Math.round(litros)) + ' L';
    cab.append(nombre, valor);

    const barra = document.createElement('div');
    barra.className = 'diag-top__barra';
    const fill = document.createElement('span');
    fill.style.width = Math.round((litros / maximo) * 100) + '%';
    fill.style.background = color;
    barra.appendChild(fill);

    fila.append(cab, barra);
    cont.appendChild(fila);
  });
}

// --- "Mi casa" en vivo ---------------------------------------------------
// El plano es inmutable: durante la corrida lo que cambia es cuánto de su día
// ya ocurrió. `Sim.tiempo === 0` es el escenario (el estimado diario); con
// cualquier tiempo transcurrido se muestra lo consumido hoy, de las 00:00
// simuladas al instante actual. La pausa también es en vivo: el tiempo no se
// borra, y "Reiniciar simulación" vuelve al escenario.

function enVivo() {
  return Sim.tiempo > 0;
}

function horaConFraccionSim() {
  return (Sim.tiempo % SEG_DIA) / 3600;
}

function consumoDiaHoy() {
  return Math.round(Sim.consumoDia);
}

/**
 * Consumo del día en curso por sala y por tipo, con la misma forma que
 * resumenPorSala() + resumenPorTipo(). Cada aparato aporta su parte diaria
 * según el peso de las horas ya transcurridas (o del reloj si es caudal fijo),
 * ponderada por el ahorro y la escasez, y el reparto se normaliza contra lo
 * medido en la corrida: así la dona y las barras nunca contradicen a la cifra
 * grande. La fuga sorpresa entra en la habitación que la tiene, como en la
 * banda, y solo si ya arrancó.
 */
function resumenConsumido() {
  const hora = horaConFraccionSim();
  const inicioDia = Math.floor(Sim.tiempo / SEG_DIA) * SEG_DIA;
  const factorHumano = (Sim.ahorroActivo ? FACTOR_AHORRO : 1) * Math.min(1, Sim.escasez);
  const filas = [];
  const aparatos = [];
  // El id del aparato es la clave del mapa, no un campo del registro.
  Estado.dispositivos.forEach((d, id) => {
    const fijo = Boolean(CATALOGO[d.tipo] && CATALOGO[d.tipo].fijo);
    filas.push({ litrosDia: litrosDe(d) * (fijo ? Math.min(1, Sim.escasez) : factorHumano), fijo });
    aparatos.push({ id, sala: d.sala, tipo: d.tipo, fijo });
  });
  // La sorpresa se describe por reloj: la fila entra ya escalada a litros y
  // `repartirAcumulado` la multiplica por la fracción del día, así el reparto
  // entero la cuenta junto al resto sin sumar una segunda normalización.
  Sim.fugasActivas.forEach((id) => {
    const d = Estado.dispositivos.get(id);
    if (!d || !fugaIniciada(id)) {
      return;
    }
    const desde = Math.max(Sim.segInicioFuga.get(id) || 0, inicioDia);
    const litros = ((TASAS_FUGA[d.tipo] || 0) * Math.max(0, Sim.tiempo - desde)) / SEG_DIA;
    filas.push({ litrosDia: hora > 0 ? (litros * 24) / hora : 0, fijo: true });
    aparatos.push({ id, sala: d.sala, tipo: d.tipo, fijo: true });
  });

  const repartidos = repartirAcumulado(filas, PESOS_HORA, hora);
  const objetivo = Math.max(0, consumoDiaHoy());
  const suma = repartidos.reduce((s, v) => s + v, 0);
  const escala = suma > 0 ? objetivo / suma : 0;
  const litros = repartidos.map((v) => Math.round(v * escala));
  // El redondeo no puede perder litros: lo que sobra (o falta) va al mayor.
  const residuo = objetivo - litros.reduce((s, v) => s + v, 0);
  if (residuo && litros.length) {
    let mayor = 0;
    litros.forEach((v, i) => {
      if (v > litros[mayor]) {
        mayor = i;
      }
    });
    litros[mayor] = Math.max(0, litros[mayor] + residuo);
  }

  const porSala = {},
    fijoPorSala = {},
    humanoPorSala = {},
    fugaEnSala = {},
    porPiso = {},
    porTipo = {},
    porDispositivo = {};
  aparatos.forEach((a, i) => {
    if (!litros[i]) {
      return;
    }
    porDispositivo[a.id] = (porDispositivo[a.id] || 0) + litros[i];
    porSala[a.sala] = (porSala[a.sala] || 0) + litros[i];
    if (a.fijo) {
      fijoPorSala[a.sala] = (fijoPorSala[a.sala] || 0) + litros[i];
      fugaEnSala[a.sala] = true;
    } else {
      humanoPorSala[a.sala] = (humanoPorSala[a.sala] || 0) + litros[i];
    }
    const hab = Estado.habitaciones.get(a.sala);
    if (hab) {
      porPiso[hab.piso] = (porPiso[hab.piso] || 0) + litros[i];
    }
    porTipo[a.tipo] = (porTipo[a.tipo] || 0) + litros[i];
  });
  return {
    porSala,
    fijoPorSala,
    humanoPorSala,
    fugaEnSala,
    porPiso,
    porTipo,
    porDispositivo,
    total: objetivo,
  };
}

// Repintado de "Mi casa" mientras corre: por fotograma sería tirar 60
// repintados por segundo en una vista que nadie mira. Se marca sucio y se
// refresca a lo sumo dos veces por segundo, sin animación de cifras.
const MS_REPINTADO_CASA = 500;

function repintarCasaEnVivo() {
  if (!Sim.dashboardSucio || vistaAvanzada !== 'constructor') {
    return;
  }
  const ahora = performance.now();
  if (ahora - Sim.ultimoDashboard < MS_REPINTADO_CASA) {
    return;
  }
  Sim.dashboardSucio = false;
  Sim.ultimoDashboard = ahora;
  renderDashboard({ sinAnimacion: true });
}

function renderDashboard(opciones) {
  const sinAnimacion = Boolean(opciones && opciones.sinAnimacion);
  const estimado = litrosTotales(),
    cap = Estado.capacidad;
  const vivo = enVivo();
  const base = vivo ? resumenConsumido() : null;
  // La cifra grande es el día en curso cuando hay corrida. El tinaco, la
  // proyección mensual y la alerta siguen leyendo el escenario: describen la
  // casa, no lo que va del día.
  const L = vivo ? consumoDiaHoy() : estimado;
  const pct = (estimado / cap) * 100,
    desborde = estimado > cap,
    fugas = resumenFugas();

  // La fuga sorpresa también gasta agua. Antes sólo aparecía en el detalle
  // («fuga sorpresa detectada»), así que la banda decía 0 L/día y anomalía en
  // la misma frase. Se suma aquí, en la presentación: resumenFugas() se queda
  // midiendo el plano porque simFlujos() ya suma la sorpresa por su cuenta.
  const fugaSorpresa =
    Sim.fugasReveladas && Sim.fugasActivas.length ? Math.round(fugasSimPorSala(true).total) : 0;
  const perdidaDia = fugas.litros + fugaSorpresa;
  const fugasActivas = fugas.cantidad + (fugaSorpresa ? fugasIniciadas().length : 0);

  const setCifra = (id, valor, fmt) => {
    const el = $(id);
    if (!el) {
      return;
    }
    if (sinAnimacion) {
      // Un tick de 500 ms no se anima: la cifra salta y no encola fotogramas.
      cancelAnimationFrame(el._raf);
      clearTimeout(el._to);
      el._v = valor;
      el.textContent = fmt(valor);
      return;
    }
    animarCifra(el, valor, fmt);
  };

  setCifra('m-litros', L, (n) => NUM_ES.format(Math.round(n)) + ' L');
  setCifra('m-fugas', perdidaDia, (n) => NUM_ES.format(Math.round(n)) + ' L/día');
  const porTipo = vivo ? base.porTipo : resumenPorTipo();
  const mayor = Object.entries(porTipo).sort((a, b) => b[1] - a[1])[0];
  const elMayor = $('m-mayor');
  if (elMayor) {
    elMayor.textContent = mayor
      ? (CATALOGO[mayor[0]] ? CATALOGO[mayor[0]].nombre : mayor[0]) + ' · ' + litrosTexto(mayor[1])
      : '—';
  }
  setCifra('m-pct-tinaco', (estimado / Math.max(1, cap)) * 100, (n) => Math.round(n) + ' %');
  setCifra('m-litros-mes', estimado * CONFIG.diasMes, (n) => {
    const litrosMes = Math.round(n),
      m3Mes = (litrosMes / 1000).toFixed(1);
    return NUM_ES.format(Math.round(litrosMes)) + ' L (' + m3Mes + ' m³)';
  });

  // La línea corta cambia de significado con la fuente: en escenario es la
  // proyección mensual; en vivo, hasta qué hora va el día y contra qué
  // estimado se compara.
  const mesCorta = $('m-litros-mes-corta');
  if (mesCorta) {
    if (vivo) {
      mesCorta.textContent =
        (Sim.corriendo ? 'consumido hasta las ' : 'en pausa a las ') +
        relojCorto(Sim.tiempo) +
        ' · de ' +
        NUM_ES.format(estimado) +
        ' L al día';
    } else {
      mesCorta.textContent =
        estimado > 0
          ? '≈ ' + ((estimado * CONFIG.diasMes) / 1000).toFixed(1) + ' m³ al mes'
          : 'sin consumo registrado';
    }
  }

  const rotulo = $('resumen-titulo');
  if (rotulo) {
    rotulo.textContent = vivo ? 'Consumido hoy' : 'Consumo diario';
  }
  const banda = document.querySelector('.banda-resumen');
  if (banda) {
    if (vivo) {
      banda.dataset.vivo = Sim.corriendo ? 'corriendo' : 'pausa';
    } else {
      delete banda.dataset.vivo;
    }
  }

  const fugasDetalle = $('m-fugas-detalle');
  const hayAlertaFuga = fugasActivas > 0;
  if (fugasDetalle) {
    const partes = [];
    if (fugas.cantidad) {
      partes.push(fugas.cantidad === 1 ? '1 fuga activa' : fugas.cantidad + ' fugas activas');
    }
    if (fugaSorpresa) {
      partes.push('sorpresa ' + litrosTexto(fugaSorpresa) + '/día');
    }
    if (!partes.length) {
      partes.push('sin fugas en el plano');
    }
    fugasDetalle.textContent = partes.join(' · ');
  }

  const chipFugas = $('kpi-fugas');
  if (chipFugas) {
    if (hayAlertaFuga) {
      chipFugas.dataset.tono = 'alerta';
    } else {
      delete chipFugas.dataset.tono;
    }
  }

  renderAlerta(estimado, desborde, { litros: perdidaDia, cantidad: fugasActivas }, pct);

  const { porSala, fugaEnSala, porPiso } = vivo ? base : resumenPorSala();

  document.querySelectorAll('.sala').forEach((s) => {
    const sid = s.dataset.sala,
      n = porSala[sid] || 0;
    s.querySelector('b').textContent = n ? '· ' + litrosTexto(n) : '';
    if (fugaEnSala[sid]) {
      s.dataset.nivel = 'fuga';
    } else if (!n || L === 0) {
      delete s.dataset.nivel;
    } else if (n / L > 0.35) {
      s.dataset.nivel = 'alto';
    } else if (n / L >= 0.18) {
      s.dataset.nivel = 'medio';
    } else {
      s.dataset.nivel = 'bajo';
    }
  });

  // Los clones siguen a su habitación: si la sala dice 19 L, sus aparatos no
  // pueden seguir diciendo la cuota diaria.
  document.querySelectorAll('.clon').forEach((el) => {
    refrescarClon(el, vivo ? base.porDispositivo[el.id] || 0 : undefined);
  });
  const planoNota = $('plano-nota');
  if (planoNota) {
    planoNota.textContent = vivo
      ? 'El color de cada habitación indica lo consumido hoy. Las cifras de los aparatos son los litros que llevan en el día.'
      : 'El color de cada habitación indica su consumo. Los aparatos del plano muestran su gasto estimado al día.';
  }

  document.querySelectorAll('.tab[data-piso]').forEach((t) => {
    const n = porPiso[t.dataset.piso];
    t.querySelector('small').textContent = n ? litrosTexto(n) : '';
  });

  renderTopTipos(porTipo);

  actualizarGrafico(porTipo, sinAnimacion);
  simRender();
  renderSensores();
}

// Gráfico (Chart.js) y exportación (jsPDF / PNG)
let grafico = null;
const COLORES = [
  '#34D399',
  '#38BDF8',
  '#FBBF24',
  '#A78BFA',
  '#F472B6',
  '#FB923C',
  '#2DD4BF',
  '#94A3B8',
];

function actualizarGrafico(porTipo, sinAnimacion) {
  const tipos = Object.keys(porTipo)
      .filter((t) => porTipo[t] > 0)
      .sort((a, b) => porTipo[b] - porTipo[a]),
    vacio = tipos.length === 0;
  $('grafico-vacio').hidden = !vacio;
  $('grafico-consumo').style.visibility = vacio ? 'hidden' : 'visible';

  if (!$('grafico-consumo').clientWidth || typeof Chart === 'undefined') {
    return;
  }
  const etiquetas = tipos.map((t) => (CATALOGO[t] ? CATALOGO[t].nombre : t));
  const valores = tipos.map((t) => Math.round(porTipo[t]));

  if (!grafico) {
    grafico = new Chart($('grafico-consumo'), {
      type: 'doughnut',
      data: {
        labels: etiquetas,
        datasets: [
          {
            data: valores,
            backgroundColor: COLORES,
            borderColor: '#0F1B18',
            borderWidth: 2,
          },
        ],
      },
      options: {
        maintainAspectRatio: false,
        cutout: '62%',
        animation: { duration: 400 },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (c) =>
                ' ' +
                c.label +
                ': ' +
                c.parsed +
                ' L (' +
                Math.round((c.parsed / c.dataset.data.reduce((a, b) => a + b, 0)) * 100) +
                ' %)',
            },
          },
        },
      },
    });
  } else {
    grafico.data.labels = etiquetas;
    grafico.data.datasets[0].data = valores;
    // En vivo el repintado llega cada 500 ms: una animación de 400 ms por
    // tick se ve temblorosa y encola trabajo que nadie alcanza a ver.
    grafico.update(sinAnimacion ? 'none' : undefined);
  }
}

// --- Reporte PDF: una sola página, todo vectorial --------------------------
// El reporte anterior era un muro de párrafos en otra página. Acá cada bloque
// es una figura con su cifra al lado, para que se entienda sin leer.
//
// Todo se dibuja con primitivas de jsPDF sobre papel blanco: nada de capturar el
// canvas oscuro (saldría un raster ilegible). Ni html2canvas ni Chart.js
// headless: el reporte tiene que seguir saliendo desde file:// con lo que ya
// carga el <script> del CDN.
//
// Presupuesto vertical (A4 = 297 mm, márgenes de 15):
//   cabecera 15–34 · KPIs 40–63 · dona 74–130 · habitaciones 137–178
//   horas 184–210 · franjas 214–240 · recomendación 244–262 · pie 271
// No hay addPage(): la página es una sola por construcción y el alto no depende
// de los datos, porque las filas se recortan a un máximo y los textos se truncan.

const PDF_PAGINA = { ancho: 210, alto: 297, margen: 15 };
const PDF_UTIL = PDF_PAGINA.ancho - PDF_PAGINA.margen * 2;

const PDF_TINTA = [17, 24, 39];
const PDF_GRIS = [107, 114, 128];
const PDF_PELO = [229, 231, 235];
const PDF_FONDO = [249, 250, 251];
const PDF_AGUA = [13, 148, 136];
const PDF_VERDE = [5, 150, 105];
const PDF_VERDE_CLARO = [236, 253, 245];
const PDF_ROJO = [185, 28, 28];
const PDF_ROJO_CLARO = [254, 242, 242];
const PDF_AMBAR = [146, 64, 14];
const PDF_AMBAR_CLARO = [255, 251, 235];

// Mismos nombres que las tarjetas de #modal-onboarding.
const NOMBRE_PERFIL = { bajo: 'Compacta', medio: 'Estándar', alto: 'Amplia' };

// Cifras con un decimal fijo (m³, L por persona, días de reserva).
const NUM_1 = new Intl.NumberFormat('es-MX', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

const colorRgb = (hex) => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];

function pdfFuente(doc, tam, negrita) {
  doc.setFont('helvetica', negrita ? 'bold' : 'normal');
  doc.setFontSize(tam);
}

function pdfTexto(doc, txt, x, y, tam, negrita, color, alineado) {
  pdfFuente(doc, tam, negrita);
  const c = color || PDF_TINTA;
  doc.setTextColor(c[0], c[1], c[2]);
  if (alineado) {
    doc.text(txt, x, y, { align: alineado });
  } else {
    doc.text(txt, x, y);
  }
}

function pdfAnchoTexto(doc, txt, tam, negrita) {
  pdfFuente(doc, tam, negrita);
  return doc.getTextWidth(txt);
}

// Corta a lo ancho sin partir palabras: los nombres de habitación son libres y
// no pueden empujar la retícula ni el alto de la fila.
function pdfRecortar(doc, txt, anchoMax, tam, negrita) {
  pdfFuente(doc, tam, negrita);
  let corte = String(txt);
  if (doc.getTextWidth(corte) <= anchoMax) {
    return corte;
  }
  while (corte.length > 1 && doc.getTextWidth(corte + '…') > anchoMax) {
    corte = corte.slice(0, -1);
  }
  return corte.trimEnd() + '…';
}

// Título de bloque con la conclusión al lado, en gris y más chico.
function pdfTituloBloque(doc, titulo, conclusion, y) {
  pdfTexto(doc, titulo, PDF_PAGINA.margen, y, 11, true, PDF_TINTA);
  if (conclusion) {
    const x = PDF_PAGINA.margen + pdfAnchoTexto(doc, titulo, 11, true) + 3;
    pdfTexto(doc, conclusion, x, y, 8, false, PDF_GRIS);
  }
}

function pdfChips(doc, etiquetas, y) {
  let x = PDF_PAGINA.margen;
  etiquetas.forEach((etiqueta) => {
    const ancho = pdfAnchoTexto(doc, etiqueta, 7.5, false) + 5.4;
    doc.setFillColor(...PDF_FONDO);
    doc.setDrawColor(...PDF_PELO);
    doc.setLineWidth(0.2);
    doc.roundedRect(x, y, ancho, 6, 3, 3, 'FD');
    pdfTexto(doc, etiqueta, x + ancho / 2, y + 4.1, 7.5, false, PDF_GRIS, 'center');
    x += ancho + 2.2;
  });
}

function pdfKpi(doc, x, y, ancho, alto, valor, rotulo) {
  doc.setFillColor(...PDF_FONDO);
  doc.setDrawColor(...PDF_PELO);
  doc.setLineWidth(0.2);
  doc.roundedRect(x, y, ancho, alto, 2.2, 2.2, 'FD');
  pdfTexto(doc, valor, x + ancho / 2, y + 12.6, 15, true, PDF_TINTA, 'center');
  pdfTexto(doc, rotulo, x + ancho / 2, y + 18.4, 6.4, false, PDF_GRIS, 'center');
}

// Rebanadas como polígonos cerrados: el borde blanco de 0.7 mm separa las
// porciones igual que en la dona de pantalla, sin dibujar una leyenda aparte.
function pdfDona(doc, cx, cy, rExterior, rInterior, rebanadas) {
  rebanadas.forEach((rebanada) => {
    if (!(rebanada.hasta > rebanada.desde)) {
      return;
    }
    const pasos = Math.max(2, Math.ceil((rebanada.hasta - rebanada.desde) / 2));
    const puntos = arcoPuntos(cx, cy, rInterior, rExterior, rebanada.desde, rebanada.hasta, pasos);
    if (puntos.length < 3) {
      return;
    }
    const [x0, y0] = puntos[0];
    const deltas = puntos.slice(1).map((p, j) => [p[0] - puntos[j][0], p[1] - puntos[j][1]]);
    const [r, g, b] = colorRgb(rebanada.color);
    doc.setFillColor(r, g, b);
    doc.setDrawColor(255, 255, 255);
    doc.setLineWidth(0.7);
    doc.lines(deltas, x0, y0, [1, 1], 'FD', true);
  });
}

function pdfLeyenda(doc, x, y, filas, total) {
  filas.forEach((fila, i) => {
    const yy = y + i * 6.4;
    const [r, g, b] = colorRgb(fila.color);
    doc.setFillColor(r, g, b);
    doc.circle(x + 1.5, yy - 1.1, 1.5, 'F');
    const nombre = pdfRecortar(doc, fila.nombre, 33, 8, false);
    pdfTexto(doc, nombre, x + 5, yy, 8, false, PDF_TINTA);
    pdfTexto(doc, litrosTexto(fila.valor), x + 82, yy, 8, true, PDF_TINTA, 'right');
    pdfTexto(
      doc,
      Math.round((fila.valor / total) * 100) + ' %',
      x + 109,
      yy,
      8,
      false,
      PDF_GRIS,
      'right'
    );
  });
}

// Una barra por habitación sobre una pista gris: la pista dibuja el máximo y la
// barra la cifra, así un valor chico sigue siendo legible.
function pdfBarrasSala(doc, x, y, filas, total) {
  const max = Math.max(...filas.map((f) => f.valor), 1);
  filas.forEach((fila, i) => {
    const yy = y + i * 6.6;
    pdfTexto(doc, pdfRecortar(doc, fila.nombre, 38, 8, false), x, yy, 8, false, PDF_TINTA);
    doc.setFillColor(...PDF_FONDO);
    doc.roundedRect(x + 42, yy - 3, 60, 3.6, 1.8, 1.8, 'F');
    const ancho = Math.max(1.6, (fila.valor / max) * 60);
    const color = fila.fuga ? PDF_ROJO : PDF_AGUA;
    doc.setFillColor(color[0], color[1], color[2]);
    doc.roundedRect(x + 42, yy - 3, ancho, 3.6, 1.8, 1.8, 'F');
    pdfTexto(doc, litrosTexto(fila.valor), x + 122, yy, 8, true, PDF_TINTA, 'right');
    pdfTexto(
      doc,
      Math.round((fila.valor / total) * 100) + ' %',
      x + 140,
      yy,
      8,
      false,
      PDF_GRIS,
      'right'
    );
    if (fila.piso) {
      pdfTexto(doc, fila.piso, x + PDF_UTIL, yy, 7, false, PDF_GRIS, 'right');
    }
  });
}

// Perfil de 24 h: las horas pico van en el acento, el resto en gris para que no
// compitan. El eje son las horas, no un peso abstracto.
function pdfPerfilHoras(doc, x, y, ancho, pesos) {
  const alto = 17;
  const max = Math.max(...pesos, 1);
  const paso = ancho / 24;
  pesos.forEach((peso, h) => {
    const altura = Math.max(1, (peso / max) * alto);
    const color = esHoraPico(h) ? PDF_AGUA : PDF_PELO;
    doc.setFillColor(color[0], color[1], color[2]);
    doc.rect(x + h * paso + 1, y + alto - altura, paso - 2, altura, 'F');
  });
  doc.setDrawColor(...PDF_PELO);
  doc.setLineWidth(0.2);
  doc.line(x, y + alto + 0.6, x + ancho, y + alto + 0.6);
  [0, 6, 12, 18, 23].forEach((h) => {
    pdfTexto(doc, h + 'h', x + h * paso + paso / 2, y + alto + 4.8, 6.4, false, PDF_GRIS, 'center');
  });
}

// Franja de aviso: fondo tenue, etiqueta en negrita y el texto corrido al lado.
function pdfFranja(doc, x, y, ancho, alto, etiqueta, texto, tono) {
  // El color dice el estado: rojo cuando hay agua que se pierde, verde cuando no.
  const tonos = {
    rojo: [PDF_ROJO_CLARO, PDF_ROJO],
    verde: [PDF_VERDE_CLARO, PDF_VERDE],
    ambar: [PDF_AMBAR_CLARO, PDF_AMBAR],
  };
  const [fondo, tinta] = tonos[tono] || tonos.ambar;
  doc.setFillColor(...fondo);
  doc.roundedRect(x, y, ancho, alto, 2.2, 2.2, 'F');
  const xTexto = x + 4.8 + pdfAnchoTexto(doc, etiqueta, 7.9, true) + 2;
  pdfFuente(doc, 7.9, false);
  const lineas = doc.splitTextToSize(texto, ancho - (xTexto - x) - 5);
  doc.setTextColor(...tinta);
  doc.setFont('helvetica', 'bold');
  doc.text(etiqueta, x + 4.8, y + 5.6);
  doc.setFont('helvetica', 'normal');
  lineas.forEach((linea, i) => {
    doc.text(linea, i === 0 ? xTexto : x + 4.8, y + 5.6 + i * 3.9);
  });
}

function pdfCajaRecomendacion(doc, x, y, ancho, alto, titulo, detalle) {
  doc.setFillColor(...PDF_VERDE_CLARO);
  doc.roundedRect(x, y, ancho, alto, 2.4, 2.4, 'F');
  doc.setFillColor(...PDF_VERDE);
  doc.roundedRect(x + 2.6, y + 2.6, 1.4, alto - 5.2, 0.7, 0.7, 'F');
  pdfTexto(doc, titulo, x + 7, y + 7.2, 9.8, true, PDF_VERDE);
  pdfFuente(doc, 8.3, false);
  doc
    .splitTextToSize(detalle, ancho - 14)
    .slice(0, 2)
    .forEach((linea, i) => {
      pdfTexto(doc, linea, x + 7, y + 12.2 + i * 3.9, 8.3, false, PDF_TINTA);
    });
}

function pdfPie(doc) {
  const y = PDF_PAGINA.alto - 26;
  doc.setDrawColor(...PDF_PELO);
  doc.setLineWidth(0.2);
  doc.line(PDF_PAGINA.margen, y, PDF_PAGINA.ancho - PDF_PAGINA.margen, y);
  const base = y + 5;
  pdfTexto(
    doc,
    'Valores estimados con el simulador educativo SmartGota.',
    PDF_PAGINA.margen,
    base,
    7.2,
    false,
    PDF_GRIS
  );
  pdfTexto(
    doc,
    'Torreón, Coahuila',
    PDF_PAGINA.ancho - PDF_PAGINA.margen,
    base,
    7.2,
    false,
    PDF_GRIS,
    'right'
  );
}

// Fuga más grande de la casa, contando el plano y el caso sorpresa. Toma el
// caudal mayor por aparato para no contar dos veces al mismo dispositivo.
function peorFuga() {
  let peor = null;
  Estado.dispositivos.forEach((d, id) => {
    let litros = CATALOGO[d.tipo].fijo ? litrosDe(d) : 0;
    if (Sim.fugasActivo && Sim.fugasActivas.includes(id)) {
      litros = Math.max(litros, TASAS_FUGA[d.tipo] || 0);
    }
    if (litros > 0 && (!peor || litros > peor.litros)) {
      const hab = Estado.habitaciones.get(d.sala) || {};
      peor = { litros, tipo: CATALOGO[d.tipo].nombre, sala: hab.nombre || 'la vivienda' };
    }
  });
  return peor;
}

function textoFugas(perdidas, total, peor) {
  if (total === 0 || perdidas <= 0) {
    return 'Ninguna fuga activa: todo el agua que entra se usa.';
  }
  const cabecera =
    plural(total, 'fuga pierde', 'fugas pierden') + ' ' + litrosTexto(perdidas) + ' al día';
  const cola = peor ? ' · la peor, ' + peor.tipo + ' en ' + peor.sala : '';
  return cabecera + cola + ' (' + litrosTexto(perdidas * CONFIG.diasMes) + ' al mes).';
}

// Versión corta de generarRecomendacion(): el PDF no puede gastar un párrafo.
function recomendacionPdf(mayor) {
  if (!mayor) {
    return {
      titulo: 'Sin consumo registrado',
      detalle: 'La vivienda no tiene aparatos con uso estimado.',
    };
  }
  const { d, litros } = mayor;
  const c = CATALOGO[d.tipo];
  const hab = (Estado.habitaciones.get(d.sala) || {}).nombre || 'la vivienda';
  if (c.fijo) {
    const mes = Math.round(litros * CONFIG.diasMes);
    return {
      titulo: 'Repara la fuga de ' + hab,
      detalle: 'Deja de perder ' + NUM_ES.format(mes) + ' L al mes: ' + tinacosDe(mes) + '.',
    };
  }
  const ahorro = Math.round(litros * 0.2 * CONFIG.diasMes);
  return {
    titulo: c.nombre + ' en ' + hab + ': tu mayor consumo',
    detalle:
      'Bajarle un 20 % ahorra ' + NUM_ES.format(ahorro) + ' L al mes: ' + tinacosDe(ahorro) + '.',
  };
}

// Todo lo que la página necesita, ya ordenado. Una sola pasada por el modelo:
// los bloques no vuelven a recorrer dispositivos ni a recalcular totales.
function datosReporte() {
  const L = litrosTotales();
  const litrosMes = L * CONFIG.diasMes;
  const sinConsumo = L <= 0;

  const porTipo = resumenPorTipo();
  const tipos = Object.keys(porTipo)
    .filter((t) => porTipo[t] > 0)
    .sort((a, b) => porTipo[b] - porTipo[a]);
  const dona = [];
  const visibles = tipos.length > 7 ? tipos.slice(0, 6) : tipos;
  visibles.forEach((t, i) => {
    dona.push({
      nombre: CATALOGO[t] ? CATALOGO[t].nombre : t,
      valor: Math.round(porTipo[t]),
      color: COLORES[i % COLORES.length],
    });
  });
  if (tipos.length > 7) {
    const resto = tipos.slice(6).reduce((s, t) => s + porTipo[t], 0);
    dona.push({ nombre: 'Otros', valor: Math.round(resto), color: COLORES[6] });
  }
  const angulos = angulosDona(dona.map((f) => f.valor));
  const rebanadas = dona.map((fila, i) => ({ ...fila, ...angulos[i] }));

  const { porSala, fugaEnSala } = resumenPorSala();
  const salas = Object.keys(porSala)
    .filter((id) => porSala[id] > 0)
    .map((id) => ({ id, valor: porSala[id] }))
    .sort((a, b) => b.valor - a.valor);
  const filasSalas = (salas.length > 6 ? salas.slice(0, 5) : salas).map((s) => {
    const hab = Estado.habitaciones.get(s.id);
    return {
      nombre: (hab || {}).nombre || 'Habitación',
      valor: Math.round(s.valor),
      piso: hab ? (Estado.pisos.get(hab.piso) || {}).nombre || '' : '',
      fuga: Boolean(fugaEnSala[s.id]),
    };
  });
  if (salas.length > 6) {
    filasSalas.push({
      nombre: 'Otras habitaciones',
      valor: Math.round(salas.slice(5).reduce((s, f) => s + f.valor, 0)),
      piso: '',
      fuga: false,
    });
  }

  const fugas = resumenFugas();
  // La sorpresa solo cuenta con el interruptor encendido: apagado, la casa no
  // consume ese caudal y el reporte no debe describir una fuga que no gotea.
  const fugasSim = Sim.fugasActivo ? fugasSimPorSala() : { total: 0 };
  const sorpresa = Sim.fugasActivo
    ? Sim.fugasActivas.filter((id) => Estado.dispositivos.has(id)).length
    : 0;
  const perdidas = fugas.litros + fugasSim.total;

  return {
    L,
    litrosMes,
    sinConsumo,
    dona,
    rebanadas,
    filasSalas,
    perdidas,
    totalFugas: fugas.cantidad + sorpresa,
    peor: peorFuga(),
    reco: recomendacionPdf(dispositivoMayorConsumo()),
    kpis: [
      { valor: NUM_ES.format(Math.round(L)), rotulo: 'LITROS AL DÍA' },
      { valor: NUM_1.format(L / Math.max(1, Estado.habitantes)), rotulo: 'LITROS POR PERSONA' },
      { valor: NUM_1.format(litrosMes / 1000), rotulo: 'METROS CÚBICOS AL MES' },
      { valor: L > 0 ? NUM_1.format(Estado.capacidad / L) : '—', rotulo: 'DÍAS DE RESERVA' },
    ],
    chips: [
      NOMBRE_PERFIL[Estado.perfil] || 'Vivienda',
      plural(Estado.habitantes, 'persona', 'personas'),
      litrosTexto(Estado.capacidad) + ' de tinaco',
      new Date().toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }),
    ],
  };
}

const TEXTO_AGUA_SUBTERRANEA =
  'En la Comarca Lagunera parte del agua subterránea trae arsénico de origen natural (HACRE). ' +
  'Cada litro que se fuga obliga a extraer más agua de pozos profundos.';

function exportarPDF() {
  if (!window.jspdf) {
    // eslint-disable-next-line no-alert
    alert('No se pudo cargar jsPDF (revisa tu conexión a internet).');
    return;
  }
  const doc = new window.jspdf.jsPDF();
  const data = datosReporte();
  const m = PDF_PAGINA.margen;

  // Encabezado: la marca arriba a la derecha, el título manda, y los datos de
  // la vivienda van en chips para que se lean de un golpe.
  pdfTexto(doc, 'El Detective del Agua', PDF_PAGINA.ancho - m, 20, 7.4, false, PDF_GRIS, 'right');
  pdfTexto(doc, 'Reporte de consumo de agua', m, 24.5, 16, true, PDF_TINTA);
  pdfChips(doc, data.chips, 28.5);

  // Cuatro cifras, una por tarjeta. Es el único lugar con números grandes.
  const kpiAncho = (PDF_UTIL - 3 * 3.6) / 4;
  data.kpis.forEach((kpi, i) => {
    pdfKpi(doc, m + i * (kpiAncho + 3.6), 40.5, kpiAncho, 23, kpi.valor, kpi.rotulo);
  });

  // Dona: el bloque héroe. El total vive en el hueco, así la figura se explica
  // sola y no hace falta leer la leyenda para saber cuánto gasta la casa.
  pdfTituloBloque(doc, 'En qué se va el agua', 'los aparatos que más consumen', 72.5);
  const cx = m + 28;
  const cy = 102;
  if (data.sinConsumo) {
    doc.setFillColor(...PDF_PELO);
    doc.circle(cx, cy, 28, 'F');
    doc.setFillColor(255, 255, 255);
    doc.circle(cx, cy, 16.5, 'F');
    pdfTexto(doc, 'Sin consumo', cx, cy + 1, 8, false, PDF_GRIS, 'center');
  } else {
    pdfDona(doc, cx, cy, 28, 16.5, data.rebanadas);
    pdfTexto(doc, NUM_ES.format(Math.round(data.L)), cx, cy + 0.4, 11, true, PDF_TINTA, 'center');
    pdfTexto(doc, 'L al día', cx, cy + 5, 6.4, false, PDF_GRIS, 'center');
    pdfLeyenda(doc, m + 70, 80, data.dona, data.L);
  }

  // Habitaciones: de mayor a menor, con la del piso para ubicarlas sin plano.
  pdfTituloBloque(doc, 'Consumo por habitación', 'quién gasta más', 137);
  if (data.filasSalas.length) {
    pdfBarrasSala(doc, m, 143, data.filasSalas, data.L);
  } else {
    pdfTexto(doc, 'Sin consumo registrado.', m, 143, 8.4, false, PDF_GRIS);
  }

  // Horas del día: el pico es la única lectura que necesita explicación.
  pdfTituloBloque(doc, 'A qué hora gastas más', 'picos 06–08, 13–14 y 19–21', 185.5);
  pdfPerfilHoras(doc, m, 189.5, PDF_UTIL, PESOS_HORA);

  // Fugas y contexto: dos franjas, no dos párrafos.
  pdfFranja(
    doc,
    m,
    215.5,
    PDF_UTIL,
    8,
    'Fugas',
    textoFugas(data.perdidas, data.totalFugas, data.peor),
    data.perdidas > 0 ? 'rojo' : 'verde'
  );
  pdfFranja(doc, m, 226.5, PDF_UTIL, 15, 'Agua subterránea', TEXTO_AGUA_SUBTERRANEA, 'ambar');

  // Recomendación: una frase accionable, la misma fuente que la alerta.
  pdfCajaRecomendacion(doc, m, 245.5, PDF_UTIL, 18, data.reco.titulo, data.reco.detalle);

  pdfPie(doc);
  doc.save('reporte-smartgota.pdf');
}
$('btn-pdf').addEventListener('click', exportarPDF);

// --- Gráfico PNG: tarjeta propia de 1600×1200 ------------------------------
// Antes se descargaba el canvas de Chart.js tal cual: ~594×214 px CSS, fondo
// transparente y sin leyenda, así que fuera de la app la dona no decía nada.
// Acá se compone una tarjeta con la geometría y la paleta del PDF; el gráfico
// de pantalla no se toca (misma data: resumenPorTipo() + COLORES).
const PNG_REPORTE = { ancho: 1600, alto: 1200, margen: 110 };
const PNG_FUENTE =
  "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

const cssRgb = (c) => 'rgb(' + c.join(',') + ')';

function pngTexto(ctx, txt, x, y, tam, negrita, color, alineado) {
  ctx.font = (negrita ? '700 ' : '500 ') + tam + 'px ' + PNG_FUENTE;
  ctx.fillStyle = cssRgb(color || PDF_TINTA);
  ctx.textAlign = alineado || 'left';
  ctx.fillText(txt, x, y);
}

function pngRecortar(ctx, txt, anchoMax, tam, negrita) {
  ctx.font = (negrita ? '700 ' : '500 ') + tam + 'px ' + PNG_FUENTE;
  if (ctx.measureText(txt).width <= anchoMax) {
    return txt;
  }
  let corte = txt;
  while (corte.length > 1 && ctx.measureText(corte + '…').width > anchoMax) {
    corte = corte.slice(0, -1);
  }
  return corte.trimEnd() + '…';
}

function pngRedondeado(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Misma geometría que el PDF: polígonos de `arcoPuntos` con borde blanco, así
// las dos exportaciones se ven como la misma familia.
function pngDona(ctx, cx, cy, rInt, rExt, rebanadas) {
  rebanadas.forEach((r) => {
    const pasos = Math.max(3, Math.ceil((r.hasta - r.desde) / 1.5));
    const pts = arcoPuntos(cx, cy, rInt, rExt, r.desde, r.hasta, pasos);
    if (pts.length < 3) {
      return;
    }
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i += 1) {
      ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.closePath();
    ctx.fillStyle = r.color;
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 14;
    ctx.stroke();
  });
}

function exportarPNG() {
  const data = datosReporte();
  const { ancho, alto, margen } = PNG_REPORTE;
  const util = ancho - 2 * margen;
  const lienzo = document.createElement('canvas');
  lienzo.width = ancho;
  lienzo.height = alto;
  const ctx = lienzo.getContext('2d');
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, ancho, alto);

  // Cabecera: marca, título y los datos de la vivienda en píldoras.
  pngTexto(ctx, 'El Detective del Agua', ancho - margen, 112, 22, false, PDF_GRIS, 'right');
  pngTexto(ctx, 'Consumo de agua por aparato', margen, 152, 46, true, PDF_TINTA);

  let xChip = margen;
  data.chips.forEach((etiqueta) => {
    ctx.font = '500 21px ' + PNG_FUENTE;
    const anchoChip = ctx.measureText(etiqueta).width + 44;
    pngRedondeado(ctx, xChip, 186, anchoChip, 48, 24);
    ctx.fillStyle = cssRgb(PDF_FONDO);
    ctx.fill();
    ctx.strokeStyle = cssRgb(PDF_PELO);
    ctx.lineWidth = 2;
    ctx.stroke();
    pngTexto(ctx, etiqueta, xChip + anchoChip / 2, 210, 21, false, PDF_GRIS, 'center');
    xChip += anchoChip + 16;
  });

  // Título del bloque con su conclusión al lado, igual que en el PDF.
  const tituloDona = 'En qué se va el agua';
  pngTexto(ctx, tituloDona, margen, 296, 30, true, PDF_TINTA);
  ctx.font = '700 30px ' + PNG_FUENTE;
  pngTexto(
    ctx,
    'los aparatos que más consumen',
    margen + ctx.measureText(tituloDona).width + 18,
    296,
    22,
    false,
    PDF_GRIS
  );

  // Dona: el total vive en el hueco para que la figura se explique sola.
  const cxDona = margen + 320;
  const cyDona = 592;
  const rExt = 248;
  const rInt = 145;
  if (data.sinConsumo) {
    ctx.beginPath();
    ctx.arc(cxDona, cyDona, rExt, 0, Math.PI * 2);
    ctx.fillStyle = cssRgb(PDF_PELO);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cxDona, cyDona, rInt, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    pngTexto(ctx, 'Sin consumo', cxDona, cyDona, 30, true, PDF_GRIS, 'center');
  } else {
    pngDona(ctx, cxDona, cyDona, rInt, rExt, data.rebanadas);
    pngTexto(
      ctx,
      NUM_ES.format(Math.round(data.L)),
      cxDona,
      cyDona - 12,
      64,
      true,
      PDF_TINTA,
      'center'
    );
    pngTexto(ctx, 'L al día', cxDona, cyDona + 44, 24, false, PDF_GRIS, 'center');
  }

  // Leyenda centrada contra la dona: punto, nombre, litros y porcentaje.
  if (!data.sinConsumo) {
    const xLey = margen + 720;
    const paso = 76;
    const yIni = cyDona - ((data.dona.length - 1) * paso) / 2;
    data.dona.forEach((fila, i) => {
      const y = yIni + i * paso;
      ctx.beginPath();
      ctx.arc(xLey + 11, y, 11, 0, Math.PI * 2);
      ctx.fillStyle = fila.color;
      ctx.fill();
      pngTexto(
        ctx,
        pngRecortar(ctx, fila.nombre, 320, 27, false),
        xLey + 40,
        y,
        27,
        false,
        PDF_TINTA
      );
      pngTexto(ctx, litrosTexto(fila.valor), ancho - margen - 190, y, 27, true, PDF_TINTA, 'right');
      pngTexto(
        ctx,
        Math.round((fila.valor / data.L) * 100) + ' %',
        ancho - margen,
        y,
        27,
        false,
        PDF_GRIS,
        'right'
      );
    });
  }

  // Fugas: rojo si se pierde agua, verde si no. Sin esto la dona oculta que
  // parte del consumo nunca llega a un aparato.
  const hayPerdida = data.perdidas > 0;
  pngRedondeado(ctx, margen, 900, util, 76, 20);
  ctx.fillStyle = cssRgb(hayPerdida ? PDF_ROJO_CLARO : PDF_VERDE_CLARO);
  ctx.fill();
  const tinta = hayPerdida ? PDF_ROJO : PDF_VERDE;
  pngTexto(ctx, 'Fugas', margen + 32, 938, 23, true, tinta);
  ctx.font = '700 23px ' + PNG_FUENTE;
  pngTexto(
    ctx,
    pngRecortar(ctx, textoFugas(data.perdidas, data.totalFugas, data.peor), util - 220, 23, false),
    margen + 32 + ctx.measureText('Fugas').width + 20,
    938,
    23,
    false,
    tinta
  );

  ctx.strokeStyle = cssRgb(PDF_PELO);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(margen, 1080);
  ctx.lineTo(ancho - margen, 1080);
  ctx.stroke();
  pngTexto(
    ctx,
    'Valores estimados con el simulador educativo SmartGota.',
    margen,
    1116,
    21,
    false,
    PDF_GRIS
  );
  pngTexto(
    ctx,
    'SmartGota · Torreón, Coahuila',
    ancho - margen,
    1116,
    21,
    false,
    PDF_GRIS,
    'right'
  );

  const enlace = document.createElement('a');
  enlace.download = 'grafico-consumo-smartgota.png';
  enlace.href = lienzo.toDataURL('image/png');
  enlace.click();
}
$('btn-png').addEventListener('click', exportarPNG);

// Pisos y pestañas
function crearPiso(nombre) {
  const id = 'p' + Estado.siguientePiso++;
  Estado.pisos.set(id, { id, nombre });
  return id;
}

function renderTabs() {
  $('tabs').innerHTML = '';
  Estado.pisos.forEach((p) => {
    const t = document.createElement('div');
    t.className = 'tab';
    t.dataset.piso = p.id;
    t.setAttribute('role', 'tab');
    t.setAttribute('aria-selected', Estado.pisoActivo === p.id ? 'true' : 'false');
    t.tabIndex = Estado.pisoActivo === p.id ? 0 : -1;
    t.innerHTML = '<span class="tab__nombre"></span><small></small>';
    t.querySelector('.tab__nombre').textContent = p.nombre;
    t.addEventListener('click', () => activarPiso(p.id));
    t.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        activarPiso(p.id);
        return;
      }
      const lista = [...document.querySelectorAll('.tab[data-piso]')];
      const i = lista.indexOf(t);
      let destino = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        destino = (i + 1) % lista.length;
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        destino = (i - 1 + lista.length) % lista.length;
      } else if (e.key === 'Home') {
        destino = 0;
      } else if (e.key === 'End') {
        destino = lista.length - 1;
      }
      if (destino === null) {
        return;
      }
      e.preventDefault();
      lista[destino].focus();
      activarPiso(lista[destino].dataset.piso);
    });
    $('tabs').appendChild(t);
  });
}

function activarPiso(id) {
  Estado.pisoActivo = id;
  document.querySelectorAll('.tab[data-piso]').forEach((t) => {
    t.classList.toggle('activa', t.dataset.piso === id);
    t.setAttribute('aria-selected', t.dataset.piso === id ? 'true' : 'false');
    t.tabIndex = t.dataset.piso === id ? 0 : -1;
  });
  document
    .querySelectorAll('.sala')
    .forEach((s) => (s.hidden = Estado.habitaciones.get(s.dataset.sala).piso !== id));
  renderizarGuiaGrid(false);
}

// Modal de confirmación
let resolverModal = null;

function abrirModal({ titulo, mensaje = '', inicial = '', confirmar = false }) {
  if (resolverModal) {
    resolverModal(confirmar ? false : null);
  }
  const modal = $('modal'),
    msgEl = $('modal-msg'),
    inp = $('modal-input'),
    ok = $('modal-ok'),
    cancelar = $('modal-cancelar');

  ok.textContent = 'Aceptar';
  cancelar.hidden = false;

  $('modal-titulo').textContent = titulo;
  pintarDestacado(msgEl, mensaje);
  msgEl.hidden = !mensaje;

  inp.hidden = confirmar;
  if (!confirmar) {
    inp.value = inicial || '';
  }

  modal.hidden = false;
  queueMicrotask(() => {
    if (confirmar) {
      ok.focus();
    } else {
      inp.focus();
      inp.select();
    }
  });

  return new Promise((resolve) => {
    resolverModal = (val) => {
      resolverModal = null;
      modal.hidden = true;
      resolve(val);
    };
  });
}

const modalConfirm = (mensaje, titulo = 'Confirmar acción') =>
  abrirModal({ titulo, mensaje, confirmar: true });

$('modal-form').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!resolverModal) {
    return;
  }
  const esConfirm = $('modal-input').hidden;
  resolverModal(esConfirm ? true : $('modal-input').value.trim().slice(0, 28) || null);
});

$('modal-cancelar').addEventListener('click', () => {
  if (resolverModal) {
    resolverModal($('modal-input').hidden ? false : null);
  }
});

$('modal').addEventListener('click', (e) => {
  if (e.target === $('modal') && resolverModal) {
    resolverModal($('modal-input').hidden ? false : null);
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('modal').hidden && resolverModal) {
    resolverModal($('modal-input').hidden ? false : null);
  }
});

// Habitaciones y grilla del plano
function primerHuecoLibre(piso, cs, rs) {
  const habs = [...Estado.habitaciones.values()].filter((h) => h.piso === piso);
  const m = medidasGrid();
  const colsMax = m.cols;
  const filasLimite = Math.min(MAX_FILAS, Math.max(FILAS_MIN, filasOcupadasPiso(piso) + 1));
  for (let cy = 1; cy <= filasLimite; cy++) {
    for (let cx = 1; cx <= colsMax; cx++) {
      let libre = true;
      for (let dy = 0; dy < rs && libre; dy++) {
        for (let dx = 0; dx < cs && libre; dx++) {
          const c = cx + dx,
            r = cy + dy;
          if (c > colsMax || r > filasLimite) {
            libre = false;
            break;
          }
          for (const h of habs) {
            if (c >= h.cx && c < h.cx + h.cs && r >= h.cy && r < h.cy + h.rs) {
              libre = false;
              break;
            }
          }
        }
      }
      if (libre) {
        return { cx, cy };
      }
    }
  }
  return { cx: 1, cy: 1 };
}

function crearHabitacion(nombre, piso, opciones = {}) {
  const id = 'h' + Estado.siguienteSala++;
  const columnas = Math.max(1, Number(medidasGrid().cols) || 1);
  const cs = Math.min(opciones.cs || 1, columnas);
  const rs = Math.min(opciones.rs || 1, MAX_FILAS);
  const inferido = inferirTipoSala(nombre);
  const tipo = esTipoSala(opciones.tipo) ? opciones.tipo : inferido.tipo;
  const rol = ROLES_SALA.includes(opciones.rol) ? opciones.rol : inferido.rol || 'principal';
  const coords =
    typeof opciones.cx === 'number' && typeof opciones.cy === 'number'
      ? { cx: opciones.cx, cy: opciones.cy }
      : primerHuecoLibre(piso, cs, rs);
  Estado.habitaciones.set(id, {
    id,
    nombre,
    piso,
    tipo,
    rol,
    cx: coords.cx,
    cy: coords.cy,
    cs,
    rs,
  });
  const el = montarHabitacion(Estado.habitaciones.get(id));
  renderizarGuiaGrid(false);
  return el;
}

function pintarRotuloSala(el, hab) {
  const em = el.querySelector('.sala__rotulo em');
  if (!em) {
    return;
  }
  em.textContent = '';
  em.append(crearIcono(tipoSala(hab.tipo).icono, 'sala__icono'), hab.nombre);
}

function montarHabitacion(hab) {
  const { id, piso } = hab;
  const el = document.createElement('div');
  el.className = 'sala';
  el.dataset.sala = id;
  el.hidden = piso !== Estado.pisoActivo;
  el.innerHTML = '<span class="sala__rotulo"><em></em><b></b></span>';
  pintarRotuloSala(el, hab);
  aplicarSpans(el, hab);
  $('plano').appendChild(el);
  return el;
}

const MAX_FILAS = 8;
const FILAS_MIN = 2;

function medidasGrid() {
  const e = getComputedStyle($('plano')),
    pistas = e.gridTemplateColumns.split(' ');
  return {
    cols: pistas.length,
    ancho: parseFloat(pistas[0]),
    alto: parseFloat(e.gridAutoRows),
    hueco: parseFloat(e.columnGap),
  };
}

function filasOcupadasPiso(pisoId) {
  const habs = [...Estado.habitaciones.values()].filter((h) => h.piso === pisoId);
  if (habs.length === 0) {
    return 0;
  }
  return Math.max(0, ...habs.map((h) => (h.cy || 1) + (h.rs || 1) - 1));
}

function renderizarGuiaGrid(expandir = false) {
  const plano = $('plano');
  if (!plano || !plano.clientWidth) {
    return;
  }
  const m = medidasGrid();
  const ocupadas = filasOcupadasPiso(Estado.pisoActivo);
  const filas = Math.min(MAX_FILAS, Math.max(FILAS_MIN, ocupadas + (expandir ? 1 : 0)));
  // Solo se dibujan las celdas guía que la vivienda usa: el resto del plano
  // queda con la retícula de fondo y no como una pared de casillas vacías.
  const habsPiso = [...Estado.habitaciones.values()].filter((h) => h.piso === Estado.pisoActivo);
  const columnasUsadas = Math.max(1, ...habsPiso.map((h) => (h.cx || 1) + (h.cs || 1) - 1));
  const columnas = Math.max(2, Math.min(m.cols, columnasUsadas));
  plano.querySelectorAll('.celda-guia').forEach((g) => g.remove());
  const fragmento = document.createDocumentFragment();
  for (let cy = 1; cy <= filas; cy++) {
    for (let cx = 1; cx <= columnas; cx++) {
      const guia = document.createElement('div');
      guia.className = 'celda-guia';
      guia.style.setProperty('--cx', cx);
      guia.style.setProperty('--cy', cy);
      fragmento.appendChild(guia);
    }
  }
  plano.prepend(fragmento);
}

function aplicarSpans(sala, hab) {
  if (!$('plano') || !$('plano').clientWidth) {
    sala.style.setProperty('--cs', hab.cs || 1);
    sala.style.setProperty('--rs', hab.rs || 1);
    sala.style.setProperty('--cx', hab.cx || 1);
    sala.style.setProperty('--cy', hab.cy || 1);
    return;
  }
  const m = medidasGrid();
  const cs = Math.min(hab.cs, m.cols);
  const filasLimite = Math.min(
    MAX_FILAS,
    Math.max(FILAS_MIN, filasOcupadasPiso(Estado.pisoActivo) + 1)
  );
  const cx = Math.max(1, Math.min(hab.cx || 1, m.cols - cs + 1));
  const cy = Math.max(1, Math.min(hab.cy || 1, filasLimite - hab.rs + 1));
  sala.style.setProperty('--cs', cs);
  sala.style.setProperty('--rs', hab.rs);
  sala.style.setProperty('--cx', cx);
  sala.style.setProperty('--cy', cy);
}

let colsPrevios = 0;
new ResizeObserver(() => {
  const m = medidasGrid();
  if (m.cols !== colsPrevios) {
    colsPrevios = m.cols;
    renderizarGuiaGrid();
    Estado.habitaciones.forEach((h) => aplicarSpans(salaEl(h.id), h));
  } else {
    Estado.habitaciones.forEach((h) => aplicarSpans(salaEl(h.id), h));
  }
}).observe($('plano'));

// Catálogo informativo (paleta) y modal de información
const GRUPOS_PALETA = [
  { titulo: 'Baño', tipos: ['ducha', 'inodoro', 'lavabo', 'tina'] },
  { titulo: 'Cocina y lavandería', tipos: ['lavadora', 'lavavajillas', 'filtro'] },
  { titulo: 'Casa y exterior', tipos: ['grifo', 'aire', 'fuga'] },
];

function construirPaleta() {
  const contenedor = $('paleta');
  contenedor.innerHTML = '';

  GRUPOS_PALETA.forEach((grupo) => {
    const seccion = document.createElement('section');
    seccion.className = 'paleta__grupo';

    const titulo = document.createElement('h3');
    titulo.textContent = grupo.titulo;
    seccion.appendChild(titulo);

    const items = document.createElement('div');
    items.className = 'paleta__items';

    grupo.tipos.forEach((tipo) => {
      const c = CATALOGO[tipo];
      if (!c) {
        return;
      }

      const el = document.createElement('div');
      el.className = 'item';
      el.dataset.tipo = tipo;
      el.innerHTML =
        '<div><b>' +
        c.nombre +
        '</b><small>' +
        c.flujo +
        ' ' +
        c.medida +
        (c.fijo ? ' · fijo' : '') +
        '</small></div>' +
        '<button type="button" class="item__info" data-tipo="' +
        tipo +
        '" aria-label="Información sobre ' +
        c.nombre +
        '" aria-haspopup="dialog">' +
        '</button>';
      el.querySelector('.item__info').prepend(crearIcono('ayuda', 'ico ico--xs'));
      el.prepend(crearIcono(c.icono, 'ico ico--lg'));
      items.appendChild(el);
    });

    seccion.appendChild(items);
    contenedor.appendChild(seccion);
  });
}

let infoOrigen = null;

function abrirInfoDispositivo(tipo) {
  const c = CATALOGO[tipo];
  const modal = $('modal-info');
  if (!c || !modal) {
    return;
  }
  infoOrigen = document.activeElement;

  $('modal-info-titulo').textContent = '';
  $('modal-info-titulo').append(crearIcono(c.icono, 'ico ico--md'), c.nombre);
  $('modal-info-flujo').textContent =
    'Flujo base: ' + c.flujo + ' ' + c.medida + (c.fijo ? ' · gasto fijo' : '') + '.';
  $('modal-info-msg').textContent = c.descripcion || '';

  modal.hidden = false;
  $('modal-info-cerrar').focus();
}

function cerrarInfoDispositivo() {
  const modal = $('modal-info');
  if (modal) {
    modal.hidden = true;
  }
  if (infoOrigen && infoOrigen.focus) {
    infoOrigen.focus({ preventScroll: true });
  }
  infoOrigen = null;
}

$('paleta').addEventListener('click', (e) => {
  const btn = e.target.closest('.item__info');
  if (btn) {
    abrirInfoDispositivo(btn.dataset.tipo);
  }
});
$('modal-info-cerrar').addEventListener('click', cerrarInfoDispositivo);
$('modal-info').addEventListener('click', (e) => {
  if (e.target === $('modal-info')) {
    cerrarInfoDispositivo();
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('modal-info').hidden) {
    cerrarInfoDispositivo();
  }
});

// Clones de dispositivos en el plano
function posicionar(el, fx, fy) {
  el.style.left = 'calc((100% - ' + CONFIG.tamClon + 'px) * ' + fx.toFixed(4) + ')';
  el.style.top = 'calc((100% - ' + CONFIG.tamClon + 'px) * ' + fy.toFixed(4) + ')';
}

// `litrosVivo` es lo que el aparato lleva gastado hoy: con la corrida andando el
// clon deja de mostrar la cuota diaria y habla del día en curso. Sin argumento
// se comporta como siempre (escenario y arranque de la casa).
function refrescarClon(el, litrosVivo) {
  const d = Estado.dispositivos.get(el.id),
    c = CATALOGO[d.tipo],
    vivo = typeof litrosVivo === 'number',
    litros = vivo ? litrosVivo : litrosDe(d),
    modoInfo = c.modos && d.modo && c.modos[d.modo] ? ' (' + c.modos[d.modo].nombre + ')' : '';
  el.querySelector('small').textContent = Math.round(litros);
  el.title =
    c.nombre +
    modoInfo +
    ': ' +
    Math.round(litros) +
    (vivo ? ' L hoy' : ' L/día') +
    (c.fijo ? ' (gasto fijo)' : '');
}

function crearClon(id, tipo) {
  const el = document.createElement('div');
  el.className = 'clon';
  el.id = id;
  // El plano es inmutable y el modo ya no se edita: el clon no recibe foco con
  // Tab ni responde al clic. tabindex -1 deja que "Ver en el plano" lo enfoque
  // como resaltado sin volverlo un control.
  el.tabIndex = -1;
  if (CATALOGO[tipo].fijo) {
    el.dataset.fijo = '1';
  }
  el.appendChild(document.querySelector('.item[data-tipo="' + tipo + '"] .ico').cloneNode(true));
  el.insertAdjacentHTML('beforeend', '<small></small>');
  refrescarClon(el);
  return el;
}

function agregarDispositivo(tipo, sala, fx, fy, opciones = {}) {
  const id = 'd' + Estado.siguienteId++,
    c = CATALOGO[tipo];
  Estado.dispositivos.set(id, {
    tipo,
    sala: sala.dataset.sala,
    fx,
    fy,
    uso_personalizado:
      typeof opciones.uso_personalizado === 'number'
        ? opciones.uso_personalizado
        : usoPromedio(tipo, sala.dataset.sala),
    frecuencia: opciones.frecuencia || c.frecuenciaInicial || 'dia',
    modo: opciones.modo || c.modoInicial || 'estandar',
    ...(opciones.origen ? { origen: opciones.origen } : {}),
  });
  montarDispositivo(id);
  recalcularUsosPorNivel();
  return id;
}

function montarDispositivo(id) {
  const d = Estado.dispositivos.get(id),
    sala = salaEl(d.sala);
  if (!sala) {
    return;
  }
  const el = crearClon(id, d.tipo);
  if (Sim.fugasReveladas && Sim.fugasActivo && Sim.fugasActivas.includes(id)) {
    el.classList.add('clon--fuga');
  }
  sala.appendChild(el);
  posicionar(el, d.fx, d.fy);
}

// Simulación del tanque, suministro y sensores en tiempo real
const SEG_DIA = 86400;

// Pesos horarios w(0..23) cuya suma exacta es 24.00
const PESOS_HORA = [
  0.08, 0.08, 0.08, 0.08, 0.08, 0.6, 2.6, 2.6, 2.6, 0.7, 0.7, 0.7, 0.7, 2.1, 2.1, 0.65, 0.65, 0.65,
  0.65, 1.7, 1.7, 1.7, 0.25, 0.25,
];

// Un solo régimen de suministro. De madrugada la red entra a caudal fuerte y
// llena el tinaco; el resto del día entrega una fracción de la demanda de la
// casa, así el tinaco baja con el uso y se recupera de noche. Los cortes son
// una sorpresa por corrida, sorteados con una semilla determinista.
function demandaBaseDia() {
  return Math.max(0, litrosTotales() - resumenFugas().litros);
}

function hayCorte(horaAbs = Sim.tiempo / 3600) {
  return Boolean(Sim.cortesActivo) && enCorte(horaAbs, Sim.semillaCortes);
}

// Una sola causa por vez: la llave está aguas arriba de la red. Si está
// cerrada, un corte no se anuncia porque no hay agua que cortar.
function estadoSuministro(horaAbs = Sim.tiempo / 3600) {
  if (!Sim.entradaActivo) {
    return 'llave';
  }
  return hayCorte(horaAbs) ? 'corte' : 'red';
}

// La noche no llena siempre igual: cada madrugada tiene su meta y la red se
// cierra al alcanzarla. Sin eso el tinaco volvía a tope cada noche y el 20 %
// era inalcanzable (un día de consumo no vacía el vaso).
function metaDeLaNoche(horaAbs = Sim.tiempo / 3600) {
  return metaNoche(Math.floor(horaAbs / 24), Sim.semillaCortes);
}

// `horaAbs` son horas absolutas de simulación (con fracción): el día sale de
// dividir entre 24, no del reloj de la pared.
function entradaRedLps(horaAbs = Sim.tiempo / 3600, humanoDia = demandaBaseDia()) {
  // La llave de paso de la casa manda sobre todo lo demás: cerrada, la red no
  // entrega una gota aunque tenga presión y no haya corte.
  if (!Sim.entradaActivo) {
    return 0;
  }
  if (hayCorte(horaAbs)) {
    return 0;
  }
  if (enMadrugada(horaAbs % 24)) {
    const cap = Number(Estado.capacidad) || 0;
    const meta = metaDeLaNoche(horaAbs) * cap;
    const nivel = Sim.nivel === null ? Infinity : Sim.nivel;
    return nivel < meta - 0.5 ? ENTRADA_MADRUGADA_LMIN / 60 : 0;
  }
  return flujoDiaLps(humanoDia);
}

const Sim = {
  corriendo: Estado.simCorriendo,
  velocidad: Estado.simVelocidad,
  cortesActivo: Estado.simCortesActivo !== false,
  entradaActivo: Estado.simEntradaActivo !== false,
  semillaCortes: Math.max(1, Math.floor(Number(Estado.simSemillaCortes) || 7314)),
  consumoAcumulado: Math.max(0, Number(Estado.simConsumoAcumulado) || 0),
  consumoDia: Math.max(0, Number(Estado.simConsumoDia) || 0),
  escasez: 1,
  dashboardSucio: false,
  ultimoDashboard: 0,
  casoFuga: 4821,
  fugasActivas: [],
  fugaAncla: 0,
  segInicioFuga: new Map(),
  fugasActivo: true,
  fugasReveladas: false,
  sensoresAvisados: false,
  aguaPerdida: 0,
  bitacora: [],
  bitacoraSucia: false,
  bitacoraAbierta: false,
  logPrev: { entrada: null, red: null, vacio: null, pico: null, ahorro: null },
  ahorroActivo: false,
  nivel: Estado.simNivel !== null ? Estado.simNivel : null,
  tiempo: Estado.simTiempo,
  ultimo: 0,
  raf: 0,
  estado: null,
  ultimoSensores: 0,
  ultimaHoraNota: -1,
};

function semillaCortesAleatoria() {
  return 1000 + Math.floor(Math.random() * 900000);
}

// Sin prefijo de franja un periodo como "Madrugada" quedaba como una palabra
// suelta entre datos que sí se explican solos; ahora el estado del suministro
// se lee de corrido.
function etiquetaHoraPico(h) {
  if (h >= 6 && h < 9) {
    return 'Hora pico matutina (2.6×)';
  }
  if (h >= 13 && h < 15) {
    return 'Hora pico mediodía (2.1×)';
  }
  if (h >= 19 && h < 22) {
    return 'Hora pico nocturna (1.7×)';
  }
  return '';
}

// Un corte grave puede empezar ayer y seguir hoy: se busca en los dos días o
// la etiqueta diría que no hay corte a las 03:00 de uno de 30 h.
function corteActivo(horaAbs = Sim.tiempo / 3600) {
  if (!Sim.cortesActivo) {
    return null;
  }
  const dia = Math.floor(horaAbs / 24);
  for (const d of [dia, dia - 1]) {
    const corte = corteDelDia(d, Sim.semillaCortes);
    if (!corte) {
      continue;
    }
    const desde = d * 24 + corte.desde;
    const hasta = d * 24 + corte.hasta;
    if (horaAbs >= desde && horaAbs < hasta) {
      return { ...corte, desde, hasta };
    }
  }
  return null;
}

function etiquetaSuministro(horaAbs = Sim.tiempo / 3600) {
  const h = horaAbs % 24;
  let base;
  const corte = corteActivo(horaAbs);
  if (!Sim.entradaActivo) {
    base = 'Llave cerrada · sin entrada';
  } else if (corte) {
    const fin = corte.hasta % 24;
    const sufijo = corte.hasta >= 24 ? 'mañana ' : '';
    base = 'Corte de agua · hasta ' + sufijo + 'las ' + String(fin).padStart(2, '0') + ':00';
  } else if (enMadrugada(h)) {
    const meta = metaDeLaNoche(horaAbs);
    if (meta <= 0) {
      base = 'Madrugada · sin entrada';
    } else {
      const cap = Number(Estado.capacidad) || 0;
      const lleno = Sim.nivel !== null && Sim.nivel >= meta * cap - 0.5;
      base = lleno ? 'Madrugada · tinaco a su nivel' : 'Madrugada · llenando';
    }
  } else {
    base = 'Día · presión baja';
  }
  const pico = etiquetaHoraPico(h);
  return pico ? base + ' · ' + pico : base;
}

// Horas de tinaco al ritmo actual de la casa; es la cifra que hace útil la
// alerta cuando la red se corta.
function reservaHoras() {
  const porHora = litrosTotales() / 24;
  if (!(porHora > 0)) {
    return 0;
  }
  return Math.max(1, Math.round(Math.max(0, Sim.nivel || 0) / porHora));
}

function mensajeSim(estado) {
  const mensajes = {
    vacio: {
      nivel: 'critica',
      titulo: 'Tanque vacío',
      texto:
        'Sin agua en la vivienda. El tinaco se rellena de madrugada o al terminar el corte; los aparatos consumen solo lo que entra.',
    },
    critico: {
      nivel: 'critica',
      titulo: 'Nivel bajo: 20 % o menos',
      texto:
        'Los aparatos reducen su consumo a la mitad mientras el nivel siga así. El tinaco se recupera de madrugada.',
    },
    sinentrada: {
      nivel: 'aviso',
      titulo: 'No entra agua',
      texto:
        (Sim.entradaActivo ? 'Corte de agua en la red.' : 'La llave de paso está cerrada.') +
        ' El tinaco es la reserva: quedan ' +
        litrosTexto(Math.max(0, Sim.nivel || 0)) +
        ' (≈ ' +
        plural(reservaHoras(), 'hora', 'horas') +
        ' de consumo al ritmo actual).',
    },
    sinconsumo: {
      nivel: '',
      titulo: 'Sin consumo',
      texto: 'Sin consumo en la vivienda: el nivel del tanque no cambia con el uso.',
    },
  };
  return mensajes[estado] || null;
}

// El enclavamiento vive en la presentación, no en el modelo: con la llave
// cerrada `Sim.cortesActivo` conserva su valor y vuelve solo al abrirla.
function renderCortes() {
  const toggle = $('sim-cortes-activo');
  if (!toggle) return;
  const llave = Boolean(Sim.entradaActivo);
  toggle.checked = Boolean(Sim.cortesActivo) && llave;
  toggle.disabled = !llave;
}

function renderEntradaToggle() {
  const toggle = $('sim-entrada-activo');
  if (toggle) {
    toggle.checked = Boolean(Sim.entradaActivo);
  }
}

// La nota del interruptor no puede ser un texto fijo: los cortes se sortean por
// semana, así que la frase que sirve hoy no sirve el jueves. Se calcula desde la
// semilla y se reescribe solo cuando cambia la hora simulada.
function notaCortes(horaAbs = Sim.tiempo / 3600) {
  if (!Sim.entradaActivo) {
    return 'Entrada cerrada · cortes en pausa';
  }
  if (!Sim.cortesActivo) {
    return 'Cortes desactivados';
  }
  const enCurso = corteActivo(horaAbs);
  if (enCurso) {
    const fin = String(enCurso.hasta % 24).padStart(2, '0') + ':00';
    return 'Corte en curso · hasta ' + (enCurso.hasta >= 24 ? 'mañana ' : '') + 'las ' + fin;
  }
  const dia = Math.floor(horaAbs / 24);
  const inicioSemana = Math.floor(dia / 7) * 7;
  let cortes = 0;
  let proximo = null;
  for (let d = inicioSemana; d < inicioSemana + 7; d += 1) {
    const corte = corteDelDia(d, Sim.semillaCortes);
    if (!corte) continue;
    cortes += 1;
    const desde = d * 24 + corte.desde;
    if (desde >= horaAbs && (!proximo || desde < proximo.desde)) {
      proximo = { desde, grave: corte.grave, dia: d };
    }
  }
  if (cortes === 0) {
    return 'Esta semana no hay cortes';
  }
  const cuenta = 'Esta semana: ' + plural(cortes, 'corte', 'cortes');
  if (!proximo) {
    return cuenta + ' · ya pasaron';
  }
  const dias = proximo.dia - dia;
  const cuando = dias === 0 ? 'hoy' : dias === 1 ? 'mañana' : 'en ' + plural(dias, 'día', 'días');
  const hora = String(proximo.desde % 24).padStart(2, '0') + ':00';
  return cuenta + ' · el próximo, ' + cuando + ' a las ' + hora + (proximo.grave ? ', grave' : '');
}

function renderNotaCortes(forzar = false) {
  const el = $('sim-cortes-nota');
  if (!el) return;
  const hora = Math.floor(Sim.tiempo / 3600);
  if (!forzar && hora === Sim.ultimaHoraNota) return;
  Sim.ultimaHoraNota = hora;
  const texto = notaCortes(Sim.tiempo / 3600);
  if (el.textContent !== texto) {
    el.textContent = texto;
  }
}

function marcarFugasReveladas() {
  let cambio = false;
  fugasIniciadas().forEach((id) => {
    const el = $(id);
    if (el && !el.classList.contains('clon--fuga')) {
      el.classList.add('clon--fuga');
      cambio = true;
      const d = Estado.dispositivos.get(id);
      const hab = d ? Estado.habitaciones.get(d.sala) : null;
      registrarEvento('Anomalía detectada en ' + (hab ? hab.nombre : 'un aparato'), 'alerta');
    }
  });
  if (!cambio) {
    return;
  }
  Sim.fugasReveladas = true;
  renderDashboard();
}

function limpiarFugasReveladas() {
  const habia = Sim.fugasReveladas;
  Sim.fugasReveladas = false;
  document.querySelectorAll('.clon--fuga').forEach((el) => el.classList.remove('clon--fuga'));
  if (habia) {
    renderDashboard();
  }
}

// Aparatos que pueden protagonizar una fuga sorpresa
const idsElegiblesFuga = () =>
  [...Estado.dispositivos.entries()].filter(([, d]) => TASAS_FUGA[d.tipo] > 0).map(([id]) => id);

function casoFugaAleatorio() {
  let codigo = Sim.casoFuga;
  while (codigo === Sim.casoFuga) {
    codigo = 1000 + Math.floor(Math.random() * 9000);
  }
  return codigo;
}

function aplicarCasoFuga(codigo) {
  const caso = generarCasoFuga(codigo, idsElegiblesFuga());
  // El ancla es el instante en que se arma el caso: la fuga se programa para la
  // próxima vez que el reloj marque su hora, no para una hora de hoy que ya
  // pasó. Sin eso, encender el interruptor a las 20:00 revelaba la anomalía al
  // instante. Se persiste para que recargar no la reprograme al día siguiente.
  const ancla = Sim.tiempo;
  Sim.casoFuga = caso.codigo;
  Sim.fugasActivas = caso.ids;
  Sim.fugaAncla = ancla;
  Sim.segInicioFuga = new Map(
    caso.ids.map((id) => [id, inicioFugaDesde(caso.horas.get(id), ancla)])
  );
  Sim.sensoresAvisados = false;
  limpiarFugasReveladas();
  Estado.simCasoFuga = caso.codigo;
  Estado.simFugasActivas = caso.ids;
  Estado.simFugaAncla = ancla;
  renderFugasSim();
  simRender();
  return caso;
}

function renderFugasSim() {
  const toggle = $('sim-fugas-activo');
  if (toggle) {
    toggle.checked = Boolean(Sim.fugasActivo);
  }
}

function cambiarCortes(activo) {
  // Un `change` no debería llegar con el control deshabilitado, pero la guarda
  // evita que un clic programático sortee una semilla con la llave cerrada.
  if (!Sim.entradaActivo) {
    renderCortes();
    return;
  }
  Sim.cortesActivo = Boolean(activo);
  Estado.simCortesActivo = Sim.cortesActivo;
  // Encender vuelve a sortear: la sorpresa tiene que ser de esta corrida, no
  // la que quedó guardada de la anterior.
  if (Sim.cortesActivo) {
    Sim.semillaCortes = semillaCortesAleatoria();
    Estado.simSemillaCortes = Sim.semillaCortes;
  }
  renderCortes();
  renderNotaCortes(true);
  simRender();
}

// Abrir o cerrar la llave no reinicia nada: no sortea semilla, no toca el
// tiempo ni las fugas. Solo cambia lo que la red entrega y lo que se ve.
function cambiarEntrada(activo) {
  Sim.entradaActivo = Boolean(activo);
  Estado.simEntradaActivo = Sim.entradaActivo;
  renderEntradaToggle();
  renderCortes();
  renderNotaCortes(true);
  simRender();
}

function horaActualSim() {
  return Math.floor((Sim.tiempo % SEG_DIA) / 3600);
}

function formatoDuracion(s) {
  if (!isFinite(s)) {
    return '—';
  }
  const min = Math.floor(s / 60),
    h = Math.floor(min / 60),
    d = Math.floor(h / 24);
  if (d >= 1) {
    return d + ' d ' + (h % 24) + ' h';
  }
  if (h >= 1) {
    return h + ' h ' + (min % 60) + ' min';
  }
  return min >= 1 ? min + ' min' : '< 1 min';
}

// Hora simulada sin el día: "14:32". La línea de estado de "Mi casa" y la
// bitácora necesitan las dos formas, así que el formato vive en un solo lugar.
function relojCorto(s) {
  const hh = Math.floor((s % SEG_DIA) / 3600),
    mm = Math.floor((s % 3600) / 60);
  return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
}

function formatoReloj(s) {
  return 'Día ' + (Math.floor(s / SEG_DIA) + 1) + ' · ' + relojCorto(s);
}

function registrarEvento(texto, tono) {
  Sim.bitacora.push({ hora: formatoReloj(Sim.tiempo), texto, tono });
  if (Sim.bitacora.length > 30) {
    Sim.bitacora.shift();
  }
  Sim.bitacoraSucia = true;
  // La bitácora nace plegada: solo se abre sola la primera vez que hay algo
  // que contar. Si el usuario la cierra luego, no se le vuelve a abrir.
  if (!Sim.bitacoraAbierta) {
    Sim.bitacoraAbierta = true;
    const panel = $('bitacora');
    if (panel) {
      panel.open = true;
    }
  }
}

function detectarEventos() {
  const prev = Sim.logPrev;
  const entrada = Boolean(Sim.entradaActivo);
  const red = !hayCorte();
  // Histéresis: el tinaco se declara vacío en 0 y sólo "recuperado" al pasar
  // el umbral de ahorro. Sin esa banda muerta, un temblor de un litro en el
  // borde escribía dos eventos por fotograma.
  let vacio = prev.vacio === true;
  if (Sim.nivel !== null) {
    if (Sim.nivel <= 0) {
      vacio = true;
    } else if (Sim.nivel >= Estado.capacidad * UMBRAL_AHORRO) {
      vacio = false;
    }
  }
  const pico = esHoraPico(horaActualSim());
  const ahorro = Boolean(Sim.ahorroActivo);

  // La llave y la red son dos causas distintas. El `else if` evita dos eventos
  // en el mismo fotograma y solo se anuncia la red si la llave deja pasar agua;
  // `prev.red` se sigue actualizando, así al abrir la llave no se vomita atraso.
  if (prev.entrada !== null && entrada !== prev.entrada) {
    registrarEvento(
      entrada ? 'Se abre la entrada de agua' : 'Se cierra la entrada de agua',
      entrada ? 'agua' : 'alerta'
    );
  } else if (entrada && prev.red !== null && red !== prev.red) {
    registrarEvento(
      red ? 'Llega agua de la red' : 'Se corta el suministro',
      red ? 'agua' : 'alerta'
    );
  }
  if (prev.vacio !== null && vacio !== prev.vacio) {
    registrarEvento(
      vacio ? 'El tinaco se vacía' : 'El tinaco vuelve a tener agua',
      vacio ? 'alerta' : 'agua'
    );
  }
  if (prev.pico !== null && pico !== prev.pico) {
    registrarEvento(pico ? 'Empieza una hora pico' : 'Termina la hora pico', pico ? 'pico' : '');
  }
  if (prev.ahorro !== null && ahorro !== prev.ahorro) {
    registrarEvento(
      ahorro
        ? 'Tinaco bajo: los aparatos reducen su consumo a la mitad'
        : 'El consumo vuelve a la normalidad',
      ahorro ? 'alerta' : ''
    );
  }

  prev.entrada = entrada;
  prev.red = red;
  prev.vacio = vacio;
  prev.pico = pico;
  prev.ahorro = ahorro;
}

function renderBitacora() {
  const lista = $('bitacora-lista');
  const vacio = $('bitacora-vacio');
  if (!lista || !Sim.bitacoraSucia) {
    return;
  }
  Sim.bitacoraSucia = false;
  lista.innerHTML = '';
  Sim.bitacora
    .slice()
    .reverse()
    .forEach((ev) => {
      const item = document.createElement('li');
      item.className = 'bitacora__item' + (ev.tono ? ' bitacora__item--' + ev.tono : '');
      const hora = document.createElement('time');
      hora.textContent = ev.hora;
      const texto = document.createElement('span');
      texto.textContent = ev.texto;
      item.append(hora, texto);
      lista.appendChild(item);
    });
  if (vacio) {
    if (Sim.bitacora.length > 0) {
      vacio.textContent = plural(Sim.bitacora.length, 'evento', 'eventos');
    } else {
      vacio.textContent = 'Sin eventos todavía';
    }
  }
}

function renderEntradaSuministro() {
  const entrando = Sim.corriendo && !hayCorte() && Sim.entradaActivo;
  const titulo = $('sim-suministro-titulo');
  if (titulo) {
    titulo.textContent = entrando ? 'Suministro · entrando' : 'Suministro';
  }
}

function dispositivoPicoDeSala(salaId, factor) {
  let mejor = null;
  let max = 0;
  Estado.dispositivos.forEach((d) => {
    if (d.sala !== salaId) {
      return;
    }
    const c = CATALOGO[d.tipo];
    if (!c) {
      return;
    }
    const actual = c.fijo ? c.flujo : litrosDe(d) * factor;
    if (actual > max) {
      max = actual;
      mejor = c.nombre;
    }
  });
  return max > 0 ? mejor : null;
}

function simFlujos() {
  const totalDia = litrosTotales(),
    fugasDia = resumenFugas().litros,
    fugasSim = fugasSimPorSala(true).total,
    humanoDia = Math.max(0, totalDia - fugasDia),
    h = horaActualSim();
  // Con el tinaco al 20 % o menos los aparatos de uso humano gastan la mitad.
  // El factor no toca las fugas: una fuga sigue perdiendo su caudal completo.
  const ahorro = evaluarAhorro(Sim.nivel, Estado.capacidad, Sim.ahorroActivo);
  Sim.ahorroActivo = ahorro.activo;
  const demanda = (fugasDia + fugasSim + humanoDia * PESOS_HORA[h] * ahorro.factor) / SEG_DIA;

  const red = entradaRedLps(Sim.tiempo / 3600, humanoDia);
  const entrada = red;

  // Con el tinaco seco no hay colchón: la casa no puede sacar más de lo que
  // entra. Sin este tope el consumo se apagaba de golpe al tocar 0, la red
  // volvía a llenar un milímetro y el nivel oscilaba en el borde fotograma a
  // fotograma: la bitácora alternaba "se vacía / vuelve a tener agua" y la
  // alerta parpadeaba entre "vacío" y "nivel bajo".
  const escasez = Sim.nivel !== null && Sim.nivel <= 0 && demanda > entrada ? entrada / demanda : 1;
  const consumo = demanda * escasez;
  const consumoFuga = (fugasSim / SEG_DIA) * escasez;
  const neto = entrada - consumo;

  if (Sim.nivel !== null && Sim.nivel >= Estado.capacidad && neto >= 0) {
    return {
      demanda,
      consumo,
      consumoFuga,
      entrada: consumo,
      neto: 0,
      totalDia,
      red,
      escasez,
      ahorro: ahorro.factor,
    };
  }
  return {
    demanda,
    consumo,
    consumoFuga,
    entrada,
    neto,
    totalDia,
    red,
    escasez,
    ahorro: ahorro.factor,
  };
}

function esHoraPico(h) {
  return (h >= 6 && h < 9) || (h >= 13 && h < 15) || (h >= 19 && h < 22);
}

function flujosPorHabitacion(hora, resumen = resumenPorSala()) {
  const factor = PESOS_HORA[hora] || 0;
  // Mismo factor que simFlujos(): sin colchón en el tinaco, cada habitación
  // recibe la parte proporcional de lo que realmente entró, y con el tinaco
  // bajo el tramo humano se reduce igual que en el consumo de la casa. Las
  // fugas no llevan `ahorro` o la suma dejaría de cuadrar.
  const { escasez, ahorro } = simFlujos();
  const extras = fugasSimPorSala(true);
  const filas = [];
  Estado.habitaciones.forEach((hab, id) => {
    const fugaSim = extras.porSala[id] || 0;
    const fijo = (resumen.fijoPorSala[id] || 0) + fugaSim;
    const humano = resumen.humanoPorSala[id] || 0;
    filas.push({
      id,
      nombre: hab.nombre,
      piso: hab.piso,
      fijo,
      humano,
      flujo: ((fijo + humano * factor * ahorro) / 1440) * escasez,
      tieneFuga: Boolean(resumen.fugaEnSala[id]) || fugaSim > 0,
      picoNombre: factor > 0 ? dispositivoPicoDeSala(id, factor) : null,
    });
  });
  return filas;
}

function renderSensores() {
  const cont = $('sensores-lista');
  const resumenEl = $('sensores-resumen');
  if (!cont || !resumenEl) {
    return;
  }

  const h = horaActualSim();
  const filas = flujosPorHabitacion(h);
  cont.innerHTML = '';

  if (!filas.length) {
    const vacio = document.createElement('p');
    vacio.className = 'sensores__vacio';
    vacio.textContent = 'El plano no tiene habitaciones con sensores.';
    cont.appendChild(vacio);
    resumenEl.textContent = '';
    return;
  }

  let total = 0;
  let alertas = 0;
  const frag = document.createDocumentFragment();
  filas.forEach((fila) => {
    total += fila.flujo;
    let estado;
    let etiqueta;
    if (Sim.nivel !== null && Sim.nivel <= 0) {
      estado = 'sin-suministro';
      etiqueta = fila.tieneFuga ? 'Fuga · sin suministro' : 'Sin suministro';
    } else if (fila.tieneFuga) {
      estado = 'anomalo';
      etiqueta = 'Anómalo';
      alertas++;
    } else if (fila.flujo > 0 && esHoraPico(h)) {
      estado = 'pico';
      etiqueta = fila.picoNombre ? 'Pico · ' + fila.picoNombre : 'Pico';
    } else if (fila.flujo > 0) {
      estado = 'normal';
      etiqueta = 'Normal';
    } else {
      estado = 'sin-consumo';
      etiqueta = 'Sin consumo';
    }

    const row = document.createElement('div');
    row.className = 'sensor sensor--' + estado;
    row.dataset.sala = fila.id;

    const nombre = document.createElement('span');
    nombre.className = 'sensor__nombre';
    nombre.textContent = fila.nombre;

    const valor = document.createElement('strong');
    valor.className = 'sensor__valor';
    valor.textContent = fila.flujo.toFixed(2) + ' L/min';

    const badge = document.createElement('span');
    badge.className = 'sensor__estado';
    badge.textContent = etiqueta;

    row.append(nombre, valor, badge);
    frag.appendChild(row);
  });
  cont.appendChild(frag);
  resumenEl.textContent =
    plural(filas.length, 'habitación', 'habitaciones') +
    ' · ' +
    total.toFixed(2) +
    ' L/min' +
    (alertas && (Sim.corriendo || Sim.fugasReveladas)
      ? ' · ' + plural(alertas, 'alerta', 'alertas')
      : '');

  if (alertas > 0 && Sim.corriendo) {
    if (!Sim.sensoresAvisados) {
      Sim.sensoresAvisados = true;
      const panel = $('sensores-panel');
      if (panel) {
        panel.open = true;
      }
    }
    marcarFugasReveladas();
  }
}

function renderEstadoSesion() {
  const el = $('sim-estado-sesion');
  if (!el) {
    return;
  }

  let texto = 'Listo';
  let estado = '';
  if (Sim.corriendo) {
    texto = 'En marcha';
    estado = 'activa';
  } else if (Sim.tiempo > 0 || Sim.consumoAcumulado > 0) {
    texto = 'En pausa';
    estado = 'pausa';
  }

  if (el.textContent !== texto) {
    el.textContent = texto;
  }
  if (el.dataset.estado !== estado) {
    el.dataset.estado = estado;
  }
}

function simRender() {
  const cap = Estado.capacidad;
  if (Sim.nivel === null || Sim.nivel > cap) {
    Sim.nivel = cap;
  }
  if (Sim.nivel < 0) {
    Sim.nivel = 0;
  }

  const f = simFlujos(),
    limite = cap * UMBRAL_AHORRO,
    pct = (Sim.nivel / cap) * 100,
    lmin = (n) => (n * 60).toFixed(2) + ' L/min',
    neto = f.neto * 60;

  // El suministro manda en la lectura: con la red cortada el aviso útil es
  // "no entra agua", no "no hay consumo". Se decide por la causa y no por el
  // caudal del instante: `f.red` también vale 0 cuando la meta de la madrugada
  // ya se cumplió o el tinaco está lleno, y eso no es una anomalía.
  const causa = estadoSuministro();
  const estado =
    Sim.nivel <= 0
      ? 'vacio'
      : Sim.nivel <= limite
        ? 'critico'
        : causa !== 'red'
          ? 'sinentrada'
          : f.totalDia === 0
            ? 'sinconsumo'
            : 'seguro';

  const tanqueEl = $('sim-tanque');
  $('sim-agua').style.height = pct + '%';
  $('sim-pct').textContent = Math.round(pct) + '%';
  tanqueEl.classList.toggle('critico', estado === 'critico' || estado === 'vacio');

  // Entrada de agua visible: el chorro es simbólico (el grosor habla de la
  // fuente, no del caudal) y solo se dibuja con la simulación en marcha y el
  // tinaco sin llenar. Se lee de f.red porque f.entrada vale consumo cuando el
  // vaso está lleno y afirmaría que entra agua que no entra.
  tanqueEl.style.setProperty('--nivel', pct + '%');
  const puedeEntrar = Sim.corriendo && Sim.nivel < cap;
  const entrando = puedeEntrar && f.red > 0;
  const fuente = !entrando ? 'ninguna' : enMadrugada(horaActualSim()) ? 'madrugada' : 'red';
  tanqueEl.dataset.entrada = fuente;
  // "Sin entrada" es falta de suministro, no "este instante no entra agua": con
  // el tinaco lleno el agua no entra y eso no es una anomalía. La llave cerrada
  // y un corte pintan igual el vaso (el hecho físico es el mismo), pero la
  // píldora tiene que decir cuál de las dos es: sin llave no hubo corte.
  const sinEntrada = causa !== 'red';
  tanqueEl.classList.toggle('sin-entrada', sinEntrada);
  tanqueEl.dataset.falta = sinEntrada ? causa : '';
  const pildora = $('sim-pildora-entrada');
  pildora.hidden = !sinEntrada;
  pildora.textContent = causa === 'llave' ? 'Llave cerrada' : 'Corte de agua';

  $('sim-m-nivel').textContent = litrosTexto(Sim.nivel);
  $('sim-m-consumo').textContent = lmin(f.consumo);
  $('sim-m-entrada').textContent = lmin(f.entrada);
  $('sim-m-balance').textContent =
    (neto > 0 ? '+' : neto < 0 ? '−' : '') + Math.abs(neto).toFixed(2) + ' L/min';
  $('sim-m-tiempo').textContent = formatoReloj(Sim.tiempo);
  $('sim-m-franja').textContent = etiquetaSuministro();
  $('sim-m-lleno').textContent =
    Sim.nivel >= cap ? 'Lleno' : f.neto > 0 ? formatoDuracion((cap - Sim.nivel) / f.neto) : '—';
  $('sim-m-limite').textContent =
    Sim.nivel <= limite
      ? 'Superado'
      : f.neto < 0
        ? formatoDuracion((Sim.nivel - limite) / -f.neto)
        : '—';
  $('sim-m-vacio').textContent =
    Sim.nivel <= 0 ? 'Vacío' : f.neto < 0 ? formatoDuracion(Sim.nivel / -f.neto) : '—';

  renderEstadoSesion();
  detectarEventos();
  renderEntradaSuministro();
  renderNotaCortes();

  if (estado !== Sim.estado || causa !== Sim.causa) {
    Sim.estado = estado;
    Sim.causa = causa;
    const m = mensajeSim(estado);
    const alerta = $('sim-alerta');
    alerta.hidden = !m;
    alerta.className = 'alerta ' + (m ? m.nivel : '');
    alerta.innerHTML = m ? '<strong>' + m.titulo + '</strong>' + m.texto : '';
  }

  const ahora = performance.now();
  if (ahora - Sim.ultimoSensores > 900 || estado !== Sim.estadoSensores) {
    Sim.ultimoSensores = ahora;
    Sim.estadoSensores = estado;
    renderSensores();
  }
  renderBitacora();
}

function simPaso(t) {
  if (!Sim.corriendo) {
    return;
  }
  const dt = Math.max(0, Math.min((t - Sim.ultimo) / 1000, 0.1));
  Sim.ultimo = t;

  let restante = dt * Sim.velocidad;
  while (restante > 0) {
    const segEnHora = 3600 - (Sim.tiempo % 3600);
    const paso = Math.min(restante, segEnHora > 0 ? segEnHora : 3600);
    const f = simFlujos();
    const horaAntes = Math.floor(Sim.tiempo / 3600);
    const diaAntes = Math.floor(Sim.tiempo / SEG_DIA);
    const fugasAntes = fugasIniciadas().length;
    Sim.nivel = Math.min(Math.max(Sim.nivel + f.neto * paso, 0), Estado.capacidad);
    Sim.consumoAcumulado += f.consumo * paso;
    Sim.aguaPerdida += f.consumoFuga * paso;
    // "Mi casa" en vivo cuenta el día simulado, no la sesión: al cruzar la
    // medianoche la cifra vuelve a cero y la casa empieza su día otra vez.
    Sim.escasez = f.escasez;
    Sim.consumoDia += f.consumo * paso;
    Sim.tiempo += paso;
    restante -= paso;
    if (Math.floor(Sim.tiempo / SEG_DIA) !== diaAntes) {
      Sim.consumoDia = 0;
      Sim.dashboardSucio = true;
    }
    const fugasAhora = fugasIniciadas().length;
    if (fugasAhora !== fugasAntes) {
      marcarFugasReveladas();
    }
    if (fugasAhora !== fugasAntes || Math.floor(Sim.tiempo / 3600) !== horaAntes) {
      Sim.ultimoSensores = 0;
    }
    // El tanque seco no detiene la corrida: `escasez` ya limita el consumo a
    // lo que entra, y la idea es justamente poder ver qué pasa sin agua.
  }

  if (vistaAvanzada === 'constructor') {
    Sim.dashboardSucio = true;
    repintarCasaEnVivo();
  }
  simRender();
  if (Sim.corriendo) {
    Sim.raf = requestAnimationFrame(simPaso);
  }
}

// El botón lleva icono y etiqueta en nodos separados: escribir textContent
// borraría el SVG del sprite.
function pintarBotonPlay(corriendo) {
  $('sim-play-icono').setAttribute('href', corriendo ? '#ico-pausa' : '#ico-play');
  $('sim-play-texto').textContent = corriendo ? 'Pausar' : 'Iniciar';
}

function simIniciar() {
  if (Sim.nivel === null || Sim.nivel > Estado.capacidad) {
    Sim.nivel = Estado.capacidad;
  }
  Sim.corriendo = true;
  Estado.simCorriendo = true;
  Sim.ultimo = performance.now();
  Sim.logPrev = {
    entrada: Boolean(Sim.entradaActivo),
    red: !hayCorte(),
    vacio: Sim.nivel !== null && Sim.nivel <= 0,
    pico: esHoraPico(horaActualSim()),
    ahorro: Boolean(Sim.ahorroActivo),
  };
  registrarEvento('Comienza la simulación', '');
  renderBitacora();
  pintarBotonPlay(true);
  $('sim-finalizar').hidden = false;
  renderEstadoSesion();
  Sim.raf = requestAnimationFrame(simPaso);
}

function simPausar() {
  Sim.corriendo = false;
  Estado.simCorriendo = false;
  Estado.simNivel = Sim.nivel;
  Estado.simTiempo = Sim.tiempo;
  cancelAnimationFrame(Sim.raf);
  pintarBotonPlay(false);
  $('sim-finalizar').hidden = true;
  renderEstadoSesion();
}

function simReiniciar() {
  simPausar();
  Sim.nivel = Estado.capacidad;
  Estado.simNivel = Estado.capacidad;
  Sim.tiempo = 0;
  Estado.simTiempo = 0;
  Sim.consumoAcumulado = 0;
  Estado.simConsumoAcumulado = 0;
  Sim.consumoDia = 0;
  Estado.simConsumoDia = 0;
  Sim.escasez = 1;
  Sim.dashboardSucio = true;
  Sim.ultimoDashboard = 0;
  Sim.estado = null;
  Sim.velocidad = Estado.simVelocidad;
  Sim.cortesActivo = Estado.simCortesActivo !== false;
  // La llave es una preferencia, no un dato de la corrida: se conserva.
  Sim.entradaActivo = Estado.simEntradaActivo !== false;
  if (Sim.cortesActivo) {
    Sim.semillaCortes = semillaCortesAleatoria();
    Estado.simSemillaCortes = Sim.semillaCortes;
  }
  Sim.aguaPerdida = 0;
  Estado.simAguaPerdida = 0;
  Sim.sensoresAvisados = false;
  Sim.ahorroActivo = false;
  Sim.bitacora = [];
  Sim.bitacoraSucia = true;
  Sim.bitacoraAbierta = false;
  const panelBitacora = $('bitacora');
  if (panelBitacora) {
    panelBitacora.open = false;
  }
  Sim.logPrev = { entrada: null, red: null, vacio: null, pico: null, ahorro: null };
  limpiarFugasReveladas();
  aplicarCasoFuga(Sim.fugasActivo ? casoFugaAleatorio() : Sim.casoFuga);
  $('sim-vel').value = String(Sim.velocidad);
  renderEntradaToggle();
  renderCortes();
  renderNotaCortes(true);
  simRender();
}

function escapeHtml(texto) {
  const div = document.createElement('div');
  div.textContent = texto;
  return div.innerHTML;
}

function mostrarResumenSimulacion() {
  const aguaConsumida = Math.max(0, Sim.consumoAcumulado);
  const fugasDia = resumenFugas();
  const fugasSim = fugasSimPorSala(true);

  $('resumen-agua-consumida').textContent = NUM_ES.format(Math.round(aguaConsumida)) + ' L';
  $('resumen-tiempo').textContent = formatoReloj(Sim.tiempo);
  $('resumen-fugas').textContent =
    NUM_ES.format(Math.round(fugasDia.litros + fugasSim.total)) + ' L/día';

  const textoFugas = $('resumen-fugas-resumen');
  const listaFugas = $('resumen-fugas-lista');
  const btnPlano = $('resumen-ver-plano');
  if (textoFugas && listaFugas && btnPlano) {
    listaFugas.innerHTML = '';
    const iniciadas = fugasIniciadas();
    const casoActivo = Sim.fugasActivo && iniciadas.length > 0;
    if (casoActivo) {
      textoFugas.textContent =
        iniciadas.length +
        ' fuga(s) · ' +
        fugasSim.total +
        ' L/día · ' +
        Math.round(Sim.aguaPerdida) +
        ' L perdidos durante la sesión';
      iniciadas.forEach((id) => {
        const d = Estado.dispositivos.get(id);
        if (!d) {
          return;
        }
        const hab = Estado.habitaciones.get(d.sala);
        const li = document.createElement('li');
        li.textContent =
          (hab ? hab.nombre : 'Habitación') +
          ' · ' +
          CATALOGO[d.tipo].nombre +
          ' · ' +
          TASAS_FUGA[d.tipo] +
          ' L/día';
        listaFugas.appendChild(li);
      });
      btnPlano.hidden = false;
      marcarFugasReveladas();
    } else if (Sim.fugasActivo && Sim.fugasActivas.length > 0) {
      textoFugas.textContent =
        'La corrida terminó antes de que apareciera una anomalía. Reinicia para volver a intentarlo.';
      btnPlano.hidden = true;
    } else {
      textoFugas.textContent = Sim.fugasActivo
        ? 'Este plano no tiene aparatos compatibles con una fuga sorpresa.'
        : 'Fugas sorpresa desactivadas en esta corrida.';
      btnPlano.hidden = true;
    }
  }

  const contenedor = $('resumen-lista-habitaciones');
  contenedor.innerHTML = '';

  const porSala = {};
  Estado.dispositivos.forEach((d) => {
    const salaId = d.sala;
    const hab = Estado.habitaciones.get(salaId);
    if (!hab) {
      return;
    }
    const nombre = escapeHtml(hab.nombre);
    const l = litrosDe(d);
    porSala[nombre] = (porSala[nombre] || 0) + l;
  });

  const totalDia = Object.values(porSala).reduce((a, b) => a + b, 0) || 1;

  if (Object.keys(porSala).length === 0) {
    contenedor.innerHTML =
      '<p style="color: var(--tenue); font-size: 0.8rem; margin: 0;">Sin dispositivos registrados.</p>';
  } else {
    Object.entries(porSala).forEach(([nombre, litros]) => {
      const pct = Math.round((litros / totalDia) * 100);
      const div = document.createElement('div');
      div.className = 'resumen__habitacion';
      div.innerHTML =
        '<span class="resumen__habitacion-nombre">' +
        nombre +
        '</span><div><strong class="resumen__habitacion-valor">' +
        Math.round(litros) +
        ' L/día</strong><span class="resumen__habitacion-pct">' +
        pct +
        ' %</span></div>';
      contenedor.appendChild(div);
    });
  }

  $('modal-resumen-simulacion').hidden = false;
  queueMicrotask(() => $('modal-resumen-cerrar').focus());
}

$('sim-play').addEventListener('click', () => (Sim.corriendo ? simPausar() : simIniciar()));
$('sim-reset').addEventListener('click', simReiniciar);
$('sim-finalizar').addEventListener('click', () => {
  simPausar();
  mostrarResumenSimulacion();
});
$('sim-vel').addEventListener('change', (e) => {
  Sim.velocidad = Number(e.target.value);
  Estado.simVelocidad = Sim.velocidad;
});
$('sim-cortes-activo').addEventListener('change', (e) => cambiarCortes(e.target.checked));
$('sim-entrada-activo').addEventListener('change', (e) => cambiarEntrada(e.target.checked));

// Hay una sola nota en la banda: los dos botones "?" escriben en el mismo
// nodo (aria-controls="sim-nota"), así que nunca pueden quedar las dos
// abiertas ni empujar el layout dos veces.
const NOTAS_SIM = {
  fugas:
    'Al activarlas, la simulación esconde una o dos fugas en aparatos al azar. No gotean ' +
    'desde el inicio: cada una empieza a su hora, a mitad de la corrida. Delátalas cuando el ' +
    'sensor cambie a Anómalo y revísalas en el resumen final.',
};

function notaDe(btn) {
  return btn && btn.dataset.nota ? $('sim-nota') : null;
}

function cerrarNotasSim(excepto) {
  document.querySelectorAll('.sim__ayuda-btn[aria-expanded="true"]').forEach((btn) => {
    const nota = notaDe(btn);
    if (!nota || nota === excepto) {
      return;
    }
    nota.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
  });
}

$('sim-fugas-activo').addEventListener('change', (e) => {
  Sim.fugasActivo = e.target.checked;
  Estado.simFugasActivo = Sim.fugasActivo;
  Sim.sensoresAvisados = false;
  limpiarFugasReveladas();
  if (Sim.fugasActivo) {
    aplicarCasoFuga(casoFugaAleatorio());
  }
  renderFugasSim();
  simRender();
});

document.querySelectorAll('.sim__ayuda-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const nota = notaDe(btn);
    const texto = NOTAS_SIM[btn.dataset.nota] || '';
    if (!nota || !texto) {
      return;
    }
    const yaAbierta = btn.getAttribute('aria-expanded') === 'true';
    cerrarNotasSim();
    if (yaAbierta) {
      return;
    }
    nota.textContent = texto;
    nota.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
  });
});

document.addEventListener('click', (e) => {
  if (!e.target.closest('.sim__ayuda-btn') && !e.target.closest('.sim__nota')) {
    cerrarNotasSim();
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    cerrarNotasSim();
  }
});

window.__cdnError = (lib) => {
  const alerta = $('alerta');
  const mensaje =
    lib === 'chartjs'
      ? 'El gráfico de consumo no está disponible (Chart.js no cargó). Revisa tu conexión a internet.'
      : 'La exportación a PDF no está disponible (jspdf no cargó). Revisa tu conexión a internet.';
  if (alerta) {
    alerta.className = 'alerta critica';
    alerta.innerHTML =
      '<svg class="ico ico--sm" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#ico-aviso"/></svg> ' +
      '<strong>Recurso no disponible</strong><br>' +
      mensaje;
  }
  console.warn('SmartGota: CDN falló:', lib);
};

window.addEventListener('beforeunload', (e) => {
  if (cambiosPendientes) {
    e.preventDefault();
    e.returnValue = '';
  }
});

function persistirSimulacion() {
  if (reiniciandoCasa || Sim.nivel === null) {
    return;
  }
  const estabaPausado = pausado;
  pausado = true;
  Estado.simNivel = Sim.nivel;
  Estado.simTiempo = Sim.tiempo;
  Estado.simCorriendo = Sim.corriendo;
  Estado.simCortesActivo = Sim.cortesActivo;
  Estado.simEntradaActivo = Sim.entradaActivo;
  Estado.simSemillaCortes = Sim.semillaCortes;
  Estado.simConsumoAcumulado = Sim.consumoAcumulado;
  Estado.simConsumoDia = Math.round(Sim.consumoDia);
  Estado.simCasoFuga = Sim.casoFuga;
  Estado.simFugasActivas = Sim.fugasActivas.slice();
  Estado.simFugaAncla = Sim.fugaAncla;
  Estado.simFugasActivo = Sim.fugasActivo;
  Estado.simAguaPerdida = Sim.aguaPerdida;
  pausado = estabaPausado;
  guardarEstado();
}

window.addEventListener('beforeunload', persistirSimulacion);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    persistirSimulacion();
  }
});

function sincronizarSimDesdeEstado() {
  Sim.velocidad = Estado.simVelocidad;
  Sim.cortesActivo = Estado.simCortesActivo !== false;
  Sim.entradaActivo = Estado.simEntradaActivo !== false;
  Sim.semillaCortes = Math.max(1, Math.floor(Number(Estado.simSemillaCortes) || 7314));
  Sim.consumoAcumulado = Math.max(0, Number(Estado.simConsumoAcumulado) || 0);
  Sim.consumoDia = Math.max(0, Number(Estado.simConsumoDia) || 0);
  Sim.casoFuga = normalizarCasoFuga(Estado.simCasoFuga);
  Sim.fugasActivo = Estado.simFugasActivo !== false;
  Sim.fugasActivas = Array.isArray(Estado.simFugasActivas)
    ? Estado.simFugasActivas.filter((id) => Estado.dispositivos.has(id))
    : [];
  const casoGuardado = generarCasoFuga(Sim.casoFuga, idsElegiblesFuga());
  // Sin ancla guardada (estados anteriores a este campo) vale 0, que deja las
  // horas del caso tal como estaban: el comportamiento viejo.
  const ancla = Math.max(0, Number(Estado.simFugaAncla) || 0);
  Sim.fugaAncla = ancla;
  Sim.segInicioFuga = new Map(
    Sim.fugasActivas.map((id) => [id, inicioFugaDesde(casoGuardado.horas.get(id), ancla)])
  );
  Sim.aguaPerdida = Math.max(0, Number(Estado.simAguaPerdida) || 0);
  Sim.nivel =
    Estado.simNivel !== null ? Math.min(Estado.simNivel, Estado.capacidad) : Estado.capacidad;
  Sim.tiempo = Estado.simTiempo || 0;
  Sim.estado = null;
  Sim.causa = null;
  Sim.estadoSensores = null;
  Sim.ultimoSensores = 0;
  $('sim-vel').value = String(Sim.velocidad);
  renderEntradaToggle();
  renderCortes();
  renderNotaCortes(true);
  renderFugasSim();
  simRender();

  if (Estado.simCorriendo) {
    simIniciar();
  }
}

// Onboarding express y plantillas iniciales
let vistaAvanzada = 'constructor';

function elegirVivienda(perfil) {
  if (!HABITANTES_SUGERIDOS[perfil]) {
    return;
  }
  crearCasa({ perfil, habitantes: HABITANTES_SUGERIDOS[perfil] });
}

function abrirOnboarding() {
  const modal = $('modal-onboarding');
  if (!modal) {
    return;
  }
  modal.hidden = false;
  const aviso = $('onboarding-aviso');
  if (aviso) {
    aviso.hidden = !Estado.onboardingCompletado;
  }
  const primera = modal.querySelector('.perfil-opcion');
  if (primera) {
    primera.focus();
  }
}

function crearCasa(datos) {
  pausado = true;
  try {
    vaciarCasa();
    Estado.habitantes = datos.habitantes;
    Estado.perfil = datos.perfil;
    Estado.capacidad = CAPACIDAD_POR_PERFIL[datos.perfil] || 750;
    Estado.onboardingCompletado = true;
    Estado.simCortesActivo = true;
    Estado.simVelocidad = 3600;
    Estado.simConsumoAcumulado = 0;
    generarPlantilla(datos.perfil, datos.habitantes);
    recalcularUsosPorNivel();
    Estado.pisoActivo = Estado.pisos.keys().next().value;
    renderTabs();
    activarPiso(Estado.pisoActivo);
    simReiniciar();
  } finally {
    pausado = false;
    notificar();
  }

  $('habitantes').textContent = Estado.habitantes;
  $('capacidad').textContent = Estado.capacidad + ' L';
  $('modal-onboarding').hidden = true;
  const titulo = $('vista-constructor').querySelector('h2');
  if (titulo) {
    titulo.setAttribute('tabindex', '-1');
    titulo.focus({ preventScroll: true });
  }
}

function vaciarCasa() {
  Estado.pisos.clear();
  Estado.habitaciones.clear();
  Estado.dispositivos.clear();
  Estado.pisoActivo = null;
  Estado.siguienteId = 1;
  Estado.siguienteSala = 1;
  Estado.siguientePiso = 1;
  $('plano').innerHTML = '';
  $('tabs').innerHTML = '';
}

function crearSalaConDispositivos(nombre, piso, cs, rs, dispositivos, tipo, rol) {
  const sala = crearHabitacion(nombre, piso, { cs, rs, tipo, rol });
  const posiciones = [
    [0.2, 0.2],
    [0.2, 0.6],
    [0.7, 0.4],
    [0.7, 0.7],
  ];
  dispositivos.forEach((d, i) => {
    const pos = posiciones[i % posiciones.length];
    agregarDispositivo(d.tipo, sala, pos[0], pos[1], {
      uso_personalizado: d.uso,
      frecuencia: d.frecuencia || 'dia',
      modo: d.modo || 'estandar',
      origen: 'plantilla',
    });
  });
  return sala;
}

function generarPlantilla(perfil, n) {
  const pb = crearPiso('Planta Baja');
  Estado.pisoActivo = pb;

  if (perfil === 'bajo') {
    crearSalaConDispositivos(
      'Baño',
      pb,
      1,
      1,
      [
        { tipo: 'ducha', uso: n * 10 },
        { tipo: 'inodoro', uso: n * 5 },
        { tipo: 'lavabo', uso: n * 3 },
      ],
      'bano',
      'principal'
    );
    crearSalaConDispositivos(
      'Cocina',
      pb,
      2,
      1,
      [{ tipo: 'lavabo', uso: 2 }],
      'cocina',
      'principal'
    );
    // La lavadora es el aparato que faltaba: sin ella la casa compacta gastaba
    // 92 L por persona y su tinaco daba 2.4 días de reserva, así que el nivel
    // nunca bajaba del 50 %. Con lavandería y un tinaco de 300 L la autonomía
    // queda en ~1.5 días, comparable a la vivienda Estándar.
    crearSalaConDispositivos(
      'Lavandería',
      pb,
      3,
      1,
      [{ tipo: 'lavadora', uso: 3, frecuencia: 'semana' }],
      'lavanderia',
      'principal'
    );
    return;
  }

  const pa = crearPiso('Planta Alta');

  if (perfil === 'medio') {
    crearSalaConDispositivos(
      'Cocina',
      pb,
      2,
      1,
      [{ tipo: 'lavabo', uso: 4 }],
      'cocina',
      'principal'
    );
    crearSalaConDispositivos(
      'Lavandería',
      pb,
      1,
      1,
      [{ tipo: 'lavadora', uso: 4, frecuencia: 'semana' }],
      'lavanderia',
      'principal'
    );
    crearSalaConDispositivos(
      'Medio baño',
      pb,
      1,
      1,
      [
        { tipo: 'inodoro', uso: n * 3 },
        { tipo: 'lavabo', uso: n * 2 },
      ],
      'bano',
      'medio'
    );
    crearSalaConDispositivos(
      'Baño completo',
      pa,
      2,
      1,
      [
        { tipo: 'ducha', uso: n * 12 },
        { tipo: 'inodoro', uso: n * 6 },
        { tipo: 'lavabo', uso: n * 4 },
      ],
      'bano',
      'principal'
    );
    return;
  }

  crearSalaConDispositivos(
    'Cocina',
    pb,
    2,
    1,
    [
      { tipo: 'lavabo', uso: 5 },
      { tipo: 'lavavajillas', uso: 5, frecuencia: 'semana' },
    ],
    'cocina',
    'principal'
  );
  crearSalaConDispositivos(
    'Lavandería',
    pb,
    1,
    1,
    [{ tipo: 'lavadora', uso: 5, frecuencia: 'semana' }],
    'lavanderia',
    'principal'
  );
  crearSalaConDispositivos(
    'Jardín',
    pb,
    2,
    1,
    [{ tipo: 'grifo', uso: 30, frecuencia: 'semana' }],
    'patio',
    'principal'
  );
  crearSalaConDispositivos(
    'Medio baño',
    pb,
    1,
    1,
    [
      { tipo: 'inodoro', uso: n * 4 },
      { tipo: 'lavabo', uso: n * 2 },
    ],
    'bano',
    'medio'
  );
  crearSalaConDispositivos(
    'Baño principal',
    pa,
    2,
    1,
    [
      { tipo: 'ducha', uso: n * 15 },
      { tipo: 'inodoro', uso: n * 6 },
      { tipo: 'lavabo', uso: n * 4 },
    ],
    'bano',
    'principal'
  );
  crearSalaConDispositivos(
    'Baño 2',
    pa,
    1,
    1,
    [
      { tipo: 'ducha', uso: n * 10 },
      { tipo: 'inodoro', uso: n * 5 },
      { tipo: 'lavabo', uso: n * 3 },
    ],
    'bano',
    'secundario'
  );
}

async function cambiarVivienda() {
  const ok = await modalConfirm(
    'Vas a elegir otra vivienda. Se borrarán el plano, los dispositivos y la simulación actual. Esta acción no se puede deshacer.',
    'Cambiar mi vivienda'
  );
  if (!ok) {
    return;
  }
  reiniciandoCasa = true;
  cambiosPendientes = false;
  try {
    CLAVES_LEGADO.forEach((clave) => localStorage.removeItem(clave));
    localStorage.removeItem(CLAVE_LS);
  } catch (_) {
    // Recargar igualmente si localStorage está bloqueado
  }
  location.reload();
}

function iniciarApp() {
  renderTabs();
  if (Estado.pisoActivo && Estado.pisos.has(Estado.pisoActivo)) {
    activarPiso(Estado.pisoActivo);
  } else {
    $('plano').innerHTML = '';
  }
  if (!Estado.onboardingCompletado) {
    abrirOnboarding();
  } else {
    renderDashboard();
  }
}

function reaplicarSpans() {
  Estado.habitaciones.forEach((hab) => {
    const el = salaEl(hab.id);
    if (el) {
      aplicarSpans(el, hab);
    }
  });
}

function mostrarVistaAvanzada(nombre) {
  vistaAvanzada = nombre === 'simulador' ? 'simulador' : 'constructor';
  document.querySelectorAll('.vista-tab').forEach((tab) => {
    const activa = tab.dataset.vista === vistaAvanzada;
    tab.classList.toggle('activa', activa);
    tab.setAttribute('aria-selected', activa ? 'true' : 'false');
    tab.tabIndex = activa ? 0 : -1;
  });
  document.querySelectorAll('.vista').forEach((v) => {
    v.classList.remove('activa');
    v.hidden = true;
  });
  const vista = $('vista-' + vistaAvanzada);
  if (!vista) {
    return;
  }
  vista.classList.add('activa');
  vista.hidden = false;
  if (vistaAvanzada === 'constructor') {
    requestAnimationFrame(() => {
      activarPiso(Estado.pisoActivo);
      renderizarGuiaGrid(false);
      reaplicarSpans();
      renderDashboard();
    });
  } else {
    requestAnimationFrame(() => simRender());
  }
}

// Navegación por flechas entre las dos vistas (patrón tablist del ARIA APG).
$('vistas-avanzadas').addEventListener('keydown', (evento) => {
  const tabs = [...document.querySelectorAll('.vista-tab')];
  const actual = tabs.indexOf(document.activeElement);
  if (actual < 0) {
    return;
  }
  let destino = null;
  if (evento.key === 'ArrowRight' || evento.key === 'ArrowDown') {
    destino = (actual + 1) % tabs.length;
  } else if (evento.key === 'ArrowLeft' || evento.key === 'ArrowUp') {
    destino = (actual - 1 + tabs.length) % tabs.length;
  } else if (evento.key === 'Home') {
    destino = 0;
  } else if (evento.key === 'End') {
    destino = tabs.length - 1;
  }
  if (destino === null) {
    return;
  }
  evento.preventDefault();
  tabs[destino].focus();
  mostrarVistaAvanzada(tabs[destino].dataset.vista);
});

function trapaFoco(contenedor, evento) {
  const focos = [
    ...contenedor.querySelectorAll(
      'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]'
    ),
  ].filter((el) => el.offsetParent !== null);
  if (!focos.length) {
    return;
  }
  const primero = focos[0];
  const ultimo = focos[focos.length - 1];
  if (evento.shiftKey && document.activeElement === primero) {
    evento.preventDefault();
    ultimo.focus();
  } else if (!evento.shiftKey && document.activeElement === ultimo) {
    evento.preventDefault();
    primero.focus();
  }
}

$('onboarding-form').addEventListener('submit', (evento) => evento.preventDefault());
$('onb-perfiles').addEventListener('click', (evento) => {
  const opcion = evento.target.closest('.perfil-opcion');
  if (opcion) {
    elegirVivienda(opcion.dataset.perfil);
  }
});
$('modal-onboarding').addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    e.preventDefault();
    return;
  }
  if (e.key === 'Tab') {
    trapaFoco($('modal-onboarding'), e);
  }
});
$('btn-cambiar-casa').addEventListener('click', cambiarVivienda);

// Arranque principal
construirPaleta();
cargarEstado();
iniciarApp();
sincronizarSimDesdeEstado();

let ayudaRetorno = null;

function ayudaTeclas(evento) {
  if (evento.key === 'Escape') {
    evento.preventDefault();
    cerrarAyuda();
    return;
  }
  if (evento.key === 'Tab') {
    trapaFoco($('modal-ayuda'), evento);
  }
}

function cerrarAyuda() {
  const modal = $('modal-ayuda');
  if (!modal || modal.hidden) {
    return;
  }
  modal.hidden = true;
  document.removeEventListener('keydown', ayudaTeclas);
  if (ayudaRetorno && typeof ayudaRetorno.focus === 'function') {
    ayudaRetorno.focus();
  }
}

$('btn-ayuda').addEventListener('click', () => {
  const modal = $('modal-ayuda');
  if (!modal) {
    return;
  }
  ayudaRetorno = $('btn-ayuda');
  modal.hidden = false;
  document.addEventListener('keydown', ayudaTeclas);
  queueMicrotask(() => $('modal-ayuda-cerrar').focus());
});

$('modal-ayuda-cerrar').addEventListener('click', cerrarAyuda);
$('modal-ayuda-ok').addEventListener('click', cerrarAyuda);
$('modal-ayuda').addEventListener('click', (e) => {
  if (e.target === $('modal-ayuda')) {
    cerrarAyuda();
  }
});

$('btn-ir-simulador').addEventListener('click', () => mostrarVistaAvanzada('simulador'));

document.querySelectorAll('.vista-tab').forEach((tab) => {
  tab.addEventListener('click', () => mostrarVistaAvanzada(tab.dataset.vista));
});

renderizarGuiaGrid();

$('modal-resumen-cerrar').addEventListener('click', () => {
  $('modal-resumen-simulacion').hidden = true;
});

$('modal-resumen-volver').addEventListener('click', () => {
  $('modal-resumen-simulacion').hidden = true;
  simReiniciar();
});

$('resumen-ver-plano').addEventListener('click', () => {
  $('modal-resumen-simulacion').hidden = true;
  marcarFugasReveladas();
  const d = Estado.dispositivos.get(Sim.fugasActivas[0]);
  const hab = d ? Estado.habitaciones.get(d.sala) : null;
  if (hab) {
    Estado.pisoActivo = hab.piso;
  }
  mostrarVistaAvanzada('constructor');
  const primero = $(Sim.fugasActivas[0]);
  if (primero) {
    requestAnimationFrame(() => primero.focus());
  }
});

$('modal-resumen-simulacion').addEventListener('click', (e) => {
  if (e.target === $('modal-resumen-simulacion')) {
    $('modal-resumen-simulacion').hidden = true;
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('modal-resumen-simulacion').hidden) {
    $('modal-resumen-simulacion').hidden = true;
  }
});
