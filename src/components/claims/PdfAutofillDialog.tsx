import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FileDown, Loader2, FileCheck2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { buildOverlayData, generateFilledPDF, downloadPDF } from "@/lib/generateFilledPDF";
import { formCoordinates, type FormCoordinatesKey } from "@/lib/formCoordinates";
import { getAvailableFormats, getFormKey } from "./forms/registry";
import { getMappedFields, mapPdfValues } from "@/lib/insuranceAutofill";

const basicFields: Record<string, string> = {
  numero_poliza: "Número de póliza", nombre_contratante: "Contratante", nombre_completo: "Nombre del paciente",
  apellido_paterno: "Apellido paterno", apellido_materno: "Apellido materno", nombres: "Nombre(s)",
  curp: "CURP", correo: "Correo", celular: "Celular", calle: "Calle", num_exterior: "Número exterior",
  colonia: "Colonia", cp: "Código postal", municipio: "Municipio", estado: "Estado",
  diagnostico: "Diagnóstico registrado", tratamiento: "Tratamiento registrado", clabe: "CLABE", banco: "Banco",
};

interface Props {
  open: boolean;
  onClose: () => void;
  policyId?: string;
  formatId?: string;
  data?: Record<string, unknown>;
}

export function PdfAutofillDialog({ open, onClose, policyId, formatId, data }: Props) {
  const { user } = useAuth();
  const [selectedPolicy, setSelectedPolicy] = useState("");
  const [selectedFormat, setSelectedFormat] = useState("");
  const [claimId, setClaimId] = useState("none");
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ready, setReady] = useState<Uint8Array | null>(null);
  const { data: context, isLoading, error: contextError } = useQuery({
    queryKey: ["pdf-autofill-context", user?.id], enabled: open && !!user,
    queryFn: async () => {
      if (!user) throw new Error("Inicia sesión para continuar.");
      const [p, profile, claims] = await Promise.all([
        supabase.from("insurance_policies").select("*").eq("user_id", user.id).order("company"),
        supabase.from("profiles").select("*").eq("user_id", user.id).single(),
        supabase.from("claims").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(100),
      ]);
      if (p.error) throw p.error;
      if (profile.error) throw profile.error;
      if (claims.error) throw claims.error;
      return { policies: p.data, profile: profile.data, claims: claims.data };
    },
  });
  useEffect(() => {
    if (!open) return;
    setSelectedPolicy(policyId ?? ""); setSelectedFormat(formatId ?? "");
    setClaimId("none"); setEdits({}); setReady(null); setError("");
  }, [open, policyId, formatId]);
  const policy = context?.policies.find((p) => p.id === selectedPolicy);
  const formats = policy ? getAvailableFormats(policy.company) : [];
  const key = policy ? getFormKey(policy.company, selectedFormat) as FormCoordinatesKey | null : null;
  const config = key ? formCoordinates[key] : undefined;
  const claim = context?.claims.find((c) => c.id === claimId && c.policy_id === selectedPolicy);
  const overlay = useMemo(() => buildOverlayData({
    profile: context?.profile ?? {}, policy: policy ?? {}, insurer: policy?.company ?? "", tramite: selectedFormat,
    data: { ...(claim ?? {}), ...((claim?.form_data as Record<string, unknown>) ?? {}), ...(data ?? {}) },
  }), [context, policy, selectedFormat, claim, data]);
  const mapped = config ? getMappedFields(config.storagePath) : [];
  const defaults = config && mapped.length ? mapPdfValues(config.storagePath, overlay) : overlay;
  const fields = mapped.length
    ? mapped.filter((f, i, arr) => arr.findIndex((x) => x.campo_pdf === f.campo_pdf) === i
        && !/firma/i.test(f.campo_pdf + " " + f.etiqueta))
      .map((f) => ({ key: f.campo_pdf,
        label: config?.storagePath === "METLIFE/reembolso.pdf" && f.campo_pdf === "Nacionalidades" ? "Asegurado afectado – estado de nacimiento" : f.etiqueta || f.campo_pdf,
        checkbox: f.tipo_campo_pdf === "checkbox", options: f.options, max: f.max_caracteres }))
    : Object.entries(basicFields).map(([k, label]) => ({ key: k, label, checkbox: false, options: undefined, max: null }));
  const change = (k: string, v: string) => { setEdits((e) => ({ ...e, [k]: v })); setReady(null); };
  const prepare = async () => {
    if (!key || !config) return;
    setBusy(true); setError(""); setReady(null);
    try {
      const unsigned = Object.fromEntries(Object.entries(overlay).filter(([k]) => !/firma|signature/i.test(k)));
      setReady(await generateFilledPDF(key, mapped.length ? unsigned : { ...unsigned, ...edits }, mapped.length ? edits : {}));
    } catch (e) { setError(e instanceof Error ? e.message : "No se pudo preparar el formato."); }
    finally { setBusy(false); }
  };
  const reset = () => { setEdits({}); setReady(null); setError(""); };
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Preparar formato oficial</DialogTitle>
          <DialogDescription>Revisa los datos precargados. Los datos desconocidos quedan vacíos; este borrador no incluye firmas ni se envía a la aseguradora.</DialogDescription>
        </DialogHeader>
        {isLoading && <Loader2 className="h-5 w-5 animate-spin" aria-label="Cargando datos" />}
        {contextError && <p role="alert" className="text-sm text-destructive">No se pudieron cargar tus datos. Cierra e intenta nuevamente.</p>}
        <div className="space-y-2">
          <Label>Póliza</Label>
          <Select value={selectedPolicy} onValueChange={(v) => { setSelectedPolicy(v); setSelectedFormat(""); setClaimId("none"); reset(); }}>
            <SelectTrigger><SelectValue placeholder="Elige una póliza" /></SelectTrigger>
            <SelectContent>{context?.policies.map((p) => <SelectItem key={p.id} value={p.id}>{p.company} · {p.policy_number}</SelectItem>)}</SelectContent>
          </Select>
          {context && context.policies.length === 0 && <p className="text-sm text-muted-foreground">No tienes pólizas. Agrega una desde Pólizas.</p>}
          <Label>Formato</Label>
          <Select value={selectedFormat} onValueChange={(v) => { setSelectedFormat(v); reset(); }} disabled={!policy}>
            <SelectTrigger><SelectValue placeholder="Elige el formato" /></SelectTrigger>
            <SelectContent>{formats.map((f) => <SelectItem key={f.id} value={f.id}>{f.label}</SelectItem>)}</SelectContent>
          </Select>
          {!data && policy && <>
            <Label>Datos de una solicitud (opcional)</Label>
            <Select value={claimId} onValueChange={(v) => { setClaimId(v); reset(); }}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Solo perfil y póliza</SelectItem>
                {context?.claims.filter((c) => c.policy_id === policy.id).map((c) => <SelectItem key={c.id} value={c.id}>{c.diagnosis || c.claim_type} · {c.created_at.slice(0, 10)}</SelectItem>)}
              </SelectContent>
            </Select>
          </>}
        </div>
        {config && <>
          <p className="text-sm text-muted-foreground">{fields.filter((f) => !!(edits[f.key] ?? defaults[f.key])).length} campos con datos · revisa también los campos vacíos.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {fields.map((f, i) => <div className="space-y-1" key={f.key}>
              <Label htmlFor={`pdf-field-${i}`}>{f.label}</Label>
              {f.checkbox || f.options ? <Select value={edits[f.key] ?? defaults[f.key] ?? ""} onValueChange={(v) => change(f.key, v === "blank" ? "" : v)}>
                <SelectTrigger id={`pdf-field-${i}`}><SelectValue placeholder="Sin responder" /></SelectTrigger>
                <SelectContent><SelectItem value="blank">Sin responder</SelectItem>
                  {f.options ? f.options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>) : <SelectItem value="X">Marcar</SelectItem>}
                </SelectContent>
              </Select> : <Input id={`pdf-field-${i}`} value={edits[f.key] ?? defaults[f.key] ?? ""} maxLength={f.max ?? undefined}
                onChange={(e) => change(f.key, e.target.value)} />}
            </div>)}
          </div>
          <div className="sticky bottom-0 flex flex-wrap justify-end gap-2 border-t bg-background py-3">
            <Button variant="outline" onClick={onClose}>Cerrar</Button>
            {ready ? <Button onClick={() => downloadPDF(ready, `${policy?.company}_${selectedFormat}_prellenado.pdf`)}><FileDown className="mr-2 h-4 w-4" />Descargar prellenado</Button>
              : <Button onClick={prepare} disabled={busy || isLoading}>{busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileCheck2 className="mr-2 h-4 w-4" />}Confirmar datos y preparar PDF</Button>}
          </div>
        </>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </DialogContent>
    </Dialog>
  );
}