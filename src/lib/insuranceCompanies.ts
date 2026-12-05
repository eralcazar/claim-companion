type InsuranceCompany = { nombre: string; activa: boolean };

export function activeInsuranceCompanyNames(catalog: InsuranceCompany[]): string[] {
  return catalog.filter((company) => company.activa).map((company) => company.nombre);
}

export function matchInsuranceCompany(value: string, names: string[]): string {
  const normalized = value.trim().toLocaleUpperCase("es-MX");
  return names.find((name) => name.trim().toLocaleUpperCase("es-MX") === normalized) ?? value;
}