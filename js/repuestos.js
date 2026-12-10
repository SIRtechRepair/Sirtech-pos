/* ============================================================
   SIR·TECH POS · Equipos para repuestos y despiece
   ============================================================ */

let repuestosModo = "equipos";
let repuestosDetalleId = null;
let repuestosBusqueda = "";
let repuestosFiltro = "todos";
let repuestosVentasBusqueda = "";
let _repuestosCache = null;

const MARCAS_REPUESTOS = [
  "Apple", "Samsung", "Xiaomi", "Motorola", "Huawei", "Oppo", "Vivo",
  "Tecno", "Honor", "Infinix", "Realme", "Nokia", "ZTE", "Lenovo",
  "HP", "Asus", "Dell", "Acer", "Compaq", "Alienware", "Otro"
];

const ESTADOS_PIEZA_REPUESTO = {
  disponible: { n: "Disponible", c: "#15803d" },
  danado: { n: "Dañado", c: "#b91c1c" },
  no_incluido: { n: "No incluido", c: "#6b7280" },
  vendido: { n: "Vendido", c: "#2563eb" },
  usado_reparacion: { n: "Usado en reparación", c: "#b45309" }
};

function estadoPiezaRepuesto(k) {
  return ESTADOS_PIEZA_REPUESTO[k] || { n: k, c: "#6b7280" };
}

function badgePiezaRepuesto(k) {
  var e = estadoPiezaRepuesto(k);
  return '<span class="pill" style="--pc:' + e.c + '">' + esc(e.n) + "</span>";
}

function badgeDonanteRepuesto(d) {
  if (d.estado === "descartado") {
    return '<span class="pill" style="--pc:#6b7280">Descartado</span>';
  }
  if (d.recuperado_costo) {
    return '<span class="pill" style="--pc:#15803d">Recuperado</span>';
  }
  if (d.estado_calc === "agotado") {
    return '<span class="pill" style="--pc:#6b7280">Agotado</span>';
  }
  return '<span class="pill" style="--pc:#2563eb">En despiece</span>';
}

function progresoRepuesto(recuperado, costo) {
  var c = Number(costo || 0);
  var pct = c > 0 ? Math.min(100, Math.round((Number(recuperado || 0) / c) * 100)) : 100;
  return '<div class="rep-progress"><div class="rep-progress-track"><i style="width:' + pct + '%"></i></div><small>' + pct + "%</small></div>";
}

function repuestosSubheaderHtml() {
  return '<div class="repuestos-subhead">' +
    '<div class="seg" id="rep-modo">' +
      '<button data-rep-modo="equipos" class="' + (repuestosModo === "equipos" ? "on" : "") + '"><i class="ti ti-device-mobile"></i> Equipos</button>' +
      '<button data-rep-modo="ventas" class="' + (repuestosModo === "ventas" ? "on" : "") + '"><i class="ti ti-receipt"></i> Ventas</button>' +
    "</div>" +
    (repuestosModo === "equipos"
      ? '<button class="btn" id="btn-nuevo-donante"><i class="ti ti-plus"></i> Nuevo equipo</button>'
      : "") +
  "</div>";
}

function conectarSubheaderRepuestos() {
  $$("#rep-modo [data-rep-modo]").forEach(function (b) {
    b.addEventListener("click", function () {
      if (b.dataset.repModo === repuestosModo) return;
      repuestosModo = b.dataset.repModo;
      repuestosDetalleId = null;
      pintarRepuestos();
    });
  });
  var btn = $("#btn-nuevo-donante");
  if (btn) btn.addEventListener("click", modalNuevoDonanteRepuesto);
}

/* ======================= LISTA ======================= */
async function pintarRepuestos() {
  var zona = $("#zona-eq");
  if (!zona) return;

  if (repuestosDetalleId) {
    await pintarDetalleRepuesto(repuestosDetalleId);
    return;
  }

  zona.innerHTML = cargando();
  try {
    if (repuestosModo === "ventas") {
      await pintarVentasRepuestos();
      return;
    }
    var donantes = await listarDonantesRepuestos();
    _repuestosCache = donantes;
    zona.innerHTML = htmlRepuestos(donantes);
    conectarRepuestos(donantes);
  } catch (e) {
    zona.innerHTML = vacio(errorDe(e), "ti-alert-triangle");
  }
}

function donanteCoincide(d) {
  var t = norm(repuestosBusqueda);
  if (t) {
    var texto = norm([d.numero, d.marca, d.modelo, d.imei, d.proveedor].join(" "));
    if (texto.indexOf(t) < 0) return false;
  }
  if (repuestosFiltro === "en_despiece") return d.estado_calc === "en_despiece";
  if (repuestosFiltro === "recuperado") return !!d.recuperado_costo;
  if (repuestosFiltro === "agotado") return d.estado_calc === "agotado";
  if (repuestosFiltro === "descartado") return d.estado === "descartado";
  return true;
}

function htmlRepuestos(donantes) {
  var activos = (donantes || []).filter(function (d) { return d.estado === "activo"; });
  var enDespiece = activos.filter(function (d) { return d.estado_calc === "en_despiece"; }).length;
  var pendiente = activos.reduce(function (s, d) { return s + Number(d.pendiente || 0); }, 0);
  var directo = (donantes || []).reduce(function (s, d) { return s + Number(d.total_directo || 0); }, 0);
  var interno = (donantes || []).reduce(function (s, d) { return s + Number(d.total_reparaciones || 0); }, 0);
  var ganancia = (donantes || []).reduce(function (s, d) { return s + Number(d.ganancia || 0); }, 0);

  return repuestosSubheaderHtml() +
    '<div class="kpis">' +
      kpi("En despiece", enDespiece, "ti-device-mobile") +
      kpi("Por recuperar", cop(pendiente), "ti-alert-circle", pendiente > 0 ? "rojo" : "verde") +
      kpi("Vendido directo", cop(directo), "ti-cash") +
      kpi("Vendido a reparaciones", cop(interno), "ti-transfer") +
      kpi("Ganancia repuestos", cop(ganancia), "ti-trending-up", ganancia >= 0 ? "verde" : "rojo") +
    "</div>" +
    '<div class="filtros">' +
      '<div class="f-busca"><i class="ti ti-search"></i><input id="rep-buscar" placeholder="Buscar marca, modelo, IMEI o número..." value="' + esc(repuestosBusqueda) + '"></div>' +
      '<select id="rep-filtro" class="rep-filtro">' +
        '<option value="todos"' + (repuestosFiltro === "todos" ? " selected" : "") + ">Todos</option>" +
        '<option value="en_despiece"' + (repuestosFiltro === "en_despiece" ? " selected" : "") + ">En despiece</option>" +
        '<option value="recuperado"' + (repuestosFiltro === "recuperado" ? " selected" : "") + ">Recuperados</option>" +
        '<option value="agotado"' + (repuestosFiltro === "agotado" ? " selected" : "") + ">Agotados</option>" +
        '<option value="descartado"' + (repuestosFiltro === "descartado" ? " selected" : "") + ">Descartados</option>" +
      "</select>" +
    "</div>" +
    '<div id="rep-lista">' + htmlListaDonantes(donantes) + "</div>";
}

function htmlListaDonantes(donantes) {
  var lista = (donantes || []).filter(donanteCoincide);
  return lista.length
    ? '<div class="box tabla-wrap"><table class="tabla"><thead><tr>' +
        "<th>#</th><th>Equipo</th><th>Compra</th><th class=\"der\">Costo</th>" +
        "<th class=\"der\">Recuperado</th><th class=\"der\">Ganancia</th><th class=\"der\">Pendiente</th>" +
        "<th>Piezas</th><th>Estado</th><th></th></tr></thead><tbody>" +
        lista.map(function (d) {
          return '<tr class="fila-link" data-rep-id="' + d.id + '">' +
            '<td class="mono">#D-' + String(d.numero).padStart(4, "0") + "</td>" +
            "<td><b>" + esc(d.marca) + " " + esc(d.modelo) + "</b><small class=\"block\">" + esc(d.tipo_equipo || "") + "</small></td>" +
            "<td>" + fdate(d.fecha_compra) + "</td>" +
            '<td class="der mono">' + cop(d.costo_total) + "</td>" +
            '<td class="der mono">' + cop(d.recuperado) + progresoRepuesto(d.recuperado, d.costo_total) + "</td>" +
            '<td class="der mono ' + (Number(d.ganancia) > 0 ? "verde" : "") + '">' + cop(d.ganancia) + "</td>" +
            '<td class="der mono ' + (Number(d.pendiente) > 0.5 ? "rojo" : "verde") + '">' + cop(d.pendiente) + "</td>" +
            '<td class="mini">' + (d.piezas_disponibles || 0) + " disp · " + (d.piezas_vendidas || 0) + " vend · " + (d.piezas_usadas || 0) + " usadas</td>" +
            "<td>" + badgeDonanteRepuesto(d) + "</td>" +
            '<td class="der"><i class="ti ti-chevron-right"></i></td></tr>';
        }).join("") +
      "</tbody></table></div>"
    : vacio("No hay equipos para repuestos con esos filtros.", "ti-device-mobile");
}

function conectarFilasDonantes() {
  $$("[data-rep-id]").forEach(function (tr) {
    tr.addEventListener("click", function () {
      repuestosDetalleId = Number(tr.dataset.repId);
      pintarRepuestos();
    });
  });
}

function conectarRepuestos(donantes) {
  conectarSubheaderRepuestos();

  var buscar = $("#rep-buscar");
  if (buscar) buscar.addEventListener("input", debounce(function () {
    repuestosBusqueda = this.value;
    var cont = $("#rep-lista");
    if (cont && _repuestosCache) {
      cont.innerHTML = htmlListaDonantes(_repuestosCache);
      conectarFilasDonantes();
    }
  }, 180));

  var filtro = $("#rep-filtro");
  if (filtro) filtro.addEventListener("change", function () {
    repuestosFiltro = this.value;
    var cont = $("#rep-lista");
    if (cont && _repuestosCache) {
      cont.innerHTML = htmlListaDonantes(_repuestosCache);
      conectarFilasDonantes();
    }
  });

  conectarFilasDonantes();
}

/* ======================= DETALLE ======================= */
function movimientoDeComponente(movs, componenteId) {
  return (movs || []).find(function (m) {
    return Number(m.componente_id) === Number(componenteId);
  }) || null;
}

async function pintarDetalleRepuesto(id) {
  var zona = $("#zona-eq");
  zona.innerHTML = cargando();
  try {
    var res = await Promise.all([
      obtenerDonanteRepuesto(id),
      movimientosDonanteRepuesto(id)
    ]);
    var d = res[0];
    var movs = res[1] || [];
    zona.innerHTML = htmlDetalleRepuesto(d.donante, d.componentes, movs);
    conectarDetalleRepuesto(d.donante, d.componentes, movs);
  } catch (e) {
    zona.innerHTML = vacio(errorDe(e), "ti-alert-triangle");
  }
}

function htmlDetalleRepuesto(d, componentes, movs) {
  var pct = Number(d.costo_total) > 0 ? Math.min(100, Math.round((Number(d.recuperado) / Number(d.costo_total)) * 100)) : 100;
  var filas = (componentes || []).map(function (c) {
    var mov = movimientoDeComponente(movs, c.id);
    return htmlFilaComponenteDetalle(c, mov);
  }).join("");

  return '<div class="rep-detalle-head">' +
      '<button class="btn-ghost" id="rep-volver"><i class="ti ti-arrow-left"></i></button>' +
      '<div class="crece"><h3>#D-' + String(d.numero).padStart(4, "0") + " · " + esc(d.marca) + " " + esc(d.modelo) + "</h3>" +
        '<p class="sub">' + esc(d.tipo_equipo || "") + " · Compra " + fdate(d.fecha_compra) +
          (d.proveedor ? " · " + esc(d.proveedor) : "") + "</p></div>" +
      "<div class=\"acciones-head\">" +
        '<button class="btn-ghost" id="rep-editar"><i class="ti ti-edit"></i><span class="solo-pc"> Editar</span></button>' +
        '<button class="btn-ghost" id="rep-eliminar" title="Eliminar equipo"><i class="ti ti-trash"></i></button>' +
      "</div>" +
    "</div>" +

    '<div class="kpis">' +
      kpi("Costo total", cop(d.costo_total), "ti-receipt") +
      kpi("Recuperado", cop(d.recuperado), "ti-refresh", Number(d.recuperado) >= Number(d.costo_total) ? "verde" : "") +
      kpi("Ganancia", cop(d.ganancia), "ti-trending-up", Number(d.ganancia) > 0 ? "verde" : "") +
      kpi("Pendiente", cop(d.pendiente), "ti-alert-circle", Number(d.pendiente) > 0.5 ? "rojo" : "verde") +
    "</div>" +

    '<section class="box rep-resumen">' +
      '<div class="rep-resumen-head"><div><span class="mini">Recuperación del equipo</span><b>' + cop(d.recuperado) + " de " + cop(d.costo_total) + "</b></div>" +
        '<div class="rep-progress grande"><div class="rep-progress-track"><i style="width:' + pct + '%"></i></div><small>' + pct + "%</small></div></div>" +
      '<div class="rep-resumen-lineas">' +
        '<div><span>Vendido directo</span><b>' + cop(d.total_directo) + "</b></div>" +
        '<div><span>Vendido a reparaciones</span><b>' + cop(d.total_reparaciones) + "</b></div>" +
        '<div><span>Total vendido</span><b>' + cop(d.total_vendido) + "</b></div>" +
        '<div><span>Ganancia</span><b class="verde">' + cop(d.ganancia) + "</b></div>" +
      "</div>" +
      '<div class="rep-resumen-acciones">' +
        '<button class="btn-ghost btn-sm" id="rep-completo"><i class="ti ti-checks"></i> Marcar equipo completo</button>' +
        '<button class="btn-ghost btn-sm" id="rep-add-comp"><i class="ti ti-plus"></i> Agregar pieza</button>' +
      "</div>" +
    "</section>" +

    '<section class="box">' +
      "<h3><i class=\"ti ti-tools\"></i> Piezas del equipo</h3>" +
      (componentes && componentes.length
        ? '<div class="tabla-wrap"><table class="tabla"><thead><tr><th>Pieza</th><th>Categoría</th><th>Estado</th><th class="der">Valor estimado</th><th>Movimiento</th><th class="der">Acciones</th></tr></thead><tbody>' + filas + "</tbody></table></div>"
        : vacio("Este equipo no tiene piezas registradas.", "ti-tools")) +
    "</section>" +

    '<section class="box">' +
      "<h3><i class=\"ti ti-receipt\"></i> Movimientos de este equipo</h3>" +
      (movs && movs.length
        ? '<div class="tabla-wrap"><table class="tabla"><thead><tr><th>Fecha</th><th>Tipo</th><th>Cliente</th><th>Pieza</th><th class="der">Valor</th></tr></thead><tbody>' +
          movs.map(function (m) {
            return "<tr><td>" + fdatetime(m.fecha) + "</td>" +
              "<td>" + (m.tipo === "interno" ? '<span class="tag">Interno</span>' : '<span class="tag tag-serv">Externo</span>') + "</td>" +
              "<td>" + esc(m.cliente || "—") + "</td>" +
              "<td>" + esc(m.descripcion) + "</td>" +
              '<td class="der mono">' + cop(m.valor) + "</td></tr>";
          }).join("") + "</tbody></table></div>"
        : vacio("Todavía no hay ventas ni piezas usadas en reparaciones.", "ti-receipt")) +
    "</section>";
}

function htmlFilaComponenteDetalle(c, mov) {
  var acciones = "";
  if (c.estado === "disponible") {
    acciones = '<button class="btn-ghost btn-sm" data-rep-vender="' + c.id + '"><i class="ti ti-cash"></i> Vender</button>' +
      '<button class="btn-ghost btn-sm" data-rep-estado="' + c.id + '|danado" title="Marcar dañado"><i class="ti ti-alert-triangle"></i></button>' +
      '<button class="btn-ghost btn-sm" data-rep-estado="' + c.id + '|no_incluido" title="Marcar no incluido"><i class="ti ti-minus"></i></button>';
  } else if (c.estado === "danado" || c.estado === "no_incluido") {
    acciones = '<button class="btn-ghost btn-sm" data-rep-estado="' + c.id + '|disponible"><i class="ti ti-check"></i> Disponible</button>';
  } else if (c.estado === "usado_reparacion" && mov) {
    acciones = '<button class="btn-ghost btn-sm" data-rep-devolver="' + mov.item_id + '"><i class="ti ti-arrow-back-up"></i> Devolver</button>';
  } else if (c.estado === "vendido" && mov) {
    acciones = '<button class="btn-ghost btn-sm" data-rep-anular-venta="' + mov.venta_id + '"><i class="ti ti-trash"></i> Anular venta</button>';
  }

  var movimiento = "—";
  if (mov) {
    if (mov.tipo === "interno") {
      movimiento = '<a class="mini-link" data-hash="#/orden/' + mov.orden_id + '">Orden #' + String(mov.orden_numero).padStart(4, "0") + " · " + cop(mov.valor) + "</a>";
    } else {
      movimiento = "Venta #" + String(mov.venta_numero).padStart(4, "0") + " · " + cop(mov.valor);
    }
  }

  return "<tr>" +
    "<td><b>" + esc(c.nombre) + "</b>" + (c.nota ? '<small class="block">' + esc(c.nota) + "</small>" : "") + "</td>" +
    "<td>" + esc(c.categoria || "—") + "</td>" +
    "<td>" + badgePiezaRepuesto(c.estado) + "</td>" +
    '<td class="der mono">' + cop(c.precio_estimado) + "</td>" +
    "<td>" + movimiento + "</td>" +
    '<td class="der"><span class="rep-acciones">' + acciones + "</span></td></tr>";
}

function conectarDetalleRepuesto(d, componentes, movs) {
  var volver = $("#rep-volver");
  if (volver) volver.addEventListener("click", function () {
    repuestosDetalleId = null;
    pintarRepuestos();
  });

  var editar = $("#rep-editar");
  if (editar) editar.addEventListener("click", function () { modalEditarDonanteRepuesto(d); });

  var eliminar = $("#rep-eliminar");
  if (eliminar) eliminar.addEventListener("click", async function () {
    if (!confirm("¿Eliminar el equipo #D-" + String(d.numero).padStart(4, "0") + "?\nSe borrarán sus piezas. No se puede deshacer.")) return;
    try {
      await eliminarDonanteRepuesto(d.id);
      repuestosDetalleId = null;
      toast("Equipo eliminado");
      pintarRepuestos();
    } catch (e) { toast(errorDe(e), "error"); }
  });

  var completo = $("#rep-completo");
  if (completo) completo.addEventListener("click", async function () {
    if (!confirm("¿Marcar como disponibles todas las piezas dañadas o no incluidas?")) return;
    try {
      await marcarEquipoCompletoRepuesto(d.id);
      toast("Piezas actualizadas");
      pintarRepuestos();
    } catch (e) { toast(errorDe(e), "error"); }
  });

  var add = $("#rep-add-comp");
  if (add) add.addEventListener("click", function () { modalAgregarComponenteRepuesto(d.id); });

  $$("[data-rep-vender]").forEach(function (b) {
    b.addEventListener("click", function () {
      var c = (componentes || []).find(function (x) { return String(x.id) === String(b.dataset.repVender); });
      if (c) modalVenderRepuesto(c, d);
    });
  });

  $$("[data-rep-estado]").forEach(function (b) {
    b.addEventListener("click", async function () {
      var partes = b.dataset.repEstado.split("|");
      var id = Number(partes[0]);
      var estado = partes[1];
      var c = (componentes || []).find(function (x) { return Number(x.id) === id; });
      if (!c) return;
      try {
        await actualizarComponenteRepuesto(id, {
          estado: estado,
          precio_estimado: c.precio_estimado,
          nota: c.nota
        });
        toast("Pieza actualizada");
        pintarRepuestos();
      } catch (e) { toast(errorDe(e), "error"); }
    });
  });

  $$("[data-rep-devolver]").forEach(function (b) {
    b.addEventListener("click", async function () {
      if (!confirm("¿Devolver esta pieza al inventario?\nSe quitará el costo del repuesto de la reparación.")) return;
      try {
        await devolverPiezaOrdenItem(b.dataset.repDevolver);
        toast("Pieza devuelta al inventario");
        pintarRepuestos();
      } catch (e) { toast(errorDe(e), "error"); }
    });
  });

  $$("[data-rep-anular-venta]").forEach(function (b) {
    b.addEventListener("click", async function () {
      if (!confirm("¿Anular esta venta?\nLa pieza volverá a estar disponible y se eliminará el pago.")) return;
      try {
        await eliminarVentaRepuesto(b.dataset.repAnularVenta);
        toast("Venta anulada");
        pintarRepuestos();
      } catch (e) { toast(errorDe(e), "error"); }
    });
  });
}

/* ======================= VENTAS ======================= */
async function pintarVentasRepuestos() {
  var zona = $("#zona-eq");
  var movs = await movimientosRepuestos();
  movs = (movs || []).slice(0, 500);
  zona.innerHTML = repuestosSubheaderHtml() + htmlVentasRepuestos(movs);
  conectarSubheaderRepuestos();
  conectarVentasRepuestos(movs);
}

function htmlVentasRepuestos(movs) {
  var externo = (movs || []).filter(function (m) { return m.tipo === "externo"; })
    .reduce(function (s, m) { return s + Number(m.valor || 0); }, 0);
  var interno = (movs || []).filter(function (m) { return m.tipo === "interno"; })
    .reduce(function (s, m) { return s + Number(m.valor || 0); }, 0);

  return '<div class="kpis">' +
      kpi("Ventas externas", cop(externo), "ti-cash") +
      kpi("Ventas a reparaciones", cop(interno), "ti-transfer") +
      kpi("Movimientos", (movs || []).length, "ti-list") +
    "</div>" +
    '<div class="filtros">' +
      '<div class="f-busca"><i class="ti ti-search"></i><input id="rep-ventas-buscar" placeholder="Buscar cliente, equipo o pieza..." value="' + esc(repuestosVentasBusqueda) + '"></div>' +
    "</div>" +
    '<div id="rep-ventas-lista">' + htmlListaVentasRepuestos(movs) + "</div>";
}

function htmlListaVentasRepuestos(movs) {
  var t = norm(repuestosVentasBusqueda);
  var lista = (movs || []).filter(function (m) {
    if (!t) return true;
    return norm([m.cliente, m.marca, m.modelo, m.descripcion, m.venta_numero, m.orden_numero].join(" ")).indexOf(t) > -1;
  });

  return lista.length
    ? '<div class="box tabla-wrap"><table class="tabla"><thead><tr>' +
        "<th>Fecha</th><th>Tipo</th><th>Cliente</th><th>Equipo</th><th>Pieza</th><th class=\"der\">Valor</th><th></th></tr></thead><tbody>" +
        lista.map(function (m) {
          var tipo = m.tipo === "interno" ? '<span class="tag">Interno</span>' : '<span class="tag tag-serv">Externo</span>';
          var accion = m.tipo === "interno"
            ? '<a class="mini-link" data-hash="#/orden/' + m.orden_id + '">Ver orden</a>'
            : '<button class="x" data-rep-borrar-venta="' + m.venta_id + '" title="Anular venta"><i class="ti ti-trash"></i></button>';
          return "<tr>" +
            "<td>" + fdatetime(m.fecha) + "</td>" +
            "<td>" + tipo + "</td>" +
            "<td>" + esc(m.cliente || "—") + "</td>" +
            "<td>" + esc([m.marca, m.modelo].filter(Boolean).join(" ")) + "</td>" +
            "<td>" + esc(m.descripcion) + "</td>" +
            '<td class="der mono">' + cop(m.valor) + "</td>" +
            '<td class="der">' + accion + "</td></tr>";
        }).join("") + "</tbody></table></div>"
    : vacio("No hay ventas de repuestos con esa búsqueda.", "ti-receipt");
}

function conectarFilasVentasRepuestos() {
  $$("[data-rep-borrar-venta]").forEach(function (b) {
    b.addEventListener("click", async function () {
      if (!confirm("¿Anular esta venta?\nLa pieza volverá a estar disponible y se eliminará el pago.")) return;
      try {
        await eliminarVentaRepuesto(b.dataset.repBorrarVenta);
        toast("Venta anulada");
        pintarRepuestos();
      } catch (e) { toast(errorDe(e), "error"); }
    });
  });
}

function conectarVentasRepuestos(movs) {
  var buscar = $("#rep-ventas-buscar");
  if (buscar) buscar.addEventListener("input", debounce(function () {
    repuestosVentasBusqueda = this.value;
    var cont = $("#rep-ventas-lista");
    if (cont) {
      cont.innerHTML = htmlListaVentasRepuestos(movs);
      conectarFilasVentasRepuestos();
    }
  }, 180));

  conectarFilasVentasRepuestos();
}

/* ======================= MODALES ======================= */
function datalistMarcasRepuestos() {
  return '<datalist id="rep-marcas">' + MARCAS_REPUESTOS.map(function (m) {
    return '<option value="' + esc(m) + '"></option>';
  }).join("") + "</datalist>";
}

function campoDonanteHtml(d, esNuevo) {
  d = d || {};
  return '<div class="grid-2-in">' +
      '<div><label class="lb">Tipo *</label><select id="rd-tipo">' +
        ["celular", "tablet", "portatil", "otro"].map(function (x) {
          return '<option value="' + x + '"' + ((d.tipo_equipo || "celular") === x ? " selected" : "") + ">" +
            (x === "celular" ? "Celular" : x === "tablet" ? "Tablet" : x === "portatil" ? "Portátil" : "Otro") + "</option>";
        }).join("") + "</select></div>" +
      '<div><label class="lb">Marca *</label><input id="rd-marca" list="rep-marcas" value="' + esc(d.marca || "") + '" required></div>' +
      '<div><label class="lb">Modelo *</label><input id="rd-modelo" value="' + esc(d.modelo || "") + '" required></div>' +
      '<div><label class="lb">IMEI / serial</label><input id="rd-imei" value="' + esc(d.imei || "") + '"></div>' +
      '<div><label class="lb">Color</label><input id="rd-color" value="' + esc(d.color || "") + '"></div>' +
      '<div><label class="lb">Fecha de compra</label><input id="rd-fecha" type="date" value="' + inputDate(d.fecha_compra || new Date()) + '"></div>' +
      '<div><label class="lb">Costo</label><input id="rd-costo" type="number" inputmode="numeric" value="' + Number(d.costo || 0) + '"></div>' +
      '<div><label class="lb">Gastos</label><input id="rd-gastos" type="number" inputmode="numeric" value="' + Number(d.gastos || 0) + '"></div>' +
      '<div><label class="lb">Proveedor</label><input id="rd-proveedor" value="' + esc(d.proveedor || "") + '"></div>' +
      '<div><label class="lb">Contacto proveedor</label><input id="rd-contacto" value="' + esc(d.contacto_proveedor || "") + '"></div>' +
      (esNuevo ? "" : '<div><label class="lb">Estado</label><select id="rd-estado"><option value="activo"' + (d.estado !== "descartado" ? " selected" : "") + '>Activo</option><option value="descartado"' + (d.estado === "descartado" ? " selected" : "") + '>Descartado</option></select></div>') +
    "</div>" +
    '<label class="lb">Notas</label><input id="rd-notas" value="' + esc(d.notas || "") + '">';
}

function datosDonanteForm() {
  return {
    tipo_equipo: $("#rd-tipo").value,
    marca: $("#rd-marca").value,
    modelo: $("#rd-modelo").value,
    imei: $("#rd-imei").value,
    color: $("#rd-color").value,
    costo: num($("#rd-costo").value),
    gastos: num($("#rd-gastos").value),
    fecha_compra: $("#rd-fecha").value,
    proveedor: $("#rd-proveedor").value,
    contacto_proveedor: $("#rd-contacto").value,
    notas: $("#rd-notas").value,
    estado: $("#rd-estado") ? $("#rd-estado").value : "activo"
  };
}

function htmlFilaComponenteCatalogo(c) {
  return '<div class="rep-comp-row" data-componente-id="' + c.id + '" data-nombre="' + esc(c.nombre) + '" data-categoria="' + esc(c.categoria || "Otros") + '" data-orden="' + Number(c.orden || 0) + '">' +
    '<label class="rep-comp-check"><input type="checkbox" class="rd-comp-on" checked> <span>Disponible</span></label>' +
    '<div class="rep-comp-nombre"><b>' + esc(c.nombre) + '</b><small>' + esc(c.categoria || "Otros") + "</small></div>" +
    '<select class="rd-comp-estado oculto"><option value="danado">Dañado</option><option value="no_incluido">No incluido</option></select>' +
    '<input class="rd-comp-precio" type="number" min="0" inputmode="numeric" placeholder="Valor estimado" value="0">' +
  "</div>";
}

function htmlFilaComponenteCustom(nombre, categoria, precio) {
  return '<div class="rep-comp-row" data-componente-id="" data-nombre="' + esc(nombre) + '" data-categoria="' + esc(categoria) + '" data-orden="999">' +
    '<label class="rep-comp-check"><input type="checkbox" class="rd-comp-on" checked> <span>Disponible</span></label>' +
    '<div class="rep-comp-nombre"><b>' + esc(nombre) + '</b><small>' + esc(categoria) + "</small></div>" +
    '<select class="rd-comp-estado oculto"><option value="danado">Dañado</option><option value="no_incluido">No incluido</option></select>' +
    '<input class="rd-comp-precio" type="number" min="0" inputmode="numeric" placeholder="Valor estimado" value="' + Number(precio || 0) + '">' +
    '<button type="button" class="x" data-rep-quitar-comp title="Quitar"><i class="ti ti-x"></i></button>' +
  "</div>";
}

function conectarFilasComponentes() {
  var cont = $("#rd-componentes");
  if (!cont) return;
  cont.onclick = function (e) {
    var q = e.target.closest("[data-rep-quitar-comp]");
    if (q) {
      q.closest(".rep-comp-row").remove();
    }
  };
  cont.onchange = function (e) {
    var chk = e.target.closest(".rd-comp-on");
    if (!chk) return;
    var row = chk.closest(".rep-comp-row");
    var sel = $(".rd-comp-estado", row);
    if (sel) sel.classList.toggle("oculto", chk.checked);
  };
}

async function cargarComponentesDonante(tipo) {
  var cont = $("#rd-componentes");
  if (!cont) return;
  cont.innerHTML = cargando();
  try {
    var catalogo = await catalogoComponentesRepuesto(tipo);
    cont.innerHTML = (catalogo || []).map(htmlFilaComponenteCatalogo).join("") ||
      '<p class="mini-vacio">No hay piezas en el catálogo para este tipo.</p>';
    conectarFilasComponentes();
  } catch (e) {
    cont.innerHTML = vacio(errorDe(e), "ti-alert-triangle");
  }
}

function leerComponentesDonante() {
  return $$("#rd-componentes .rep-comp-row").map(function (row) {
    var chk = $(".rd-comp-on", row);
    var sel = $(".rd-comp-estado", row);
    return {
      componente_id: row.dataset.componenteId || null,
      nombre: row.dataset.nombre,
      categoria: row.dataset.categoria,
      estado: chk && chk.checked ? "disponible" : (sel ? sel.value : "danado"),
      precio_estimado: num($(".rd-comp-precio", row).value),
      orden: Number(row.dataset.orden) || 0
    };
  });
}

function conectarFormComponentes() {
  var completo = $("#rd-completo");
  if (completo) completo.addEventListener("click", function () {
    $$("#rd-componentes .rep-comp-row").forEach(function (row) {
      var chk = $(".rd-comp-on", row);
      if (chk) chk.checked = true;
      var sel = $(".rd-comp-estado", row);
      if (sel) sel.classList.add("oculto");
    });
  });

  var add = $("#rd-add-comp");
  if (add) add.addEventListener("click", function () {
    $("#rd-custom").classList.remove("oculto");
    $("#rd-custom-nombre").focus();
  });

  var customAdd = $("#rd-custom-add");
  if (customAdd) customAdd.addEventListener("click", function () {
    var nombre = $("#rd-custom-nombre").value.trim();
    var categoria = $("#rd-custom-categoria").value.trim() || "Otros";
    var precio = num($("#rd-custom-precio").value);
    if (!nombre) { toast("Escribe el nombre de la pieza.", "error"); return; }
    $("#rd-componentes").insertAdjacentHTML("beforeend", htmlFilaComponenteCustom(nombre, categoria, precio));
    $("#rd-custom-nombre").value = "";
    $("#rd-custom-categoria").value = "";
    $("#rd-custom-precio").value = "";
    $("#rd-custom").classList.add("oculto");
    conectarFilasComponentes();
  });
}

function modalNuevoDonanteRepuesto() {
  abrirModal(
    "<h3>Nuevo equipo para repuestos</h3>" +
    '<p class="modal-sub">Registra el equipo, su costo y las piezas que tiene.</p>' +
    '<form id="form-donante" class="form-modal">' +
      datalistMarcasRepuestos() +
      campoDonanteHtml(null, true) +
      '<div class="rep-comp-head">' +
        '<div><b>Piezas del equipo</b><p class="mini">Marca las que están disponibles. Desmarca las dañadas o que no incluye.</p></div>' +
        '<button type="button" class="btn-ghost btn-sm" id="rd-completo"><i class="ti ti-checks"></i> Equipo completo</button>' +
      "</div>" +
      '<div id="rd-componentes"></div>' +
      '<div id="rd-custom" class="rep-comp-custom oculto">' +
        '<input id="rd-custom-nombre" placeholder="Nombre de la pieza">' +
        '<input id="rd-custom-categoria" placeholder="Categoría">' +
        '<input id="rd-custom-precio" type="number" min="0" inputmode="numeric" placeholder="Valor estimado">' +
        '<button type="button" class="btn-ghost btn-sm" id="rd-custom-add"><i class="ti ti-plus"></i> Agregar</button>' +
      "</div>" +
      '<button type="button" class="btn-ghost btn-sm" id="rd-add-comp"><i class="ti ti-plus"></i> Agregar pieza personalizada</button>' +
      '<div class="modal-acciones"><button type="button" class="btn-ghost" data-cerrar>Cancelar</button>' +
        '<button class="btn" id="rd-guardar"><i class="ti ti-device-floppy"></i> Guardar equipo</button></div>' +
    "</form>", "ancho"
  );

  $("#rd-tipo").addEventListener("change", function () { cargarComponentesDonante(this.value); });
  conectarFormComponentes();
  cargarComponentesDonante("celular");

  $("#form-donante").addEventListener("submit", async function (e) {
    e.preventDefault();
    var btn = $("#rd-guardar");
    btn.disabled = true;
    try {
      var datos = datosDonanteForm();
      if (!datos.marca.trim() || !datos.modelo.trim()) throw new Error("Escribe la marca y el modelo.");
      if (datos.costo < 0 || datos.gastos < 0) throw new Error("El costo no puede ser negativo.");
      var componentes = leerComponentesDonante();
      if (!componentes.length) throw new Error("Agrega al menos una pieza.");
      await crearDonanteRepuesto(datos, componentes);
      cerrarModal();
      toast("Equipo para repuestos registrado");
      pintarRepuestos();
    } catch (err) {
      toast(errorDe(err), "error");
      btn.disabled = false;
    }
  });
}

function modalEditarDonanteRepuesto(d) {
  abrirModal(
    "<h3>Editar equipo #D-" + String(d.numero).padStart(4, "0") + "</h3>" +
    '<form id="form-donante-edit" class="form-modal">' +
      datalistMarcasRepuestos() +
      campoDonanteHtml(d, false) +
      '<div class="modal-acciones"><button type="button" class="btn-ghost" data-cerrar>Cancelar</button>' +
        '<button class="btn" id="rd-edit-guardar"><i class="ti ti-device-floppy"></i> Guardar</button></div>' +
    "</form>", "ancho"
  );

  $("#form-donante-edit").addEventListener("submit", async function (e) {
    e.preventDefault();
    var btn = $("#rd-edit-guardar");
    btn.disabled = true;
    try {
      var datos = datosDonanteForm();
      if (!datos.marca.trim() || !datos.modelo.trim()) throw new Error("Escribe la marca y el modelo.");
      if (datos.costo < 0 || datos.gastos < 0) throw new Error("El costo no puede ser negativo.");
      await actualizarDonanteRepuesto(d.id, datos);
      cerrarModal();
      toast("Equipo actualizado");
      pintarRepuestos();
    } catch (err) {
      toast(errorDe(err), "error");
      btn.disabled = false;
    }
  });
}

function montarBuscadorClienteRepuesto(input, oculto, cont) {
  var buscar = debounce(async function () {
    var t = input.value.trim();
    if (t.length < 2) { cont.classList.remove("on"); cont.innerHTML = ""; return; }
    try {
      var res = await buscarClientes(t, 8);
      cont.innerHTML = res.length
        ? res.map(function (c) {
            return '<button type="button" data-id="' + c.id + '" data-nombre="' + esc(c.nombre) + '">' +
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
    cont.classList.remove("on");
    cont.innerHTML = "";
  });
}

function modalVenderRepuesto(c, d) {
  var sugerido = Number(c.precio_estimado) > 0 ? Number(c.precio_estimado) : "";
  abrirModal(
    "<h3>Vender pieza</h3>" +
    '<p class="modal-sub">#D-' + String(d.numero).padStart(4, "0") + " · " + esc(d.marca) + " " + esc(d.modelo) + " · " + esc(c.nombre) + "</p>" +
    '<form id="form-vender-rep" class="form-modal">' +
      '<label class="lb">Precio de venta</label>' +
      '<input id="rv-precio" type="number" inputmode="numeric" value="' + sugerido + '" required>' +
      '<p class="mini">Valor de referencia: ' + cop(c.precio_estimado) + "</p>" +
      '<label class="lb">Fecha</label>' +
      '<input id="rv-fecha" type="date" value="' + hoyInput() + '" required>' +
      '<label class="lb">Método de pago</label>' +
      '<select id="rv-metodo">' + METODOS_PAGO.filter(function (m) { return m.k !== "mixto"; })
        .map(function (m) { return '<option value="' + m.k + '">' + m.n + "</option>"; }).join("") + "</select>" +
      '<label class="lb">Cliente (opcional)</label>' +
      '<div class="campo-busca">' +
        '<input id="rv-cliente" placeholder="Buscar cliente..." autocomplete="off">' +
        '<input type="hidden" id="rv-cliente-id">' +
        '<div id="rv-sugerencias" class="sugerencias"></div>' +
      "</div>" +
      '<label class="lb">Nota (opcional)</label>' +
      '<input id="rv-nota" placeholder="Ej. venta de pieza suelta">' +
      '<div class="modal-acciones"><button type="button" class="btn-ghost" data-cerrar>Cancelar</button>' +
        '<button class="btn" id="rv-guardar"><i class="ti ti-cash"></i> Registrar venta</button></div>' +
    "</form>"
  );

  montarBuscadorClienteRepuesto($("#rv-cliente"), $("#rv-cliente-id"), $("#rv-sugerencias"));

  $("#form-vender-rep").addEventListener("submit", async function (e) {
    e.preventDefault();
    var btn = $("#rv-guardar");
    btn.disabled = true;
    try {
      var precio = num($("#rv-precio").value);
      if (precio <= 0) throw new Error("El precio debe ser mayor a 0.");
      await venderRepuesto(c.id, {
        precio: precio,
        fecha: $("#rv-fecha").value,
        metodo: $("#rv-metodo").value,
        cliente_id: $("#rv-cliente-id").value || null,
        cliente_nombre: $("#rv-cliente").value,
        nota: $("#rv-nota").value
      });
      cerrarModal();
      toast("Pieza vendida");
      pintarRepuestos();
    } catch (err) {
      toast(errorDe(err), "error");
      btn.disabled = false;
    }
  });

  setTimeout(function () { $("#rv-precio").focus(); }, 50);
}

function modalAgregarComponenteRepuesto(donanteId) {
  abrirModal(
    "<h3>Agregar pieza</h3>" +
    '<form id="form-add-comp-rep" class="form-modal">' +
      '<label class="lb">Nombre de la pieza *</label>' +
      '<input id="ac-nombre" placeholder="Ej. Cámara trasera" required>' +
      '<label class="lb">Categoría</label>' +
      '<input id="ac-categoria" placeholder="Ej. Cámara">' +
      '<div class="grid-2-in">' +
        '<div><label class="lb">Valor estimado</label><input id="ac-precio" type="number" inputmode="numeric" value="0"></div>' +
        '<div><label class="lb">Estado</label><select id="ac-estado"><option value="disponible">Disponible</option><option value="danado">Dañado</option><option value="no_incluido">No incluido</option></select></div>' +
      "</div>" +
      '<div class="modal-acciones"><button type="button" class="btn-ghost" data-cerrar>Cancelar</button>' +
        '<button class="btn" id="ac-guardar"><i class="ti ti-plus"></i> Agregar</button></div>' +
    "</form>"
  );

  $("#form-add-comp-rep").addEventListener("submit", async function (e) {
    e.preventDefault();
    var btn = $("#ac-guardar");
    btn.disabled = true;
    try {
      await agregarComponenteRepuesto(donanteId, {
        nombre: $("#ac-nombre").value,
        categoria: $("#ac-categoria").value,
        precio_estimado: $("#ac-precio").value,
        estado: $("#ac-estado").value
      });
      cerrarModal();
      toast("Pieza agregada");
      pintarRepuestos();
    } catch (err) {
      toast(errorDe(err), "error");
      btn.disabled = false;
    }
  });

  setTimeout(function () { $("#ac-nombre").focus(); }, 50);
}
