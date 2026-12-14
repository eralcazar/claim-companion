import { supabase } from "@/integrations/supabase/client";
import metlifeV12 from "@/assets/solicitud-metlife-v12.pdf.asset.json";

export const METLIFE_V12_PATH = "METLIFE/solicitud-de-reclamacion-gastos-medicos-mayores-vg-2-068-ver-12-pdf-editable.pdf";

/** Only sanitized, blank insurer templates may be served as app assets. */
export function getBlankFormatoAssetUrl(path: string): string | null {
  return strip(path) === METLIFE_V12_PATH ? metlifeV12.url : null;
}

const BUCKET = "formatos";
const strip = (path: string) => path.replace(/^formatos\//, "");

/** Enlace temporal a un formato. El almacén es privado: los enlaces públicos no funcionan. */
export async function getFormatoSignedUrl(path: string, seconds = 600): Promise<string | null> {
  const blankAsset = getBlankFormatoAssetUrl(path);
  if (blankAsset) return blankAsset;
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
