import { useState, type ReactNode } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { Loader2, ScrollText } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { TERMS_VERSION, hasAcceptedCurrentTerms } from "@/lib/validators";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";

/** Only explicit acceptance of the current version unlocks the authenticated UI. */
export function TermsAcceptanceGate({ children }: { children: ReactNode }) {
  const { user, signOut } = useAuth();
  const queryClient = useQueryClient();
  const [checked, setChecked] = useState(false);
  const queryKey = ["terms-acceptance", user?.id, TERMS_VERSION];
  const profile = useQuery({
    queryKey,
    enabled: Boolean(user?.id),
    queryFn: async () => {
      if (!user) throw new Error("Debes iniciar sesión");
      const { data, error } = await supabase.from("profiles")
        .select("terms_version, terms_accepted_at").eq("user_id", user.id).single();
      if (error) throw error;
      return data;
    },
  });
  const acceptance = useMutation({
    mutationFn: async () => {
      if (!user || !checked) throw new Error("Confirma que aceptas los términos");
      const { data, error } = await supabase.from("profiles")
        .update({ terms_version: TERMS_VERSION, terms_accepted_at: new Date().toISOString() })
        .eq("user_id", user.id).select("terms_version, terms_accepted_at").single();
      if (error) throw error;
      if (!hasAcceptedCurrentTerms(data)) throw new Error("No se guardó la aceptación");
      return data;
    },
    onSuccess: (data) => { queryClient.setQueryData(queryKey, data); },
  });

  if (profile.isSuccess && hasAcceptedCurrentTerms(profile.data)) return <>{children}</>;

  return (
    <main className="min-h-screen bg-background px-4 py-8 flex items-center justify-center">
      <section className="w-full max-w-lg space-y-5" aria-labelledby="terms-title">
        <ScrollText className="h-9 w-9 text-primary" aria-hidden="true" />
        <h1 id="terms-title" className="font-heading text-2xl font-bold">Términos actualizados de MILI</h1>
        <p className="text-muted-foreground">CareCentral ahora se llama MILI. El responsable, las condiciones y el tratamiento de tus datos no cambian. Para continuar, necesitamos que aceptes la nueva versión de los términos.</p>
        <p className="text-sm text-muted-foreground">Versión del 5 de diciembre de 2026.</p>
        {!user || profile.isPending ? (
          <p role="status" className="flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" />Comprobando tu aceptación…</p>
        ) : profile.isError ? (
          <div className="space-y-3">
            <p role="alert" className="text-destructive">No pudimos comprobar tu aceptación. Inténtalo de nuevo.</p>
            <Button onClick={() => void profile.refetch()} disabled={profile.isFetching}>Reintentar</Button>
          </div>
        ) : (
          <>
            <Button asChild variant="outline" className="w-full">
              <a href="/legal#terminos" target="_blank" rel="noopener noreferrer">Leer los términos (nueva pestaña)</a>
            </Button>
            <label className="flex items-start gap-3 text-sm">
              <Checkbox checked={checked} onCheckedChange={(value) => setChecked(value === true)} disabled={acceptance.isPending} aria-label="Acepto los términos y condiciones de MILI" />
              <span>He leído y acepto los términos y condiciones de MILI, versión {TERMS_VERSION}.</span>
            </label>
            {acceptance.isError && <p role="alert" className="text-sm text-destructive">No se pudo guardar tu aceptación. Vuelve a intentarlo; no necesitas marcar la casilla otra vez.</p>}
            <Button className="w-full" disabled={!checked || acceptance.isPending} onClick={() => acceptance.mutate()}>
              {acceptance.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Aceptar y continuar
            </Button>
          </>
        )}
        <Button variant="ghost" className="w-full" disabled={acceptance.isPending} onClick={() => void signOut()}>Cerrar sesión sin aceptar</Button>
      </section>
    </main>
  );
}