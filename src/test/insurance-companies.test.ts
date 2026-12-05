import { describe, expect, it } from "vitest";
import { activeInsuranceCompanyNames, matchInsuranceCompany } from "@/lib/insuranceCompanies";

describe("catálogo de aseguradoras de pólizas", () => {
  it("ofrece exactamente los nombres activos del catálogo, sin opciones estáticas", () => {
    expect(activeInsuranceCompanyNames([
      { nombre: "MetLife", activa: true },
      { nombre: "Nueva aseguradora", activa: true },
      { nombre: "Retirada", activa: false },
    ])).toEqual(["MetLife", "Nueva aseguradora"]);
  });

  it("reconoce nombres históricos en mayúsculas usando el nombre del catálogo", () => {
    expect(matchInsuranceCompany("METLIFE", ["MetLife", "GNP"])).toBe("MetLife");
  });

  it("no sustituye una aseguradora histórica desconocida por otra", () => {
    expect(matchInsuranceCompany("Retirada", ["MetLife"])).toBe("Retirada");
  });
});