/* ============================================================
   SIR·TECH POS · Texto del contrato de compraventa
   ------------------------------------------------------------
   Este archivo contiene SOLO el texto del contrato. La lógica
   para llenarlo y generar el Word está en js/contrato.js.

   Los valores entre {{...}} se reemplazan con los datos de la
   venta. Los textos entre **...** se muestran en negrita.
   Los bloques disponibles son:
     { t: "parrafo", x: "..." }
     { t: "titulo",  x: "..." }
     { t: "bullet",  x: "..." }
     { t: "equipo" }          -> lista las características del equipo
     { t: "tablaCuotas" }     -> tabla de cuotas
     { t: "firma" }           -> bloque de firmas
     { t: "espacio" }
   ============================================================ */

const CONTRATO_TITULO = "CONTRATO DE COMPRAVENTA DE EQUIPO MÓVIL";

const CONTRATO_BLOQUES = [
  { t: "parrafo", x: `Entre los suscritos, a saber:` },
  { t: "parrafo", x: `**VENDEDOR:** {{vendedor.nombre}}, mayor de edad, identificado con cédula de ciudadanía No. {{vendedor.cedula}}, expedida en {{vendedor.expedida}}.` },
  { t: "parrafo", x: `**COMPRADOR:** {{comprador.nombre}}, mayor de edad, identificado(a) con cédula de ciudadanía No. {{comprador.cedula}}, expedida en {{comprador.expedida}}, domiciliado(a) en {{comprador.direccion}}, {{comprador.ciudad}}, con correo electrónico {{comprador.email}} y número de contacto {{comprador.telefono}}.` },
  { t: "parrafo", x: `Las partes anteriormente identificadas manifiestan que actúan en nombre propio y que tienen capacidad legal para celebrar el presente Contrato de Compraventa de Equipo Móvil, el cual se regirá por las siguientes cláusulas:` },

  { t: "titulo", x: `PRIMERA. OBJETO` },
  { t: "parrafo", x: `El VENDEDOR vende y el COMPRADOR compra un equipo móvil con las siguientes características:` },
  { t: "equipo" },
  { t: "parrafo", x: `El COMPRADOR declara conocer y aceptar que el equipo {{equipo.faceidTexto}}.` },

  { t: "titulo", x: `SEGUNDA. ESTADO DEL EQUIPO` },
  { t: "parrafo", x: `El equipo se entrega en funcionamiento y en el estado anteriormente descrito. El COMPRADOR manifiesta haber revisado el equipo y estar conforme con sus condiciones físicas y funcionales, aceptándolo así al momento de la firma del presente contrato.` },

  { t: "titulo", x: `TERCERA. RECONOCIMIENTO DEL BLOQUEO iCLOUD` },
  { t: "parrafo", x: `El COMPRADOR reconoce, acepta y autoriza expresamente que el equipo objeto del presente contrato permanecerá vinculado a la cuenta iCloud del taller de reparaciones SIRtech como mecanismo de garantía y respaldo de la obligación de pago, hasta que el valor total del equipo sea cancelado en su totalidad.` },
  { t: "parrafo", x: `El COMPRADOR declara que entiende que dicho bloqueo no constituye retención indebida, abuso de confianza ni apropiación ilegal, sino una medida legítima de seguridad mientras exista saldo pendiente.` },
  { t: "parrafo", x: `Una vez se realice el pago total del equipo, el VENDEDOR procederá a retirar la cuenta iCloud del taller para que el COMPRADOR pueda configurar libremente su cuenta personal.` },
  { t: "parrafo", x: `En caso de que, durante el período en que exista saldo pendiente, sea necesario ingresar la contraseña del Apple ID para realizar cualquier procedimiento, incluyendo, entre otros, la descarga o actualización de aplicaciones, la restauración o formateo del equipo, la reactivación del dispositivo después de un bloqueo, o cualquier otra operación que requiera autenticación con la cuenta de iCloud, EL COMPRADOR deberá presentar físicamente el equipo en las instalaciones de SIRtech para que el procedimiento sea realizado por personal autorizado.` },
  { t: "parrafo", x: `La única excepción a lo anterior será el procedimiento de liberación de la cuenta de iCloud una vez se haya realizado y verificado el pago total del equipo, el cual podrá efectuarse de forma remota conforme a las condiciones establecidas en el presente contrato.` },
  { t: "parrafo", x: `Bajo ninguna circunstancia SIRtech suministrará, revelará, compartirá o enviará la contraseña del Apple ID al comprador ni a terceros, independientemente del medio utilizado para solicitarla.` },
  { t: "parrafo", x: `Si el comprador no se encuentra en la ciudad de Arauca, deberá remitir el equipo a las instalaciones de SIRtech en Arauca, Arauca, o enviarlo a la ciudad de Bucaramanga, donde un asociado autorizado realizará el procedimiento que requiera la autenticación con la cuenta de iCloud.` },
  { t: "parrafo", x: `Esta medida tiene como finalidad garantizar la seguridad de la cuenta de iCloud, proteger la integridad del dispositivo y prevenir el uso indebido o la divulgación no autorizada de las credenciales de acceso.` },
  { t: "parrafo", x: `Al finalizar el contrato, EL COMPRADOR tendrá la opción de acercar físicamente el equipo a las instalaciones de SIRtech para realizar la respectiva liberación de la cuenta de iCloud del equipo.` },
  { t: "parrafo", x: `Asimismo, EL COMPRADOR podrá solicitar que la liberación de iCloud se realice de forma remota, aceptando expresamente que, para llevar a cabo dicho procedimiento, será necesario realizar un formateo del equipo. En consecuencia, toda información, archivo, configuración o contenido que no haya sido respaldado previamente por EL COMPRADOR será eliminado de manera permanente, sin que SIRtech sea responsable por la pérdida de dicha información.` },

  { t: "titulo", x: `CUARTA. PRECIO` },
  { t: "parrafo", x: `El valor total del equipo objeto de este contrato es la suma de {{precio.totalLetras}} ({{precio.totalFmt}}).` },

  { t: "titulo", x: `QUINTA. FORMA DE PAGO` },
  { t: "parrafo", x: `El precio se pagará de la siguiente manera:` },
  { t: "bullet", x: `Cuota inicial: {{precio.inicialFmt}} COP ({{precio.inicialDetalle}}), pagados el día {{precio.fechaInicial}}.` },
  { t: "bullet", x: `Cuotas restantes: {{precio.ncuotas}} cuotas restantes de {{precio.valorCuotaFmt}} COP, pagaderas según la siguiente tabla. La última cuota se ajusta para completar el total.` },
  { t: "tablaCuotas" },

  { t: "titulo", x: `SEXTA. RIESGO DEL EQUIPO` },
  { t: "parrafo", x: `Desde el momento de la entrega, el equipo queda bajo total responsabilidad del COMPRADOR. En caso de daño, pérdida o robo, el COMPRADOR deberá continuar y finalizar el pago total del equipo, sin que ello lo exonere de las obligaciones adquiridas en el presente contrato.` },

  { t: "titulo", x: `SÉPTIMA. MORA, BLOQUEO Y FORMATEO` },
  { t: "parrafo", x: `En caso de retraso en el pago por un período superior a quince (15) días calendario, sin previo aviso o justificación, el VENDEDOR podrá bloquear y formatear el equipo.` },
  { t: "parrafo", x: `Para evitar dicha medida, el COMPRADOR deberá informar y justificar oportunamente la razón por la cual no se ha puesto al día con los pagos.` },

  { t: "titulo", x: `OCTAVA. DEVOLUCIÓN DEL EQUIPO POR MORA PROLONGADA` },
  { t: "parrafo", x: `Si se acumulan más de tres (3) meses sin estar al día con los pagos, el COMPRADOR tendrá la opción de devolver el equipo. En dicho caso:` },
  { t: "bullet", x: `Se realizará la devolución del dinero abonado.` },
  { t: "bullet", x: `Se descontará la suma de {{precio.valor5Fmt}} COP, equivalentes al 5% del valor total del equipo, por cada mes que el COMPRADOR haya tenido el equipo en su poder.` },
  { t: "bullet", x: `En caso de devolver el equipo con daños, EL COMPRADOR deberá asumir el costo de las reparaciones del celular, ADICIONAL al cobro mensual por haber tenido el equipo en su poder.` },

  { t: "titulo", x: `NOVENA. INCUMPLIMIENTO` },
  { t: "parrafo", x: `En caso de no cancelar las cuotas pactadas o de incumplir cualquiera de las obligaciones establecidas en este contrato, el COMPRADOR deberá cancelar:` },
  { t: "bullet", x: `El valor total del equipo ({{precio.totalFmt}}).` },
  { t: "bullet", x: `Una multa equivalente al 50% del valor del equipo ({{precio.valor50Fmt}} COP).` },

  { t: "titulo", x: `DÉCIMA. GARANTÍA` },
  { t: "parrafo", x: `El VENDEDOR otorga al COMPRADOR una garantía de seis (6) meses calendario, contados a partir de la fecha de entrega del equipo, la cual cubre únicamente fallas de funcionamiento de origen técnico o de fábrica.` },
  { t: "parrafo", x: `La garantía se perderá automáticamente si el equipo es abierto, manipulado, intervenido, reparado o revisado por el COMPRADOR o por cualquier tercero distinto al taller de reparaciones SIRtech, sin autorización expresa del VENDEDOR.` },
  { t: "parrafo", x: `Cualquier reclamación por garantía deberá realizarse exclusivamente y de manera directa con el taller de reparaciones SIRtech, no siendo válida la intervención de terceros.` },
  { t: "parrafo", x: `La garantía no cubre daños ocasionados por golpes, caídas, humedad, contacto con líquidos, manipulación indebida, daños en pantalla, batería, puertos, botones, fallas de software, actualizaciones del sistema operativo, bloqueos por iCloud o cualquier causa externa al funcionamiento normal del equipo.` },
  { t: "parrafo", x: `El COMPRADOR se compromete a no abrir, modificar, reparar, cambiar piezas ni llevar el equipo a terceros mientras exista saldo pendiente. Cualquier modificación anula garantías y facultará al VENDEDOR para exigir el pago inmediato del saldo total.` },

  { t: "titulo", x: `DÉCIMA PRIMERA. PROHIBICIÓN DE CESIÓN O TRANSFERENCIA` },
  { t: "parrafo", x: `El COMPRADOR se obliga a no vender, ceder, empeñar, arrendar, prestar ni entregar el equipo objeto del presente contrato a terceros, ya sea de forma gratuita u onerosa, mientras exista cualquier saldo pendiente de pago.` },

  { t: "titulo", x: `DÉCIMA SEGUNDA. JURISDICCIÓN` },
  { t: "parrafo", x: `Para todos los efectos legales derivados del presente contrato, las partes se someten a las leyes de la República de Colombia.` },

  { t: "parrafo", x: `En constancia de lo anterior, se firma el presente contrato en dos (2) ejemplares del mismo tenor.` },
  { t: "firma" }
];
