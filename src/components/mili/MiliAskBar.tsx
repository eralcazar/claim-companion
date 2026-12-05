import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Send } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import miliAvatar from "@/assets/mili-avatar.png.asset.json";

/** Barra "Pídele algo a MILI": visible en todas las pantallas del modo MILI (el chat usa su propia caja). */
export function MiliAskBar() {
  const [text, setText] = useState("");
  const navigate = useNavigate();
  const { pathname } = useLocation();
  if (pathname === "/mili/chat") return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const ask = text.trim();
    setText("");
    navigate("/mili/chat", ask ? { state: { ask } } : undefined);
  };

  return (
    <form onSubmit={submit} className="sticky bottom-16 z-40 border-t bg-background/95 px-3 py-2 backdrop-blur md:bottom-0">
      <div className="mx-auto flex max-w-3xl items-center gap-2">
        <img src={miliAvatar.url} alt="" className="h-8 w-8 shrink-0 rounded-lg object-cover" />
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Pídele algo a MILI" aria-label="Pídele algo a MILI" maxLength={2000} className="h-10 rounded-full" />
        <Button type="submit" size="icon" className="h-10 w-10 shrink-0 rounded-full" aria-label="Enviar a MILI">
          <Send className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </form>
  );
}
