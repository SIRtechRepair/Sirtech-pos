/* ============================================================
   SIR·TECH POS · Acceso a datos
   ============================================================ */

const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
});

async function db(promise) {
  const res = await promise;
  if (res.error) throw res.error;
  return res.data;
}

/* Trae todas las filas paginando, para que los reportes "todo el tiempo"
   no se corten en el máximo de filas por petición (1.000 en Supabase). */
async function dbAll(build, pageSize) {
  const size = pageSize || 1000;
  let desde = 0;
  let out = [];
  while (true) {
    const rows = await db(build().range(desde, desde + size - 1));
    if (!rows || !rows.length) break;
    out = out.concat(rows);
    if (rows.length < size) break;
    desde += size;
    if (desde > 100000) break;
  }
  return out;
}

/* ---------------- SESIÓN ---------------- */
/* La sesión dura como máximo 24 horas desde el login, en cada dispositivo.
   No se renueva con la actividad: así el POS pide login al menos una vez al día. */
const DURACION_SESION_MS = 24 * 60 * 60 * 1000;
const LS_LOGIN_AT = "sirtech_pos_login_at";
let _loginAt = 0;

function marcarLogin() {
  _loginAt = Date.now();
  try { localStorage.setItem(LS_LOGIN_AT, String(_loginAt)); } catch (e) { /* sin almacenamiento */ }
}

function limpiarLogin() {
  _loginAt = 0;
  try { localStorage.removeItem(LS_LOGIN_AT); } catch (e) { /* sin almacenamiento */ }
}

function loginVencido() {
  var t = _loginAt;
  if (!t) {
    try { t = Number(localStorage.getItem(LS_LOGIN_AT) || 0); } catch (e) { t = 0; }
  }
  return !t || Date.now() - t >= DURACION_SESION_MS;
}

async function sesionActual() {
  const { data } = await sb.auth.getSession();
  return data.session || null;
}

async function perfilActual() {
  const s = await sesionActual();
  if (!s) return null;
  const rows = await db(sb.from("perfiles").select("*").eq("id", s.user.id).limit(1));
  return rows && rows[0] ? rows[0] : null;
}

async function entrar(email, password) {
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw error;
  marcarLogin();
  return data.session;
}

async function salir() {
  limpiarLogin();
  try {
    // Solo este dispositivo: no cerrar la sesión de los demás.
    await sb.auth.signOut({ scope: "local" });
  } catch (e) {
    // La sesión local ya se borró; si falló la revocación en el servidor,
    // el token deja de ser accesible desde este navegador igualmente.
    console.warn("No se pudo revocar la sesión en el servidor:", e);
  }
}

async function salirOtros() {
  const { error } = await sb.auth.signOut({ scope: "others" });
  if (error) throw error;
}

/* ---------------- CATÁLOGO DE SERVICIOS ---------------- */
let _serviciosCache = null;

async function listarServicios() {
  return db(sb.from("servicios").select("id,nombre")
    .eq("activo", true).order("nombre"));
}

async function serviciosCatalogo(forzar) {
  if (!_serviciosCache || forzar) _serviciosCache = await listarServicios();
  return _serviciosCache;
}

function normalizarTexto(s) {
  return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ").trim().toLowerCase();
}

function servicioPorNombre(nombre, lista) {
  const n = normalizarTexto(nombre);
  if (!n) return null;
  return (lista || _serviciosCache || []).find(function (s) {
    return normalizarTexto(s.nombre) === n;
  }) || null;
}

/* ---------------- CLIENTES ---------------- */
async function buscarClientes(texto, limite) {
  const t = (texto || "").trim().replace(/[,()]/g, " ");
  let q = sb.from("clientes").select("id,nombre,telefono,telefono_norm");
  if (t) {
    const tel = telNorm(t);
    const filtros = ["nombre.ilike.%" + t + "%"];
    if (tel.length >= 3) filtros.push("telefono_norm.ilike.%" + tel + "%");
    q = q.or(filtros.join(","));
  }
  q = q.order("nombre").limit(limite || 20);
  return db(q);
}

async function clientesConResumen() {
  const filas = await db(sb.rpc("resumen_clientes"));
  return (filas || []).map(function (r) {
    return {
      cliente: {
        id: r.id, nombre: r.nombre, telefono: r.telefono,
        telefono_norm: r.telefono_norm, creado_en: r.creado_en
      },
      ordenes: Number(r.ordenes) || 0,
      total: Number(r.total) || 0,
      saldo: Number(r.saldo) || 0
    };
  });
}

async function clientePorId(id) {
  const rows = await db(sb.from("clientes").select("*").eq("id", id).limit(1));
  return rows && rows[0] ? rows[0] : null;
}

async function crearCliente(datos) {
  const tel = (datos.telefono || "").trim();
  const fila = {
    nombre: (datos.nombre || "").trim(),
    telefono: tel || null,
    telefono_norm: telNorm(tel) || null,
    email: (datos.email || "").trim() || null,
    notas: (datos.notas || "").trim() || null
  };
  const rows = await db(sb.from("clientes").insert(fila).select().single());
  return rows;
}

async function eliminarCliente(id) {
  return db(sb.from("clientes").delete().eq("id", id));
}

async function actualizarCliente(id, datos) {
  const tel = (datos.telefono || "").trim();
  const fila = {
    nombre: (datos.nombre || "").trim(),
    telefono: tel || null,
    telefono_norm: telNorm(tel) || null,
    email: (datos.email || "").trim() || null,
    notas: (datos.notas || "").trim() || null,
    actualizado_en: new Date().toISOString()
  };
  return db(sb.from("clientes").update(fila).eq("id", id).select().single());
}

/* ---------------- ÓRDENES ---------------- */
const CAMPOS_ORDEN =
  "id,numero,cliente_id,equipo,marca,modelo,imei,color,falla,diagnostico,tecnico,estado," +
  "prioridad,envio,envio_extra,gastos,pago_tecnico,descuento,total,costo_servicios,costo_repuestos," +
  "ganancia,pagado,saldo,garantia_dias," +
  "garantia_hasta,fecha_recibido,fecha_prometida,fecha_entregado,notas,historico,creado_en," +
  "clientes(nombre,telefono)";

async function listarOrdenes(opciones) {
  const o = opciones || {};
  let q = sb.from("ordenes").select(CAMPOS_ORDEN);

  if (o.estados && o.estados.length) q = q.in("estado", o.estados);
  if (o.desde) q = q.gte("fecha_recibido", inicioDiaISO(o.desde));
  if (o.hasta) q = q.lte("fecha_recibido", finDiaISO(o.hasta));
  if (o.clienteId) q = q.eq("cliente_id", o.clienteId);
  if (o.soloHistorico === false) q = q.eq("historico", false);

  if (o.texto) {
    const t = o.texto.trim().replace(/[,()]/g, " ");
    const partes = ["equipo.ilike.%" + t + "%", "imei.ilike.%" + t + "%", "falla.ilike.%" + t + "%"];
    if (/^\d+$/.test(t)) partes.push("numero.eq." + t);
    const cli = await buscarClientes(t, 30);
    if (cli.length) partes.push("cliente_id.in.(" + cli.map(function (c) { return c.id; }).join(",") + ")");
    q = q.or(partes.join(","));
  }

  q = q.order("prioridad", { ascending: false })
       .order("fecha_recibido", { ascending: false })
       .limit(o.limite || 2000);

  return db(q);
}

async function obtenerOrden(id) {
  const orden = await db(sb.from("ordenes").select(CAMPOS_ORDEN).eq("id", id).single());

  // La clave se pide aparte para que el detalle siga funcionando si
  // todavía no se ejecutó sql/26_claves_ordenes.sql.
  try {
    const clave = await db(sb.from("ordenes")
      .select("clave_tipo,clave_valor").eq("id", id).single());
    if (clave) {
      orden.clave_tipo = clave.clave_tipo;
      orden.clave_valor = clave.clave_valor;
    }
  } catch (e) { /* columnas pendientes de crear */ }

  try {
    const extra = await db(sb.from("ordenes")
      .select("tipo_equipo").eq("id", id).single());
    if (extra) orden.tipo_equipo = extra.tipo_equipo;
  } catch (e) { /* sql/38 pendiente de ejecutar */ }

  const [items, pagos, historial, garantias, cierre, devoluciones, gastos, auditoria] = await Promise.all([
    db(sb.from("orden_items").select("*").eq("orden_id", id).order("id")),
    db(sb.from("pagos").select("*").eq("orden_id", id).order("fecha")),
    db(sb.from("historial_estados").select("*").eq("orden_id", id).order("creado_en")),
    db(sb.from("garantias").select("*").eq("orden_id", id).order("fecha", { ascending: false })),
    db(sb.from("orden_cierres").select("*").eq("orden_id", id).maybeSingle())
      .catch(function () { return null; }),
    db(sb.from("orden_devoluciones").select("*").eq("orden_id", id).order("fecha"))
      .catch(function () { return []; }),
    db(sb.from("orden_gastos").select("*").eq("orden_id", id).order("id"))
      .catch(function () { return []; }),
    db(sb.from("orden_auditoria").select("*").eq("orden_id", id).order("creado_en", { ascending: false }))
      .catch(function () { return []; })
  ]);

  const componentesIds = (items || []).map(function (i) { return i.donante_componente_id; })
    .filter(Boolean);
  if (componentesIds.length) {
    try {
      const componentes = await db(sb.from("repuesto_donante_componentes")
        .select("id,nombre,donante_id,repuesto_donantes(numero,marca,modelo)")
        .in("id", componentesIds));
      const mapa = {};
      (componentes || []).forEach(function (c) { mapa[c.id] = c; });
      (items || []).forEach(function (i) {
        i.repuesto_donante_componentes = mapa[i.donante_componente_id] || null;
      });
    } catch (e) {
      // Si sql/32 todavía no se ejecutó, el detalle sigue funcionando.
    }
  }

  return {
    orden: orden, items: items, pagos: pagos, historial: historial,
    garantias: garantias, cierre: cierre, devoluciones: devoluciones,
    gastos: gastos || [], auditoria: auditoria || []
  };
}

/* Cierres de varias órdenes, para la ficha del cliente. */
async function cierresDeOrdenes(ids) {
  var lista = (ids || []).map(Number).filter(function (n) { return n > 0; });
  var mapa = {};
  for (var i = 0; i < lista.length; i += 200) {
    var trozo = lista.slice(i, i + 200);
    try {
      var filas = await dbAll(function () {
        return sb.from("orden_cierres")
          .select("orden_id,estado,diagnostico,devuelto,total_final,fecha_cierre,nota,creado_en")
          .in("orden_id", trozo)
          .order("orden_id");
      });
      filas.forEach(function (f) { mapa[f.orden_id] = f; });
    } catch (e) {
      // Si sql/28 todavía no se ejecutó, la ficha sigue funcionando.
      break;
    }
  }
  return mapa;
}

async function crearOrden(cab, items, pago, gastos) {
  let clienteId = cab.cliente_id || null;

  if (!clienteId) {
    const nombre = (cab.cliente_nombre || "").trim();
    if (!nombre) throw new Error("Escribe el nombre del cliente.");
    const nuevo = await crearCliente({ nombre: nombre, telefono: cab.cliente_telefono });
    clienteId = nuevo.id;
  }

  const fila = {
    cliente_id: clienteId,
    equipo: (cab.equipo || "").trim() || "Equipo",
    tipo_equipo: (cab.tipo_equipo || "").trim() || null,
    marca: (cab.marca || "").trim() || null,
    modelo: (cab.modelo || "").trim() || null,
    imei: (cab.imei || "").trim() || null,
    color: (cab.color || "").trim() || null,
    falla: (cab.falla || "").trim() || null,
    diagnostico: (cab.diagnostico || "").trim() || null,
    tecnico: (cab.tecnico || "").trim() || null,
    estado: cab.estado || "diagnostico",
    prioridad: cab.prioridad || "normal",
    envio: 0,
    gastos: 0,
    pago_tecnico: num(cab.pago_tecnico),
    descuento: num(cab.descuento),
    garantia_dias: Math.max(0, Math.round(num(cab.garantia_dias))),
    fecha_prometida: cab.fecha_prometida || null,
    notas: (cab.notas || "").trim() || null,
    creado_por: (await sesionActual()).user.id
  };

  // Solo se envían las columnas de clave si el usuario registró una.
  // Así la creación de órdenes sigue funcionando si sql/26 aún no se ejecutó.
  if (cab.clave_tipo) {
    fila.clave_tipo = cab.clave_tipo;
    fila.clave_valor = (cab.clave_valor || "").trim() || null;
  }

  let orden;
  try {
    orden = await db(sb.from("ordenes").insert(fila).select().single());
  } catch (e) {
    if (/tipo_equipo/i.test(errorDe(e))) {
      throw new Error("Falta ejecutar sql/38_ordenes_tipo_equipo_auditoria.sql en Supabase.");
    }
    // Si sql/26 todavía no se ejecutó, no bloquear la creación de la orden.
    if (/clave_(tipo|valor)|schema cache|column .* does not exist/i.test(errorDe(e))) {
      delete fila.clave_tipo;
      delete fila.clave_valor;
      try {
        orden = await db(sb.from("ordenes").insert(fila).select().single());
      } catch (e2) {
        if (/tipo_equipo/i.test(errorDe(e2))) {
          throw new Error("Falta ejecutar sql/38_ordenes_tipo_equipo_auditoria.sql en Supabase.");
        }
        throw e2;
      }
      orden.clave_guardada = false;
    } else {
      throw e;
    }
  }

  const filas = (items || []).filter(function (i) { return i.descripcion && i.descripcion.trim(); })
    .map(function (i) {
      return {
        orden_id: orden.id,
        tipo: "servicio",
        servicio_id: i.servicio_id || null,
        descripcion: i.descripcion.trim(),
        cantidad: numCantidad(i.cantidad) || 1,
        costo_unitario: 0,
        precio_unitario: num(i.precio_unitario),
        envio: 0,
        costo_repuestos: num(i.costo_repuestos),
        origen_repuesto: i.origen_repuesto || "ninguno",
        donante_componente_id: i.donante_componente_id ? Number(i.donante_componente_id) : null,
        proveedor_repuesto: (i.proveedor_repuesto || "").trim() || null
      };
    });

  const pagos = Array.isArray(pago) ? pago : (pago ? [pago] : []);
  const filasPago = [];
  if (pagos.length) {
    const s = await sesionActual();
    pagos.forEach(function (p) {
      if (num(p.monto) <= 0) return;
      filasPago.push({
        orden_id: orden.id,
        monto: num(p.monto),
        metodo: p.metodo || "efectivo",
        nota: (p.nota || "Abono inicial").trim() || null,
        fecha: fechaPago(p.fecha),
        usuario: s ? s.user.id : null
      });
    });
  }

  const filasGasto = (gastos || []).filter(function (g) {
    return g && g.descripcion && g.descripcion.trim() && num(g.monto) > 0;
  }).map(function (g) {
    return {
      orden_id: orden.id,
      tipo: g.tipo === "envio" ? "envio" : "otro",
      descripcion: g.descripcion.trim(),
      monto: num(g.monto)
    };
  });

  try {
    if (filas.length) await db(sb.from("orden_items").insert(filas));
    if (filasGasto.length) await db(sb.from("orden_gastos").insert(filasGasto));
    if (filasPago.length) await db(sb.from("pagos").insert(filasPago));
  } catch (e) {
    // Si una pieza del inventario no está disponible o falla un pago,
    // se borra la orden para no dejar una orden a medias.
    try { await db(sb.from("ordenes").delete().eq("id", orden.id)); } catch (e2) { /* sin permisos o red */ }
    throw e;
  }

  return orden;
}

async function actualizarOrden(id, campos) {
  const permitidos = ["equipo", "tipo_equipo", "marca", "modelo", "imei", "color", "falla", "diagnostico",
    "tecnico", "pago_tecnico", "estado", "prioridad", "descuento",
    "garantia_dias", "fecha_prometida", "notas", "cliente_id", "clave_tipo", "clave_valor"];
  const fila = {};
  permitidos.forEach(function (k) {
    if (k in campos) fila[k] = campos[k];
  });

  try {
    return await db(sb.from("ordenes").update(fila).eq("id", id).select().single());
  } catch (e) {
    if (/tipo_equipo/i.test(errorDe(e))) {
      throw new Error("Falta ejecutar sql/38_ordenes_tipo_equipo_auditoria.sql en Supabase.");
    }
    // Si sql/26 todavía no se ejecutó, guardar el resto de la orden.
    const teniaClave = "clave_tipo" in fila || "clave_valor" in fila;
    if (teniaClave && /clave_(tipo|valor)|schema cache|column .* does not exist/i.test(errorDe(e))) {
      delete fila.clave_tipo;
      delete fila.clave_valor;
      try {
        const res = await db(sb.from("ordenes").update(fila).eq("id", id).select().single());
        res.clave_guardada = false;
        return res;
      } catch (e2) {
        if (/tipo_equipo/i.test(errorDe(e2))) {
          throw new Error("Falta ejecutar sql/38_ordenes_tipo_equipo_auditoria.sql en Supabase.");
        }
        throw e2;
      }
    }
    throw e;
  }
}

async function cambiarEstado(id, estado) {
  return db(sb.from("ordenes").update({ estado: estado }).eq("id", id).select().single());
}

/* Cierra una orden cancelada/no reparable con diagnóstico opcional.
   devolver = true  -> devuelve los abonos y cobra el diagnóstico aparte.
   devolver = false -> aplica el abono al diagnóstico. */
async function cerrarOrdenSinReparacion(id, datos) {
  return db(sb.rpc("cerrar_orden_sin_reparacion", {
    p_orden_id: Number(id),
    p_estado: datos.estado,
    p_diagnostico: num(datos.diagnostico),
    p_devolver: !!datos.devolver,
    p_metodo: datos.metodo || "efectivo",
    p_fecha: fechaPago(datos.fecha),
    p_nota: (datos.nota || "").trim() || null
  }));
}

async function eliminarOrden(id) {
  return db(sb.from("ordenes").delete().eq("id", id));
}

/* ---------------- ÍTEMS ---------------- */
async function agregarItem(ordenId, item) {
  return db(sb.from("orden_items").insert({
    orden_id: ordenId,
    tipo: "servicio",
    servicio_id: item.servicio_id || null,
    descripcion: item.descripcion.trim(),
    cantidad: numCantidad(item.cantidad) || 1,
    costo_unitario: 0,
    precio_unitario: num(item.precio_unitario),
    envio: 0,
    costo_repuestos: num(item.costo_repuestos),
    origen_repuesto: item.origen_repuesto || "ninguno",
    donante_componente_id: item.donante_componente_id ? Number(item.donante_componente_id) : null,
    proveedor_repuesto: (item.proveedor_repuesto || "").trim() || null
  }).select().single());
}

async function actualizarItem(id, item) {
  return db(sb.from("orden_items").update({
    servicio_id: item.servicio_id || null,
    descripcion: item.descripcion.trim(),
    cantidad: numCantidad(item.cantidad) || 1,
    costo_unitario: 0,
    precio_unitario: num(item.precio_unitario),
    envio: 0,
    costo_repuestos: num(item.costo_repuestos),
    origen_repuesto: item.origen_repuesto || "ninguno",
    donante_componente_id: item.donante_componente_id ? Number(item.donante_componente_id) : null,
    proveedor_repuesto: (item.proveedor_repuesto || "").trim() || null
  }).eq("id", id).select().single());
}

async function eliminarItem(id) {
  return db(sb.from("orden_items").delete().eq("id", id));
}

/* ---------------- GASTOS DE LA ORDEN ---------------- */
async function agregarGastoOrden(ordenId, gasto) {
  return db(sb.from("orden_gastos").insert({
    orden_id: ordenId,
    tipo: gasto.tipo === "envio" ? "envio" : "otro",
    descripcion: (gasto.descripcion || "").trim(),
    monto: num(gasto.monto)
  }).select().single());
}

async function actualizarGastoOrden(id, gasto) {
  return db(sb.from("orden_gastos").update({
    tipo: gasto.tipo === "envio" ? "envio" : "otro",
    descripcion: (gasto.descripcion || "").trim(),
    monto: num(gasto.monto)
  }).eq("id", id).select().single());
}

async function eliminarGastoOrden(id) {
  return db(sb.from("orden_gastos").delete().eq("id", id));
}

/* ---------------- PAGOS ---------------- */
function fechaPago(f) {
  if (!f) return new Date().toISOString();
  const txt = String(f).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(txt)) {
    // Mediodía local: evita que un pago de la noche se corra al día siguiente.
    const d = new Date(txt + "T12:00:00");
    return isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
  }
  const d = new Date(txt);
  return isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

async function agregarPago(ordenId, pago) {
  const s = await sesionActual();
  const pagos = Array.isArray(pago) ? pago : [pago];
  const filas = pagos.filter(function (p) { return num(p.monto) > 0; })
    .map(function (p) {
      return {
        orden_id: ordenId,
        monto: num(p.monto),
        metodo: p.metodo || "efectivo",
        nota: (p.nota || "").trim() || null,
        fecha: fechaPago(p.fecha),
        usuario: s ? s.user.id : null
      };
    });
  if (!filas.length) throw new Error("Escribe un monto mayor a 0.");
  return db(sb.from("pagos").insert(filas).select());
}

async function eliminarPago(id) {
  return db(sb.from("pagos").delete().eq("id", id));
}

/* ---------------- MOVIMIENTOS DE DINERO ---------------- */
async function listarMovimientos(desde, hasta) {
  let q = sb.from("movimientos_dinero").select("*").order("creado_en", { ascending: false }).limit(300);
  if (desde) q = q.gte("creado_en", inicioDiaISO(desde));
  if (hasta) q = q.lte("creado_en", finDiaISO(hasta));
  return db(q);
}

async function crearMovimiento(mov) {
  const s = await sesionActual();
  return db(sb.from("movimientos_dinero").insert({
    tipo: mov.tipo,
    cuenta: mov.cuenta || "efectivo",
    monto: num(mov.monto),
    persona: (mov.persona || "").trim() || null,
    nota: (mov.nota || "").trim() || null,
    usuario: s ? s.user.id : null
  }).select().single());
}

async function eliminarMovimiento(id) {
  return db(sb.from("movimientos_dinero").delete().eq("id", id));
}

/* ---------------- EQUIPOS PARA REPUESTOS ---------------- */
async function listarDonantesRepuestos() {
  return dbAll(function () {
    return sb.from("v_repuesto_donantes").select("*").order("fecha_compra", { ascending: false });
  });
}

async function obtenerDonanteRepuesto(id) {
  const [donante, componentes] = await Promise.all([
    db(sb.from("v_repuesto_donantes").select("*").eq("id", id).single()),
    db(sb.from("repuesto_donante_componentes").select("*")
      .eq("donante_id", id).order("orden").order("nombre"))
  ]);
  return { donante: donante, componentes: componentes };
}

async function catalogoComponentesRepuesto(tipo) {
  return db(sb.from("repuesto_componentes").select("*")
    .eq("activo", true).eq("tipo_equipo", tipo || "celular")
    .order("orden").order("nombre"));
}

async function componentesDisponiblesRepuesto(texto, excluir) {
  let q = sb.from("v_repuesto_componentes_disponibles").select("*")
    .order("marca").order("modelo").order("componente").limit(200);
  const t = (texto || "").trim().replace(/[,()]/g, " ");
  if (t) {
    q = q.or("marca.ilike.%" + t + "%,modelo.ilike.%" + t + "%,componente.ilike.%" + t + "%");
  }
  const filas = await db(q);
  const ids = (excluir || []).map(Number);
  return (filas || []).filter(function (f) { return ids.indexOf(Number(f.componente_id)) < 0; });
}

async function crearDonanteRepuesto(datos, componentes) {
  return db(sb.rpc("crear_donante_repuesto", {
    p_donante: datos,
    p_componentes: componentes || []
  }));
}

async function actualizarDonanteRepuesto(id, datos) {
  return db(sb.rpc("actualizar_donante_repuesto", {
    p_id: Number(id),
    p_donante: datos
  }));
}

async function actualizarComponenteRepuesto(id, datos) {
  return db(sb.rpc("actualizar_componente_repuesto", {
    p_componente_id: Number(id),
    p_estado: datos.estado,
    p_precio_estimado: num(datos.precio_estimado),
    p_nota: datos.nota || null
  }));
}

async function agregarComponenteRepuesto(donanteId, datos) {
  return db(sb.rpc("agregar_componente_repuesto", {
    p_donante_id: Number(donanteId),
    p_nombre: (datos.nombre || "").trim(),
    p_categoria: (datos.categoria || "").trim() || null,
    p_precio_estimado: num(datos.precio_estimado),
    p_estado: datos.estado || "disponible"
  }));
}

async function marcarEquipoCompletoRepuesto(donanteId) {
  return db(sb.rpc("marcar_equipo_completo", { p_donante_id: Number(donanteId) }));
}

async function venderRepuesto(componenteId, datos) {
  return db(sb.rpc("vender_repuesto", {
    p_componente_id: Number(componenteId),
    p_precio: num(datos.precio),
    p_metodo: datos.metodo || "efectivo",
    p_fecha: fechaPago(datos.fecha),
    p_cliente_id: datos.cliente_id ? Number(datos.cliente_id) : null,
    p_cliente_nombre: (datos.cliente_nombre || "").trim() || null,
    p_nota: (datos.nota || "").trim() || null
  }));
}

async function eliminarVentaRepuesto(id) {
  return db(sb.rpc("eliminar_venta_repuesto", { p_venta_id: Number(id) }));
}

async function eliminarDonanteRepuesto(id) {
  return db(sb.rpc("eliminar_donante_repuesto", { p_id: Number(id) }));
}

async function devolverPiezaOrdenItem(itemId) {
  return db(sb.rpc("devolver_pieza_orden_item", { p_item_id: Number(itemId) }));
}

async function movimientosRepuestos(desde, hasta) {
  return dbAll(function () {
    var q = sb.from("v_repuesto_movimientos").select("*").order("fecha", { ascending: false });
    return _rangoFechas(q, "fecha", desde, hasta);
  });
}

async function movimientosDonanteRepuesto(donanteId) {
  return db(sb.from("v_repuesto_movimientos").select("*")
    .eq("donante_id", Number(donanteId)).order("fecha", { ascending: false }));
}

async function repuestosGananciaPeriodo(desde, hasta) {
  try {
    const filas = await db(sb.rpc("repuestos_ganancia_periodo", {
      p_desde: inicioDiaISO(desde),
      p_hasta: finDiaISO(hasta)
    }));
    return (filas && filas[0]) || {
      ventas_externas: 0, ventas_internas: 0, ventas_count: 0,
      ganancia: 0, costo_pendiente: 0
    };
  } catch (e) {
    return {
      ventas_externas: 0, ventas_internas: 0, ventas_count: 0,
      ganancia: 0, costo_pendiente: 0
    };
  }
}

/* ---------------- CONSULTAS DE REPORTES ---------------- */
function _rangoFechas(q, campo, desde, hasta) {
  if (desde) q = q.gte(campo, inicioDiaISO(desde));
  if (hasta) q = q.lte(campo, finDiaISO(hasta));
  return q;
}

async function ordenesEntre(desde, hasta) {
  return dbAll(function () {
    var q = sb.from("ordenes")
      .select("id,numero,estado,total,costo_servicios,costo_repuestos,envio,gastos,descuento,ganancia,saldo,pagado,fecha_recibido,fecha_entregado,equipo,falla,tecnico,historico")
      .order("id");
    return _rangoFechas(q, "fecha_recibido", desde, hasta);
  });
}

async function ordenesEntregadasEntre(desde, hasta) {
  return dbAll(function () {
    var q = sb.from("ordenes")
      .select("id,numero,total,costo_servicios,costo_repuestos,envio,gastos,descuento,ganancia,garantia_dias,fecha_entregado,equipo,tecnico")
      .eq("estado", "entregado")
      .order("id");
    return _rangoFechas(q, "fecha_entregado", desde, hasta);
  });
}

/* Cierres de órdenes canceladas/no reparables en el período.
   Si sql/28 todavía no se ejecutó, devuelve una lista vacía. */
async function cierresEntre(desde, hasta) {
  try {
    return await dbAll(function () {
      var q = sb.from("orden_cierres")
        .select("orden_id,estado,diagnostico,devuelto,total_final,fecha_cierre,nota")
        .order("orden_id");
      return _rangoFechas(q, "fecha_cierre", desde, hasta);
    });
  } catch (e) {
    return [];
  }
}

/* Cobros de reparaciones, accesorios y equipos en un solo listado.
   Las devoluciones entran como montos negativos para que la caja y los
   reportes queden netos sin cambiar a cada consumidor. */
async function pagosEntre(desde, hasta) {
  const res = await Promise.all([
    dbAll(function () {
      var q = sb.from("pagos").select("id,orden_id,monto,metodo,fecha").order("id");
      return _rangoFechas(q, "fecha", desde, hasta);
    }),
    dbAll(function () {
      var q = sb.from("accesorio_pagos").select("id,venta_id,monto,metodo,fecha").order("id");
      return _rangoFechas(q, "fecha", desde, hasta);
    }),
    dbAll(function () {
      var q = sb.from("equipo_pagos").select("id,venta_id,monto,metodo,fecha").order("id");
      return _rangoFechas(q, "fecha", desde, hasta);
    }),
    dbAll(function () {
      var q = sb.from("orden_devoluciones").select("id,orden_id,monto,metodo,fecha").order("id");
      return _rangoFechas(q, "fecha", desde, hasta);
    }).catch(function () { return []; }),
    dbAll(function () {
      var q = sb.from("repuesto_pagos").select("id,venta_id,monto,metodo,fecha").order("id");
      return _rangoFechas(q, "fecha", desde, hasta);
    }).catch(function () { return []; })
  ]);
  function conOrigen(lista, origen) {
    return lista.map(function (p) { p.origen = origen; return p; });
  }
  var devoluciones = res[3].map(function (d) {
    return {
      id: d.id,
      orden_id: d.orden_id,
      monto: -Math.abs(Number(d.monto || 0)),
      metodo: d.metodo,
      fecha: d.fecha,
      origen: "devolucion"
    };
  });
  return conOrigen(res[0], "reparacion")
    .concat(conOrigen(res[1], "accesorio"))
    .concat(conOrigen(res[2], "equipo"))
    .concat(conOrigen(res[4], "repuesto"))
    .concat(devoluciones)
    .sort(function (a, b) { return new Date(a.fecha) - new Date(b.fecha); });
}

async function movimientosEntre(desde, hasta) {
  return dbAll(function () {
    var q = sb.from("movimientos_dinero")
      .select("id,tipo,cuenta,monto,creado_en")
      .order("id");
    return _rangoFechas(q, "creado_en", desde, hasta);
  });
}

async function accesoriosVentasEntre(desde, hasta) {
  return dbAll(function () {
    var q = sb.from("accesorio_ventas")
      .select("id,total,ganancia,pagado,saldo,fecha,historico,canal,equipo_venta_id")
      .order("id");
    return _rangoFechas(q, "fecha", desde, hasta);
  });
}

async function equiposVentasEntre(desde, hasta) {
  return dbAll(function () {
    var q = sb.from("equipo_ventas")
      .select("id,total,ganancia,pagado,saldo,fecha,historico,costo_agregados")
      .order("id");
    return _rangoFechas(q, "fecha", desde, hasta);
  });
}

async function saldoCarteraTotal() {
  const res = await Promise.all([
    dbAll(function () { return sb.from("v_cartera").select("saldo").order("id"); }),
    dbAll(function () {
      return sb.from("v_accesorio_ventas").select("saldo")
        .gt("saldo", 0.5).neq("estado", "cancelada").order("id");
    }),
    dbAll(function () {
      return sb.from("v_equipo_ventas").select("saldo")
        .gt("saldo", 0.5).neq("estado_pago", "cancelada").order("id");
    })
  ]);
  return res.reduce(function (total, filas) {
    return total + filas.reduce(function (s, r) { return s + Number(r.saldo || 0); }, 0);
  }, 0);
}

/* ---------------- PANEL ---------------- */
async function datosPanel() {
  const hoy = hoyInput();
  const res = await Promise.all([
    db(sb.from("ordenes").select("id,numero,estado,prioridad,total,saldo,equipo,cliente_id,fecha_prometida,fecha_recibido,garantia_hasta,garantia_dias,clientes(nombre,telefono)").in("estado", ESTADOS_ABIERTOS)),
    db(sb.from("v_cartera").select("*").order("fecha_recibido").limit(200)),
    pagosEntre(hoy, hoy),
    db(sb.from("ordenes").select("id,numero,equipo,garantia_hasta,clientes(nombre,telefono)").not("garantia_hasta", "is", null).gte("garantia_hasta", hoy).lte("garantia_hasta", inputDate(new Date(Date.now() + 7 * 86400000)))),
    saldoCarteraTotal()
  ]);
  return {
    abiertas: res[0],
    cartera: res[1],
    pagosHoy: res[2],
    garantias: res[3],
    carteraTotal: res[4]
  };
}
