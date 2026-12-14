import { supabase } from "@/integrations/supabase/client";
import { fillPDF, drawImages, type ImageOverlay } from "./pdfFiller";
import { formCoordinates, type FormCoordinatesKey } from "./formCoordinates";
import { fillMappedPdf } from "./insuranceAutofill";
import { getBlankFormatoAssetUrl } from "./formatosStorage";

const CHECK = "X";

export async function getPDFFromStorage(path: string): Promise<ArrayBuffer> {
  const blankAsset = getBlankFormatoAssetUrl(path);
  if (blankAsset) {
    const response = await fetch(blankAsset);
    if (!response.ok) throw new Error("No se pudo descargar la plantilla MetLife versión 12. Intenta nuevamente.");
    return response.arrayBuffer();
  }
  // El almacén de formatos es privado: se descarga con la sesión de la persona.
  const { data, error } = await supabase.storage.from("formatos").download(path);
  if (error || !data) {
    throw new Error(`No se pudo descargar el formato (${path}). ¿Está subido al bucket "formatos"?`);
  }
  return data.arrayBuffer();
}

export async function generateFilledPDF(
  formKey: FormCoordinatesKey,
  formData: Record<string, string>,
  overrides: Record<string, string> = {}
): Promise<Uint8Array> {
  const config = formCoordinates[formKey] as {
    storagePath: string;
    fields: any[];
    page1Fields?: any[];
    page2Fields?: any[];
    page3Fields?: any[];
    signatures?: Array<{ key: string; page: number; x: number; y: number; width: number; height: number }>;
  };
  if (!config) throw new Error("Este formato aún no tiene un mapa de llenado disponible.");
  const pdfBytes = await getPDFFromStorage(config.storagePath);
  const mapped = await fillMappedPdf(pdfBytes, config.storagePath, formData, overrides);
  const allFields = [
    ...config.fields,
    ...(config.page1Fields || []),
    ...(config.page2Fields || []),
    ...(config.page3Fields || []),
  ];
  const fieldsWithValues = allFields.map((field) => ({
    ...field,
    value: formData[field.key] ?? "",
  }));
  const withText = mapped ?? await fillPDF(pdfBytes, fieldsWithValues);
  // Estampar firmas (imágenes) si el formato las define y hay dataURL en overlay.
  const sigs = config.signatures || [];
  const images: ImageOverlay[] = sigs
    .map((s) => ({
      page: s.page,
      x: s.x,
      y: s.y,
      width: s.width,
      height: s.height,
      dataUrl: formData[s.key] || "",
    }))
    .filter((i) => i.dataUrl && i.dataUrl.startsWith("data:image"));
  if (images.length === 0) return withText;
  return drawImages(withText, images);
}

export function downloadPDF(pdfBytes: Uint8Array, filename: string) {
  const blob = new Blob([pdfBytes as BlobPart], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

// ============================================================
// Mapeo wizard → keys de coordenadas
// Traduce el shape de "data" del wizard + profile + policy
// a las keys planas que esperan las coordenadas.
// ============================================================

function pad2(n: number) { return String(n).padStart(2, "0"); }
function fmtNum(n: number | string | undefined | null) {
  const v = typeof n === "string" ? parseFloat(n) : (n || 0);
  if (!v || isNaN(v)) return "";
  return `$${v.toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
function calcAge(dob?: string): string {
  if (!dob) return "";
  const d = new Date(dob);
  if (isNaN(d.getTime())) return "";
  const now = new Date();
  let a = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) a--;
  return a >= 0 ? String(a) : "";
}

function explodeRFC(rfc: string) {
  // RFC persona física: AAAA######HHH (4 letras + 6 dígitos + 3 homoclave)
  const r = (rfc || "").toUpperCase().replace(/\s/g, "");
  return {
    rfc_l1: r[0] || "", rfc_l2: r[1] || "", rfc_l3: r[2] || "", rfc_l4: r[3] || "",
    rfc_a1: r[4] || "", rfc_a2: r[5] || "",
    rfc_m1: r[6] || "", rfc_m2: r[7] || "",
    rfc_d1: r[8] || "", rfc_d2: r[9] || "",
    rfc_h1: r[10] || "", rfc_h2: r[11] || "", rfc_h3: r[12] || "",
  };
}

function explodeDateDMY(d?: string, prefix = "fecha_nac") {
  if (!d) return {};
  const parts = /^(\d{4})-(\d{2})-(\d{2})/.exec(d);
  if (!parts) return {};
  return {
    [`${prefix}_dia`]: parts[3],
    [`${prefix}_mes`]: parts[2],
    [`${prefix}_año`]: parts[1],
  };
}

export interface OverlayContext {
  data: Record<string, any>;
  profile: any;
  policy: any;
  insurer: string;
  tramite: string;
}

export function buildOverlayData(ctx: OverlayContext): Record<string, string> {
  const { data, profile = {}, policy = {} } = ctx;
  const out: Record<string, string> = {};
  const set = (k: string, v: any) => { out[k] = v == null ? "" : String(v); };

  // Reviewed native-PDF mappings. Never infer the titular from a different affected patient.
  const titular = data.patient_is_titular === true ? profile : {};
  set("titular_apellido_paterno", policy.titular_paternal_surname || titular.paternal_surname);
  set("titular_apellido_materno", policy.titular_maternal_surname || titular.maternal_surname);
  set("titular_nombres", policy.titular_first_name || titular.first_name);
  set("titular_pais_nacimiento", policy.titular_birth_country || titular.birth_country);
  set("titular_estado_nacimiento", policy.titular_birth_state || titular.birth_state);
  set("titular_nacionalidad", policy.titular_nationality || titular.nationality);
  set("titular_ocupacion", policy.titular_occupation || titular.occupation);
  const titularRfc = policy.titular_rfc || titular.rfc || "";
  set("titular_rfc_base", titularRfc.slice(0, -3));
  set("titular_rfc_homoclave", titularRfc.slice(-3));
  set("titular_curp", policy.titular_curp || titular.curp);
  set("pais_nacimiento", data.patient_birth_country || profile.birth_country);
  set("estado_nacimiento", data.patient_birth_state || profile.birth_state);
  set("pais", profile.country);
  set("lugar_solicitud", [profile.municipality, profile.state].filter(Boolean).join(", "));
  const email = String(data.email || profile.email || "").split("@");
  set("correo_usuario", email[0]); set("correo_dominio", email[1]);
  const contactEmail = String(policy.titular_email || titular.email || "").split("@");
  set("titular_correo_usuario", contactEmail[0]); set("titular_correo_dominio", contactEmail[1]);
  for (const [target, policyKey, profileKey] of [
    ["titular_calle", "titular_street", "street"], ["titular_num_ext", "titular_ext_number", "street_number"],
    ["titular_num_int", "titular_int_number", "interior_number"], ["titular_cp", "titular_postal_code", "postal_code"],
    ["titular_colonia", "titular_neighborhood", "neighborhood"], ["titular_municipio", "titular_municipality", "municipality"],
    ["titular_ciudad", "titular_city", "city"], ["titular_estado", "titular_state", "state"],
    ["titular_pais", "titular_country", "country"], ["titular_celular", "titular_cell_phone", "phone"],
  ]) set(target, policy[policyKey] || titular[profileKey]);
  set("titular_prefijo", policy.titular_intl_prefix); set("titular_fijo", policy.titular_landline);
  set("check_colectiva", policy.policy_type === "colectiva" ? CHECK : "");
  set("check_individual", policy.policy_type === "individual" ? CHECK : "");
  set("codigo_cie", data.codigo_cie || data.cie10_code);
  Object.assign(out, explodeDateDMY(data.symptom_start_date, "sintomas"),
    explodeDateDMY(data.first_attention_date, "atencion"),
    explodeDateDMY(data.fecha_diagnostico, "diagnostico_fecha"), explodeDateDMY(data.fecha_inicio_trat, "tratamiento_fecha"));
  set("notas_solicitud", data.notes);
  set("check_transferencia", data.payment_method === "transferencia" ? CHECK : "");
  set("check_cheque", data.payment_method === "cheque" ? CHECK : "");
  const invoices: any[] = Array.isArray(data.invoices) ? data.invoices : [];
  invoices.slice(0, 18).forEach((invoice, i) => {
    set(`factura${i + 1}_numero`, invoice.number || invoice.invoice_number);
    set(`factura${i + 1}_importe`, fmtNum(invoice.amount));
    set(`factura${i + 1}_concepto`, ({ hospital: "H", honorarios: "M", farmacia: "F", otros: "O" } as Record<string, string>)[invoice.concept] || "");
  });

  // Identificación común
  set("numero_poliza", data.policy_number || policy.policy_number);
  set("numero_certificado", data.patient_certificate_number || data.numero_certificado || policy.numero_certificado || profile.certificate_number);
  set("nombre_contratante", policy.contractor_name || (data.patient_is_titular === true ? profile.full_name : ""));
  // Si no hay full_name, concatenar manualmente para que aparezca en form C
  if (!out["nombre_contratante"] && data.patient_is_titular === true) {
    const parts = [profile.paternal_surname, profile.maternal_surname, profile.first_name].filter(Boolean);
    if (parts.length) set("nombre_contratante", parts.join(" "));
  }
  set("apellido_paterno", data.patient_paternal_surname || data.paternal_surname || profile.paternal_surname);
  set("apellido_materno", data.patient_maternal_surname || data.maternal_surname || profile.maternal_surname);
  set("nombres", data.patient_first_name || data.first_name || profile.first_name);
  set("nacionalidad", data.nationality || profile.nationality);
  set("ocupacion", data.occupation || profile.occupation);
  set("giro_negocio", data.giro_negocio || profile.giro_negocio);
  set("definir_cargo", data.cargo_pep || profile.cargo_pep);
  set("correo", data.email || profile.email);
  set("correo2", data.email || profile.email);
  set("codigo_cliente", profile.certificate_number);

  // Domicilio
  set("calle", profile.street);
  set("num_exterior", profile.street_number);
  set("num_interior", profile.interior_number);
  set("colonia", profile.neighborhood);
  set("cp", profile.postal_code);
  set("dom_calle", profile.street);
  set("dom_num_ext", profile.street_number);
  set("dom_num_int", profile.interior_number);
  set("dom_colonia", profile.neighborhood);
  set("dom_cp", profile.postal_code);
  set("dom_municipio", profile.municipality);
  // Aliases sin prefijo (spec del usuario)
  set("municipio", profile.municipality);
  set("estado", profile.state);
  set("celular", profile.telefono_celular || profile.phone);

  // Sexo / estado civil / PEP
  const sex = (data.sex || profile.sex || "").toString().toLowerCase();
  set("check_masculino", sex.startsWith("m") ? CHECK : "");
  set("check_femenino", sex.startsWith("f") ? CHECK : "");
  set("check_sexo_m", sex.startsWith("m") ? CHECK : "");
  set("check_sexo_f", sex.startsWith("f") ? CHECK : "");

  const ec = (data.estado_civil || profile.estado_civil || "").toString().toLowerCase();
  set("check_soltero", ec === "soltero" ? CHECK : "");
  set("check_casado", ec === "casado" ? CHECK : "");
  set("check_divorciado", ec === "divorciado" ? CHECK : "");
  set("check_viudo", ec === "viudo" ? CHECK : "");
  set("check_concubinato", ec === "concubinato" ? CHECK : "");

  const pep = data.es_pep ?? profile.es_pep;
  set("check_pep_si", pep === true || pep === "true" || pep === "si" ? CHECK : "");
  set("check_pep_no", pep === false || pep === "false" || pep === "no" ? CHECK : "");

  // RFC, CURP
  Object.assign(out, explodeRFC(data.rfc || profile.rfc || ""));
  set("curp", (data.curp || profile.curp || "").toUpperCase());

  // Fechas
  const today = new Date();
  set("fecha_dia", pad2(today.getDate()));
  set("fecha_mes", pad2(today.getMonth() + 1));
  set("fecha_año", String(today.getFullYear()));
  Object.assign(out, explodeDateDMY(data.patient_dob || data.date_of_birth || profile.date_of_birth, "fecha_nac"));

  // Edad
  set("edad", calcAge(data.date_of_birth || profile.date_of_birth));

  // Causa (informe médico)
  const causa = (data.cause || data.causa || "").toString().toLowerCase();
  set("check_causa_accidente", causa.includes("accidente") ? CHECK : "");
  set("check_causa_enfermedad", causa.includes("enfermedad") ? CHECK : "");
  set("check_causa_embarazo", causa.includes("embarazo") || causa.includes("maternidad") ? CHECK : "");

  // Tipo de trámite (form A)
  const tt = (data.tipo_tramite || ctx.tramite || "").toString().toLowerCase();
  set("check_reembolso", tt.includes("reembolso") ? CHECK : "");
  set("check_prog_cirugia", tt.includes("cirugia") ? CHECK : "");
  set("check_prog_medicamentos", tt.includes("medicamento") ? CHECK : "");
  set("check_prog_servicios", tt.includes("servicio") ? CHECK : "");
  set("check_indemnizacion", tt.includes("indemnizacion") ? CHECK : "");
  set("check_reporte_hosp", tt.includes("reporte") || tt.includes("hospital") ? CHECK : "");

  // Historia clínica / clínicos
  set("historia_clinica", data.historia_clinica);
  set("pulso", data.pulso);
  set("respiracion", data.respiracion);
  set("temperatura", data.temperatura);
  set("presion_arterial", data.presion_arterial);
  set("peso", data.peso);
  set("altura", data.altura);
  set("exploracion_fisica", data.exploracion_fisica);
  set("estudios_realizados", data.estudios_realizados || data.lab_studies);
  set("tratamiento", data.tratamiento || data.treatment);
  set("fecha_inicio_trat", data.fecha_inicio_trat);
  set("fecha_inicio_complic", data.fecha_complicaciones);
  const compl = (data.complicaciones || "").toString().toLowerCase();
  set("check_complicaciones_si", compl === "si" ? CHECK : "");
  set("check_complicaciones_no", compl === "no" ? CHECK : "");
  set("diagnostico", data.diagnosis || data.diagnostico);

  // Médico tratante (interconsultantes[0]) y dinámicos
  const docs: any[] = data.interconsultantes || data.doctors || [];
  // Médico principal del form A
  set("med1_apellido_pat", data.med_paterno);
  set("med1_apellido_mat", data.med_materno);
  set("med1_nombres", data.med_nombre);
  set("med1_especialidad", data.med_especialidad);
  set("med1_cedula_prof", data.med_cedula);
  set("med1_cedula_esp", data.med_cedula_esp);
  set("med1_honorarios", fmtNum(data.med_honorarios));
  // BBVA usa formato "med1_*" reducido
  set("med1_nombre", [data.med_paterno, data.med_materno, data.med_nombre].filter(Boolean).join(" "));
  set("med1_cedula", data.med_cedula);

  docs.slice(0, 3).forEach((d, i) => {
    const idx = i + 2; // med2_, med3_, med4_
    set(`med${idx}_tipo`, d.participation);
    set(`med${idx}_apellido_pat`, d.paternal);
    set(`med${idx}_apellido_mat`, d.maternal);
    set(`med${idx}_nombres`, d.first_name);
    set(`med${idx}_especialidad`, d.specialty);
    set(`med${idx}_cedula_prof`, d.license);
    set(`med${idx}_cedula_esp`, d.specialty_license);
    set(`med${idx}_honorarios`, fmtNum(d.fees));
  });

  // Tabla de gastos (form C)
  const gastos: any[] = data.gastos || [];
  let totalGastos = 0;
  gastos.slice(0, 10).forEach((g, i) => {
    const idx = i + 1;
    set(`gasto${idx}_proveedor`, g.provider);
    set(`gasto${idx}_servicio`, g.service_type);
    const amount = parseFloat(g.amount) || 0;
    totalGastos += amount;
    set(`gasto${idx}_monto`, fmtNum(amount));
  });
  set("total_gastos", fmtNum(totalGastos));
  const invoiceTotal = invoices.reduce((sum, invoice) => sum + (parseFloat(invoice.amount) || 0), 0);
  set("total_reclamado", fmtNum(totalGastos || invoiceTotal || data.total_cost));

  // Tipo solicitud / facturas (form C)
  const fact: string[] = Array.isArray(data.facturas) ? data.facturas : [];
  set("check_hospital", fact.includes("hospital") ? CHECK : "");
  set("check_honorarios", fact.includes("honorarios") ? CHECK : "");
  set("check_medicamentos", fact.includes("medicamentos") || fact.includes("farmacia") ? CHECK : "");
  set("check_patologia", fact.includes("patologia") || fact.includes("laboratorio") ? CHECK : "");
  set("check_otros", fact.includes("otro") || fact.includes("otros") ? CHECK : "");
  set("otros_especifique", data.facturas_otro_desc);

  set("check_reembolso_gm", tt.includes("reembolso") ? CHECK : "");
  set("check_carta_valoracion", data.tipo_solicitud === "carta_valoracion" ? CHECK : "");
  set("check_pago_indem", tt.includes("indemnizacion") ? CHECK : "");
  set("check_ap_estudiante", data.tipo_solicitud === "ap_estudiante" ? CHECK : "");
  set("check_maternidad", causa.includes("maternidad") || causa.includes("embarazo") ? CHECK : "");
  set("check_gasto_menor", data.tipo_solicitud === "gasto_menor" ? CHECK : "");

  const tipoRecl = (data.tipo_reclamacion || "").toString().toLowerCase();
  set("check_inicial", tipoRecl === "inicial" || data.is_initial_claim === true ? CHECK : "");
  set("check_complementaria", tipoRecl === "complementaria" || data.is_initial_claim === false ? CHECK : "");
  set("numero_siniestro", data.siniestro_num || data.prior_claim_number);
  set("desc_accidente", data.desc_accidente || data.accidente_descripcion || data.accident_description);

  // Beneficiario
  const ben = (data.ben_tipo || "").toString().toLowerCase();
  set("check_ben_asegurado", ben === "asegurado" ? CHECK : "");
  set("check_ben_contratante", ben === "contratante" ? CHECK : "");
  set("check_ben_padre", ben === "padre" || ben === "padre_madre" ? CHECK : "");
  set("check_ben_otro", ben === "otro" ? CHECK : "");
  set("nombre_beneficiario", data.ben_nombre);
  set("ben_justificacion", data.ben_justificacion);

  // Banco / pago
  set("clabe", data.clabe || profile.clabe);
  set("banco", data.bank_name || data.bank || data.banco || profile.banco);
  set("titular_cuenta", data.account_owner || data.titular_cuenta || profile.titular_cuenta || out["nombre_contratante"]);

  // Nombre completo (para formatos que lo requieren en una sola línea)
  const nombreCompleto = [profile.first_name, profile.paternal_surname, profile.maternal_surname]
    .filter(Boolean).join(" ").trim() || profile.full_name || "";
  const affectedName = [data.patient_first_name, data.patient_paternal_surname, data.patient_maternal_surname].filter(Boolean).join(" ");
  set("nombre_completo", data.nombre_completo || affectedName || nombreCompleto);

  // Fecha programada / de servicio (formatos D/E MetLife)
  set("fecha_programacion", data.fecha_programada || data.fecha_solicitada || data.fecha_programacion || "");

  // Médico tratante — precarga desde perfil si el wizard no capturó
  if (!data.med_first_name && !data.med_nombre) {
    set("med1_apellido_pat", out["med1_apellido_pat"] || profile.medico_tratante_apellido_p);
    set("med1_apellido_mat", out["med1_apellido_mat"] || profile.medico_tratante_apellido_m);
    set("med1_nombres", out["med1_nombres"] || profile.medico_tratante_nombre);
    set("med1_especialidad", out["med1_especialidad"] || profile.medico_tratante_especialidad);
    set("med1_cedula_prof", out["med1_cedula_prof"] || profile.medico_tratante_cedula);
    set("med1_cedula_esp", out["med1_cedula_esp"] || profile.medico_tratante_cedula_esp);
  }
  // Alias directos que usan varios formatos MetLife
  set("med_solicitante", data.med_solicitante
    || [profile.medico_tratante_nombre, profile.medico_tratante_apellido_p, profile.medico_tratante_apellido_m].filter(Boolean).join(" "));
  set("med_cedula", data.med_cedula || profile.medico_tratante_cedula);
  set("med_tel", data.med_tel || profile.medico_tratante_telefono);
  set("hospital", data.hospital || profile.medico_tratante_hospital);

  // Firmas del wizard (dataURL) — pasan tal cual, drawImages las estampa.
  for (const k of [
    "firma_afectado", "firma_titular", "firma_paciente", "firma_medico", "med_signature",
  ]) {
    if (data[k]) set(k, data[k]);
  }

  // Banorte: informe del reclamante
  set("nombre_reclamante", data.reclamante_nombre);
  set("parentesco", data.patient_relationship || data.parentesco || profile.relationship_to_titular);
  set("telefono", data.telefono || profile.telefono_celular || profile.phone);
  set("desc_siniestro", data.descripcion_siniestro);

  // Agente (página agente GNP)
  set("agente_nombre", policy.agente_nombre);
  set("agente_clave", policy.agente_clave);
  set("agente_telefono", policy.agente_telefono);
  set("agente_estado", policy.agente_estado);

  // Lugar y fecha de firma
  set("lugar_fecha", `${profile.city || profile.municipality || "México"}, ${today.toLocaleDateString("es-MX")}`);

  // Tipo médico tratante (form A)
  const tipoMed = (data.med_tipo || "").toString().toLowerCase();
  set("check_tipo_tratante", tipoMed.includes("tratante") ? CHECK : "");
  set("check_tipo_cirujano", tipoMed.includes("cirujano") ? CHECK : "");

  return out;
}
