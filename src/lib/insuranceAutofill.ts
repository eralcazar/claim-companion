import { PDFDocument, PDFTextField, PDFCheckBox, PDFName, StandardFonts, rgb } from "pdf-lib";
import maps from "./insurance-maps/fields.json";
import consent from "./insurance-maps/consent.json";

export interface MappedPdfField {
  campo_pdf: string;
  etiqueta: string;
  pagina: number;
  tipo_campo_pdf: string;
  x_pt: number;
  y_pt_desde_arriba: number;
  ancho_pt: number;
  alto_pt: number;
  max_caracteres?: number | null;
  options?: Array<{ label: string; value: string }>;
  pagina_ancho_pt?: number;
  pagina_alto_pt?: number;
  revisar?: boolean | string;
}

// Only explicit, reviewed associations. Automatic extraction labels can be displaced.
const common: Record<string, string> = {
  "Póliza": "numero_poliza", "No de póliza": "numero_poliza",
  "Número de póliza": "numero_poliza", "Referencia / número de póliza": "numero_poliza",
  "Contratante": "nombre_contratante", "Nombre del Contratante o razón social": "nombre_contratante",
  "Nombre del Titular": "nombre_contratante", "Número de certificado": "numero_certificado",
  "Calle  Avenida": "dom_calle", "Exterior": "dom_num_ext", "Interior": "dom_num_int",
  "Código postal": "dom_cp", "Colonia  Barrio": "dom_colonia",
  "Municipio  Alcaldía": "dom_municipio", "Ciudad  Población": "municipio",
  "Estado  Provincia": "estado", "Celular": "celular",
  "Lugar y fecha": "lugar_fecha", "D1": "fecha_dia", "M1": "fecha_mes", "A1": "fecha_año",
};
const request: Record<string, string> = {
  ...common,
  "Para facilitar los trámites de esta solicitud por favor llénala con letra de molde y tinta negra Este documento no será válido con": "lugar_solicitud",
  "Apellido paterno": "titular_apellido_paterno", "Apellido materno": "titular_apellido_materno",
  "Nombres": "titular_nombres", "PAISNAC1": "titular_pais_nacimiento",
  "ESTADONAC1": "titular_estado_nacimiento", "NAC1": "titular_nacionalidad", "OCUP1": "titular_ocupacion",
  "Registro Federal de Contribuyentes RFC": "titular_rfc_base", "undefined": "titular_rfc_homoclave",
  "CURP1": "titular_curp", "Apellido paterno_2": "apellido_paterno",
  "Apellido materno_2": "apellido_materno", "Nombres_2": "nombres",
  "DIAASEG": "fecha_nac_dia", "MESASEG": "fecha_nac_mes", "AASEG": "fecha_nac_año",
  "País de nacimiento": "pais_nacimiento", "Estado de nacimiento": "estado_nacimiento",
  "CURP2": "curp", "Nacionalidades": "nacionalidad", "Ocupación": "ocupacion",
  "Parentesco con el Asegurado titular": "parentesco",
  "COLECTIVA": "check_colectiva", "INDI": "check_individual",
  "REMBOLSO": "check_reembolso", "PROGRAMACION": "check_prog_servicios",
  "PRIMERA": "check_inicial", "SUBSECUENTE": "check_complementaria", "NUMSIN": "numero_siniestro",
  "ACC": "check_causa_accidente", "ENF": "check_causa_enfermedad", "ENFo": "check_causa_embarazo",
  "DIA1SIN": "sintomas_dia", "MES1SIN": "sintomas_mes", "AS1SIN": "sintomas_año",
  "DIAAA": "atencion_dia", "MEAA": "atencion_mes", "AAA1SIN": "atencion_año",
  "S11": "desc_accidente",
  "Nombre de la institución bancaria": "banco", "CLABE 1 Clave Bancaria Estandarizada": "clabe",
  "Total reclamado": "total_reclamado", "COM1": "notas_solicitud",
  "c Detalla estudios que presentas campo obligatorio": "estudios_realizados",
  "transferencia": "check_transferencia", "cheque": "check_cheque",
  "Calle  Avenida": "titular_calle", "Exterior": "titular_num_ext", "Interior": "titular_num_int",
  "Código postal": "titular_cp", "Colonia  Barrio": "titular_colonia",
  "Municipio  Alcaldía": "titular_municipio", "Ciudad  Población": "titular_ciudad",
  "Estado  Provincia": "titular_estado", "País": "titular_pais", "Celular": "titular_celular",
  "PRE": "titular_prefijo", "TEL2": "titular_fijo", "undefined_2": "titular_correo_usuario", "undefined_3": "titular_correo_dominio",
};
const report: Record<string, string> = {
  "Lugar y fecha": "lugar_fecha", "D1": "fecha_dia", "M1": "fecha_mes", "A1": "fecha_año",
  "1 Datos del paciente": "nombre_completo", "EDAD": "edad", "Peso": "peso", "Talla": "altura",
  "D2": "atencion_dia", "M2": "atencion_mes", "A2": "atencion_año",
  "D2F": "sintomas_dia", "M2F": "sintomas_mes", "A2F": "sintomas_año",
  "d Diagnóstico etiológico definitivo": "diagnostico", "Código CIE": "codigo_cie",
  "Nombre de hospital": "hospital", "Nombre completo_2": "med1_nombre",
  "Cédula profesional especialidad": "med1_cedula_prof", "Número celular": "med_tel",
  "2 Antecedentes clínicos de importancia": "historia_clinica",
  "h Indicar el tratamiento yo intervención quirúrgica especificar CPT sólo como referencia 1": "tratamiento",
  "Detallar resultados de exploración física estudios de laboratorio yo gabinete que demuestren el diagnóstico referido 1": "exploracion_fisica",
  "Nombre completo_4": "med1_nombre", "Especialidad_3": "med1_especialidad",
  "Cédula profesional especialidad_5": "med1_cedula_prof", "Número celular_5": "med_tel",
  "D3": "diagnostico_fecha_dia", "M3": "diagnostico_fecha_mes", "A3": "diagnostico_fecha_año",
  "D4": "tratamiento_fecha_dia", "M4": "tratamiento_fecha_mes", "A4": "tratamiento_fecha_año",
};
for (let i = 1; i <= 6; i++) {
  request[`12345Row${i}`] = `factura${i}_numero`;
  request[`13500HRow${i}`] = `factura${i}_importe`;
  request[`HRow${i}`] = `factura${i}_concepto`;
  request[`Número Factura  ReciboRow${i}`] = `factura${i + 6}_numero`;
  request[`ImporteRow${i}`] = `factura${i + 6}_importe`;
  request[`ConceptoRow${i}`] = `factura${i + 6}_concepto`;
  request[`Número Factura  ReciboRow${i}_2`] = `factura${i + 12}_numero`;
  request[`ImporteRow${i}_2`] = `factura${i + 12}_importe`;
  request[`ConceptoRow${i}_2`] = `factura${i + 12}_concepto`;
}

export function getMappedFields(path: string): MappedPdfField[] {
  const fields = (maps as unknown as Record<string, MappedPdfField[]>)[path] ?? [];
  if (path !== "METLIFE/consentimiento_informado.pdf") return fields;
  return [...fields, ...consent.preguntas.flatMap((q) => {
    const position = q.opciones[0].marca;
    const line = q.linea_favor_de_especificar;
    return [
      { campo_pdf: `consent_${q.numero}`, etiqueta: q.texto, pagina: 1, tipo_campo_pdf: "radio",
        x_pt: position.x_pt, y_pt_desde_arriba: position.y_top_pt, ancho_pt: position.ancho_pt, alto_pt: position.alto_pt,
        options: q.opciones.map((o) => ({ label: o.valor, value: o.valor })) },
      { campo_pdf: `consent_${q.numero}_detalle`, etiqueta: `Pregunta ${q.numero}: favor de especificar`, pagina: 1, tipo_campo_pdf: "texto",
        x_pt: line.x_pt, y_pt_desde_arriba: line.y_top_pt, ancho_pt: line.ancho_pt, alto_pt: line.alto_pt },
    ];
  })];
}

export function mappedValue(path: string, field: MappedPdfField, values: Record<string, string>): string {
  if (field.revisar === true) return "";
  const dictionary = path.startsWith("METLIFE/")
    ? (/informe|Informe/.test(path) ? report : request)
    : common;
  const key = dictionary[field.campo_pdf];
  // VG-2-068 v10 calls the birth-state widget "Nacionalidades" despite its printed label.
  if (path === "METLIFE/reembolso.pdf" && field.campo_pdf === "Nacionalidades") return values.estado_nacimiento ?? "";
  if (!path.startsWith("METLIFE/") && ["D1", "M1", "A1", "Lugar y fecha"].includes(field.campo_pdf)) return "";
  return key ? values[key] ?? "" : "";
}

export function mapPdfValues(path: string, values: Record<string, string>): Record<string, string> {
  return Object.fromEntries(getMappedFields(path).map((f) => [f.campo_pdf, mappedValue(path, f, values)]));
}

const safe = (v: string) => v.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"')
  .replace(/[\u2013\u2014]/g, "-").replace(/[^\x20-\xFF\n]/g, "");

/** Fill native fields or their exact uploaded rectangles; never alter the original stored PDF. */
export async function fillMappedPdf(bytes: ArrayBuffer | Uint8Array, path: string,
  values: Record<string, string>, overrides: Record<string, string> = {}): Promise<Uint8Array | null> {
  const fields = getMappedFields(path);
  if (!fields.length) return null;
  const doc = await PDFDocument.load(bytes);
  const form = doc.getForm();
  const hasNativeFields = form.getFields().length > 0;
  // Refuse signed documents, and clear template defaults instead of treating them as patient data.
  for (const f of form.getFields()) {
    if (f.constructor.name === "PDFSignature" && f.acroField.dict.has(PDFName.of("V"))) {
      throw new Error("No se puede modificar un documento firmado. Usa la plantilla original.");
    }
    if (f instanceof PDFTextField) f.setText("");
    if (f instanceof PDFCheckBox) f.uncheck();
  }
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  const visited = new Set<string>();
  for (const field of fields) {
    // Some automatic maps contain duplicate field names: do not stamp them twice.
    if (visited.has(field.campo_pdf)) continue;
    visited.add(field.campo_pdf);
    const value = overrides[field.campo_pdf] ?? mappedValue(path, field, values);
    if (!value || /firma/i.test(field.campo_pdf + " " + field.etiqueta)) continue;
    if (path === "METLIFE/consentimiento_informado.pdf" && field.tipo_campo_pdf === "radio") {
      const q = consent.preguntas.find((q) => `consent_${q.numero}` === field.campo_pdf);
      const option = q?.opciones.find((o) => o.valor === value);
      const page = pages[0];
      if (!option || !page) throw new Error("Selecciona Sí o No para esta pregunta.");
      const detail = overrides[`${field.campo_pdf}_detalle`] ?? "";
      if (q && ((q.numero <= 2 && value === "No") || (q.numero >= 3 && value === "Sí")) && !detail.trim()) {
        throw new Error(`Pregunta ${q.numero}: favor de especificar.`);
      }
      page.drawText("X", { x: option.marca.x_pt + 1, y: page.getHeight() - option.marca.y_top_pt - 13, size: 9, font, color: rgb(0, 0, 0) });
      continue;
    }
    if (field.max_caracteres && value.length > field.max_caracteres) {
      throw new Error(`${field.etiqueta}: máximo ${field.max_caracteres} caracteres.`);
    }
    const native = form.getFieldMaybe(field.campo_pdf);
    if (native instanceof PDFTextField) {
      native.setText(safe(value));
      native.setFontSize(0);
    } else if (native instanceof PDFCheckBox) {
      if (value === "X" || value === "true") native.check(); else native.uncheck();
    } else if (!native) {
      // A different native form version must never receive coordinates from this map.
      if (hasNativeFields) continue;
      const page = pages[field.pagina - 1];
      if (!page) throw new Error("El mapa no corresponde a las páginas del PDF original.");
      if ((field.pagina_ancho_pt && Math.abs(page.getWidth() - field.pagina_ancho_pt) > 2)
        || (field.pagina_alto_pt && Math.abs(page.getHeight() - field.pagina_alto_pt) > 2)) {
        throw new Error("El tamaño de esta plantilla no coincide con el mapa. Revisa la versión del formato.");
      }
      const text = safe(value);
      const size = Math.min(9, Math.max(5, field.alto_pt - 1),
        (field.ancho_pt - 2) / Math.max(font.widthOfTextAtSize(text, 1), 1));
      if (size < 5) throw new Error(`${field.etiqueta}: el texto no cabe; abre el formulario para completarlo.`);
      page.drawText(text, { x: field.x_pt + 1, y: page.getHeight() - field.y_pt_desde_arriba - size,
        size, font, color: rgb(0, 0, 0) });
    }
  }
  form.updateFieldAppearances(font);
  form.flatten();
  return doc.save();
}