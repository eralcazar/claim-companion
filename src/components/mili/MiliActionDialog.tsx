import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Loader2, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useUiMode } from "@/contexts/UiModeContext";
import { useMiliClaimsWithoutReport, useMiliMemory, useMiliPatients } from "@/hooks/useMiliData";
import { ACTION_LABEL, type MiliActionKey } from "@/lib/mili/roleConfig";

export type MiliActionResult = {
  action: MiliActionKey;
  status: "ejecutada" | "borrador";
  title: string;
  lines: string[];
  to?: string;
  draft?: unknown;
};

type Preview = { title: string; lines: string[]; draft: boolean };

async function callAction(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke("mili-actions", { body });
  if (error) {
    let msg = "No se pudo completar la acción.";
    try {
      const payload = await (error as any).context?.json();
      if (payload?.error) msg = payload.error;
    } catch { /* sin detalle */ }
    throw new Error(msg);
  }
  return data as any;
}

const PREF_HOUR: Record<string, number> = { manana: 10, tarde: 16, noche: 19 };
function defaultDateTime(pref?: string) {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(PREF_HOUR[pref ?? ""] ?? 10, 0, 0, 0);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

interface Props {
  action: MiliActionKey | null;
  onClose: () => void;
  onDone?: (r: MiliActionResult) => void;
}

/**
 * Acción de MILI en tres pasos: capturar, confirmar exactamente lo que se hará y resultado.
 * No usa IA: funciona aunque no haya saldo de tokens.
 */
export function MiliActionDialog({ action, onClose, onDone }: Props) {
  const { activeRole } = useUiMode();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: memory } = useMiliMemory();
  const forOthers = activeRole !== "paciente";
  const needsPatient = !!action && action !== "borrador_informe_metlife" && forOthers;
  const { data: patients = [], isLoading: loadingPatients } = useMiliPatients(needsPatient);
  const { data: claims = [], isLoading: loadingClaims } = useMiliClaimsWithoutReport(action === "borrador_informe_metlife");

  const [input, setInput] = useState<Record<string, any>>({});
  const [step, setStep] = useState<"form" | "confirm" | "done">("form");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<MiliActionResult | null>(null);

  useEffect(() => {
    if (!action) return;
    setStep("form"); setPreview(null); setError(null); setResult(null); setBusy(false);
    if (action === "agendar_cita") setInput({ appointment_date: defaultDateTime(memory?.horario_citas), appointment_type: "consulta" });
    else if (action === "registrar_signos") setInput({ tipo: "presion" });
    else if (action === "borrador_receta") setInput({ unidad_dosis: "mg", frecuencia: "cada_8h", dias_a_tomar: 7 });
    else setInput({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [action]);

  if (!action) return null;
  const set = (k: string, v: unknown) => setInput((i) => ({ ...i, [k]: v }));

  const payload = () => {
    const out: Record<string, unknown> = { ...input };
    if (action === "agendar_cita" && input.appointment_date) out.appointment_date = new Date(input.appointment_date).toISOString();
    if (input.patient_id) out.patient_name = patients.find((p) => p.id === input.patient_id)?.title;
    if (input.claim_id) out.claim_label = claims.find((c) => c.id === input.claim_id)?.label;
    return out;
  };

  const toPreview = async () => {
    setBusy(true); setError(null);
    try {
      const data = await callAction({ action, input: payload(), active_role: activeRole, confirm: false });
      setPreview(data.preview);
      setKey(crypto.randomUUID());
      setStep("confirm");
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };

  const confirm = async () => {
    setBusy(true); setError(null);
    try {
      const data = await callAction({ action, input: payload(), active_role: activeRole, confirm: true, idempotency_key: key });
      const status = data.status === "borrador" ? "borrador" : "ejecutada";
      const r: MiliActionResult = {
        action, status,
        title: data.duplicate ? "Esta acción ya se había realizado" : status === "borrador" ? "Borrador listo para tu revisión" : "Listo, quedó guardado",
        lines: data.result?.summary ?? preview?.lines ?? [],
        to: data.result?.to,
        draft: data.result?.draft,
      };
      setResult(r);
      setStep("done");
      onDone?.(r);
      void qc.invalidateQueries();
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };

  const openResult = () => {
    if (!result?.to) return;
    onClose();
    navigate(result.to, result.draft ? { state: { miliDraft: result.draft } } : undefined);
  };

  const patientField = needsPatient && (
    <div className="space-y-1.5">
      <Label htmlFor="mili-patient">Paciente</Label>
      <Select value={input.patient_id ?? ""} onValueChange={(v) => set("patient_id", v)}>
        <SelectTrigger id="mili-patient"><SelectValue placeholder={loadingPatients ? "Cargando…" : "Elige al paciente"} /></SelectTrigger>
        <SelectContent>
          {patients.map((p) => <SelectItem key={p.id} value={p.id}>{p.title}</SelectItem>)}
        </SelectContent>
      </Select>
      {!loadingPatients && patients.length === 0 && <p className="text-xs text-muted-foreground">Aún no tienes pacientes con relación autorizada.</p>}
    </div>
  );

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{ACTION_LABEL[action]}</DialogTitle>
          <DialogDescription>
            {step === "form" && "Captura los datos. Antes de guardar verás exactamente qué se hará."}
            {step === "confirm" && "Revisa y confirma. Nada se guarda hasta que aceptes."}
            {step === "done" && "Resultado de la acción."}
          </DialogDescription>
        </DialogHeader>

        {step === "form" && (
          <div className="space-y-3">
            {action === "agendar_cita" && (
              <>
                {patientField}
                <div className="space-y-1.5">
                  <Label htmlFor="mili-date">Fecha y hora</Label>
                  <Input id="mili-date" type="datetime-local" value={input.appointment_date ?? ""} onChange={(e) => set("appointment_date", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="mili-type">Tipo</Label>
                  <Select value={input.appointment_type} onValueChange={(v) => set("appointment_type", v)}>
                    <SelectTrigger id="mili-type"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="consulta">Consulta</SelectItem>
                      <SelectItem value="estudio">Estudio</SelectItem>
                      <SelectItem value="procedimiento">Procedimiento</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {!forOthers && (
                  <div className="space-y-1.5">
                    <Label htmlFor="mili-doc">Médico o lugar (opcional)</Label>
                    <Input id="mili-doc" maxLength={120} value={input.doctor_name ?? ""} onChange={(e) => set("doctor_name", e.target.value)} />
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="mili-notes">Notas (opcional)</Label>
                  <Textarea id="mili-notes" maxLength={500} rows={2} value={input.notes ?? ""} onChange={(e) => set("notes", e.target.value)} />
                </div>
              </>
            )}

            {action === "registrar_signos" && (
              <>
                {patientField}
                <div className="space-y-1.5">
                  <Label htmlFor="mili-signo">Signo</Label>
                  <Select value={input.tipo} onValueChange={(v) => set("tipo", v)}>
                    <SelectTrigger id="mili-signo"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="presion">Presión arterial</SelectItem>
                      <SelectItem value="glucosa">Glucosa</SelectItem>
                      <SelectItem value="temperatura">Temperatura</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {input.tipo === "presion" && (
                  <div className="grid grid-cols-3 gap-2">
                    <div className="space-y-1.5"><Label htmlFor="mili-sys">Sistólica</Label><Input id="mili-sys" inputMode="numeric" value={input.systolic ?? ""} onChange={(e) => set("systolic", e.target.value)} /></div>
                    <div className="space-y-1.5"><Label htmlFor="mili-dia">Diastólica</Label><Input id="mili-dia" inputMode="numeric" value={input.diastolic ?? ""} onChange={(e) => set("diastolic", e.target.value)} /></div>
                    <div className="space-y-1.5"><Label htmlFor="mili-pulse">Pulso</Label><Input id="mili-pulse" inputMode="numeric" value={input.pulse ?? ""} onChange={(e) => set("pulse", e.target.value)} /></div>
                  </div>
                )}
                {input.tipo === "glucosa" && (
                  <div className="space-y-1.5"><Label htmlFor="mili-glu">Glucosa (mg/dL)</Label><Input id="mili-glu" inputMode="numeric" value={input.glucose_mgdl ?? ""} onChange={(e) => set("glucose_mgdl", e.target.value)} /></div>
                )}
                {input.tipo === "temperatura" && (
                  <div className="space-y-1.5"><Label htmlFor="mili-temp">Temperatura (°C)</Label><Input id="mili-temp" inputMode="decimal" value={input.temperature_c ?? ""} onChange={(e) => set("temperature_c", e.target.value)} /></div>
                )}
              </>
            )}

            {action === "borrador_receta" && (
              <>
                {patientField}
                <div className="space-y-1.5"><Label htmlFor="mili-med">Medicamento</Label><Input id="mili-med" maxLength={120} value={input.medicamento_nombre ?? ""} onChange={(e) => set("medicamento_nombre", e.target.value)} /></div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1.5"><Label htmlFor="mili-dosis">Dosis</Label><Input id="mili-dosis" inputMode="decimal" value={input.dosis ?? ""} onChange={(e) => set("dosis", e.target.value)} /></div>
                  <div className="space-y-1.5"><Label htmlFor="mili-unidad">Unidad</Label><Input id="mili-unidad" maxLength={20} value={input.unidad_dosis ?? ""} onChange={(e) => set("unidad_dosis", e.target.value)} /></div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="mili-frec">Frecuencia</Label>
                    <Select value={input.frecuencia} onValueChange={(v) => set("frecuencia", v)}>
                      <SelectTrigger id="mili-frec"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="cada_4h">Cada 4 horas</SelectItem>
                        <SelectItem value="cada_6h">Cada 6 horas</SelectItem>
                        <SelectItem value="cada_8h">Cada 8 horas</SelectItem>
                        <SelectItem value="cada_12h">Cada 12 horas</SelectItem>
                        <SelectItem value="cada_24h">Cada 24 horas</SelectItem>
                        <SelectItem value="cada_48h">Cada 48 horas</SelectItem>
                        <SelectItem value="semanal">Semanal</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5"><Label htmlFor="mili-dias">Días</Label><Input id="mili-dias" inputMode="numeric" value={input.dias_a_tomar ?? ""} onChange={(e) => set("dias_a_tomar", e.target.value)} /></div>
                </div>
                <div className="space-y-1.5"><Label htmlFor="mili-ind">Indicación (opcional)</Label><Textarea id="mili-ind" maxLength={500} rows={2} value={input.indicacion ?? ""} onChange={(e) => set("indicacion", e.target.value)} /></div>
                <p className="text-xs text-muted-foreground">MILI no receta: solo arma el borrador con lo que tú escribes. Tú lo revisas y lo guardas.</p>
              </>
            )}

            {action === "borrador_informe_metlife" && (
              <div className="space-y-1.5">
                <Label htmlFor="mili-claim">Solicitud MetLife sin informe</Label>
                <Select value={input.claim_id ?? ""} onValueChange={(v) => set("claim_id", v)}>
                  <SelectTrigger id="mili-claim"><SelectValue placeholder={loadingClaims ? "Cargando…" : "Elige la solicitud"} /></SelectTrigger>
                  <SelectContent>
                    {claims.map((c) => <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>)}
                  </SelectContent>
                </Select>
                {!loadingClaims && claims.length === 0 && <p className="text-xs text-muted-foreground">No hay solicitudes de MetLife sin informe a las que tengas acceso.</p>}
              </div>
            )}
          </div>
        )}

        {step === "confirm" && preview && (
          <div className="rounded-2xl border-2 border-primary/40 bg-primary/5 p-4">
            <p className="flex items-center gap-2 font-semibold"><ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />{preview.title}</p>
            <ul className="mt-2 space-y-1 text-sm">
              {preview.lines.map((l) => <li key={l}>{l}</li>)}
            </ul>
          </div>
        )}

        {step === "done" && result && (
          <div className="rounded-2xl border bg-muted/50 p-4">
            <p className="flex items-center gap-2 font-semibold"><CheckCircle2 className="h-4 w-4 text-primary" aria-hidden="true" />{result.title}</p>
            <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
              {result.lines.map((l) => <li key={l}>{l}</li>)}
            </ul>
          </div>
        )}

        {error && <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}

        <DialogFooter className="gap-2">
          {step === "form" && (
            <>
              <Button variant="outline" onClick={onClose}>Cancelar</Button>
              <Button onClick={toPreview} disabled={busy}>{busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Revisar</Button>
            </>
          )}
          {step === "confirm" && (
            <>
              <Button variant="outline" onClick={() => setStep("form")} disabled={busy}>Corregir</Button>
              <Button onClick={confirm} disabled={busy}>{busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{preview?.draft ? "Preparar borrador" : "Confirmar"}</Button>
            </>
          )}
          {step === "done" && (
            <>
              <Button variant="outline" onClick={onClose}>Cerrar</Button>
              {result?.to && <Button onClick={openResult}>{result.status === "borrador" ? "Revisar borrador" : "Ver"}</Button>}
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
