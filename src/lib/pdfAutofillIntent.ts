/** A read-only document shortcut, not an AI-controlled write or clinical decision. */
export function isPdfAutofillRequest(text: string): boolean {
  const normalized = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return /\b(formatos?|formularios?|informe medico|reembolso)\b/.test(normalized)
    && /\b(prepara\w*|genera\w*|llena\w*|descarga\w*|autollen\w*|prellen\w*)\b/.test(normalized);
}