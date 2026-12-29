-- Passe toutes les 10 minutes : alerte si un jour bloqué bouge dans Calabrio, applique la clôture et envoie les réponses même si personne n'ouvre la page.
select cron.schedule('echanges-cloture', '*/10 * * * *', $$
  select net.http_post(url := 'https://gxftbzbvbveocwpdavtt.supabase.co/functions/v1/echanges',
    headers := '{"Content-Type":"application/json"}'::jsonb,
    body := '{"action":"voir","app":"00000000-0000-0000-0000-000000000000"}'::jsonb, timeout_milliseconds := 25000);
$$);
