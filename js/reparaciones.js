/* ============================================================
   SIR·TECH POS · Reparaciones
   ============================================================ */

let modoOrdenes = "tablero";
let filtroOrdenes = { texto: "", estados: [], desde: "", hasta: "", mes: "" };

var TECNICOS = ["Sneider", "Felipe", "Dimaria", "Ivan", "Eliu", "Armando"];

var TIPOS_EQUIPO = [
  { k: "celular",         n: "Celulares" },
  { k: "computador",      n: "Computadores" },
  { k: "tablet",          n: "Tablets" },
  { k: "consola",         n: "Consolas" },
  { k: "periferico",      n: "Periféricos" },
  { k: "servicio_remoto", n: "Servicios remotos" },
  { k: "generico",        n: "Genérico / Otro" }
];

var MARCAS_POR_TIPO = {
  celular: {
    generica: "Genérico / Otro",
    marcas: ["Apple", "Samsung", "Xiaomi", "Redmi", "POCO", "Huawei", "Honor", "Motorola",
      "Realme", "Oppo", "Vivo", "OnePlus", "Sony", "Asus", "Google (Pixel)", "Nokia",
      "ZTE", "Infinix", "Tecno", "LG", "Lenovo", "Alcatel"]
  },
  computador: {
    generica: "Clon / Genérico / Otro",
    marcas: ["Apple (MacBook / iMac / Mac mini)", "Lenovo", "HP", "Dell", "Asus", "Acer",
      "MSI", "Huawei", "Samsung", "Toshiba", "Sony VAIO", "Alienware", "Razer",
      "Gigabyte", "Microsoft (Surface)"]
  },
  tablet: {
    generica: "Genérico / Otro",
    marcas: ["Apple (iPad)", "Samsung", "Lenovo", "Xiaomi", "Huawei", "Honor",
      "Microsoft (Surface)", "Amazon (Fire)", "Motorola", "Nokia", "TCL"]
  },
  consola: {
    generica: "Genérico / Otro",
    marcas: ["Sony (PlayStation)", "Microsoft (Xbox)", "Nintendo", "Valve (Steam Deck)",
      "Sega", "Atari", "Asus ROG", "Lenovo Legion"]
  },
  periferico: {
    generica: "Genérico / Otro",
    marcas: ["Logitech", "Razer", "Corsair", "SteelSeries", "HyperX", "Redragon",
      "Genius", "Trust", "Microsoft", "Apple", "Samsung", "Sony", "JBL", "Anker", "Ugreen"]
  },
  servicio_remoto: {
    generica: "Genérico / Otro",
    marcas: ["Remoto / Software", "Windows", "macOS", "Android", "iOS", "Linux"]
  },
  generico: {
    generica: "Genérico / Otro",
    marcas: []
  }
};

function tipoEquipoInfo(k) {
  var clave = String(k == null ? "" : k).trim();
  return TIPOS_EQUIPO.find(function (t) { return t.k === clave; }) || null;
}

function tipoEquipoLabel(k) {
  var t = tipoEquipoInfo(k);
  return t ? t.n : String(k == null ? "" : k);
}

function opcionesTecnico(actual, opciones) {
  opciones = opciones || {};
  var val = String(actual == null ? "" : actual).trim();
  var html = '<option value="">' + esc(opciones.placeholder || "Sin asignar") + "</option>";
  TECNICOS.forEach(function (t) {
    html += '<option value="' + esc(t) + '"' + (t === val ? " selected" : "") + ">" + esc(t) + "</option>";
  });
  if (val && TECNICOS.indexOf(val) === -1) {
    html += '<option value="' + esc(val) + '" selected>' + esc(val) + "</option>";
  }
  return html;
}

function opcionesTipoEquipo(actual, placeholder) {
  var val = String(actual == null ? "" : actual).trim();
  var html = '<option value="">' + esc(placeholder || "Selecciona el tipo de equipo") + "</option>";
  TIPOS_EQUIPO.forEach(function (t) {
    html += '<option value="' + t.k + '"' + (t.k === val ? " selected" : "") + ">" + esc(t.n) + "</option>";
  });
  return html;
}

function marcaGenericaDe(tipo) {
  var cfg = MARCAS_POR_TIPO[tipo];
  return cfg ? cfg.generica : "Genérico / Otro";
}

function opcionesMarca(tipo, actual) {
  var val = String(actual == null ? "" : actual).trim();
  var cfg = MARCAS_POR_TIPO[tipo];
  if (!cfg) {
    if (val) return '<option value="' + esc(val) + '" selected>' + esc(val) + "</option>";
    return '<option value="">Primero elige el tipo</option>';
  }
  var html = '<option value="">Selecciona una marca</option>';
  var conocida = false;
  cfg.marcas.forEach(function (m) {
    if (m === val) conocida = true;
    html += '<option value="' + esc(m) + '"' + (m === val ? " selected" : "") + ">" + esc(m) + "</option>";
  });
  var generica = !!val && val === cfg.generica;
  if (generica) conocida = true;
  html += '<option value="__generico__"' + (generica ? " selected" : "") + ">" + esc(cfg.generica) + "</option>";
  if (val && !conocida) {
    html += '<option value="' + esc(val) + '" selected>' + esc(val) + "</option>";
  }
  return html;
}

function leerMarcaEstructurada(tipo, select, aclaracion) {
  if (!select || !select.value) return "";
  if (select.value === "__generico__") {
    var txt = aclaracion ? String(aclaracion.value || "").trim() : "";
    return txt || marcaGenericaDe(tipo);
  }
  return select.value;
}

function nombreEquipoEstructurado(tipo, marca, modelo) {
  var partes = [marca, modelo].filter(function (x) { return !!String(x == null ? "" : x).trim(); });
  if (partes.length) return partes.join(" ");
  return tipoEquipoLabel(tipo) || "Equipo";
}

function marcarCampoInvalido(el) {
  if (!el) return;
  if (el.classList) el.classList.add("campo-invalido");
  if (el.setAttribute) el.setAttribute("aria-invalid", "true");
  try { el.focus(); } catch (e) { /* sin foco */ }
}

function campoObligatorio(el, mensaje) {
  if (el && String(el.value == null ? "" : el.value).trim()) return true;
  marcarCampoInvalido(el);
  throw new Error(mensaje);
}

function conectarLimpiezaErrores(form) {
  if (!form) return;
  function limpiar(e) {
    var el = e.target;
    if (!el || !el.classList) return;
    el.classList.remove("campo-invalido");
    if (el.removeAttribute) el.removeAttribute("aria-invalid");
  }
  form.addEventListener("input", limpiar);
  form.addEventListener("change", limpiar);
}

function conectarEquipoCascada(prefijo, opts) {
  opts = opts || {};
  var tipoSel = $("#" + prefijo + "-tipo-equipo");
  var marcaSel = $("#" + prefijo + "-marca");
  var modeloSel = $("#" + prefijo + "-modelo");
  var otraWrap = $("#" + prefijo + "-marca-otra-wrap");
  var otraInput = $("#" + prefijo + "-marca-otra");
  if (!tipoSel || !marcaSel || !modeloSel) return;

  function actualizarAclaracion() {
    var mostrar = !marcaSel.disabled && marcaSel.value === "__generico__";
    if (otraWrap) otraWrap.classList.toggle("oculto", !mostrar);
    if (!mostrar && otraInput) otraInput.value = "";
  }

  function actualizarModeloHabilitado() {
    modeloSel.disabled = !marcaSel.value;
  }

  marcaSel.innerHTML = opcionesMarca(tipoSel.value, opts.marca || "");
  marcaSel.disabled = !tipoSel.value;
  modeloSel.value = opts.modelo || "";
  actualizarModeloHabilitado();
  actualizarAclaracion();

  tipoSel.addEventListener("change", function () {
    marcaSel.innerHTML = opcionesMarca(tipoSel.value, "");
    marcaSel.disabled = !tipoSel.value;
    marcaSel.classList.remove("campo-invalido");
    marcaSel.removeAttribute("aria-invalid");
    modeloSel.value = "";
    modeloSel.disabled = true;
    modeloSel.classList.remove("campo-invalido");
    modeloSel.removeAttribute("aria-invalid");
    if (otraInput) otraInput.value = "";
    if (otraWrap) otraWrap.classList.add("oculto");
  });

  marcaSel.addEventListener("change", function () {
    modeloSel.value = "";
    actualizarModeloHabilitado();
    actualizarAclaracion();
    modeloSel.classList.remove("campo-invalido");
    modeloSel.removeAttribute("aria-invalid");
  });
}

function leerEquipoOrden(prefijo, requerido) {
  var tipoSel = $("#" + prefijo + "-tipo-equipo");
  var marcaSel = $("#" + prefijo + "-marca");
  var modeloSel = $("#" + prefijo + "-modelo");
  var otraInput = $("#" + prefijo + "-marca-otra");
  var tipo = tipoSel ? tipoSel.value : "";

  if (requerido) {
    if (!tipo) campoObligatorio(tipoSel, "Selecciona el tipo de equipo.");
    if (!marcaSel || !marcaSel.value) campoObligatorio(marcaSel, "Selecciona la marca del equipo.");
    if (!modeloSel || !String(modeloSel.value || "").trim()) campoObligatorio(modeloSel, "Escribe el modelo del equipo.");
  } else if (tipo) {
    if (!marcaSel || !marcaSel.value) campoObligatorio(marcaSel, "Selecciona la marca del equipo.");
    if (!modeloSel || !String(modeloSel.value || "").trim()) campoObligatorio(modeloSel, "Escribe el modelo del equipo.");
  }

  var marca = leerMarcaEstructurada(tipo, marcaSel, otraInput);
  var modelo = modeloSel ? String(modeloSel.value || "").trim() : "";
  return {
    tipo: tipo || null,
    marca: marca || null,
    modelo: modelo || null,
    equipo: nombreEquipoEstructurado(tipo, marca, modelo)
  };
}

function tecnicoPaga(tecnico) {
  var t = String(tecnico == null ? "" : tecnico).trim();
  return !!t && t.toLowerCase() !== "sneider";
}

function htmlFilaGastoOrden(g) {
  g = g || {};
  var tipo = g.tipo === "envio" ? "envio" : "otro";
  return '<div class="gasto-orden-row" data-gasto>' +
    '<select class="gasto-tipo">' +
      '<option value="otro"' + (tipo === "otro" ? " selected" : "") + '>Otro gasto</option>' +
      '<option value="envio"' + (tipo === "envio" ? " selected" : "") + '>Envío</option>' +
    "</select>" +
    '<input class="gasto-desc" placeholder="Descripción (envío, ...)" value="' + esc(g.descripcion || "") + '">' +
    '<input class="gasto-valor" type="number" inputmode="numeric" min="0" placeholder="Monto" value="' + (g.monto != null ? Number(g.monto) : "") + '">' +
    '<button type="button" class="x" data-quitar-gasto title="Quitar gasto"><i class="ti ti-trash"></i></button>' +
  "</div>";
}

function conectarGastosOrden(cont, lista) {
  if (!cont) return;

  function agregar(g) {
    cont.insertAdjacentHTML("beforeend", htmlFilaGastoOrden(g));
  }

  (lista && lista.length ? lista : [{}]).forEach(agregar);

  cont.addEventListener("click", function (e) {
    var q = e.target.closest("[data-quitar-gasto]");
    if (!q) return;
    q.closest(".gasto-orden-row").remove();
    if (!$$(".gasto-orden-row", cont).length) agregar({});
  });

  cont.addEventListener("change", function (e) {
    if (!e.target.classList.contains("gasto-tipo")) return;
    var row = e.target.closest(".gasto-orden-row");
    var desc = row ? $(".gasto-desc", row) : null;
    if (desc && !desc.value.trim()) {
      desc.placeholder = e.target.value === "envio" ? "Ej. Envío a otra ciudad" : "Ej. Pago a técnico, otro gasto";
    }
  });
}

function leerGastosOrden(cont) {
  if (!cont) return [];
  return $$(".gasto-orden-row", cont).map(function (row) {
    return {
      tipo: $(".gasto-tipo", row).value === "envio" ? "envio" : "otro",
      descripcion: $(".gasto-desc", row).value.trim(),
      monto: num($(".gasto-valor", row).value)
    };
  }).filter(function (g) { return g.descripcion || g.monto > 0; });
}

function totalGastosOrden(gastos, tipo) {
  return (gastos || []).reduce(function (s, g) {
    if (tipo && g.tipo !== tipo) return s;
    return s + Number(g.monto || 0);
  }, 0);
}

function actualizarPagoTecnico(sel, wrap, input) {
  var t = $(sel) ? $(sel).value : "";
  var mostrar = tecnicoPaga(t);
  if ($(wrap)) $(wrap).classList.toggle("oculto", !mostrar);
  if ($(input) && !mostrar) $(input).value = 0;
}

/* Límites del mes calendario: del día 1 al último día real del mes. */
function limitesMes(v) {
  var p = String(v || "").split("-");
  var y = Number(p[0]), m = Number(p[1]);
  if (!y || !m || m < 1 || m > 12) return null;
  var ultimo = new Date(y, m, 0).getDate();
  return {
    desde: p[0] + "-" + p[1] + "-01",
    hasta: p[0] + "-" + p[1] + "-" + String(ultimo).padStart(2, "0")
  };
}

function etiquetaEstadosFiltro() {
  var n = filtroOrdenes.estados.length;
  if (!n) return "Estados";
  if (n === 1) return estadoInfo(filtroOrdenes.estados[0]).n;
  return n + " estados";
}

function actualizarBotonEstados() {
  var btn = $("#f-estados-btn");
  if (!btn) return;
  btn.classList.toggle("activo", filtroOrdenes.estados.length > 0);
  btn.title = filtroOrdenes.estados.length ? "Filtrar por estado" : "Filtrar por estado (mostrando todos)";
  btn.querySelector(".f-estados-txt").textContent = etiquetaEstadosFiltro();
}

function cerrarPanelEstados() {
  var m = $("#f-estados");
  var p = $("#f-estados-panel");
  var b = $("#f-estados-btn");
  if (m) m.classList.remove("abierto");
  if (p) p.classList.add("oculto");
  if (b) b.setAttribute("aria-expanded", "false");
}

document.addEventListener("click", function (e) {
  var m = $("#f-estados");
  if (m && !m.contains(e.target)) cerrarPanelEstados();
});
document.addEventListener("keydown", function (e) {
  if (e.key === "Escape") cerrarPanelEstados();
});

/* ======================= LISTADO ======================= */
async function vistaOrdenes() {
  $("#vista").innerHTML =
    '<div class="pagina-head">' +
      '<div><h2>Reparaciones</h2><p class="sub">Órdenes de servicio técnico</p></div>' +
      '<div class="seg" id="seg-modo">' +
        '<button data-modo="tablero" class="' + (modoOrdenes === "tablero" ? "on" : "") + '"><i class="ti ti-layout-kanban"></i> Tablero</button>' +
        '<button data-modo="lista" class="' + (modoOrdenes === "lista" ? "on" : "") + '"><i class="ti ti-list"></i> Lista</button>' +
      '</div>' +
    '</div>' +
    '<div class="filtros">' +
      '<div class="f-busca"><i class="ti ti-search"></i><input id="f-texto" placeholder="Buscar por cliente, equipo, IMEI o #orden" value="' + esc(filtroOrdenes.texto) + '"></div>' +
      '<div class="multi ' + (modoOrdenes === "tablero" ? "oculto" : "") + '" id="f-estados">' +
        '<button type="button" class="multi-btn' + (filtroOrdenes.estados.length ? " activo" : "") + '" id="f-estados-btn" aria-haspopup="true" aria-expanded="false" title="' + (filtroOrdenes.estados.length ? "Filtrar por estado" : "Filtrar por estado (mostrando todos)") + '">' +
          '<i class="ti ti-filter"></i><span class="f-estados-txt">' + esc(etiquetaEstadosFiltro()) + '</span><i class="ti ti-chevron-down"></i>' +
        '</button>' +
        '<div class="multi-panel oculto" id="f-estados-panel">' +
          '<div class="multi-head"><span>Mostrar estados</span><button type="button" id="f-estados-todos">Todos</button></div>' +
          ESTADOS.map(function (e) {
            var on = filtroOrdenes.estados.indexOf(e.k) > -1;
            return '<label class="multi-item" style="--pc:' + e.c + '">' +
              '<input type="checkbox" value="' + e.k + '"' + (on ? " checked" : "") + '>' +
              '<span class="dot"></span><span class="multi-nombre">' + esc(e.n) + '</span>' +
            '</label>';
          }).join("") +
        '</div>' +
      '</div>' +
      '<label class="f-mes ' + (modoOrdenes === "tablero" ? "oculto" : "") + '" title="Ver un mes completo: del día 1 al último del mes">' +
        '<span class="f-mes-lb"><i class="ti ti-calendar-month"></i> Mes</span>' +
        '<input type="month" id="f-mes" value="' + esc(filtroOrdenes.mes) + '" aria-label="Filtrar por mes completo">' +
      '</label>' +
      '<input type="date" id="f-desde" class="' + (modoOrdenes === "tablero" ? "oculto" : "") + '" value="' + esc(filtroOrdenes.desde) + '" title="Desde" aria-label="Desde">' +
      '<input type="date" id="f-hasta" class="' + (modoOrdenes === "tablero" ? "oculto" : "") + '" value="' + esc(filtroOrdenes.hasta) + '" title="Hasta" aria-label="Hasta">' +
      '<button class="btn-ghost" id="f-limpiar" title="Limpiar filtros"><i class="ti ti-filter-off"></i></button>' +
    '</div>' +
    '<div id="zona-ordenes">' + cargando() + "</div>";

  $("#seg-modo").addEventListener("click", function (e) {
    var b = e.target.closest("[data-modo]");
    if (!b || b.dataset.modo === modoOrdenes) return;
    modoOrdenes = b.dataset.modo;
    vistaOrdenes();
  });

  var buscar = debounce(function () { cargarOrdenes(); }, 300);
  $("#f-texto").addEventListener("input", function () { filtroOrdenes.texto = this.value; buscar(); });

  $("#f-estados-btn").addEventListener("click", function (e) {
    e.stopPropagation();
    var panel = $("#f-estados-panel");
    var abrir = panel.classList.contains("oculto");
    panel.classList.toggle("oculto", !abrir);
    $("#f-estados").classList.toggle("abierto", abrir);
    this.setAttribute("aria-expanded", abrir ? "true" : "false");
  });
  $("#f-estados-panel").addEventListener("click", function (e) { e.stopPropagation(); });
  $$("#f-estados-panel input[type=checkbox]").forEach(function (ch) {
    ch.addEventListener("change", function () {
      filtroOrdenes.estados = $$("#f-estados-panel input:checked").map(function (x) { return x.value; });
      actualizarBotonEstados();
      cargarOrdenes();
    });
  });
  $("#f-estados-todos").addEventListener("click", function () {
    filtroOrdenes.estados = [];
    $$("#f-estados-panel input[type=checkbox]").forEach(function (x) { x.checked = false; });
    actualizarBotonEstados();
    cargarOrdenes();
  });

  $("#f-mes").addEventListener("change", function () {
    filtroOrdenes.mes = this.value;
    var lim = limitesMes(this.value);
    if (lim) {
      filtroOrdenes.desde = lim.desde;
      filtroOrdenes.hasta = lim.hasta;
    } else {
      filtroOrdenes.desde = "";
      filtroOrdenes.hasta = "";
    }
    $("#f-desde").value = filtroOrdenes.desde;
    $("#f-hasta").value = filtroOrdenes.hasta;
    cargarOrdenes();
  });
  $("#f-desde").addEventListener("change", function () {
    filtroOrdenes.desde = this.value;
    filtroOrdenes.mes = "";
    $("#f-mes").value = "";
    cargarOrdenes();
  });
  $("#f-hasta").addEventListener("change", function () {
    filtroOrdenes.hasta = this.value;
    filtroOrdenes.mes = "";
    $("#f-mes").value = "";
    cargarOrdenes();
  });
  $("#f-limpiar").addEventListener("click", function () {
    filtroOrdenes = { texto: "", estados: [], desde: "", hasta: "", mes: "" };
    vistaOrdenes();
  });

  cargarOrdenes();
}

async function cargarOrdenes() {
  var zona = $("#zona-ordenes");
  if (!zona) return;
  zona.innerHTML = cargando();
  try {
    var op = { texto: filtroOrdenes.texto, limite: 2000 };
    if (modoOrdenes === "tablero") {
      op.estados = ESTADOS_ABIERTOS;
    } else {
      if (filtroOrdenes.estados.length) op.estados = filtroOrdenes.estados;
      if (filtroOrdenes.desde) op.desde = filtroOrdenes.desde;
      if (filtroOrdenes.hasta) op.hasta = filtroOrdenes.hasta;
    }
    var ordenes = await listarOrdenes(op);
    zona.innerHTML = modoOrdenes === "tablero" ? htmlTablero(ordenes) : htmlLista(ordenes);
  } catch (e) {
    zona.innerHTML = vacio(errorDe(e), "ti-alert-triangle");
  }
}

function htmlTablero(ordenes) {
  return '<div class="kanban">' + ESTADOS_ABIERTOS.map(function (k) {
    var col = estadoInfo(k);
    var lista = ordenes.filter(function (o) { return o.estado === k; });
    return '<section class="kanban-col">' +
      '<header style="--pc:' + col.c + '"><span class="dot"></span>' + esc(col.n) + "<b>" + lista.length + "</b></header>" +
      '<div class="kanban-body">' +
        (lista.length ? lista.map(cardOrden).join("") : '<p class="mini-vacio">Sin órdenes</p>') +
      "</div></section>";
  }).join("") + "</div>";
}

function cardOrden(o) {
  var c = o.clientes || {};
  var atras = o.fecha_prometida && diasEntre(o.fecha_prometida, new Date()) > 0;
  return '<article class="card-orden' + (o.prioridad === "urgente" ? " urgente" : "") + '" data-hash="#/orden/' + o.id + '">' +
    '<div class="co-top"><span class="num">#' + String(o.numero).padStart(4, "0") + "</span>" +
      (o.prioridad === "urgente" ? '<span class="tag-urgente">Urgente</span>' : "") + "</div>" +
    "<b>" + esc(o.equipo) + "</b>" +
    "<small>" + esc(c.nombre || "Sin cliente") + "</small>" +
    '<div class="co-foot"><span class="' + (Number(o.saldo) > 0.5 ? "deuda" : "pagado") + '">' +
      (Number(o.saldo) > 0.5 ? cop(o.saldo) : "Pagado") + "</span>" +
      '<span class="mini">' + fdate(o.fecha_recibido) + "</span></div>" +
    (o.fecha_prometida ? '<div class="prom' + (atras ? " atras" : "") + '"><i class="ti ti-calendar-event"></i> ' + fdate(o.fecha_prometida) + "</div>" : "") +
    "</article>";
}

function htmlLista(ordenes) {
  if (!ordenes.length) return vacio("No hay órdenes con esos filtros.", "ti-inbox");
  return '<div class="box tabla-wrap tabla-wrap-ordenes"><table class="tabla tabla-ordenes">' +
    "<thead><tr><th>#</th><th>Cliente</th><th>Equipo</th><th>Estado</th><th>Recibida</th><th class=\"der\">Total</th><th class=\"der\">Saldo</th><th></th></tr></thead><tbody>" +
    ordenes.map(function (o) {
      var c = o.clientes || {};
      var e = estadoInfo(o.estado);
      return '<tr class="fila-link fila-reparacion" style="--pc:' + e.c + '" data-hash="#/orden/' + o.id + '">' +
        "<td class=\"mono num-orden\">#" + String(o.numero).padStart(4, "0") + "</td>" +
        "<td class=\"celda-cliente\"><b>" + esc(c.nombre || "—") + "</b>" +
          (c.telefono ? '<small class="sub-linea">' + esc(c.telefono) + "</small>" : "") + "</td>" +
        "<td class=\"celda-equipo\"><b>" + esc(o.equipo) + "</b>" +
          (o.imei ? '<small class="sub-linea mono">' + esc(o.imei) + "</small>" : "") + "</td>" +
        "<td>" + badgeEstado(o.estado) + "</td>" +
        "<td class=\"fecha\">" + fdate(o.fecha_recibido) + "</td>" +
        '<td class="der mono total">' + cop(o.total) + "</td>" +
        '<td class="der mono ' + (Number(o.saldo) > 0.5 ? "rojo" : "verde") + '">' + cop(o.saldo) + "</td>" +
        '<td class="der chev"><i class="ti ti-chevron-right"></i></td>' +
        "</tr>";
    }).join("") +
    "</tbody></table></div>";
}

/* ======================= CLAVE DEL EQUIPO ======================= */
function claveEquipoHtml(prefijo, tipo, valor) {
  tipo = tipo === "patron" || tipo === "contrasena" ? tipo : "ninguna";
  var patron = tipo === "patron" ? (String(valor || "").match(/[1-9]/g) || []) : [];
  var pass = tipo === "contrasena" ? String(valor || "") : "";
  var botones = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) {
    var on = patron.indexOf(String(n)) > -1;
    return '<button type="button" class="patron-punto' + (on ? " on" : "") + '" data-punto="' + n +
      '" aria-label="Punto ' + n + '" aria-pressed="' + (on ? "true" : "false") + '">' + n + "</button>";
  }).join("");
  var texto = patron.length ? "Secuencia: " + patron.join(" → ") : "Sin patrón";

  return '<section class="box">' +
    '<h3><i class="ti ti-lock"></i> Clave del equipo</h3>' +
    '<div class="grid-2-in">' +
      '<div><label class="lb">Tipo de clave</label>' +
        '<select id="' + prefijo + '-clave-tipo">' +
          '<option value="ninguna"' + (tipo === "ninguna" ? " selected" : "") + '>Sin clave / no aplica</option>' +
          '<option value="patron"' + (tipo === "patron" ? " selected" : "") + '>Patrón</option>' +
          '<option value="contrasena"' + (tipo === "contrasena" ? " selected" : "") + '>Contraseña o PIN</option>' +
        "</select></div>" +
      '<div id="' + prefijo + '-clave-pass-wrap" class="' + (tipo === "contrasena" ? "" : "oculto") + '">' +
        '<label class="lb">Contraseña o PIN</label>' +
        '<div class="fila-inline">' +
          '<input id="' + prefijo + '-clave-pass" type="password" value="' + esc(pass) + '" autocomplete="new-password" placeholder="Escribe la clave">' +
          '<button type="button" class="btn-ghost" id="' + prefijo + '-clave-ver" title="Mostrar u ocultar"><i class="ti ti-eye"></i></button>' +
        "</div>" +
      "</div>" +
    "</div>" +
    '<div id="' + prefijo + '-clave-patron-wrap" class="' + (tipo === "patron" ? "" : "oculto") + '">' +
      '<label class="lb">Patrón</label>' +
      '<div class="patron-lienzo" id="' + prefijo + '-patron-lienzo">' +
        '<svg class="patron-lineas" id="' + prefijo + '-patron-svg" viewBox="0 0 180 180" aria-hidden="true"></svg>' +
        '<div class="patron-grid" id="' + prefijo + '-patron-grid">' + botones + "</div>" +
      "</div>" +
      '<div class="patron-info"><span id="' + prefijo + '-patron-texto">' + esc(texto) + "</span>" +
        '<button type="button" class="btn-ghost btn-sm" id="' + prefijo + '-patron-limpiar"><i class="ti ti-eraser"></i> Limpiar</button></div>' +
      '<input type="hidden" id="' + prefijo + '-clave-patron" value="' + esc(patron.join("-")) + '">' +
      '<p class="mini-nota">Toca los puntos en el mismo orden del patrón.</p>' +
    "</div>" +
    '<p class="mini-nota">Dato sensible: solo lo ve el personal del taller.</p>' +
  "</section>";
}

function conectarClaveEquipo(prefijo) {
  var sel = $("#" + prefijo + "-clave-tipo");
  if (!sel) return;
  var pass = $("#" + prefijo + "-clave-pass");
  var passWrap = $("#" + prefijo + "-clave-pass-wrap");
  var patronWrap = $("#" + prefijo + "-clave-patron-wrap");
  var patronInput = $("#" + prefijo + "-clave-patron");
  var patronTexto = $("#" + prefijo + "-patron-texto");
  var patronSvg = $("#" + prefijo + "-patron-svg");
  var botones = $$("#" + prefijo + "-patron-grid .patron-punto");
  var patron = String(patronInput.value || "").match(/[1-9]/g) || [];
  var coords = {
    "1": [26, 26], "2": [90, 26], "3": [154, 26],
    "4": [26, 90], "5": [90, 90], "6": [154, 90],
    "7": [26, 154], "8": [90, 154], "9": [154, 154]
  };
  var medios = {
    "1-3": "2", "3-1": "2", "1-7": "4", "7-1": "4", "1-9": "5", "9-1": "5",
    "3-7": "5", "7-3": "5", "3-9": "6", "9-3": "6", "7-9": "8", "9-7": "8",
    "2-8": "5", "8-2": "5", "4-6": "5", "6-4": "5"
  };

  function pintarPatron() {
    patronInput.value = patron.join("-");
    patronTexto.textContent = patron.length ? "Secuencia: " + patron.join(" → ") : "Sin patrón";
    botones.forEach(function (b) {
      var on = patron.indexOf(b.dataset.punto) > -1;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    if (patronSvg) {
      var puntos = patron.map(function (p) {
        var c = coords[p];
        return c ? c[0] + "," + c[1] : "";
      }).filter(Boolean).join(" ");
      patronSvg.innerHTML = puntos
        ? '<polyline points="' + puntos + '" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"></polyline>'
        : "";
    }
  }

  function toggleTipo() {
    var t = sel.value;
    passWrap.classList.toggle("oculto", t !== "contrasena");
    patronWrap.classList.toggle("oculto", t !== "patron");
  }

  sel.addEventListener("change", toggleTipo);
  botones.forEach(function (b) {
    b.addEventListener("click", function () {
      var p = b.dataset.punto;
      var i = patron.indexOf(p);
      if (i > -1) {
        patron.splice(i, 1);
      } else {
        // Como en Android, si el trazo pasa por un punto intermedio
        // no marcado, se agrega antes de llegar al destino.
        var ultimo = patron[patron.length - 1];
        var medio = ultimo ? medios[ultimo + "-" + p] : null;
        if (medio && patron.indexOf(medio) === -1) patron.push(medio);
        patron.push(p);
      }
      pintarPatron();
    });
  });
  var limpiar = $("#" + prefijo + "-patron-limpiar");
  if (limpiar) limpiar.addEventListener("click", function () {
    patron = [];
    pintarPatron();
  });
  var ver = $("#" + prefijo + "-clave-ver");
  if (ver) ver.addEventListener("click", function () {
    var mostrar = pass.type === "password";
    pass.type = mostrar ? "text" : "password";
    ver.innerHTML = mostrar ? '<i class="ti ti-eye-off"></i>' : '<i class="ti ti-eye"></i>';
  });

  pintarPatron();
  toggleTipo();
}

function leerClaveEquipo(prefijo) {
  var sel = $("#" + prefijo + "-clave-tipo");
  if (!sel) return { tipo: null, valor: null };
  if (sel.value === "patron") {
    return { tipo: "patron", valor: ($("#" + prefijo + "-clave-patron").value || "").trim() };
  }
  if (sel.value === "contrasena") {
    return { tipo: "contrasena", valor: ($("#" + prefijo + "-clave-pass").value || "").trim() };
  }
  return { tipo: null, valor: null };
}

function bloqueClaveOrden(o) {
  if (!o.clave_tipo || !o.clave_valor) return "";
  var etiqueta = o.clave_tipo === "patron" ? "Patrón" : "Contraseña o PIN";
  return '<div class="bloque-texto">' +
    '<span class="lb">Clave del equipo · ' + esc(etiqueta) + "</span>" +
    '<div class="clave-ver"><b class="mono" id="clave-ver">••••••</b>' +
      '<button type="button" class="btn-ghost btn-sm" id="btn-ver-clave"><i class="ti ti-eye"></i> Ver</button></div>' +
  "</div>";
}

/* ======================= NUEVA ORDEN ======================= */
async function vistaNueva() {
  var catalogo = [];
  try { catalogo = await serviciosCatalogo(); }
  catch (e) { toast("No se pudo cargar el catálogo de servicios. Ejecuta sql/08_servicios.sql.", "error"); }

  $("#vista").innerHTML =
    '<div class="pagina-head">' +
      '<button class="btn-ghost" data-hash="#/ordenes"><i class="ti ti-arrow-left"></i></button>' +
      '<div><h2>Nueva orden</h2><p class="sub">Registra el equipo que entra al taller</p></div>' +
    "</div>" +
    '<form id="form-orden" class="form-orden" autocomplete="off">' +
      '<section class="box">' +
        "<h3><i class=\"ti ti-user-check\"></i> Asignación</h3>" +
        '<div class="grid-2-in">' +
          '<div><label class="lb">Técnico asignado *</label><select id="o-tecnico" aria-required="true">' + opcionesTecnico("", { placeholder: "Selecciona un técnico" }) + '</select></div>' +
          '<div><label class="lb">Prioridad</label>' +
            '<select id="o-prioridad"><option value="normal">Normal</option><option value="urgente">Urgente</option></select></div>' +
        "</div>" +
      "</section>" +

      '<div class="grid-2">' +

        '<section class="box">' +
          "<h3><i class=\"ti ti-user\"></i> Cliente</h3>" +
          '<label class="lb">Nombre</label>' +
          '<div class="campo-busca"><input id="o-nombre" placeholder="Buscar o escribir el nombre" required>' +
            '<div class="sugerencias" id="o-sugerencias"></div></div>' +
          '<input type="hidden" id="o-cliente-id">' +
          '<label class="lb">Teléfono</label>' +
          '<input id="o-telefono" inputmode="tel" placeholder="300 000 0000">' +
        "</section>" +

        '<section class="box">' +
          "<h3><i class=\"ti ti-device-mobile\"></i> Equipo</h3>" +
          '<div class="grid-2-in">' +
            '<div><label class="lb">Tipo de equipo *</label><select id="o-tipo-equipo" aria-required="true">' + opcionesTipoEquipo("", "Selecciona el tipo de equipo") + '</select></div>' +
            '<div><label class="lb">Marca *</label><select id="o-marca" aria-required="true" disabled>' + opcionesMarca("", "") + '</select></div>' +
            '<div id="o-marca-otra-wrap" class="oculto"><label class="lb">Aclaración de marca (opcional)</label><input id="o-marca-otra" placeholder="Ej. marca poco conocida"></div>' +
            '<div><label class="lb">Modelo *</label><input id="o-modelo" placeholder="Escribe el modelo" aria-required="true" disabled></div>' +
            '<div><label class="lb">IMEI / serial</label><input id="o-imei" placeholder="Opcional"></div>' +
          "</div>" +
          '<label class="lb">Falla reportada</label>' +
          '<textarea id="o-falla" rows="2" placeholder="No enciende, pantalla rota…"></textarea>' +
        "</section>" +
      "</div>" +

      claveEquipoHtml("o", "ninguna", "") +

      '<section class="box box-servicios">' +
        '<div class="box-head"><h3><i class="ti ti-tools"></i> Servicios de reparación</h3>' +
          '<div class="acciones-head">' +
            '<button type="button" class="btn-ghost" id="btn-nuevo-servicio"><i class="ti ti-plus"></i> Nuevo servicio</button>' +
            '<button type="button" class="btn-ghost" id="btn-add-item"><i class="ti ti-plus"></i> Agregar servicio</button>' +
          "</div></div>" +
        '<div class="servicios-grid">' +
          '<div class="servicios-lista">' +
            '<div id="items"></div>' +
            '<p class="mini-vacio" id="items-vacio">Agrega el primer servicio de la reparación.</p>' +
          "</div>" +
          '<aside class="box resumen resumen-serv">' +
            '<div class="res-linea grande"><span>Cobrado</span><b id="t-total">$0</b></div>' +
            '<div class="res-linea mini"><span>Repuesto</span><b id="t-repuestos">$0</b></div>' +
            '<div class="res-linea mini"><span>Gastos</span><b id="t-gastos">$0</b></div>' +
            '<div class="res-linea mini"><span>Envíos</span><b id="t-envio">$0</b></div>' +
            '<div class="res-linea mini"><span>Descuento</span><b id="t-descuento">$0</b></div>' +
            '<div class="res-linea mini"><span>Mano de obra</span><b id="t-mano-obra">$0</b></div>' +
            '<div class="sep"></div>' +
            '<div class="res-linea"><span>Ganancia</span><b id="t-ganancia">$0</b></div>' +
            '<div class="sep"></div>' +
            '<div class="res-linea mini"><span>Abono inicial</span><b id="t-abono">$0</b></div>' +
            '<div class="res-linea"><span>Debe</span><b id="t-debe">$0</b></div>' +
          "</aside>" +
        "</div>" +
      "</section>" +

      '<section class="box">' +
        '<div class="box-head"><h3><i class="ti ti-receipt"></i> Gastos</h3>' +
          '<button type="button" class="btn-ghost btn-sm" id="btn-add-gasto"><i class="ti ti-plus"></i> Agregar gasto</button></div>' +
        '<p class="mini-nota">Envíos, pagos a técnicos y otros gastos de la orden. No se suman al total que paga el cliente.</p>' +
        '<div id="gastos-orden" class="gastos-lista"></div>' +
        '<div class="gasto-tecnico-linea oculto" id="gasto-tecnico-linea">' +
          '<span><i class="ti ti-user"></i> Pago técnico <small id="gasto-tecnico-nombre"></small></span>' +
          '<b id="gasto-tecnico-monto">$0</b>' +
        "</div>" +
        '<div class="gastos-total mini">Total gastos (incluye envíos): <b id="t-gastos-orden">$0</b></div>' +
      "</section>" +

      '<div class="grid-2">' +
        '<section class="box">' +
          "<h3><i class=\"ti ti-cash\"></i> Cobro</h3>" +
          '<div class="grid-2-in">' +
            '<div><label class="lb">Descuento</label><input id="o-descuento" type="number" inputmode="numeric" value="0"></div>' +
            '<div><label class="lb">Garantía (días)</label><input id="o-garantia" type="number" inputmode="numeric" value="30"></div>' +
          "</div>" +
          '<label class="lb">Abono inicial (opcional)</label>' +
          '<div class="fila-inline">' +
            '<input id="o-abono" type="number" inputmode="numeric" placeholder="0">' +
            '<select id="o-metodo">' + METODOS_PAGO.map(function (m) { return '<option value="' + m.k + '">' + m.n + "</option>"; }).join("") + "</select>" +
          "</div>" +
          '<div id="o-mixto" class="mixto-pago oculto">' +
            '<div class="grid-3-in">' +
              '<div><label class="lb">Efectivo</label><input id="o-mix-efectivo" type="number" inputmode="numeric" placeholder="0"></div>' +
              '<div><label class="lb">Transferencia</label><input id="o-mix-transferencia" type="number" inputmode="numeric" placeholder="0"></div>' +
              '<div><label class="lb">Tarjeta</label><input id="o-mix-tarjeta" type="number" inputmode="numeric" placeholder="0"></div>' +
            "</div>" +
          "</div>" +
        "</section>" +

        '<section class="box">' +
          "<h3><i class=\"ti ti-calendar\"></i> Taller</h3>" +
          '<div class="grid-2-in">' +
            '<div><label class="lb">Fecha prometida</label><input id="o-prometida" type="date"></div>' +
          "</div>" +
          '<div id="o-pago-tecnico-wrap" class="oculto"><label class="lb">Pago al técnico</label><input id="o-pago-tecnico" type="number" inputmode="numeric" min="0" value="0"></div>' +
          '<label class="lb">Notas internas</label>' +
          '<textarea id="o-notas" rows="2" placeholder="Observaciones, accesorios que deja…"></textarea>' +
        "</section>" +
      "</div>" +

      '<div class="acciones-final">' +
        '<a class="btn-ghost" data-hash="#/ordenes">Cancelar</a>' +
        '<button type="submit" class="btn" id="btn-crear"><i class="ti ti-device-floppy"></i> Crear orden</button>' +
      "</div>" +
    "</form>";

  montarDatalist(catalogo);
  montarBuscadorCliente($("#o-nombre"), $("#o-cliente-id"), $("#o-telefono"));
  conectarClaveEquipo("o");
  conectarEquipoCascada("o", {});
  conectarLimpiezaErrores($("#form-orden"));
  agregarFilaItem();
  conectarGastosOrden($("#gastos-orden"), []);
  $("#btn-add-gasto").addEventListener("click", function () {
    $("#gastos-orden").insertAdjacentHTML("beforeend", htmlFilaGastoOrden({}));
    recalcularForm();
  });
  $("#gastos-orden").addEventListener("input", recalcularForm);
  $("#gastos-orden").addEventListener("change", recalcularForm);
  $("#gastos-orden").addEventListener("click", recalcularForm);
  $("#o-tecnico").addEventListener("change", function () {
    actualizarPagoTecnico("#o-tecnico", "#o-pago-tecnico-wrap", "#o-pago-tecnico");
    recalcularForm();
  });
  $("#o-pago-tecnico").addEventListener("input", recalcularForm);
  $$("#o-descuento, #o-abono, #o-mix-efectivo, #o-mix-transferencia, #o-mix-tarjeta").forEach(function (el) { el.addEventListener("input", recalcularForm); });
  $("#o-metodo").addEventListener("change", function () {
    var mixto = this.value === "mixto";
    $("#o-abono").classList.toggle("oculto", mixto);
    $("#o-mixto").classList.toggle("oculto", !mixto);
    if (mixto && !$("#o-mix-efectivo").value && num($("#o-abono").value) > 0) {
      $("#o-mix-efectivo").value = $("#o-abono").value;
    }
    recalcularForm();
  });
  $("#btn-add-item").addEventListener("click", function () { agregarFilaItem(); });
  $("#btn-nuevo-servicio").addEventListener("click", function () {
    modalNuevoServicio(function (servicio) {
      agregarFilaItem({ descripcion: servicio.nombre });
    });
  });
  $("#items").addEventListener("click", function (e) {
    var b = e.target.closest("[data-quitar]");
    if (b) {
      var filas = $$("#items .fila-item");
      if (filas.length > 1) b.closest(".fila-item").remove();
      recalcularForm();
    }
  });
  $("#items").addEventListener("input", recalcularForm);
  $("#form-orden").addEventListener("submit", guardarNuevaOrden);
  recalcularForm();
}

/* ======================= REPUESTO DEL SERVICIO ======================= */
function componenteDesdeItem(item) {
  if (!item || item.origen_repuesto !== "inventario") return null;
  var c = Array.isArray(item.repuesto_donante_componentes)
    ? item.repuesto_donante_componentes[0]
    : item.repuesto_donante_componentes;
  if (c) {
    var d = Array.isArray(c.repuesto_donantes) ? c.repuesto_donantes[0] : (c.repuesto_donantes || {});
    return {
      componente_id: c.id,
      nombre: c.nombre,
      marca: d.marca || "",
      modelo: d.modelo || "",
      donante_numero: d.numero || null,
      precio_estimado: Number(item.costo_repuestos || 0)
    };
  }
  return {
    componente_id: item.donante_componente_id,
    nombre: "Pieza del inventario",
    marca: "",
    modelo: "",
    donante_numero: null,
    precio_estimado: Number(item.costo_repuestos || 0)
  };
}

function etiquetaBotonRepuesto(res) {
  if (res.origen_repuesto === "inventario") {
    var c = res.componente;
    return "Inv: " + (c ? (c.nombre || c.componente || "Pieza") : "Elegir pieza");
  }
  if (res.origen_repuesto === "proveedor") return "Proveedor";
  return "Sin repuesto";
}

function actualizarBotonRepuesto(btn, res) {
  if (!btn) return;
  btn.dataset.origen = res.origen_repuesto || "ninguno";
  btn.dataset.componenteId = res.donante_componente_id || "";
  btn.dataset.costo = Number(res.costo_repuestos || 0);
  btn.dataset.proveedor = res.proveedor_repuesto || "";
  btn.dataset.componente = res.componente ? JSON.stringify(res.componente) : "";
  btn.textContent = etiquetaBotonRepuesto(res);
  var titulo = "Sin repuesto";
  if (res.origen_repuesto === "proveedor") {
    titulo = "Repuesto comprado a proveedor" + (res.proveedor_repuesto ? " · " + res.proveedor_repuesto : "");
  } else if (res.origen_repuesto === "inventario" && res.componente) {
    var c = res.componente;
    titulo = "#D-" + String(c.donante_numero || "").padStart(4, "0") + " · " +
      [c.marca, c.modelo].filter(Boolean).join(" ") + " · " + (c.nombre || c.componente || "Pieza") + " · " + cop(res.costo_repuestos);
  }
  btn.title = titulo;

  var fila = btn.closest(".fila-item");
  var cant = fila ? $(".it-cant", fila) : $("#it-cant");
  if (cant) {
    if (res.origen_repuesto === "inventario") {
      cant.value = 1;
      cant.disabled = true;
    } else {
      cant.disabled = false;
    }
  }
}

function componentesSeleccionados(excluirBtn) {
  var ids = [];
  $$(".it-repuesto-btn").forEach(function (b) {
    if (b === excluirBtn) return;
    if (b.dataset.origen === "inventario" && b.dataset.componenteId) {
      ids.push(Number(b.dataset.componenteId));
    }
  });
  return ids;
}

function modalElegirPiezaRepuesto(excluir, callback) {
  var piezas = [];
  abrirModalSecundario(
    "<h3>Elegir pieza del inventario</h3>" +
    '<div class="f-busca"><i class="ti ti-search"></i><input id="rp-buscar" placeholder="Buscar marca, modelo o pieza..." autocomplete="off"></div>' +
    '<div id="rp-lista" class="rep-picker-lista">' + cargando() + "</div>" +
    '<div class="modal-acciones"><button type="button" class="btn-ghost" data-cerrar-sec>Cancelar</button></div>'
  );

  async function cargar(texto) {
    var cont = $("#rp-lista");
    if (!cont) return;
    cont.innerHTML = cargando();
    try {
      piezas = await componentesDisponiblesRepuesto(texto, excluir);
      cont.innerHTML = piezas.length
        ? piezas.map(function (p) {
            return '<button type="button" class="rep-picker-item" data-pieza-id="' + p.componente_id + '">' +
              '<div><b>' + esc([p.marca, p.modelo].filter(Boolean).join(" ")) + "</b>" +
                '<small>#D-' + String(p.donante_numero).padStart(4, "0") + " · " + esc(p.componente) + "</small></div>" +
              '<div class="der"><b class="mono">' + cop(p.precio_estimado) + "</b>" +
                '<small class="block">Pendiente ' + cop(p.pendiente) + "</small></div>" +
            "</button>";
          }).join("")
        : vacio("No hay piezas disponibles con esa búsqueda.", "ti-tools");
    } catch (e) {
      cont.innerHTML = vacio(errorDe(e), "ti-alert-triangle");
    }
  }

  $("#rp-buscar").addEventListener("input", debounce(function () { cargar(this.value); }, 200));
  $("#rp-lista").addEventListener("click", function (e) {
    var b = e.target.closest("[data-pieza-id]");
    if (!b) return;
    var p = piezas.find(function (x) { return String(x.componente_id) === String(b.dataset.piezaId); });
    if (!p) return;
    var pieza = Object.assign({}, p, { nombre: p.nombre || p.componente || "Pieza" });
    cerrarModalSecundario();
    callback(pieza);
  });
  cargar("");
}

function configurarRepuestoItem(datos, callback) {
  datos = datos || {};
  var seleccion = {
    origen: datos.origen_repuesto || "ninguno",
    componente: datos.componente || null,
    costo: Number(datos.costo_repuestos || 0),
    proveedor: datos.proveedor_repuesto || ""
  };
  var precioLinea = Number(datos.precio_linea || 0) * (Number(datos.cantidad) || 1);

  function html() {
    return "<h3>Repuesto del servicio</h3>" +
      '<p class="modal-sub">Define si el repuesto lo compraste a un proveedor o lo sacaste del inventario de despiece.</p>' +
      '<form id="form-rep-item" class="form-modal">' +
        '<label class="lb">Origen del repuesto</label>' +
        '<select id="ri-origen">' +
          '<option value="ninguno"' + (seleccion.origen === "ninguno" ? " selected" : "") + ">Sin repuesto / solo mano de obra</option>" +
          '<option value="proveedor"' + (seleccion.origen === "proveedor" ? " selected" : "") + ">Comprado a proveedor</option>" +
          '<option value="inventario"' + (seleccion.origen === "inventario" ? " selected" : "") + ">Del inventario de despiece</option>" +
        "</select>" +
        '<div id="ri-proveedor" class="' + (seleccion.origen === "proveedor" ? "" : "oculto") + '">' +
          '<label class="lb">Costo del repuesto</label>' +
          '<input id="ri-costo-prov" type="number" inputmode="numeric" min="0" value="' + (seleccion.origen === "proveedor" ? seleccion.costo : 0) + '">' +
          '<label class="lb">Proveedor (opcional)</label>' +
          '<input id="ri-proveedor-nombre" value="' + esc(seleccion.proveedor || "") + '">' +
        "</div>" +
        '<div id="ri-inventario" class="' + (seleccion.origen === "inventario" ? "" : "oculto") + '">' +
          '<label class="lb">Pieza del inventario</label>' +
          '<div id="ri-pieza-resumen" class="rep-pieza-resumen">' + resumenPieza(seleccion.componente) + "</div>" +
          '<button type="button" class="btn-ghost btn-sm" id="ri-elegir"><i class="ti ti-search"></i> Elegir pieza</button>' +
          '<label class="lb">Valor asignado a la reparación</label>' +
          '<input id="ri-valor" type="number" inputmode="numeric" min="0" value="' + (seleccion.origen === "inventario" ? seleccion.costo : 0) + '">' +
          '<p class="mini" id="ri-sugerido">' + (seleccion.componente ? "Valor estimado: " + cop(seleccion.componente.precio_estimado) + ". Puedes cambiarlo." : "Elige una pieza para ver su valor estimado.") + "</p>" +
        "</div>" +
        '<div class="rep-mano-obra" id="ri-mano-obra"></div>' +
        '<div class="modal-acciones"><button type="button" class="btn-ghost" data-cerrar-sec>Cancelar</button>' +
          '<button class="btn" id="ri-guardar"><i class="ti ti-check"></i> Aplicar</button></div>' +
      "</form>";
  }

  function resumenPieza(c) {
    if (!c) return '<span class="mini">Sin pieza seleccionada.</span>';
    return "<b>#D-" + String(c.donante_numero || "").padStart(4, "0") + " · " + esc([c.marca, c.modelo].filter(Boolean).join(" ")) + "</b>" +
      "<small class=\"block\">" + esc(c.nombre || c.componente || "Pieza") + " · Estimado " + cop(c.precio_estimado) + "</small>";
  }

  function actualizarManoObra() {
    var el = $("#ri-mano-obra");
    if (!el) return;
    var origen = $("#ri-origen").value;
    var valor = origen === "inventario" ? num($("#ri-valor").value) : (origen === "proveedor" ? num($("#ri-costo-prov").value) : 0);
    if (precioLinea > 0) {
      el.innerHTML = "Mano de obra de esta línea: <b class=\"" + (precioLinea - valor < 0 ? "rojo" : "verde") + "\">" + cop(precioLinea - valor) + "</b>";
    } else {
      el.innerHTML = "La mano de obra se calcula con el precio del servicio.";
    }
  }

  abrirModalSecundario(html());

  function toggleOrigen() {
    var o = $("#ri-origen").value;
    $("#ri-proveedor").classList.toggle("oculto", o !== "proveedor");
    $("#ri-inventario").classList.toggle("oculto", o !== "inventario");
    actualizarManoObra();
  }

  $("#ri-origen").addEventListener("change", toggleOrigen);
  $("#ri-costo-prov").addEventListener("input", actualizarManoObra);
  $("#ri-valor").addEventListener("input", actualizarManoObra);

  $("#ri-elegir").addEventListener("click", function () {
    var actual = {
      origen_repuesto: "inventario",
      componente: seleccion.componente,
      costo_repuestos: num($("#ri-valor").value),
      proveedor_repuesto: ""
    };
    modalElegirPiezaRepuesto(componentesSeleccionados(), function (p) {
      cerrarModalSecundario();
      configurarRepuestoItem({
        origen_repuesto: "inventario",
        componente: p,
        costo_repuestos: Number(p.precio_estimado || 0) > 0 ? Number(p.precio_estimado) : actual.costo_repuestos,
        proveedor_repuesto: "",
        precio_linea: precioLinea,
        cantidad: 1
      }, callback);
    });
  });

  $("#form-rep-item").addEventListener("submit", function (e) {
    e.preventDefault();
    var origen = $("#ri-origen").value;
    var costo = 0;
    var proveedor = null;
    var componente = null;

    if (origen === "proveedor") {
      costo = num($("#ri-costo-prov").value);
      proveedor = $("#ri-proveedor-nombre").value.trim() || null;
    } else if (origen === "inventario") {
      componente = seleccion.componente;
      if (!componente) { toast("Elige una pieza del inventario.", "error"); return; }
      costo = num($("#ri-valor").value);
    }

    if (costo < 0) { toast("El valor no puede ser negativo.", "error"); return; }

    callback({
      origen_repuesto: origen,
      componente: componente,
      donante_componente_id: componente ? componente.componente_id : null,
      costo_repuestos: costo,
      proveedor_repuesto: proveedor
    });
    cerrarModalSecundario();
  });

  toggleOrigen();
  setTimeout(function () {
    var foco = $("#ri-origen");
    if (foco) foco.focus();
  }, 50);
}

function agregarFilaItem(datos) {
  var d = datos || {};
  var div = document.createElement("div");
  div.className = "fila-item";
  div.innerHTML =
    '<input class="it-serv" list="lista-servicios" placeholder="Servicio (buscar…)" value="' + esc(d.descripcion || "") + '" required>' +
    '<input class="it-cant" type="number" min="0.5" step="0.5" value="' + (d.cantidad || 1) + '" title="Cantidad">' +
    '<input class="it-precio" type="number" inputmode="numeric" placeholder="Cobrado" value="' + (d.precio_unitario || "") + '" title="Cobrado">' +
    '<button type="button" class="it-repuesto-btn" data-origen="ninguno" data-componente-id="" data-costo="0" data-proveedor="" title="Repuesto">Sin repuesto</button>' +
    '<span class="it-sub mono">$0</span>' +
    '<button type="button" class="x" data-quitar title="Quitar"><i class="ti ti-x"></i></button>';
  $("#items").appendChild(div);

  var btn = $(".it-repuesto-btn", div);
  actualizarBotonRepuesto(btn, {
    origen_repuesto: d.origen_repuesto || "ninguno",
    componente: d.componente || null,
    costo_repuestos: d.costo_repuestos || 0,
    proveedor_repuesto: d.proveedor_repuesto || ""
  });

  btn.addEventListener("click", function () {
    configurarRepuestoItem({
      origen_repuesto: btn.dataset.origen,
      componente: btn.dataset.componente ? JSON.parse(btn.dataset.componente) : null,
      costo_repuestos: Number(btn.dataset.costo || 0),
      proveedor_repuesto: btn.dataset.proveedor || "",
      precio_linea: num($(".it-precio", div).value),
      cantidad: numCantidad($(".it-cant", div))
    }, function (res) {
      actualizarBotonRepuesto(btn, res);
      recalcularForm();
    });
  });

  recalcularForm();
}

function leerItems() {
  return $$("#items .fila-item").map(function (f) {
    var btn = $(".it-repuesto-btn", f);
    return {
      descripcion: $(".it-serv", f).value.trim(),
      cantidad: numCantidad($(".it-cant", f)) || 1,
      precio_unitario: num($(".it-precio", f).value),
      costo_repuestos: btn ? Number(btn.dataset.costo || 0) : 0,
      origen_repuesto: btn ? (btn.dataset.origen || "ninguno") : "ninguno",
      donante_componente_id: btn && btn.dataset.componenteId ? Number(btn.dataset.componenteId) : null,
      proveedor_repuesto: btn ? (btn.dataset.proveedor || "") : ""
    };
  }).filter(function (i) { return i.descripcion; });
}

function montarDatalist(lista) {
  var dl = $("#lista-servicios");
  if (!dl) return;
  dl.innerHTML = (lista || []).map(function (s) {
    return '<option value="' + esc(s.nombre) + '"></option>';
  }).join("");
}

function abonoInicial() {
  if ($("#o-metodo") && $("#o-metodo").value === "mixto") {
    return num($("#o-mix-efectivo").value) + num($("#o-mix-transferencia").value) + num($("#o-mix-tarjeta").value);
  }
  return num($("#o-abono") ? $("#o-abono").value : 0);
}

function modalNuevoServicio(callback) {
  abrirModal(
    "<h3>Nuevo servicio</h3>" +
    '<form id="form-servicio" class="form-modal">' +
      '<label class="lb">Nombre del servicio</label>' +
      '<input id="ns-nombre" placeholder="Ej. Mantenimiento lógico" required>' +
      '<div class="modal-acciones"><button type="button" class="btn-ghost" data-cerrar>Cancelar</button>' +
        '<button type="submit" class="btn"><i class="ti ti-device-floppy"></i> Crear servicio</button></div>' +
    "</form>"
  );
  $("#form-servicio").addEventListener("submit", async function (e) {
    e.preventDefault();
    try {
      var nombre = $("#ns-nombre").value.trim();
      if (!nombre) throw new Error("Escribe el nombre del servicio.");
      var lista = await serviciosCatalogo();
      var existente = servicioPorNombre(nombre, lista);
      var servicio = existente;
      if (!existente) {
        servicio = await db(sb.from("servicios").insert({ nombre: nombre }).select().single());
      }
      await serviciosCatalogo(true);
      montarDatalist(_serviciosCache);
      cerrarModal();
      toast(existente ? "Ese servicio ya existía" : "Servicio creado");
      if (callback) callback(servicio);
    } catch (err) { toast(errorDe(err), "error"); }
  });
  setTimeout(function () { $("#ns-nombre").focus(); }, 50);
}

function recalcularForm() {
  if (!$("#items")) return;
  var items = leerItems();
  var total = items.reduce(function (s, i) { return s + i.precio_unitario * i.cantidad; }, 0);
  var repuestos = items.reduce(function (s, i) { return s + i.costo_repuestos; }, 0);
  var gastos = leerGastosOrden($("#gastos-orden"));
  var otrosGastos = totalGastosOrden(gastos, "otro");
  var envio = totalGastosOrden(gastos, "envio");
  var tecnico = $("#o-tecnico") ? $("#o-tecnico").value : "";
  var pagoTecnico = tecnicoPaga(tecnico) && $("#o-pago-tecnico") ? num($("#o-pago-tecnico").value) : 0;
  var gastosTotal = otrosGastos + pagoTecnico;
  var desc = num($("#o-descuento") ? $("#o-descuento").value : 0);
  var abono = abonoInicial();

  $$("#items .fila-item").forEach(function (f) {
    var c = numCantidad($(".it-cant", f)) || 1;
    var p = num($(".it-precio", f).value);
    $(".it-sub", f).textContent = cop(c * p);
  });

  var manoObra = total - desc - repuestos;
  var ganancia = manoObra - gastosTotal - envio;
  var debe = total - desc - abono;

  $("#t-total").textContent = cop(total - desc);
  $("#t-repuestos").textContent = cop(repuestos);
  $("#t-gastos").textContent = cop(gastosTotal);
  $("#t-envio").textContent = cop(envio);
  $("#t-descuento").textContent = cop(desc);
  if ($("#t-mano-obra")) $("#t-mano-obra").textContent = cop(manoObra);
  $("#t-ganancia").textContent = cop(ganancia);
  $("#t-ganancia").className = ganancia < 0 ? "rojo" : "verde";
  $("#t-abono").textContent = cop(abono);
  $("#t-debe").textContent = cop(debe);
  $("#t-debe").className = debe > 0.5 ? "rojo" : "verde";

  if ($("#t-gastos-orden")) $("#t-gastos-orden").textContent = cop(gastosTotal + envio);
  var lineaTecnico = $("#gasto-tecnico-linea");
  if (lineaTecnico) {
    lineaTecnico.classList.toggle("oculto", !tecnicoPaga(tecnico));
    if ($("#gasto-tecnico-nombre")) $("#gasto-tecnico-nombre").textContent = tecnicoPaga(tecnico) ? " · " + tecnico : "";
    if ($("#gasto-tecnico-monto")) $("#gasto-tecnico-monto").textContent = cop(pagoTecnico);
  }

  if ($("#items-vacio")) $("#items-vacio").classList.toggle("oculto", items.length > 0);
}

async function guardarNuevaOrden(e) {
  e.preventDefault();
  var btn = $("#btn-crear");
  btn.disabled = true;
  try {
    var tecnico = $("#o-tecnico").value;
    if (!tecnico) campoObligatorio($("#o-tecnico"), "Selecciona el técnico asignado.");
    var equipoOrden = leerEquipoOrden("o", true);
    var items = leerItems();
    if (!items.length) throw new Error("Agrega al menos un servicio.");
    items.forEach(function (i) {
      if (i.cantidad <= 0) throw new Error("La cantidad debe ser mayor a 0.");
      if (i.precio_unitario < 0 || i.costo_repuestos < 0) {
        throw new Error("Los valores de la reparación no pueden ser negativos.");
      }
    });
    var gastos = leerGastosOrden($("#gastos-orden"));
    gastos.forEach(function (g) {
      if (g.monto < 0) throw new Error("Los gastos no pueden ser negativos.");
      if (g.monto > 0 && !g.descripcion) throw new Error("Escribe la descripción de cada gasto.");
    });
    var pagoTecnico = tecnicoPaga(tecnico) ? num($("#o-pago-tecnico").value) : 0;
    if (pagoTecnico < 0) throw new Error("El pago al técnico no puede ser negativo.");
    var descuentoOrden = num($("#o-descuento").value);
    if (descuentoOrden < 0) throw new Error("El descuento no puede ser negativo.");
    var totalOrden = items.reduce(function (s, i) { return s + i.precio_unitario * i.cantidad; }, 0) - descuentoOrden;
    if (totalOrden < 0) throw new Error("El descuento no puede superar el total de la orden.");

    var catalogo = await serviciosCatalogo();
    items.forEach(function (i) {
      var s = servicioPorNombre(i.descripcion, catalogo);
      if (!s) throw new Error('Servicio no válido: "' + i.descripcion + '". Elígelo del listado.');
      i.servicio_id = s.id;
      i.descripcion = s.nombre;
    });

    var clave = leerClaveEquipo("o");
    if (clave.tipo && !clave.valor) {
      throw new Error("Marca el patrón o escribe la contraseña del equipo.");
    }

    var cab = {
      cliente_id: Number($("#o-cliente-id").value) || null,
      cliente_nombre: $("#o-nombre").value,
      cliente_telefono: $("#o-telefono").value,
      equipo: equipoOrden.equipo,
      marca: equipoOrden.marca || "",
      modelo: equipoOrden.modelo || "",
      tipo_equipo: equipoOrden.tipo,
      imei: $("#o-imei").value,
      falla: $("#o-falla").value,
      tecnico: tecnico,
      pago_tecnico: pagoTecnico,
      prioridad: $("#o-prioridad").value,
      descuento: $("#o-descuento").value,
      garantia_dias: $("#o-garantia").value,
      fecha_prometida: $("#o-prometida").value || null,
      notas: $("#o-notas").value,
      clave_tipo: clave.tipo,
      clave_valor: clave.valor
    };
    var metodo = $("#o-metodo").value;
    var pagos = [];
    if (metodo === "mixto") {
      ["efectivo", "transferencia", "tarjeta"].forEach(function (m) {
        var v = num($("#o-mix-" + m).value);
        if (v > 0) pagos.push({ monto: v, metodo: m, nota: "Abono inicial" });
      });
    } else {
      var v = num($("#o-abono").value);
      if (v > 0) pagos.push({ monto: v, metodo: metodo, nota: "Abono inicial" });
    }
    var totalPagos = pagos.reduce(function (s, p) { return s + p.monto; }, 0);
    if (totalPagos > totalOrden + 0.5) {
      throw new Error("El abono inicial supera el total de la orden (" + cop(totalOrden) + ").");
    }

    var orden = await crearOrden(cab, items, pagos.length ? pagos : null, gastos);
    _clientesCache = null;
    if (orden.clave_guardada === false) {
      toast("Orden #" + String(orden.numero).padStart(4, "0") +
        " creada, pero la clave no se guardó: ejecuta sql/26_claves_ordenes.sql.", "error");
    } else {
      toast("Orden #" + String(orden.numero).padStart(4, "0") + " creada");
    }
    navegar("#/orden/" + orden.id);
  } catch (err) {
    toast(errorDe(err), "error");
    btn.disabled = false;
  }
}

/* ======================= DETALLE ======================= */
async function vistaOrden(params) {
  var v = $("#vista");
  v.innerHTML = cargando();
  var d;
  try {
    d = await obtenerOrden(params[0]);
  } catch (e) {
    v.innerHTML = vacio("No se encontró la orden.", "ti-file-off");
    return;
  }
  var o = d.orden;
  var c = o.clientes || {};
  var e = estadoInfo(o.estado);
  var margen = (o.ganancia !== undefined && o.ganancia !== null)
    ? Number(o.ganancia)
    : Number(o.total) - Number(o.costo_servicios || 0) - Number(o.costo_repuestos) - Number(o.envio) - Number(o.gastos);
  var manoObra = Number(o.total) - Number(o.costo_repuestos || 0);
  var esFinal = ESTADOS_FINALES.indexOf(o.estado) > -1;
  var cerrada = !!(d.cierre);
  var devuelto = (d.devoluciones || []).reduce(function (s, x) { return s + Number(x.monto || 0); }, 0);

  var catalogo = [];
  try { catalogo = await serviciosCatalogo(); } catch (err) { /* el detalle sigue funcionando */ }

  v.innerHTML =
    '<div class="pagina-head">' +
      '<button class="btn-ghost" data-hash="#/ordenes"><i class="ti ti-arrow-left"></i></button>' +
      '<div class="crece"><h2>Orden #' + String(o.numero).padStart(4, "0") + "</h2>" +
        '<p class="sub">' + badgeEstado(o.estado) + " · Recibida " + fdatetime(o.fecha_recibido) + "</p></div>" +
      '<div class="acciones-head">' +
        (c.telefono ? '<a class="btn-ghost" target="_blank" rel="noopener" href="' + waLink(c.telefono, mensajeWhatsApp(o)) + '"><i class="ti ti-brand-whatsapp"></i><span class="solo-pc"> WhatsApp</span></a>' : "") +
        '<button class="btn-ghost" id="btn-editar"><i class="ti ti-edit"></i><span class="solo-pc"> Editar</span></button>' +
        '<button class="btn-ghost" id="btn-borrar-orden" title="Eliminar orden"><i class="ti ti-trash"></i><span class="solo-pc"> Eliminar</span></button>' +
      "</div>" +
    "</div>" +

    '<div class="detalle-grid">' +
      '<div class="col-main">' +

        '<section class="box estados-box">' +
          '<div class="estado-actual" style="--pc:' + e.c + '"><i class="ti ' + e.i + '"></i><b>' + esc(e.n) + "</b></div>" +
          '<div class="estado-botones">' +
            ESTADOS.filter(function (x) { return ["diagnostico","esperando_repuesto","reparando","listo","no_reparable","cancelado"].indexOf(x.k) > -1; })
              .map(function (x) {
                return '<button class="btn-estado' + (x.k === o.estado ? " on" : "") + '" data-estado="' + x.k + '" style="--pc:' + x.c + '"' + (cerrada ? " disabled" : "") + '>' + esc(x.n) + "</button>";
              }).join("") +
          "</div>" +
          (cerrada
            ? '<div class="cierre-info"><i class="ti ti-lock"></i><span>Orden cerrada el ' + fdate(d.cierre.fecha_cierre || d.cierre.creado_en) +
                " · Diagnóstico " + cop(d.cierre.diagnostico) +
                (Number(d.cierre.devuelto) > 0.5 ? " · Devuelto " + cop(d.cierre.devuelto) : "") +
                "</span>" +
                (d.cierre.nota ? "<small>" + esc(d.cierre.nota) + "</small>" : "") +
              "</div>"
            : ((o.estado === "cancelado" || o.estado === "no_reparable")
              ? '<div class="aviso"><i class="ti ti-alert-triangle"></i> Esta orden es antigua y no tiene cierre registrado. Toca "' + esc(estadoInfo(o.estado).n) + '" para definir diagnóstico y devolución.</div>'
              : "")) +
          (o.estado === "listo"
            ? '<div class="entrega-bar">' +
                (Number(o.saldo) > 0.5
                  ? '<span class="aviso"><i class="ti ti-alert-triangle"></i> Saldo pendiente de ' + cop(o.saldo) + ". Cobra para entregar.</span>" +
                    '<button class="btn btn-sm" id="btn-pago-rapido"><i class="ti ti-cash"></i> Cobrar saldo</button>'
                  : '<span class="ok"><i class="ti ti-circle-check"></i> Pagada. Lista para entregar.</span>' +
                    '<button class="btn verde btn-sm" id="btn-entregar"><i class="ti ti-hand-stop"></i> Entregar</button>') +
              "</div>"
            : "") +
        "</section>" +

        '<section class="box">' +
          '<div class="box-head"><h3><i class="ti ti-tools"></i> Servicios de reparación</h3>' +
            (esFinal ? "" : '<button class="btn-ghost btn-sm" id="btn-add-item"><i class="ti ti-plus"></i> Agregar servicio</button>') + "</div>" +
          (d.items.length ? '<div class="tabla-wrap"><table class="tabla"><thead><tr><th>Servicio</th><th class="der">Cant.</th><th class="der">Cobrado</th><th class="der">Repuesto</th><th class="der">Subtotal</th><th></th></tr></thead><tbody>' +
            d.items.map(function (i) {
              var rep = i.tipo === "repuesto";
              var comp = Array.isArray(i.repuesto_donante_componentes)
                ? i.repuesto_donante_componentes[0]
                : i.repuesto_donante_componentes;
              var don = comp && (Array.isArray(comp.repuesto_donantes) ? comp.repuesto_donantes[0] : comp.repuesto_donantes);
              var origenTag = "";
              if (i.origen_repuesto === "inventario") {
                origenTag = '<small class="block"><span class="tag">Inv: ' +
                  esc(comp ? comp.nombre : "Pieza") +
                  (don ? " · #D-" + String(don.numero).padStart(4, "0") : "") + "</span></small>";
              } else if (i.origen_repuesto === "proveedor") {
                origenTag = '<small class="block"><span class="tag">Proveedor' +
                  (i.proveedor_repuesto ? ": " + esc(i.proveedor_repuesto) : "") + "</span></small>";
              }
              var devolverBtn = i.donante_componente_id
                ? '<button class="x" data-devolver-pieza="' + i.id + '" title="Devolver pieza al inventario"><i class="ti ti-arrow-back-up"></i></button>'
                : "";
              return "<tr><td>" + esc(i.descripcion) + (rep ? ' <span class="tag">Repuesto histórico</span>' : "") + "</td>" +
                '<td class="der mono">' + i.cantidad + "</td>" +
                '<td class="der mono">' + cop(i.precio_unitario) + "</td>" +
                '<td class="der mono">' + cop(rep ? i.costo_unitario : i.costo_repuestos) + origenTag + "</td>" +
                '<td class="der mono">' + cop(Number(i.precio_unitario) * Number(i.cantidad)) + "</td>" +
                '<td class="der"><span class="acciones-item">' + devolverBtn + (esFinal ? "" :
                  (rep ? "" : '<button class="x" data-editar-item="' + i.id + '" title="Editar"><i class="ti ti-pencil"></i></button>') +
                  '<button class="x" data-borrar-item="' + i.id + '" title="Eliminar"><i class="ti ti-trash"></i></button>') + "</span></td></tr>";
            }).join("") + "</tbody></table></div>"
            : vacio("Sin servicios registrados.", "ti-list-details")) +
        "</section>" +

        '<section class="box">' +
          '<div class="box-head"><h3><i class="ti ti-receipt"></i> Gastos</h3>' +
            (!esFinal && !cerrada ? '<button class="btn-ghost btn-sm" id="btn-add-gasto-orden"><i class="ti ti-plus"></i> Agregar gasto</button>' : "") +
          "</div>" +
          ((d.gastos || []).length || Number(o.pago_tecnico || 0) > 0.5 || Number(o.costo_servicios || 0) > 0.5
            ? '<div class="tabla-wrap"><table class="tabla"><thead><tr><th>Tipo</th><th>Descripción</th><th class="der">Monto</th><th></th></tr></thead><tbody>' +
              (Number(o.pago_tecnico || 0) > 0.5
                ? '<tr><td><span class="tag">Técnico</span></td><td>Pago a ' + esc(o.tecnico || "técnico") + '</td><td class="der mono">' + cop(o.pago_tecnico) + '</td><td></td></tr>'
                : "") +
              (Number(o.costo_servicios || 0) > 0.5
                ? '<tr><td><span class="tag">Gasto</span></td><td>Gastos de servicios anteriores</td><td class="der mono">' + cop(o.costo_servicios) + '</td><td></td></tr>'
                : "") +
              (d.gastos || []).map(function (g) {
                return "<tr><td>" + (g.tipo === "envio" ? '<span class="tag">Envío</span>' : '<span class="tag">Gasto</span>') + "</td>" +
                  "<td>" + esc(g.descripcion) + "</td>" +
                  '<td class="der mono">' + cop(g.monto) + "</td>" +
                  '<td class="der">' + (!esFinal && !cerrada
                    ? '<span class="acciones-item">' +
                        '<button class="x" data-editar-gasto="' + g.id + '" title="Editar"><i class="ti ti-pencil"></i></button>' +
                        '<button class="x" data-borrar-gasto="' + g.id + '" title="Eliminar"><i class="ti ti-trash"></i></button>' +
                      "</span>"
                    : "") + "</td></tr>";
              }).join("") +
              "</tbody></table></div>"
            : vacio("Sin gastos adicionales.", "ti-receipt")) +
          '<div class="gastos-total mini">Total gastos (incluye envíos): <b>' +
            cop(Number(o.pago_tecnico || 0) + Number(o.costo_servicios || 0) + (d.gastos || []).reduce(function (s, g) { return s + Number(g.monto || 0); }, 0)) +
          "</b></div>" +
        "</section>" +

        '<section class="box">' +
          '<div class="box-head"><h3><i class="ti ti-cash"></i> Abonos</h3>' +
            (esFinal ? "" : '<button class="btn-ghost btn-sm" id="btn-add-pago"><i class="ti ti-plus"></i> Registrar abono</button>') + "</div>" +
          (d.pagos.length ? '<div class="tabla-wrap"><table class="tabla"><thead><tr><th>Fecha</th><th>Método</th><th>Nota</th><th class="der">Monto</th><th></th></tr></thead><tbody>' +
            d.pagos.map(function (p) {
              return "<tr><td>" + fdatetime(p.fecha) + "</td><td>" + badgeMetodo(p.metodo) + "</td>" +
                "<td>" + esc(p.nota || "—") + "</td>" +
                '<td class="der mono">' + cop(p.monto) + "</td>" +
                "<td>" + (esFinal ? "" : '<button class="x" data-borrar-pago="' + p.id + '"><i class="ti ti-trash"></i></button>') + "</td></tr>";
            }).join("") + "</tbody></table></div>"
            : vacio("Todavía no hay abonos.", "ti-receipt")) +
        "</section>" +

        ((d.devoluciones || []).length
          ? '<section class="box">' +
              '<div class="box-head"><h3><i class="ti ti-arrow-back-up"></i> Devoluciones</h3></div>' +
              '<div class="tabla-wrap"><table class="tabla"><thead><tr><th>Fecha</th><th>Método</th><th>Nota</th><th class="der">Monto</th></tr></thead><tbody>' +
              d.devoluciones.map(function (x) {
                return "<tr><td>" + fdatetime(x.fecha) + "</td><td>" + badgeMetodo(x.metodo) + "</td>" +
                  "<td>" + esc(x.nota || "—") + "</td>" +
                  '<td class="der mono rojo">−' + cop(x.monto) + "</td></tr>";
              }).join("") + "</tbody></table></div>" +
            "</section>"
          : "") +

        '<section class="box">' +
          "<h3><i class=\"ti ti-history\"></i> Historial</h3>" +
          '<div class="timeline">' +
            (d.historial.length ? d.historial.map(function (h) {
              return '<div class="tl-item" style="--pc:' + estadoInfo(h.estado).c + '"><span class="tl-dot"></span>' +
                "<div><b>" + esc(estadoInfo(h.estado).n) + "</b><small>" + fdatetime(h.creado_en) + "</small></div></div>";
            }).join("") : '<p class="mini-vacio">Sin movimientos.</p>') +
          "</div>" +
        "</section>" +

        '<section class="box">' +
          "<h3><i class=\"ti ti-pencil\"></i> Cambios de la orden</h3>" +
          htmlAuditoriaOrden(d.auditoria) +
        "</section>" +
      "</div>" +

      '<aside class="col-side">' +
        '<section class="box resumen">' +
          '<div class="res-linea grande"><span>Total</span><b>' + cop(o.total) + "</b></div>" +
          '<div class="res-linea mini"><span>Repuesto</span><b>' + cop(o.costo_repuestos) + "</b></div>" +
          '<div class="res-linea mini"><span>Gastos</span><b>' + cop(Number(o.costo_servicios) + Number(o.gastos)) + "</b></div>" +
          (Number(o.pago_tecnico || 0) > 0.5 ? '<div class="res-linea mini"><span>· Pago técnico</span><b>' + cop(o.pago_tecnico) + "</b></div>" : "") +
          '<div class="res-linea mini"><span>Envíos</span><b>' + cop(o.envio) + "</b></div>" +
          '<div class="res-linea mini"><span>Descuento</span><b>' + cop(o.descuento) + "</b></div>" +
          '<div class="res-linea mini"><span>Mano de obra</span><b class="verde">' + cop(manoObra) + "</b></div>" +
          '<div class="sep"></div>' +
          '<div class="res-linea"><span>Ganancia</span><b class="' + (margen < 0 ? "rojo" : "verde") + '">' + cop(margen) + "</b></div>" +
          '<div class="sep"></div>' +
          '<div class="res-linea"><span>Abonos netos</span><b class="verde">' + cop(o.pagado) + "</b></div>" +
          (devuelto > 0.5 ? '<div class="res-linea"><span>Devuelto</span><b class="rojo">' + cop(devuelto) + "</b></div>" : "") +
          '<div class="res-linea"><span>Debe</span><b class="' + (Number(o.saldo) > 0.5 ? "rojo" : "verde") + '">' + cop(o.saldo) + "</b></div>" +
        "</section>" +

        '<section class="box">' +
          "<h3><i class=\"ti ti-user\"></i> Cliente</h3>" +
          '<a class="cliente-link" ' + (o.cliente_id ? 'data-hash="#/cliente/' + o.cliente_id + '"' : "") + ">" +
            "<b>" + esc(c.nombre || "—") + "</b><small>" + esc(c.telefono || "") + "</small></a>" +
        "</section>" +

        '<section class="box">' +
          "<h3><i class=\"ti ti-device-mobile\"></i> Equipo</h3>" +
          '<div class="datos">' +
            (o.tipo_equipo ? filaDato("Tipo de equipo", tipoEquipoLabel(o.tipo_equipo)) : "") +
            filaDato("Equipo", o.equipo) +
            (o.marca ? filaDato("Marca", o.marca) : "") +
            (o.modelo ? filaDato("Modelo", o.modelo) : "") +
            (o.imei ? filaDato("IMEI", o.imei, "mono") : "") +
            filaDato("Técnico", o.tecnico || "Sin asignar") +
            (o.fecha_prometida ? filaDato("Prometida", fdate(o.fecha_prometida)) : "") +
            (o.fecha_entregado ? filaDato("Entregado", fdatetime(o.fecha_entregado)) : "") +
            (o.garantia_hasta ? filaDato("Garantía hasta", fdate(o.garantia_hasta)) : "") +
          "</div>" +
          bloqueClaveOrden(o) +
          (o.falla ? '<div class="bloque-texto"><span class="lb">Falla reportada</span><p>' + esc(o.falla) + "</p></div>" : "") +
          (o.diagnostico ? '<div class="bloque-texto"><span class="lb">Diagnóstico</span><p>' + esc(o.diagnostico) + "</p></div>" : "") +
          (o.notas ? '<div class="bloque-texto"><span class="lb">Notas</span><p>' + esc(o.notas) + "</p></div>" : "") +
        "</section>" +
      "</aside>" +
    "</div>";

  montarDatalist(catalogo);
  conectarDetalle(o, d);
}

function filaDato(label, valor, clase) {
  return '<div class="dato"><span>' + esc(label) + '</span><b class="' + (clase || "") + '">' + esc(valor) + "</b></div>";
}

function etiquetaCampoAuditoria(campo) {
  if (campo === "tecnico") return "Técnico";
  if (campo === "tipo_equipo") return "Tipo de equipo";
  if (campo === "marca") return "Marca";
  if (campo === "modelo") return "Modelo";
  return campo || "Cambio";
}

function valorCampoAuditoria(campo, valor) {
  if (valor == null || String(valor).trim() === "") return "Sin asignar";
  if (campo === "tipo_equipo") return tipoEquipoLabel(valor);
  return String(valor);
}

function htmlAuditoriaOrden(registros) {
  if (!registros || !registros.length) return '<p class="mini-vacio">Sin cambios registrados.</p>';
  return '<div class="timeline">' + registros.map(function (a) {
    return '<div class="tl-item" style="--pc:#6b7280"><span class="tl-dot"></span>' +
      "<div><b>" + esc(etiquetaCampoAuditoria(a.campo)) + "</b>" +
      "<small>" + fdatetime(a.creado_en) + " · " +
        esc(valorCampoAuditoria(a.campo, a.valor_anterior)) + " → " +
        esc(valorCampoAuditoria(a.campo, a.valor_nuevo)) +
      "</small></div></div>";
  }).join("") + "</div>";
}

function mensajeWhatsApp(o) {
  var c = o.clientes || {};
  var e = estadoInfo(o.estado);
  var txt = "Hola " + (c.nombre || "") + ", te escribimos de SIR·TECH.\n\n" +
    "Orden #" + String(o.numero).padStart(4, "0") + "\n" +
    "Equipo: " + o.equipo + "\n" +
    "Estado: " + e.n + "\n";
  if (o.estado === "listo") {
    txt += "Total: " + cop(o.total) + "\n";
    if (Number(o.saldo) > 0.5) txt += "Saldo pendiente: " + cop(o.saldo) + "\n";
    txt += "\nTu equipo está listo para retirar. ¡Te esperamos!";
  }
  return txt;
}

function conectarDetalle(o, d) {
  var esFinal = ESTADOS_FINALES.indexOf(o.estado) > -1;
  var cerrada = !!(d.cierre);

  $$(".btn-estado").forEach(function (b) {
    b.addEventListener("click", async function () {
      var destino = b.dataset.estado;

      if (destino === "cancelado" || destino === "no_reparable") {
        if (d.cierre) { toast("Esta orden ya está cerrada."); return; }
        if (o.estado === "entregado") { toast("La orden ya fue entregada."); return; }
        modalCerrarOrden(o, destino, d);
        return;
      }

      if (destino === o.estado) return;
      if (d.cierre) { toast("La orden está cerrada; no se puede reabrir."); return; }
      if (o.estado === "cancelado" || o.estado === "no_reparable") {
        toast("Primero registra el cierre de la orden.");
        return;
      }

      try {
        await cambiarEstado(o.id, destino);
        toast("Estado actualizado");
        recargar();
      } catch (e) { toast(errorDe(e), "error"); }
    });
  });

  var btnEntregar = $("#btn-entregar");
  if (btnEntregar) btnEntregar.addEventListener("click", async function () {
    if (!confirm("¿Entregar la orden #" + String(o.numero).padStart(4, "0") + "?\nEsto inicia la garantía.")) return;
    try {
      await cambiarEstado(o.id, "entregado");
      toast("Orden entregada");
      recargar();
    } catch (e) { toast(errorDe(e), "error"); }
  });

  var btnPagoRapido = $("#btn-pago-rapido");
  if (btnPagoRapido) btnPagoRapido.addEventListener("click", function () { modalPago(o, Number(o.saldo)); });

  var btnAddItem = $("#btn-add-item");
  if (btnAddItem) btnAddItem.addEventListener("click", function () { modalItem(o); });

  var btnAddPago = $("#btn-add-pago");
  if (btnAddPago) btnAddPago.addEventListener("click", function () { modalPago(o); });

  var btnAddGasto = $("#btn-add-gasto-orden");
  if (btnAddGasto) btnAddGasto.addEventListener("click", function () { modalGastoOrden(o, null); });

  $$("[data-editar-gasto]").forEach(function (b) {
    b.addEventListener("click", function () {
      var gasto = (d.gastos || []).find(function (g) { return String(g.id) === String(b.dataset.editarGasto); });
      if (gasto) modalGastoOrden(o, gasto);
    });
  });

  $$("[data-borrar-gasto]").forEach(function (b) {
    b.addEventListener("click", async function () {
      if (!confirm("¿Eliminar este gasto?")) return;
      try {
        await eliminarGastoOrden(b.dataset.borrarGasto);
        toast("Gasto eliminado");
        recargar();
      } catch (e) { toast(errorDe(e), "error"); }
    });
  });

  var btnEditar = $("#btn-editar");
  if (btnEditar) btnEditar.addEventListener("click", function () { modalEditar(o, cerrada); });

  var btnVerClave = $("#btn-ver-clave");
  if (btnVerClave) {
    var claveVisible = false;
    btnVerClave.addEventListener("click", function () {
      claveVisible = !claveVisible;
      var el = $("#clave-ver");
      if (el) el.textContent = claveVisible ? o.clave_valor : "••••••";
      btnVerClave.innerHTML = claveVisible
        ? '<i class="ti ti-eye-off"></i> Ocultar'
        : '<i class="ti ti-eye"></i> Ver';
    });
  }

  var btnBorrarOrden = $("#btn-borrar-orden");
  if (btnBorrarOrden) btnBorrarOrden.addEventListener("click", async function () {
    var num = String(o.numero).padStart(4, "0");
    if (!confirm("¿Eliminar definitivamente la orden #" + num + "?\nSe borrarán sus servicios, abonos e historial.")) return;
    if (!confirm("Esta acción no se puede deshacer. ¿Continuar?")) return;
    try {
      await eliminarOrden(o.id);
      toast("Orden eliminada");
      navegar("#/ordenes");
    } catch (err) { toast(errorDe(err), "error"); }
  });

  $$("[data-editar-item]").forEach(function (b) {
    b.addEventListener("click", function () {
      var item = (d.items || []).find(function (i) { return String(i.id) === String(b.dataset.editarItem); });
      if (item) modalEditarItem(o, item);
    });
  });

  $$("[data-borrar-item]").forEach(function (b) {
    b.addEventListener("click", async function () {
      var item = (d.items || []).find(function (i) { return String(i.id) === String(b.dataset.borrarItem); });
      if (!item) return;
      var nuevoTotal = Number(o.total) - (Number(item.precio_unitario) * Number(item.cantidad));
      if (nuevoTotal + 0.5 < Number(o.pagado || 0)) {
        toast("No se puede eliminar: la orden quedaría por debajo de lo ya abonado.", "error");
        return;
      }
      if (!confirm("¿Eliminar este ítem?")) return;
      try {
        await eliminarItem(b.dataset.borrarItem);
        toast("Ítem eliminado");
        recargar();
      } catch (e) { toast(errorDe(e), "error"); }
    });
  });

  $$("[data-borrar-pago]").forEach(function (b) {
    b.addEventListener("click", async function () {
      if (!confirm("¿Eliminar este abono?")) return;
      try {
        await eliminarPago(b.dataset.borrarPago);
        toast("Abono eliminado");
        recargar();
      } catch (e) { toast(errorDe(e), "error"); }
    });
  });

  $$("[data-devolver-pieza]").forEach(function (b) {
    b.addEventListener("click", async function () {
      if (!confirm("¿Devolver esta pieza al inventario?\nSe quitará el costo del repuesto de esta reparación.")) return;
      try {
        await devolverPiezaOrdenItem(b.dataset.devolverPieza);
        toast("Pieza devuelta al inventario");
        recargar();
      } catch (e) { toast(errorDe(e), "error"); }
    });
  });
}

/* ======================= MODALES ======================= */
function modalCerrarOrden(o, estado, d) {
  var pagado = Number(o.pagado || 0);
  var devuelto = (d.devoluciones || []).reduce(function (s, x) { return s + Number(x.monto || 0); }, 0);
  var bruto = pagado + devuelto;
  var tieneAbonos = pagado > 0.5;
  var estadoTxt = estadoInfo(estado).n;

  abrirModal(
    "<h3>Cerrar orden #" + String(o.numero).padStart(4, "0") + "</h3>" +
    '<p class="modal-sub">Estado final: ' + esc(estadoTxt) + "</p>" +
    '<form id="form-cierre" class="form-modal">' +
      '<div class="datos">' +
        filaDato("Total de la reparación", cop(o.total)) +
        filaDato("Abonos recibidos", cop(bruto)) +
        (devuelto > 0.5 ? filaDato("Ya devuelto", cop(devuelto)) : "") +
        filaDato("Saldo actual", cop(o.saldo)) +
      "</div>" +
      '<label class="lb">Diagnóstico a cobrar</label>' +
      '<input id="ci-diagnostico" type="number" inputmode="numeric" min="0" step="any" value="0" placeholder="0">' +
      '<p class="mini">Deja 0 si no cobras diagnóstico. Si cobras, queda registrado como cobrado.</p>' +
      '<label class="lb">Método del diagnóstico / devolución</label>' +
      '<select id="ci-metodo">' +
        METODOS_PAGO.filter(function (m) { return m.k !== "mixto"; })
          .map(function (m) { return '<option value="' + m.k + '">' + m.n + "</option>"; }).join("") +
      "</select>" +
      '<label class="lb">Fecha</label>' +
      '<input id="ci-fecha" type="date" value="' + hoyInput() + '" required>' +
      '<label class="lb">Nota (opcional)</label>' +
      '<input id="ci-nota" placeholder="Ej. diagnóstico cobrado, equipo no reparable">' +
      (tieneAbonos
        ? '<label style="display:flex;align-items:center;gap:8px;margin-top:10px">' +
            '<input type="checkbox" id="ci-devolver" checked style="width:auto;height:auto"> Devolver los abonos al cliente' +
          "</label>" +
          '<p class="mini" id="ci-explica"></p>'
        : '<p class="mini">No hay abonos pendientes de devolver. Solo se cobrará el diagnóstico si es mayor a 0.</p>') +
      '<p class="mini">La orden quedará cerrada y no se podrá reabrir desde la app.</p>' +
      '<div class="modal-acciones">' +
        '<button type="button" class="btn-ghost" data-cerrar>Cancelar</button>' +
        '<button class="btn" id="ci-confirmar"><i class="ti ti-lock"></i> Cerrar orden</button>' +
      "</div>" +
    "</form>", "ancho"
  );

  function actualizarResumen() {
    var diag = Math.max(0, num($("#ci-diagnostico").value));
    var devolver = $("#ci-devolver") ? $("#ci-devolver").checked : true;
    var txt;

    if (!tieneAbonos) {
      txt = diag > 0
        ? "Se registrará un cobro de " + cop(diag) + " por diagnóstico."
        : "La orden quedará en $0.";
    } else if (devolver) {
      txt = "Se devolverán " + cop(pagado) + " al cliente" +
        (diag > 0 ? " y se cobrará " + cop(diag) + " de diagnóstico." : ".");
    } else if (diag > pagado + 0.5) {
      txt = "El abono de " + cop(pagado) + " se aplica al diagnóstico y se cobrará " + cop(diag - pagado) + " adicional.";
    } else if (pagado > diag + 0.5) {
      txt = "El abono de " + cop(pagado) + " se aplica al diagnóstico y se devolverán " + cop(pagado - diag) + ".";
    } else {
      txt = "El abono de " + cop(pagado) + " queda como pago del diagnóstico.";
    }

    var el = $("#ci-explica");
    if (el) el.textContent = txt;
  }

  var diagInput = $("#ci-diagnostico");
  if (diagInput) diagInput.addEventListener("input", actualizarResumen);
  var chk = $("#ci-devolver");
  if (chk) chk.addEventListener("change", actualizarResumen);
  actualizarResumen();

  $("#form-cierre").addEventListener("submit", async function (e) {
    e.preventDefault();
    var btn = $("#ci-confirmar");
    btn.disabled = true;
    try {
      var diag = num($("#ci-diagnostico").value);
      if (diag < 0) throw new Error("El diagnóstico no puede ser negativo.");
      var devolver = $("#ci-devolver") ? $("#ci-devolver").checked : true;
      await cerrarOrdenSinReparacion(o.id, {
        estado: estado,
        diagnostico: diag,
        devolver: devolver,
        metodo: $("#ci-metodo").value,
        fecha: $("#ci-fecha").value,
        nota: $("#ci-nota").value
      });
      cerrarModal();
      toast("Orden cerrada");
      recargar();
    } catch (err) {
      var msg = errorDe(err);
      if (/cerrar_orden_sin_reparacion|schema cache|function .* does not exist/i.test(msg)) {
        msg = "Falta ejecutar sql/28_cierre_ordenes.sql en Supabase.";
      }
      toast(msg, "error");
      btn.disabled = false;
    }
  });

  setTimeout(function () { if (diagInput) diagInput.focus(); }, 50);
}

function modalItem(o) {
  abrirFormItem(o, null);
}

function modalEditarItem(o, item) {
  abrirFormItem(o, item);
}

function abrirFormItem(o, item, prefill) {
  var editando = !!item;
  var repuestoItem = {
    origen_repuesto: item && item.origen_repuesto ? item.origen_repuesto : "ninguno",
    donante_componente_id: item && item.donante_componente_id ? Number(item.donante_componente_id) : null,
    costo_repuestos: item ? Number(item.costo_repuestos || 0) : 0,
    proveedor_repuesto: item ? (item.proveedor_repuesto || "") : "",
    componente: componenteDesdeItem(item)
  };
  abrirModal(
    "<h3>" + (editando ? "Editar servicio" : "Agregar servicio") + "</h3>" +
    '<form id="form-item" class="form-modal">' +
      '<label class="lb">Servicio</label>' +
      '<div class="fila-inline">' +
        '<input id="it-serv" list="lista-servicios" placeholder="Buscar servicio…" value="' + esc(prefill || (editando ? item.descripcion : "")) + '">' +
        '<button type="button" class="btn-ghost" id="it-nuevo-serv" title="Crear servicio nuevo"><i class="ti ti-plus"></i></button>' +
      "</div>" +
      '<div class="grid-2-in">' +
        '<div><label class="lb">Cantidad</label><input id="it-cant" type="number" min="0.5" step="0.5" value="' + (editando ? item.cantidad : 1) + '"></div>' +
        '<div><label class="lb">Cobrado</label><input id="it-precio" type="number" inputmode="numeric" value="' + (editando ? item.precio_unitario : 0) + '"></div>' +
        '<div><label class="lb">Repuesto</label><button type="button" class="it-repuesto-btn" id="it-repuesto-btn" data-origen="ninguno" data-componente-id="" data-costo="0" data-proveedor="">Sin repuesto</button></div>' +
      "</div>" +
      '<div class="modal-acciones"><button type="button" class="btn-ghost" data-cerrar>Cancelar</button>' +
        '<button class="btn"><i class="ti ti-' + (editando ? "device-floppy" : "plus") + '"></i> ' + (editando ? "Guardar" : "Agregar") + "</button></div>" +
    "</form>"
  );

  var btnRepuesto = $("#it-repuesto-btn");
  actualizarBotonRepuesto(btnRepuesto, repuestoItem);
  btnRepuesto.addEventListener("click", function () {
    configurarRepuestoItem({
      origen_repuesto: repuestoItem.origen_repuesto,
      componente: repuestoItem.componente,
      costo_repuestos: repuestoItem.costo_repuestos,
      proveedor_repuesto: repuestoItem.proveedor_repuesto,
      precio_linea: num($("#it-precio").value),
      cantidad: numCantidad($("#it-cant"))
    }, function (res) {
      repuestoItem = res;
      actualizarBotonRepuesto(btnRepuesto, res);
    });
  });

  $("#form-item").addEventListener("submit", async function (e) {
    e.preventDefault();
    try {
      var nombre = $("#it-serv").value;
      var s = servicioPorNombre(nombre, await serviciosCatalogo());
      if (!s && !(editando && normalizarTexto(nombre) === normalizarTexto(item.descripcion))) {
        throw new Error("Selecciona un servicio del listado.");
      }
      if (numCantidad($("#it-cant")) <= 0) throw new Error("La cantidad debe ser mayor a 0.");
      if (num($("#it-precio").value) < 0 || repuestoItem.costo_repuestos < 0) {
        throw new Error("Los valores no pueden ser negativos.");
      }
      var totalActualItems = Number(o.total) + Number(o.descuento || 0);
      var totalViejo = editando ? Number(item.precio_unitario) * Number(item.cantidad) : 0;
      var totalNuevo = num($("#it-precio").value) * numCantidad($("#it-cant"));
      if (totalActualItems - totalViejo + totalNuevo - Number(o.descuento || 0) + 0.5 < Number(o.pagado || 0)) {
        throw new Error("El cambio deja la orden por debajo de lo ya abonado.");
      }
      var datos = {
        servicio_id: s ? s.id : (editando ? item.servicio_id : null),
        descripcion: s ? s.nombre : item.descripcion,
        cantidad: $("#it-cant").value,
        precio_unitario: $("#it-precio").value,
        costo_unitario: 0,
        envio: 0,
        costo_repuestos: repuestoItem.costo_repuestos,
        origen_repuesto: repuestoItem.origen_repuesto,
        donante_componente_id: repuestoItem.donante_componente_id,
        proveedor_repuesto: repuestoItem.proveedor_repuesto
      };
      if (editando) {
        await actualizarItem(item.id, datos);
        toast("Servicio actualizado");
      } else {
        await agregarItem(o.id, datos);
        toast("Servicio agregado");
      }
      cerrarModal();
      recargar();
    } catch (err) { toast(errorDe(err), "error"); }
  });

  $("#it-nuevo-serv").addEventListener("click", function () {
    modalNuevoServicio(function (servicio) {
      abrirFormItem(o, item, servicio.nombre);
    });
  });

  setTimeout(function () { $("#it-serv").focus(); }, 50);
}

function modalPago(o, sugerido) {
  abrirModal(
    "<h3>Registrar abono</h3>" +
    "<p class=\"modal-sub\">Orden #" + String(o.numero).padStart(4, "0") + " · Saldo " + cop(o.saldo) + "</p>" +
    '<form id="form-pago" class="form-modal">' +
      '<label class="lb">Fecha</label>' +
      '<input id="pg-fecha" type="date" value="' + hoyInput() + '" required>' +
      '<label class="lb">Método</label>' +
      '<select id="pg-metodo">' + METODOS_PAGO.map(function (m) { return '<option value="' + m.k + '">' + m.n + "</option>"; }).join("") + "</select>" +
      '<div id="pg-simple">' +
        '<label class="lb">Monto</label>' +
        '<input id="pg-monto" type="number" inputmode="numeric" value="' + (sugerido || "") + '" placeholder="0">' +
      "</div>" +
      '<div id="pg-mixto" class="mixto-pago oculto">' +
        '<div class="grid-3-in">' +
          '<div><label class="lb">Efectivo</label><input id="pg-mix-efectivo" type="number" inputmode="numeric" placeholder="0"></div>' +
          '<div><label class="lb">Transferencia</label><input id="pg-mix-transferencia" type="number" inputmode="numeric" placeholder="0"></div>' +
          '<div><label class="lb">Tarjeta</label><input id="pg-mix-tarjeta" type="number" inputmode="numeric" placeholder="0"></div>' +
        "</div>" +
      "</div>" +
      '<label class="lb">Nota (opcional)</label>' +
      '<input id="pg-nota" placeholder="Ej. abono en efectivo">' +
      '<div class="modal-acciones"><button type="button" class="btn-ghost" data-cerrar>Cancelar</button>' +
        '<button class="btn"><i class="ti ti-check"></i> Registrar</button></div>' +
    "</form>"
  );

  $("#pg-metodo").addEventListener("change", function () {
    var mixto = this.value === "mixto";
    $("#pg-simple").classList.toggle("oculto", mixto);
    $("#pg-mixto").classList.toggle("oculto", !mixto);
    if (mixto && !$("#pg-mix-efectivo").value && num($("#pg-monto").value) > 0) {
      $("#pg-mix-efectivo").value = $("#pg-monto").value;
    }
  });

  $("#form-pago").addEventListener("submit", async function (e) {
    e.preventDefault();
    try {
      var metodo = $("#pg-metodo").value;
      var nota = $("#pg-nota").value;
      var fecha = $("#pg-fecha").value;
      var pagos = [];

      if (metodo === "mixto") {
        ["efectivo", "transferencia", "tarjeta"].forEach(function (m) {
          var v = num($("#pg-mix-" + m).value);
          if (v > 0) pagos.push({ monto: v, metodo: m, nota: nota || "Abono mixto", fecha: fecha });
        });
      } else {
        var v = num($("#pg-monto").value);
        if (v > 0) pagos.push({ monto: v, metodo: metodo, nota: nota, fecha: fecha });
      }

      if (!pagos.length) throw new Error("Escribe un monto mayor a 0.");
      var totalPagos = pagos.reduce(function (s, p) { return s + p.monto; }, 0);
      if (totalPagos > Number(o.saldo) + 0.5) {
        throw new Error("El abono supera el saldo pendiente (" + cop(o.saldo) + ").");
      }
      await agregarPago(o.id, pagos);
      cerrarModal();
      toast("Abono registrado");
      recargar();
    } catch (err) { toast(errorDe(err), "error"); }
  });
  setTimeout(function () { $("#pg-monto").focus(); }, 50);
}

function modalGastoOrden(o, gasto) {
  var editando = !!gasto;
  var tipo = editando ? (gasto.tipo || "otro") : "otro";
  abrirModal(
    "<h3>" + (editando ? "Editar gasto" : "Agregar gasto") + "</h3>" +
    '<form id="form-gasto-orden" class="form-modal">' +
      '<label class="lb">Tipo</label>' +
      '<select id="go-tipo">' +
        '<option value="otro"' + (tipo === "otro" ? " selected" : "") + '>Otro gasto</option>' +
        '<option value="envio"' + (tipo === "envio" ? " selected" : "") + '>Envío</option>' +
      "</select>" +
      '<label class="lb">Descripción</label>' +
      '<input id="go-desc" placeholder="Ej. Envío a otra ciudad, pago a técnico, otro gasto" value="' + esc(editando ? (gasto.descripcion || "") : "") + '" required>' +
      '<label class="lb">Monto</label>' +
      '<input id="go-monto" type="number" inputmode="numeric" min="0" value="' + (editando ? Number(gasto.monto || 0) : 0) + '" required>' +
      '<div class="modal-acciones"><button type="button" class="btn-ghost" data-cerrar>Cancelar</button>' +
        '<button type="submit" class="btn"><i class="ti ti-device-floppy"></i> Guardar</button></div>' +
    "</form>"
  );
  setTimeout(function () { $("#go-desc").focus(); }, 50);
  $("#form-gasto-orden").addEventListener("submit", async function (e) {
    e.preventDefault();
    try {
      var datos = {
        tipo: $("#go-tipo").value === "envio" ? "envio" : "otro",
        descripcion: $("#go-desc").value.trim(),
        monto: num($("#go-monto").value)
      };
      if (!datos.descripcion) throw new Error("Escribe la descripción del gasto.");
      if (datos.monto < 0) throw new Error("El monto no puede ser negativo.");
      if (editando) await actualizarGastoOrden(gasto.id, datos);
      else await agregarGastoOrden(o.id, datos);
      cerrarModal();
      toast(editando ? "Gasto actualizado" : "Gasto agregado");
      recargar();
    } catch (err) { toast(errorDe(err), "error"); }
  });
}

function modalEditar(o, cerrada) {
  var tipoActual = o.tipo_equipo || "";
  var placeholderTipo = tipoActual ? "Selecciona el tipo de equipo" : "Sin tipo (orden anterior)";
  abrirModal(
    "<h3>Editar orden #" + String(o.numero).padStart(4, "0") + "</h3>" +
    '<form id="form-editar" class="form-modal">' +
      '<div class="grid-2-in">' +
        '<div><label class="lb">Tipo de equipo</label><select id="ed-tipo-equipo">' + opcionesTipoEquipo(tipoActual, placeholderTipo) + '</select></div>' +
        '<div><label class="lb">Marca</label><select id="ed-marca">' + opcionesMarca(tipoActual, o.marca || "") + '</select></div>' +
        '<div id="ed-marca-otra-wrap" class="oculto"><label class="lb">Aclaración de marca (opcional)</label><input id="ed-marca-otra" placeholder="Ej. marca poco conocida"></div>' +
        '<div><label class="lb">Modelo</label><input id="ed-modelo" value="' + esc(o.modelo || "") + '" placeholder="Escribe el modelo"></div>' +
        '<div><label class="lb">IMEI / serial</label><input id="ed-imei" value="' + esc(o.imei || "") + '"></div>' +
        (!cerrada ? '<div><label class="lb">Descuento</label><input id="ed-descuento" type="number" value="' + Number(o.descuento) + '"></div>' : "") +
        '<div><label class="lb">Técnico</label><select id="ed-tecnico">' + opcionesTecnico(o.tecnico || "", { placeholder: o.tecnico ? "Selecciona un técnico" : "Sin asignar" }) + '</select></div>' +
        '<div><label class="lb">Garantía (días)</label><input id="ed-garantia" type="number" value="' + Number(o.garantia_dias) + '"></div>' +
        '<div><label class="lb">Fecha prometida</label><input id="ed-prometida" type="date" value="' + inputDate(o.fecha_prometida) + '"></div>' +
        '<div><label class="lb">Prioridad</label><select id="ed-prioridad"><option value="normal"' + (o.prioridad === "normal" ? " selected" : "") + ">Normal</option><option value=\"urgente\"" + (o.prioridad === "urgente" ? " selected" : "") + ">Urgente</option></select></div>" +
      "</div>" +
      (!tipoActual ? '<p class="mini">Esta orden es anterior al tipo de equipo. Puedes conservar su marca y modelo actuales, o elegir un tipo para actualizarlos.</p>' : "") +
      (cerrada ? '<p class="mini">El total final se fijó al cerrar la orden. No se puede cambiar el descuento.</p>' : "") +
      '<div id="ed-pago-tecnico-wrap" class="' + (tecnicoPaga(o.tecnico) ? "" : "oculto") + '"><label class="lb">Pago al técnico</label><input id="ed-pago-tecnico" type="number" inputmode="numeric" min="0" value="' + Number(o.pago_tecnico || 0) + '"></div>' +
      claveEquipoHtml("ed", o.clave_tipo, o.clave_valor) +
      '<label class="lb">Falla reportada</label><textarea id="ed-falla" rows="2">' + esc(o.falla || "") + "</textarea>" +
      '<label class="lb">Diagnóstico</label><textarea id="ed-diagnostico" rows="2">' + esc(o.diagnostico || "") + "</textarea>" +
      '<label class="lb">Notas</label><textarea id="ed-notas" rows="2">' + esc(o.notas || "") + "</textarea>" +
      '<div class="modal-acciones"><button type="button" class="btn-ghost" data-cerrar>Cancelar</button>' +
        '<button class="btn"><i class="ti ti-device-floppy"></i> Guardar</button></div>' +
    "</form>", "ancho"
  );
  conectarClaveEquipo("ed");
  conectarEquipoCascada("ed", { marca: o.marca || "", modelo: o.modelo || "" });
  conectarLimpiezaErrores($("#form-editar"));
  $("#ed-tecnico").addEventListener("change", function () {
    actualizarPagoTecnico("#ed-tecnico", "#ed-pago-tecnico-wrap", "#ed-pago-tecnico");
  });
  $("#form-editar").addEventListener("submit", async function (e) {
    e.preventDefault();
    try {
      if (!cerrada) {
        var nuevoDescuento = num($("#ed-descuento").value);
        if (nuevoDescuento < 0) throw new Error("El descuento no puede ser negativo.");
        var totalSinDescuento = Number(o.total) + Number(o.descuento || 0);
        if (totalSinDescuento - nuevoDescuento + 0.5 < Number(o.pagado || 0)) {
          throw new Error("El descuento deja la orden por debajo de lo ya abonado.");
        }
      }
      var clave = leerClaveEquipo("ed");
      if (clave.tipo && !clave.valor) {
        throw new Error("Marca el patrón o escribe la contraseña del equipo.");
      }
      var tecnico = $("#ed-tecnico").value;
      if (!tecnico && o.tecnico) campoObligatorio($("#ed-tecnico"), "Selecciona el técnico asignado.");
      var equipoOrden = leerEquipoOrden("ed", !!o.tipo_equipo);
      var pagoTecnico = tecnicoPaga(tecnico) ? num($("#ed-pago-tecnico").value) : 0;
      if (pagoTecnico < 0) throw new Error("El pago al técnico no puede ser negativo.");
      var cambioEquipo = (equipoOrden.tipo || "") !== (o.tipo_equipo || "") ||
        (equipoOrden.marca || "") !== (o.marca || "") ||
        (equipoOrden.modelo || "") !== (o.modelo || "");
      var sinEstructura = !equipoOrden.tipo && !equipoOrden.marca && !equipoOrden.modelo;
      var equipoGuardar = (o.equipo && (sinEstructura || (!o.tipo_equipo && !cambioEquipo)))
        ? o.equipo
        : equipoOrden.equipo;
      var campos = {
        equipo: equipoGuardar,
        marca: equipoOrden.marca || (o.marca === "" ? "" : null),
        modelo: equipoOrden.modelo || (o.modelo === "" ? "" : null),
        imei: $("#ed-imei").value,
        tecnico: tecnico || null,
        pago_tecnico: pagoTecnico,
        garantia_dias: $("#ed-garantia").value,
        fecha_prometida: $("#ed-prometida").value || null,
        prioridad: $("#ed-prioridad").value,
        falla: $("#ed-falla").value,
        diagnostico: $("#ed-diagnostico").value,
        notas: $("#ed-notas").value
      };
      if ((equipoOrden.tipo || "") !== (o.tipo_equipo || "")) {
        campos.tipo_equipo = equipoOrden.tipo || null;
      }
      if (!cerrada) campos.descuento = $("#ed-descuento").value;
      if (clave.tipo || o.clave_tipo || o.clave_valor) {
        campos.clave_tipo = clave.tipo;
        campos.clave_valor = clave.valor;
      }
      var res = await actualizarOrden(o.id, campos);
      cerrarModal();
      if (res && res.clave_guardada === false) {
        toast("Orden actualizada, pero la clave no se guardó: ejecuta sql/26_claves_ordenes.sql.", "error");
      } else {
        toast("Orden actualizada");
      }
      recargar();
    } catch (err) { toast(errorDe(err), "error"); }
  });
}

/* ======================= BUSCADOR DE CLIENTE ======================= */
function montarBuscadorCliente(input, oculto, telefono) {
  var cont = $("#o-sugerencias");
  var buscar = debounce(async function () {
    var t = input.value.trim();
    if (t.length < 2) { cont.classList.remove("on"); cont.innerHTML = ""; return; }
    try {
      var res = await buscarClientes(t, 8);
      cont.innerHTML = res.length
        ? res.map(function (c) {
            return '<button type="button" data-id="' + c.id + '" data-nombre="' + esc(c.nombre) + '" data-tel="' + esc(c.telefono || "") + '">' +
              esc(c.nombre) + "<small>" + esc(c.telefono || "sin teléfono") + "</small></button>";
          }).join("")
        : '<p class="sug-vacio">Cliente nuevo</p>';
      cont.classList.add("on");
    } catch (e) { /* silencio */ }
  }, 250);

  input.addEventListener("input", function () {
    oculto.value = "";
    buscar();
  });

  cont.addEventListener("click", function (e) {
    var b = e.target.closest("button[data-id]");
    if (!b) return;
    input.value = b.dataset.nombre;
    oculto.value = b.dataset.id;
    if (telefono && b.dataset.tel) telefono.value = b.dataset.tel;
    cont.classList.remove("on");
    cont.innerHTML = "";
  });
}

/* Un solo listener global; antes se agregaba uno por cada visita a Nueva orden. */
document.addEventListener("click", function (e) {
  var cont = $("#o-sugerencias");
  if (cont && !cont.contains(e.target) && e.target !== $("#o-nombre")) cont.classList.remove("on");
});
