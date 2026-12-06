import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import { CheckCircle2, Loader2, Plus, Send, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useKariChat } from "@/hooks/useKariChat";
import { useKariBalance } from "@/hooks/useKariTokens";
import { useAuth } from "@/contexts/AuthContext";
import { useUiMode } from "@/contexts/UiModeContext";
import { useMiliRoleData } from "@/hooks/useMiliData";
import { ACTION_LABEL, ACTION_ROLES, type MiliActionKey } from "@/lib/mili/roleConfig";
import { MiliSuggestions } from "@/components/mili/MiliSuggestions";
import { MiliActionDialog, type MiliActionResult } from "@/components/mili/MiliActionDialog";
import miliAvatar from "@/assets/mili-avatar.png.asset.json";
import { cn } from "@/lib/utils";
import { PdfAutofillDialog } from "@/components/claims/PdfAutofillDialog";
import { isPdfAutofillRequest } from "@/lib/pdfAutofillIntent";

type ResultCard = { id: string; after: number; title: string; lines: string[]; to?: string; toLabel?: string };

export default function MiliChat() {
  const { activeRole } = useUiMode();
  const { roles } = useAuth();
  const { messages, sendMessage, sending, error, newConversation } = useKariChat();
  const { data: balance, isLoading: loadingBalance } = useKariBalance();
  const { data: roleData } = useMiliRoleData(activeRole);
  const [input, setInput] = useState("");
  const [pdfOpen, setPdfOpen] = useState(false);
  const [cards, setCards] = useState<ResultCard[]>([]);
  const [action, setAction] = useState<MiliActionKey | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const navigate = useNavigate();

  const noTokens = !loadingBalance && (balance?.balance ?? 0) <= 0;
  const chatBlocked = noTokens || error?.code === "insufficient_tokens" || error?.code === "monthly_limit_reached";

  useEffect(() => { document.title = "MILI"; }, []);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages, cards, sending]);

  const send = (text?: string) => {
    const t = (text ?? input).trim();
    if (!t || sending) return;
    if (isPdfAutofillRequest(t)) { setPdfOpen(true); setInput(""); return; }
    if (chatBlocked) return;
    void sendMessage(t, { mode: "mili", active_role: activeRole });
    setInput("");
  };

  // Lo escrito en la barra "Pídele algo a MILI" llega aquí y se envía una sola vez.
  const ask = (location.state as { ask?: string } | null)?.ask;
  useEffect(() => {
    if (!ask || loadingBalance) return;
    navigate(location.pathname, { replace: true, state: null });
    if (chatBlocked && !isPdfAutofillRequest(ask)) setInput(ask); else send(ask);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ask, loadingBalance]);

  const addCard = (c: Omit<ResultCard, "id" | "after">) =>
    setCards((prev) => [...prev, { ...c, id: crypto.randomUUID(), after: messages.length }]);

  const onActionDone = (r: MiliActionResult) =>
    addCard({ title: r.title, lines: r.lines, to: r.status === "ejecutada" ? r.to : undefined, toLabel: "Ver" });

  // Consultas sin IA: muestran datos que la persona ya puede ver, sin enviarlos a ningún proveedor.
  const showToday = () => {
    const items = roleData?.hoy ?? [];
    addCard({ title: items.length ? "Lo que importa hoy" : "Hoy no hay nada urgente", lines: items.slice(0, 5).map((c) => c.title), to: "/mili/hoy", toLabel: "Abrir Hoy" });
  };
  const showPending = () => {
    const items = roleData?.pendientes ?? [];
    addCard({ title: items.length ? "Tus pendientes en curso" : "No tienes pendientes en curso", lines: items.slice(0, 5).map((p) => `${p.title} · falta: ${p.falta}`), to: "/mili/pendientes", toLabel: "Abrir Pendientes" });
  };

  const reset = () => { newConversation(); setCards([]); };
  const cardsAt = (i: number, last = false) => cards.filter((c) => (last ? c.after >= i : c.after === i));
  const renderCard = (c: ResultCard) => (
    <div key={c.id} className="ml-9 rounded-2xl border bg-card p-3 text-sm shadow-sm">
      <p className="flex items-center gap-2 font-semibold"><CheckCircle2 className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />{c.title}</p>
      {c.lines.length > 0 && <ul className="mt-1.5 space-y-0.5 text-muted-foreground">{c.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>}
      {c.to && <Button asChild size="sm" variant="outline" className="mt-2"><Link to={c.to}>{c.toLabel}</Link></Button>}
    </div>
  );
  const chip = "inline-flex min-h-10 items-center rounded-full border bg-card px-4 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-3">
      <header className="flex items-center gap-3">
        <img src={miliAvatar.url} alt="" className="h-11 w-11 shrink-0 rounded-xl object-cover" />
        <div className="min-w-0 flex-1">
          <h1 className="font-heading text-xl font-bold leading-tight">MILI</h1>
          <p className="text-xs text-muted-foreground">Te orienta y prepara el trabajo; tú revisas y apruebas.</p>
        </div>
        <Badge variant="secondary" className="shrink-0 gap-1"><Sparkles className="h-3 w-3" aria-hidden="true" />{(balance?.balance ?? 0).toLocaleString("es-MX")}</Badge>
        <Button variant="ghost" size="icon" onClick={reset} aria-label="Nueva conversación"><Plus className="h-4 w-4" /></Button>
      </header>

      {chatBlocked && (
        <div role="status" className="rounded-2xl border border-warning/50 bg-warning/10 p-3 text-sm">
          <p className="font-medium">MILI no puede conversar por ahora: no hay saldo de tokens.</p>
          <p className="text-muted-foreground">Las acciones de abajo y el resto de la app siguen funcionando.</p>
          <Button asChild size="sm" variant="outline" className="mt-2"><Link to="/kari/tokens">Ver tokens</Link></Button>
        </div>
      )}

      <div className="space-y-3">
        <div className="flex items-start gap-2">
          <img src={miliAvatar.url} alt="" className="h-7 w-7 shrink-0 rounded-lg object-cover" />
          <div className="rounded-2xl rounded-tl-sm bg-muted px-3 py-2 text-sm">
            Hola, soy <strong>MILI</strong>. Dime qué necesitas o elige una opción.
            <span className="mt-1 block text-xs text-muted-foreground">No sustituyo a tu médico. Ante una emergencia llama al 911.</span>
          </div>
        </div>
        <div className="ml-9 flex flex-wrap gap-2">
          <button type="button" className={chip} onClick={showToday}>¿Qué tengo hoy?</button>
          <button type="button" className={chip} onClick={showPending}>¿Qué tengo pendiente?</button>
          <Button variant="outline" onClick={() => setPdfOpen(true)}>Preparar formato de aseguradora</Button>
        </div>
        <div className="ml-9"><MiliSuggestions onDone={onActionDone} /></div>

        {messages.map((m, i) => (
          <div key={m.id} className="space-y-3">
            {cardsAt(i).map(renderCard)}
            <div className={cn("flex items-start gap-2", m.role === "user" && "flex-row-reverse")}>
              {m.role === "assistant" && <img src={miliAvatar.url} alt="" className="h-7 w-7 shrink-0 rounded-lg object-cover" />}
              <div className={cn("max-w-[85%] rounded-2xl px-3 py-2 text-sm", m.role === "user" ? "rounded-tr-sm bg-primary text-primary-foreground" : "rounded-tl-sm bg-muted")}>
                {m.role === "assistant" ? <div className="prose prose-sm max-w-none dark:prose-invert"><ReactMarkdown>{m.content}</ReactMarkdown></div> : m.content}
              </div>
            </div>
            {m.role === "assistant" && (m.actions ?? []).filter((a) => a in ACTION_LABEL && ACTION_ROLES[a as MiliActionKey].some((r) => roles.includes(r))).length > 0 && (
              <div className="ml-9 flex flex-wrap gap-2">
                {(m.actions ?? []).filter((a) => a in ACTION_LABEL && ACTION_ROLES[a as MiliActionKey].some((r) => roles.includes(r))).map((a) => (
                  <Button key={a} size="sm" onClick={() => setAction(a as MiliActionKey)}>{ACTION_LABEL[a as MiliActionKey]}</Button>
                ))}
              </div>
            )}
          </div>
        ))}
        {cardsAt(messages.length, true).map(renderCard)}
        {sending && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> MILI está escribiendo…
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); send(); }} className="sticky bottom-16 z-30 -mx-4 border-t bg-background/95 px-4 py-2 backdrop-blur md:bottom-0">
        <div className="flex items-center gap-2">
          <Input value={input} onChange={(e) => setInput(e.target.value)} placeholder={chatBlocked ? "Sin saldo para conversar" : "Pídele algo a MILI"} aria-label="Pídele algo a MILI" maxLength={2000} disabled={chatBlocked} className="h-10 rounded-full" />
          <Button type="submit" size="icon" className="h-10 w-10 shrink-0 rounded-full" disabled={sending || chatBlocked || !input.trim()} aria-label="Enviar">
            <Send className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </form>

      <MiliActionDialog action={action} onClose={() => setAction(null)} onDone={onActionDone} />
      <PdfAutofillDialog open={pdfOpen} onClose={() => setPdfOpen(false)} />
    </div>
  );
}
