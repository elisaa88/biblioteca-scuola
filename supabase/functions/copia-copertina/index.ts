// Copia la copertina di un libro (da Google Libri o Open Library) nel nostro archivio "copertine".
// Così i telefoni dei bambini non chiedono mai immagini a servizi esterni (privacy).
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "https://elisaa88.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const HOSTS = ["books.google.com", "books.googleusercontent.com", "covers.openlibrary.org"];
const risposta = (dati: unknown, stato = 200) =>
  new Response(JSON.stringify(dati), { status: stato, headers: { ...CORS, "Content-Type": "application/json" } });

async function scarica(u: string): Promise<Uint8Array | null> {
  try {
    const url = new URL(u.replace(/^http:/, "https:"));
    if (url.protocol !== "https:" || !HOSTS.includes(url.hostname)) return null;
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 8000);
    const r = await fetch(url, { signal: ctl.signal, redirect: "follow" });
    clearTimeout(t);
    if (!r.ok || !(r.headers.get("content-type") || "").startsWith("image/jpeg")) return null;
    const b = new Uint8Array(await r.arrayBuffer());
    return b.length > 1500 && b.length < 400000 ? b : null;
  } catch (_) {
    return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return risposta({ error: "metodo" }, 405);
  const auth = req.headers.get("Authorization") || "";
  const SUPA = Deno.env.get("SUPABASE_URL")!;
  const utente = createClient(SUPA, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
  const permesso = await utente.rpc("posso_catalogare");
  if (permesso.error || permesso.data !== true) return risposta({ error: "Non hai i permessi" }, 403);

  let corpo: { libro_id?: number; url?: string | null; isbn?: string | null } = {};
  try { corpo = await req.json(); } catch (_) { return risposta({ error: "richiesta" }, 400); }
  const id = Number(corpo.libro_id);
  if (!Number.isInteger(id) || id <= 0) return risposta({ error: "libro" }, 400);

  const fonti: string[] = [];
  if (corpo.url) fonti.push(String(corpo.url).replace("&edge=curl", ""));
  if (corpo.isbn && /^[0-9]{13}$/.test(String(corpo.isbn))) fonti.push(`https://covers.openlibrary.org/b/isbn/${corpo.isbn}-M.jpg?default=false`);

  let img: Uint8Array | null = null;
  for (const f of fonti) { img = await scarica(f); if (img) break; }
  if (!img) return risposta({ url: null });

  const admin = createClient(SUPA, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const libro = await admin.from("libri").select("id, copertina").eq("id", id).maybeSingle();
  if (!libro.data) return risposta({ error: "libro" }, 404);
  if (libro.data.copertina) return risposta({ url: libro.data.copertina });
  const path = `${id}-${Date.now()}.jpg`;
  const up = await admin.storage.from("copertine").upload(path, img, { contentType: "image/jpeg" });
  if (up.error) return risposta({ error: "archivio" }, 500);
  const pub = admin.storage.from("copertine").getPublicUrl(path).data.publicUrl;
  const agg = await admin.from("libri").update({ copertina: pub }).eq("id", id);
  if (agg.error) return risposta({ error: "salvataggio" }, 500);
  return risposta({ url: pub });
});
