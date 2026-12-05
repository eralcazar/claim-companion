import { supabase } from "@/integrations/supabase/client";

const BUCKET = "formatos";
const strip = (path: string) => path.replace(/^formatos\//, "");

/** Enlace temporal a un formato. El almacén es privado: los enlaces públicos no funcionan. */
export async function getFormatoSignedUrl(path: string, seconds = 600): Promise<string | null> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(strip(path), seconds);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

/** Abre un formato en otra pestaña con un enlace temporal. Devuelve false si no se pudo. */
export async function openFormato(path: string): Promise<boolean> {
  const url = await getFormatoSignedUrl(path);
  if (!url) return false;
  window.open(url, "_blank", "noopener,noreferrer");
  return true;
}
