import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useMiliMemory } from "@/hooks/useMiliData";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ACTION_LABEL, type MiliActionKey } from "@/lib/mili/roleConfig";

const db = supabase as any;
const STATUS: Record<string, string> = { ejecutada: "Realizada", borrador: "Borrador", error: "No realizada" };

/** Memoria visible de MILI: solo preferencias. La persona las ve, corrige y borra. */
export default function MiliMemoria() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data: memory = {}, isLoading } = useMiliMemory();
  const [name, setName] = useState("");
  useEffect(() => { document.title = "Lo que MILI recuerda · MILI"; }, []);
  useEffect(() => { setName(memory.nombre_preferido ?? ""); }, [memory.nombre_preferido]);

  const { data: actions = [] } = useQuery({
    queryKey: ["mili_actions_audit", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await db.from("mili_actions_audit").select("id, action, status, created_at").eq("user_id", user!.id).order("created_at", { ascending: false }).limit(20);
      if (error) throw error;
      return data ?? [];
    },
  });

  const refresh = () => qc.invalidateQueries({ queryKey: ["mili_memory"] });
  const save = async (key: string, value: string) => {
    const v = value.trim();
    if (!v) return remove(key);
    const { error } = await db.from("mili_memory").upsert({ user_id: user!.id, key, value: v.slice(0, 80), updated_at: new Date().toISOString() }, { onConflict: "user_id,key" });
    if (error) toast.error("No se pudo guardar."); else { toast.success("Guardado"); void refresh(); }
  };
  const remove = async (key: string) => {
    const { error } = await db.from("mili_memory").delete().eq("user_id", user!.id).eq("key", key);
    if (error) toast.error("No se pudo borrar."); else { toast.success("Borrado"); void refresh(); }
  };
  const removeAll = async () => {
    const { error } = await db.from("mili_memory").delete().eq("user_id", user!.id);
    if (error) toast.error("No se pudo borrar."); else { toast.success("MILI olvidó tus preferencias"); void refresh(); }
  };

  const Forget = ({ k }: { k: string }) =>
    memory[k] ? (
      <Button variant="ghost" size="icon" onClick={() => void remove(k)} aria-label="Borrar esta preferencia"><Trash2 className="h-4 w-4" /></Button>
    ) : null;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <header>
        <h1 className="font-heading text-2xl font-bold tracking-tight">Lo que MILI recuerda</h1>
        <p className="text-sm text-muted-foreground">MILI solo guarda estas preferencias. No guarda datos clínicos aquí. Puedes corregirlas o borrarlas cuando quieras.</p>
      </header>

      <Card>
        <CardHeader><CardTitle className="text-base">Preferencias</CardTitle><CardDescription>{isLoading ? "Cargando…" : "Lo que no llenes, MILI no lo recuerda."}</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="mem-name">Cómo quieres que te llame</Label>
            <div className="flex gap-2">
              <Input id="mem-name" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
              <Button onClick={() => void save("nombre_preferido", name)} disabled={name.trim() === (memory.nombre_preferido ?? "")}>Guardar</Button>
              <Forget k="nombre_preferido" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="mem-style">Estilo de respuesta</Label>
            <div className="flex gap-2">
              <Select value={memory.estilo_respuesta ?? ""} onValueChange={(v) => void save("estilo_respuesta", v)}>
                <SelectTrigger id="mem-style"><SelectValue placeholder="Sin preferencia" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="breve">Breve</SelectItem>
                  <SelectItem value="detallado">Con detalle</SelectItem>
                </SelectContent>
              </Select>
              <Forget k="estilo_respuesta" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="mem-time">Horario preferido para citas</Label>
            <div className="flex gap-2">
              <Select value={memory.horario_citas ?? ""} onValueChange={(v) => void save("horario_citas", v)}>
                <SelectTrigger id="mem-time"><SelectValue placeholder="Sin preferencia" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="manana">Por la mañana</SelectItem>
                  <SelectItem value="tarde">Por la tarde</SelectItem>
                  <SelectItem value="noche">Por la noche</SelectItem>
                </SelectContent>
              </Select>
              <Forget k="horario_citas" />
            </div>
          </div>
          <div className="flex items-center justify-between gap-3 rounded-xl border p-3">
            <div>
              <Label htmlFor="mem-avisos">Avisos de MILI</Label>
              <p className="text-sm text-muted-foreground">Un aviso al día cuando hay algo por atender ya. Respeta tus <Link to="/perfil/notificaciones" className="underline">horas de silencio</Link>.</p>
            </div>
            <Switch id="mem-avisos" checked={memory.avisos_proactivos !== "no"} onCheckedChange={(on) => void save("avisos_proactivos", on ? "si" : "no")} />
          </div>
          <Button variant="outline" onClick={() => void removeAll()} disabled={Object.keys(memory).length === 0}>Borrar todo lo que MILI recuerda</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Lo que MILI ha hecho contigo</CardTitle><CardDescription>Acciones que confirmaste y borradores que preparó.</CardDescription></CardHeader>
        <CardContent>
          {actions.length === 0 ? (
            <p className="text-sm text-muted-foreground">Todavía no hay acciones registradas.</p>
          ) : (
            <ul className="divide-y">
              {actions.map((a: any) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="min-w-0">
                    <span className="block font-medium">{ACTION_LABEL[a.action as MiliActionKey] ?? a.action}</span>
                    <span className="block text-muted-foreground">{new Date(a.created_at).toLocaleString("es-MX")}</span>
                  </span>
                  <Badge variant={a.status === "error" ? "destructive" : "secondary"}>{STATUS[a.status] ?? a.status}</Badge>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
