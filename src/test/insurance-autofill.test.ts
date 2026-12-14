import { describe, it, expect, vi } from "vitest";
import { PDFDocument } from "pdf-lib";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { buildOverlayData } from "@/lib/generateFilledPDF";
import { fillMappedPdf, getMappedFields, mapPdfValues, mappedValue } from "@/lib/insuranceAutofill";
import { isPdfAutofillRequest } from "@/lib/pdfAutofillIntent";
import { getAvailableFormats, getFormKey } from "@/components/claims/forms/registry";
import { formCoordinates } from "@/lib/formCoordinates";
import { METLIFE_V12_PATH, getBlankFormatoAssetUrl } from "@/lib/formatosStorage";

const ctx = { insurer: "METLIFE", tramite: "reembolso", profile: {
  first_name: "Ana", paternal_surname: "Prueba", maternal_surname: "Ficticia", curp: "CURP-PRUEBA",
  date_of_birth: "1984-01-02", email: "ficticio@example.com",
}, policy: { policy_number: "PRUEBA-ML-001", titular_first_name: "Titular distinto" }, data: {} };

describe("autollenado oficial con datos explícitos", () => {
  it("ofrece versión 12 en ambos trámites sin sustituir los formatos anteriores", () => {
    const formats = getAvailableFormats("MetLife");
    for (const id of ["reembolso_v12", "programacion_servicios_v12"]) {
      expect(formats.some((f) => f.id === id)).toBe(true);
      const key = getFormKey("MetLife", id) as keyof typeof formCoordinates;
      expect(formCoordinates[key].storagePath).toBe(METLIFE_V12_PATH);
    }
    expect(formCoordinates.METLIFE_reembolso.storagePath).toBe("METLIFE/reembolso.pdf");
    expect(getBlankFormatoAssetUrl(METLIFE_V12_PATH)).toContain("solicitud-metlife-v12.pdf");
    expect(getBlankFormatoAssetUrl("METLIFE/reembolso.pdf")).toBeNull();
  });
  it("mapea CURP, estado y titular en versión 12 sin inferir declaraciones PEP", () => {
    const values = mapPdfValues(METLIFE_V12_PATH, buildOverlayData({ ...ctx, profile: { ...ctx.profile, birth_state: "Jalisco" } }));
    expect(values.CURP2).toBe("CURP-PRUEBA");
    expect(values["Estado de nacimiento"]).toBe("Jalisco");
    expect(values.Nombres).toBe("Titular distinto");
    expect(values.NOEXPUESTA).toBe("");
    expect(getMappedFields(METLIFE_V12_PATH)).toHaveLength(173);
  });
  it("mapea número de póliza y fecha de nacimiento por partes sin desplazar el día", () => {
    const values = mapPdfValues("METLIFE/reembolso.pdf", buildOverlayData(ctx));
    expect(values["Póliza"]).toBe("PRUEBA-ML-001");
    expect(values.DIAASEG).toBe("02"); expect(values.MESASEG).toBe("01"); expect(values.AASEG).toBe("1984");
  });
  it("no sustituye al titular con el paciente afectado", () => {
    const values = mapPdfValues("METLIFE/reembolso.pdf", buildOverlayData(ctx));
    expect(values.Nombres).toBe("Titular distinto");
    expect(values.Nombres_2).toBe("Ana");
    expect(values["Apellido paterno"]).toBe("");
  });
  it("respeta los datos actuales del paciente afectado y no inventa un diagnóstico", () => {
    const values = buildOverlayData({ ...ctx, data: { patient_first_name: "Beto", patient_paternal_surname: "Ensayo", patient_dob: "2000-03-04" } });
    expect(values.nombre_completo).toBe("Beto Ensayo"); expect(values.fecha_nac_dia).toBe("04");
    expect(values.diagnostico).toBe("");
  });
  it("deja sin responder las asociaciones marcadas para revisar", () => {
    const field = getMappedFields("METLIFE/reembolso.pdf")[0];
    expect(mappedValue("METLIFE/reembolso.pdf", { ...field, revisar: true }, { lugar_solicitud: "Dato no revisado" })).toBe("");
  });
  it("separa correo electrónico en las dos cajas de MetLife", () => {
    const values = mapPdfValues("METLIFE/reembolso.pdf", buildOverlayData({ ...ctx, policy: { ...ctx.policy, titular_email: "ficticio@example.com" } }));
    expect(values.undefined_2).toBe("ficticio"); expect(values.undefined_3).toBe("example.com");
  });
  it("rechaza un campo que supera la longitud oficial en lugar de cortarlo", async () => {
    const doc = await PDFDocument.create(); doc.addPage([609.449, 793.701]);
    const bytes = await doc.save();
    await expect(fillMappedPdf(bytes, "METLIFE/reembolso.pdf", {}, { D1: "123" })).rejects.toThrow("máximo 2");
  });
  it("mapea facturas guardadas, importes y banco sin inventar el concepto", () => {
    const values = mapPdfValues("METLIFE/reembolso.pdf", buildOverlayData({ ...ctx, data: {
      invoices: [{ number: "FICT-001", amount: "1200", concept: "hospital" }], bank_name: "Banco Ficticio", payment_method: "cheque",
    } }));
    expect(values["12345Row1"]).toBe("FICT-001"); expect(values["HRow1"]).toBe("H");
    expect(values["Total reclamado"]).toBe("$1,200.00"); expect(values["Nombre de la institución bancaria"]).toBe("Banco Ficticio");
    expect(values.cheque).toBe("X"); expect(values.transferencia).toBe("");
  });
  it("respeta la etiqueta impresa del estado de nacimiento en MetLife v10", () => {
    const values = mapPdfValues("METLIFE/reembolso.pdf", buildOverlayData({ ...ctx, profile: { ...ctx.profile, birth_state: "Jalisco", nationality: "Mexicana" } }));
    expect(values.Nacionalidades).toBe("Jalisco");
  });
  it("no responde consentimiento en nombre del paciente y pide el detalle cuando corresponde", async () => {
    const values = mapPdfValues("METLIFE/consentimiento_informado.pdf", buildOverlayData(ctx));
    expect(values.consent_1).toBe(""); expect(values.consent_4).toBe("");
    const doc = await PDFDocument.create(); doc.addPage([612, 792]);
    await expect(fillMappedPdf(await doc.save(), "METLIFE/consentimiento_informado.pdf", {}, { consent_1: "No" })).rejects.toThrow("Pregunta 1: favor de especificar");
  });
  it("genera una copia llenada sin modificar los bytes originales", async () => {
    const doc = await PDFDocument.create(); const page = doc.addPage([609.449, 793.701]);
    doc.getForm().createTextField("Póliza").addToPage(page);
    const original = await doc.save(); const before = original.slice();
    const filled = await fillMappedPdf(original, "METLIFE/reembolso.pdf", { numero_poliza: "PRUEBA-ML-001" });
    expect(original).toEqual(before);
    expect(filled).not.toBeNull();
    if (!filled) throw new Error("Sin PDF");
    const parsed = await PDFDocument.load(filled);
    expect(parsed.getForm().getFields()).toHaveLength(0);
  });
  it("abre la preparación desde MILI, pero no intercepta preguntas informativas", () => {
    expect(isPdfAutofillRequest("MILI, prepárame el formato de reembolso para MetLife")).toBe(true);
    expect(isPdfAutofillRequest("Genera el informe médico")).toBe(true);
    expect(isPdfAutofillRequest("¿Qué es un reembolso?")).toBe(false);
  });
});