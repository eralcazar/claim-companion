import { useAuth } from "@/contexts/AuthContext";
import { getFormatoSignedUrl } from "@/lib/formatosStorage";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Download, FileText } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { getAvailableFormats } from "@/components/claims/forms/registry";
import { PdfAutofillDialog } from "@/components/claims/PdfAutofillDialog";

function normalizeInsurerFolder(insurer: string): string {
  return (insurer || "").toUpperCase();
}

async function downloadFile(path: string, fileName: string) {
  const url = await getFormatoSignedUrl(path);
  if (!url) {
    toast.error("No se pudo descargar el formato.");
    return;
  }
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  toast.success(`Descargando ${fileName}`);
}

export default function Formats() {
  const { user } = useAuth();
  const [selectedPolicyId, setSelectedPolicyId] = useState("");
  const [prefill, setPrefill] = useState<string | null>(null);

  const { data: policies, isLoading } = useQuery({
    queryKey: ["policies-active", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("insurance_policies")
        .select("*")
        .eq("user_id", user.id)
        .eq("status", "activa")
        .order("company");
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!user,
  });

  const selectedPolicy = policies?.find((p) => p.id === selectedPolicyId);
  const insurerFolder = selectedPolicy ? normalizeInsurerFolder(selectedPolicy.company) : "";
  const formats = selectedPolicy ? getAvailableFormats(selectedPolicy.company) : [];

  if (isLoading) {
    return (
      <div className="flex justify-center p-8">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in max-w-lg mx-auto">
      <h1 className="font-heading text-2xl font-bold">Descargar Formatos</h1>
      <p className="text-sm text-muted-foreground">
        Selecciona tu póliza para descargar los formatos originales en blanco de tu aseguradora.
      </p>

      <div className="space-y-2">
        <Label>Póliza</Label>
        <Select value={selectedPolicyId} onValueChange={setSelectedPolicyId}>
          <SelectTrigger>
            <SelectValue placeholder="Selecciona una póliza" />
          </SelectTrigger>
          <SelectContent>
            {policies?.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.company} — {p.policy_number}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {!selectedPolicy && policies?.length === 0 && (
        <Card>
          <CardContent className="p-8 text-center text-muted-foreground">
            No tienes pólizas activas. Agrega una en la sección de Pólizas.
          </CardContent>
        </Card>
      )}

      {selectedPolicy && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              Formatos {selectedPolicy.company}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {formats.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4">
                Esta aseguradora no tiene formatos disponibles.
              </p>
            )}
            {formats.map((f) => {
              return (
                <div
                  key={f.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-3 border rounded-lg hover:bg-muted/50 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <FileText className="h-5 w-5 text-primary shrink-0" />
                    <span className="text-sm font-medium">{f.label}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => setPrefill(f.id)}><FileText className="h-4 w-4 mr-1" />Prellenar</Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void downloadFile(`${insurerFolder}/${f.file}`, f.file)}
                  >
                    <Download className="h-4 w-4 mr-1" /> En blanco
                  </Button>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}
      <PdfAutofillDialog open={prefill !== null} onClose={() => setPrefill(null)} policyId={selectedPolicyId} formatId={prefill ?? undefined} />
    </div>
  );
}
