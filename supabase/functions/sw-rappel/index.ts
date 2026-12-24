// Rappel « Sandwichs » (time2relax.app/sandwichs-a1r7/) : appelée par le cron à 7 h et 8 h UTC (lu-ve),
// n'envoie que lorsqu'il est 9 h à Bruxelles (heure d'hiver comme d'été).
// Protégée par l'en-tête x-cron (jeton dans la table privée sw_prive). Déployée sans vérification JWT.
// ?test=1 : ignore l'heure (pour un essai manuel avec le jeton).
import webpush from "npm:web-push@3.6.7";

const URL_SB = Deno.env.get("SUPABASE_URL")!;
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" };

async function rest(path: string, body?: unknown) {
  const r = await fetch(`${URL_SB}/rest/v1/${path}`, body === undefined ? { headers: H } : { method: "POST", headers: H, body: JSON.stringify(body) });
  const t = await r.text();
  if (!r.ok) throw new Error(`${path} : ${r.status} ${t}`);
  return t ? JSON.parse(t) : null;
}

Deno.serve(async (req) => {
  const prive: { cle: string; valeur: string }[] = await rest("sw_prive?select=cle,valeur");
  const P = Object.fromEntries(prive.map((x) => [x.cle, x.valeur]));
  if (!P.cron_token || req.headers.get("x-cron") !== P.cron_token) return new Response("interdit", { status: 403 });

  const test = new URL(req.url).searchParams.get("test") === "1";
  const heure = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Brussels", hour: "2-digit", hourCycle: "h23" }).format(new Date()));
  if (!test && heure !== 9) return Response.json({ envoye: 0, raison: `il est ${heure} h à Bruxelles` });

  webpush.setVapidDetails("mailto:mb.technogeek@atomicmail.io", P.vapid_pub, P.vapid_priv);
  const cibles: { endpoint: string; p256dh: string; auth: string }[] = await rest("rpc/sw_rappel_cibles", {});
  const msg = JSON.stringify({
    title: "🥪 Sandwichs du jour",
    body: "Pense à commander ton sandwich : la commande part avant 10 h.",
    url: "https://time2relax.app/sandwichs-a1r7/",
  });
  const ok: string[] = [], morts: string[] = [], erreurs: string[] = [];
  await Promise.all(cibles.map(async (c) => {
    try {
      await webpush.sendNotification({ endpoint: c.endpoint, keys: { p256dh: c.p256dh, auth: c.auth } }, msg, { TTL: 3600, urgency: "high" });
      ok.push(c.endpoint);
    } catch (e) {
      const s = (e as { statusCode?: number }).statusCode;
      if (s === 404 || s === 410) morts.push(c.endpoint); else erreurs.push(String(s || (e as Error).message));
    }
  }));
  if (ok.length || morts.length) await rest("rpc/sw_rappel_fait", { p_ok: ok, p_morts: morts });
  return Response.json({ envoye: ok.length, retires: morts.length, erreurs });
});
