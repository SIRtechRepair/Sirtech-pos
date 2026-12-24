/* ============================================================
   SIR·TECH POS · Generador del contrato en Word
   ------------------------------------------------------------
   El texto legal vive en js/contrato-texto.js.
   La librería docx se carga desde CDN solo cuando se genera el
   primer contrato, para no cargar 1 MB en cada visita al POS.
   ============================================================ */

const DOCX_CDN = "https://cdn.jsdelivr.net/npm/docx@9.16.2/dist/index.iife.js";

window.__contratosEq = window.__contratosEq || {};
let _docxCargando = null;

function cargarDocx() {
  if (typeof docx !== "undefined") return Promise.resolve();
  if (_docxCargando) return _docxCargando;
  _docxCargando = new Promise(function (resolve, reject) {
    var s = document.createElement("script");
    s.src = DOCX_CDN;
    s.onload = resolve;
    s.onerror = function () { reject(new Error("No se pudo cargar la librería para generar Word.")); };
    document.head.appendChild(s);
  }).catch(function (e) {
    _docxCargando = null;
    throw e;
  });
  return _docxCargando;
}

/* ---------------- Utilidades de fechas y dinero ---------------- */

function _fecha(v) {
  if (typeof parseFecha === "function") return parseFecha(v);
  var d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
}

function _dos(n) { return String(n).padStart(2, "0"); }

function fechaCorta(v) {
  var d = _fecha(v);
  if (!d) return "";
  return _dos(d.getDate()) + "/" + _dos(d.getMonth() + 1) + "/" + d.getFullYear();
}

function fechaLargaContrato(v) {
  var d = _fecha(v);
  if (!d) return "";
  return d.toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric" });
}

function mesAnio(v) {
  var d = _fecha(v);
  if (!d) return "";
  var s = d.toLocaleDateString("es-CO", { month: "long", year: "numeric" });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function sumarMesContrato(v, meses) {
  var d = _fecha(v);
  if (!d) return "";
  var dia = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + meses);
  var ultimo = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(dia, ultimo));
  return d.getFullYear() + "-" + _dos(d.getMonth() + 1) + "-" + _dos(d.getDate());
}

/* ---------------- Números a letras ---------------- */

const _UNIDADES = ["", "UN", "DOS", "TRES", "CUATRO", "CINCO", "SEIS", "SIETE", "OCHO", "NUEVE"];
const _DECENAS = ["", "DIEZ", "VEINTE", "TREINTA", "CUARENTA", "CINCUENTA", "SESENTA", "SETENTA", "OCHENTA", "NOVENTA"];
const _CENTENAS = ["", "CIENTO", "DOSCIENTOS", "TRESCIENTOS", "CUATROCIENTOS", "QUINIENTOS", "SEISCIENTOS", "SETECIENTOS", "OCHOCIENTOS", "NOVECIENTOS"];
const _ESPECIALES = [
  "DIEZ", "ONCE", "DOCE", "TRECE", "CATORCE", "QUINCE", "DIECISÉIS", "DIECISIETE", "DIECIOCHO", "DIECINUEVE",
  "VEINTE", "VEINTIÚN", "VEINTIDÓS", "VEINTITRÉS", "VEINTICUATRO", "VEINTICINCO", "VEINTISÉIS", "VEINTISIETE", "VEINTIOCHO", "VEINTINUEVE"
];

function numeroALetrasBase(n) {
  n = Math.round(Number(n) || 0);
  if (n <= 0) return "";
  if (n === 100) return "CIEN";
  var c = Math.floor(n / 100);
  var resto = n % 100;
  var partes = [];
  if (c) partes.push(_CENTENAS[c]);
  if (resto) {
    if (resto < 10) partes.push(_UNIDADES[resto]);
    else if (resto < 30) partes.push(_ESPECIALES[resto - 10]);
    else {
      var d = Math.floor(resto / 10);
      var u = resto % 10;
      partes.push(_DECENAS[d] + (u ? " Y " + _UNIDADES[u] : ""));
    }
  }
  return partes.join(" ").replace(/\s+/g, " ").trim();
}

function numeroALetras(n) {
  n = Math.round(Math.abs(Number(n) || 0));
  if (n === 0) return "CERO PESOS";
  var millones = Math.floor(n / 1000000);
  var miles = Math.floor((n % 1000000) / 1000);
  var resto = n % 1000;
  var partes = [];
  if (millones) {
    if (millones === 1) partes.push("UN MILLÓN");
    else partes.push(numeroALetrasBase(millones) + " MILLONES");
  }
  if (miles) {
    if (miles === 1) partes.push("MIL");
    else partes.push(numeroALetrasBase(miles) + " MIL");
  }
  if (resto) partes.push(numeroALetrasBase(resto));
  return partes.join(" ").replace(/\s+/g, " ").trim() + " PESOS";
}

/* ---------------- Datos de la venta al contrato ---------------- */

function detalleInicialTexto(detalle, totalInicial) {
  var d = detalle || {};
  var total = Math.round(Number(totalInicial || 0));
  var forma = String(d.forma || "").toLowerCase();
  var efectivo = Math.round(Number(d.efectivo || 0));
  var equipo = Math.round(Number(d.equipo_valor || 0));
  var desc = String(d.equipo_descripcion || "").trim();
  if (!desc) {
    desc = [d.equipo_modelo || "", d.equipo_imei ? "IMEI " + d.equipo_imei : ""]
      .filter(Boolean).join(" · ");
  }
  if (!forma && total > 0) forma = "efectivo";

  if (forma === "equipo") {
    return "solo equipo en parte de pago: " + (desc || "equipo recibido") +
      ", valorado en " + cop(equipo);
  }
  if (forma === "mixto") {
    return "efectivo más equipo en parte de pago: " + cop(efectivo) +
      " en efectivo + " + (desc || "equipo recibido") +
      ", valorado en " + cop(equipo);
  }
  if (total <= 0) return "sin cuota inicial";
  return "solo efectivo";
}

function prepararDatosContrato(venta, cuotas, base) {
  var v = venta || {};
  var b = base || {};
  var d = _fecha(v.fecha) || new Date();
  var numero = "CT-" + d.getFullYear() + "-" + String(v.numero || 0).padStart(4, "0");
  var filas = (cuotas || []).map(function (c) {
    return {
      numero: Number(c.numero || 0),
      vence: c.fecha_vencimiento || c.vence || "",
      monto: Math.round(Number(c.monto || 0))
    };
  }).filter(function (c) { return c.numero > 0; }).sort(function (a, b) { return a.numero - b.numero; });

  return {
    version: (typeof CONTRATO_CFG !== "undefined" ? CONTRATO_CFG.version : "oficial"),
    numero: numero,
    lugar: b.lugar || (typeof CONTRATO_CFG !== "undefined" ? CONTRATO_CFG.lugar : "Arauca, Arauca"),
    fecha: v.fecha || new Date().toISOString(),
    vendedor: (typeof VENDEDOR_LEGAL !== "undefined" ? VENDEDOR_LEGAL : {
      nombre: "Didier Sneider Isaza Rojas",
      cedula: "1.116.493.053",
      expedida: "Sabaneta, Antioquia"
    }),
    comprador: b.comprador || {},
    equipo: b.equipo || {},
    precio: {
      total: Math.round(Number(v.total || 0)),
      inicial: Math.round(Number(v.inicial || 0)),
      inicialDetalle: v.inicial_detalle || {},
      ncuotas: Math.max(0, Math.round(Number(v.numero_cuotas || 0))),
      valorCuota: Math.round(Number(v.valor_cuota || 0)),
      primerPago: v.primer_pago || "",
      cuotas: filas
    }
  };
}

/* ---------------- Normalización para el Word ---------------- */

function _texto(v) {
  return String(v == null ? "" : v).trim();
}

function _interpolar(texto, datos) {
  return String(texto).replace(/\{\{\s*([\w.]+)\s*\}\}/g, function (_, ruta) {
    var valor = ruta.split(".").reduce(function (o, k) {
      return (o && o[k] != null) ? o[k] : "";
    }, datos);
    return String(valor == null ? "" : valor);
  });
}

function prepararDatosWord(datos) {
  var d = datos || {};
  var comp = d.comprador || {};
  var eq = d.equipo || {};
  var total = Math.round(Number(d.precio && d.precio.total || 0));
  var inicial = Math.round(Number(d.precio && d.precio.inicial || 0));
  var inicialDetalle = detalleInicialTexto(d.precio && d.precio.inicialDetalle, inicial);
  var n = Math.max(0, Math.round(Number(d.precio && d.precio.ncuotas || 0)));
  var valorCuota = Math.round(Number(d.precio && d.precio.valorCuota || 0));
  var fecha = d.fecha || new Date().toISOString();
  var cuotas = (d.precio && d.precio.cuotas || []).map(function (c) {
    return { numero: Number(c.numero || 0), vence: c.vence || c.fecha_vencimiento || "", monto: Math.round(Number(c.monto || 0)) };
  }).filter(function (c) { return c.numero > 0; }).sort(function (a, b) { return a.numero - b.numero; });

  if (!cuotas.length && n > 0) {
    var saldo = Math.max(total - inicial, 0);
    var base = valorCuota || Math.round(saldo / n);
    var acum = 0;
    for (var i = 1; i <= n; i++) {
      var monto = i === n ? saldo - acum : base;
      acum += monto;
      cuotas.push({
        numero: i,
        vence: sumarMesContrato((d.precio && d.precio.primerPago) || fecha, i - 1),
        monto: monto
      });
    }
  }

  var face = _texto(eq.faceid || "Sí");
  var faceTexto = face === "No"
    ? "NO cuenta con FaceID"
    : (face === "No aplica" ? "no cuenta con FaceID (no aplica)" : "CUENTA con FaceID");

  return {
    contrato: {
      numero: _texto(d.numero || "CT-0000-0000"),
      lugar: _texto(d.lugar || "Arauca, Arauca"),
      fechaTexto: fechaLargaContrato(fecha)
    },
    vendedor: {
      nombre: _texto((d.vendedor && d.vendedor.nombre) || "Didier Sneider Isaza Rojas"),
      cedula: _texto((d.vendedor && d.vendedor.cedula) || "1.116.493.053"),
      expedida: _texto((d.vendedor && d.vendedor.expedida) || "Sabaneta, Antioquia")
    },
    comprador: {
      nombre: _texto(comp.nombre || "—"),
      cedula: _texto(comp.cedula || "—"),
      expedida: _texto(comp.expedida || "—"),
      direccion: _texto(comp.direccion || "—"),
      ciudad: _texto(comp.ciudad || "Arauca"),
      email: _texto(comp.email || "no informado"),
      telefono: _texto(comp.telefono || "—")
    },
    equipo: {
      tipo: _texto(eq.tipo || "iPhone"),
      equipo: _texto(eq.equipo || "—"),
      capacidad: _texto(eq.capacidad || "—"),
      modelo: _texto(eq.modelo || "—"),
      serial: _texto(eq.serial || "—"),
      imei1: _texto(eq.imei1 || "—"),
      imei2: _texto(eq.imei2 || "—"),
      faceid: face,
      faceidTexto: faceTexto
    },
    precio: {
      total: total,
      totalFmt: cop(total),
      totalLetras: numeroALetras(total),
      inicial: inicial,
      inicialFmt: cop(inicial),
      inicialDetalle: inicialDetalle,
      fechaInicial: fechaCorta(fecha),
      ncuotas: n,
      valorCuota: valorCuota,
      valorCuotaFmt: cop(valorCuota),
      cuotas: cuotas,
      valor5Fmt: cop(Math.round(total * 0.05)),
      valor50Fmt: cop(Math.round(total * 0.5))
    }
  };
}

/* ---------------- Construcción del .docx ---------------- */

function _runs(texto, opts) {
  opts = opts || {};
  var partes = String(texto == null ? "" : texto).split(/(\*\*[^*]+\*\*)/g);
  var salida = [];
  partes.forEach(function (p) {
    if (p === "") return;
    var negrita = /^\*\*[^*]+\*\*$/.test(p);
    var t = negrita ? p.slice(2, -2) : p;
    salida.push(new docx.TextRun({
      text: t,
      bold: negrita || !!opts.bold,
      italics: !!opts.italics,
      size: opts.size || 22,
      color: opts.color,
      font: "Times New Roman"
    }));
  });
  return salida.length ? salida : [new docx.TextRun({ text: "", font: "Times New Roman", size: 22 })];
}

function _parrafo(texto, opts) {
  opts = opts || {};
  return new docx.Paragraph({
    alignment: opts.alignment || docx.AlignmentType.JUSTIFIED,
    spacing: opts.spacing || { after: 120, line: 276 },
    keepNext: !!opts.keepNext,
    indent: opts.indent,
    children: _runs(texto, opts)
  });
}

function _titulo(texto) {
  return _parrafo(texto, {
    alignment: docx.AlignmentType.LEFT,
    spacing: { before: 240, after: 80, line: 276 },
    keepNext: true,
    bold: true
  });
}

function _bullet(texto) {
  return _parrafo("• " + texto, {
    alignment: docx.AlignmentType.LEFT,
    spacing: { after: 60, line: 276 },
    indent: { left: 720, hanging: 360 }
  });
}

function _celda(texto, ancho, alineacion, opciones) {
  opciones = opciones || {};
  return new docx.TableCell({
    width: { size: ancho, type: docx.WidthType.PERCENTAGE },
    shading: opciones.shading ? { fill: opciones.shading } : undefined,
    children: [
      new docx.Paragraph({
        alignment: alineacion || docx.AlignmentType.LEFT,
        spacing: { after: 0, line: 240 },
        children: _runs(texto, { bold: !!opciones.bold, size: 20 })
      })
    ]
  });
}

function _bordesTabla() {
  return {
    top: { style: docx.BorderStyle.SINGLE, size: 4, color: "BFBFBF" },
    bottom: { style: docx.BorderStyle.SINGLE, size: 4, color: "BFBFBF" },
    left: { style: docx.BorderStyle.SINGLE, size: 4, color: "BFBFBF" },
    right: { style: docx.BorderStyle.SINGLE, size: 4, color: "BFBFBF" },
    insideHorizontal: { style: docx.BorderStyle.SINGLE, size: 4, color: "D9D9D9" },
    insideVertical: { style: docx.BorderStyle.SINGLE, size: 4, color: "D9D9D9" }
  };
}

function _tablaCuotas(d) {
  var filas = [
    new docx.TableRow({
      tableHeader: true,
      children: [
        _celda("Cuota", 15, docx.AlignmentType.CENTER, { bold: true, shading: "F2F2F2" }),
        _celda("Fecha de vencimiento", 45, docx.AlignmentType.CENTER, { bold: true, shading: "F2F2F2" }),
        _celda("Valor", 40, docx.AlignmentType.CENTER, { bold: true, shading: "F2F2F2" })
      ]
    })
  ];
  d.precio.cuotas.forEach(function (c) {
    filas.push(new docx.TableRow({
      cantSplit: true,
      children: [
        _celda(String(c.numero), 15, docx.AlignmentType.CENTER),
        _celda(fechaCorta(c.vence), 45, docx.AlignmentType.CENTER),
        _celda(cop(c.monto), 40, docx.AlignmentType.RIGHT)
      ]
    }));
  });
  return new docx.Table({
    width: { size: 100, type: docx.WidthType.PERCENTAGE },
    borders: _bordesTabla(),
    rows: filas
  });
}

function _tablaFirmas(d) {
  function celdaFirma(titulo, nombre, cedula, expedida) {
    return new docx.TableCell({
      width: { size: 50, type: docx.WidthType.PERCENTAGE },
      borders: {
        top: { style: docx.BorderStyle.NONE }, bottom: { style: docx.BorderStyle.NONE },
        left: { style: docx.BorderStyle.NONE }, right: { style: docx.BorderStyle.NONE }
      },
      children: [
        new docx.Paragraph({
          alignment: docx.AlignmentType.CENTER,
          spacing: { after: 360 },
          children: _runs(titulo, { bold: true })
        }),
        new docx.Paragraph({
          alignment: docx.AlignmentType.CENTER,
          spacing: { after: 60 },
          children: _runs("_______________________________")
        }),
        new docx.Paragraph({
          alignment: docx.AlignmentType.CENTER,
          spacing: { after: 0 },
          children: _runs("Nombre: " + nombre)
        }),
        new docx.Paragraph({
          alignment: docx.AlignmentType.CENTER,
          spacing: { after: 0 },
          children: _runs("C.C. No. " + cedula + " - " + expedida)
        })
      ]
    });
  }
  return new docx.Table({
    width: { size: 100, type: docx.WidthType.PERCENTAGE },
    borders: {
      top: { style: docx.BorderStyle.NONE }, bottom: { style: docx.BorderStyle.NONE },
      left: { style: docx.BorderStyle.NONE }, right: { style: docx.BorderStyle.NONE },
      insideHorizontal: { style: docx.BorderStyle.NONE }, insideVertical: { style: docx.BorderStyle.NONE }
    },
    rows: [
      new docx.TableRow({
        cantSplit: true,
        children: [
          celdaFirma("Firma del VENDEDOR", d.vendedor.nombre, d.vendedor.cedula, d.vendedor.expedida),
          celdaFirma("Firma del COMPRADOR", d.comprador.nombre, d.comprador.cedula, d.comprador.expedida)
        ]
      })
    ]
  });
}

function construirContratoWord(datos) {
  if (typeof docx === "undefined") {
    throw new Error("La librería para generar Word no está cargada.");
  }
  var d = prepararDatosWord(datos);

  var hijos = [];
  hijos.push(new docx.Paragraph({
    alignment: docx.AlignmentType.RIGHT,
    spacing: { after: 0 },
    children: _runs("Contrato No. " + d.contrato.numero, { bold: true })
  }));
  hijos.push(new docx.Paragraph({
    alignment: docx.AlignmentType.RIGHT,
    spacing: { after: 240 },
    children: _runs(d.contrato.lugar + ", " + d.contrato.fechaTexto)
  }));
  hijos.push(new docx.Paragraph({
    alignment: docx.AlignmentType.CENTER,
    spacing: { before: 120, after: 280 },
    children: _runs(CONTRATO_TITULO, { bold: true, size: 28 })
  }));

  CONTRATO_BLOQUES.forEach(function (b) {
    if (b.t === "parrafo") {
      hijos.push(_parrafo(_interpolar(b.x, d)));
    } else if (b.t === "titulo") {
      hijos.push(_titulo(_interpolar(b.x, d)));
    } else if (b.t === "bullet") {
      hijos.push(_bullet(_interpolar(b.x, d)));
    } else if (b.t === "equipo") {
      hijos.push(_bullet("**Equipo:** " + d.equipo.equipo));
      hijos.push(_bullet("**Capacidad:** " + d.equipo.capacidad));
      hijos.push(_bullet("**Modelo:** " + d.equipo.modelo));
      hijos.push(_bullet("**Número de serie:** " + d.equipo.serial));
      hijos.push(_bullet("**IMEI 1:** " + d.equipo.imei1));
      hijos.push(_bullet("**IMEI 2:** " + d.equipo.imei2));
    } else if (b.t === "tablaCuotas") {
      hijos.push(_tablaCuotas(d));
      hijos.push(new docx.Paragraph({ spacing: { after: 120 }, children: [] }));
    } else if (b.t === "firma") {
      hijos.push(new docx.Paragraph({ spacing: { before: 360 }, children: [] }));
      hijos.push(_tablaFirmas(d));
    } else if (b.t === "espacio") {
      hijos.push(new docx.Paragraph({ children: [] }));
    }
  });

  var footer = new docx.Footer({
    children: [
      new docx.Paragraph({
        alignment: docx.AlignmentType.CENTER,
        spacing: { before: 0, after: 0 },
        children: [
          new docx.TextRun({
            text: ((typeof CFG !== "undefined" && CFG.negocio) || "SIR·TECH") + " · Contrato No. " + d.contrato.numero + " · Página ",
            size: 16,
            color: "808080",
            font: "Times New Roman"
          }),
          new docx.TextRun({ children: [docx.PageNumber.CURRENT], size: 16, color: "808080", font: "Times New Roman" }),
          new docx.TextRun({ text: " de ", size: 16, color: "808080", font: "Times New Roman" }),
          new docx.TextRun({ children: [docx.PageNumber.TOTAL_PAGES], size: 16, color: "808080", font: "Times New Roman" })
        ]
      })
    ]
  });

  return new docx.Document({
    styles: {
      default: {
        document: {
          run: { font: "Times New Roman", size: 22 },
          paragraph: { spacing: { line: 276, after: 120 } }
        }
      }
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: { top: 1440, right: 1440, bottom: 1440, left: 1440, header: 720, footer: 720 }
          }
        },
        footers: { default: footer },
        children: hijos
      }
    ]
  });
}

function _nombreArchivo(datos) {
  var nombre = (datos.comprador && datos.comprador.nombre) || "Cliente";
  nombre = nombre.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);
  return "Contrato_" + (datos.numero || "sin_numero") + "_" + (nombre || "Cliente") + ".docx";
}

async function descargarContratoWord(datos) {
  await cargarDocx();
  var doc = construirContratoWord(datos);
  var blob = await docx.Packer.toBlob(doc);
  var nombre = _nombreArchivo(datos);
  var url = URL.createObjectURL(blob);
  var a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  return nombre;
}
