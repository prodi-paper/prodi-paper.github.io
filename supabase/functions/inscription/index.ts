// Anti-robot des nouveaux comptes (22/12/2026) : vérifie le jeton Turnstile puis autorise
// l'e-mail 15 min (table inscriptions_ok, lue par le hook hook_avant_compte).
const OK = ["https://prodi.com", "https://www.prodi.com", "http://localhost:8101"];
Deno.serve(async (req) => {
  const o = req.headers.get("origin") ?? "";
  const h = {
    "Access-Control-Allow-Origin": OK.includes(o) ? o : OK[0],
    "Access-Control-Allow-Headers": "content-type, apikey, authorization",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
    "Content-Type": "application/json",
  };
  const rep = (s: number, b: unknown) => new Response(JSON.stringify(b), { status: s, headers: h });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
  if (req.method !== "POST") return rep(405, { ok: false });
  let email = "", token = "";
  try {
    const b = await req.json();
    email = String(b.email ?? "").trim().toLowerCase();
    token = String(b.token ?? "");
  } catch { return rep(400, { ok: false }); }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 254 || !token || token.length > 2048) return rep(400, { ok: false });
  const v = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    body: new URLSearchParams({ secret: Deno.env.get("TURNSTILE_SECRET") ?? "", response: token }),
  }).then((r) => r.json()).catch(() => ({ success: false }));
  if (!v.success) return rep(403, { ok: false });
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const r = await fetch(Deno.env.get("SUPABASE_URL") + "/rest/v1/inscriptions_ok", {
    method: "POST",
    headers: { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates" },
    body: JSON.stringify({ email, vu_le: new Date().toISOString() }),
  });
  return r.ok ? rep(200, { ok: true }) : rep(500, { ok: false });
});
