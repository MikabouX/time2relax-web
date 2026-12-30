# CLAUDEKEY — Échange d'horaire (fiche de reprise pour Claude)

Créé le 28 décembre 2026. Michaël tutoie, parle français, veut des textes très concis.

- Page unique `index.html` : collègues par défaut, page de Michaël avec `#michael` (compte Supabase présent dans `t2r_admins`).
  Page cachée : aucun lien depuis le site, `noindex`. URL : https://time2relax.app/echange-h4t9/
- Serveur : fonction Edge `echanges` (`supabase/functions/echanges/` ; règles dans `moteur.js`), sans JWT, vérifie elle-même le compte.
- Données : table `ech_etat`, une ligne (`supabase/echanges.sql`), accès par la fonction seulement. Demandes gardées 12 mois.
- Le lien Calabrio est gardé en base et jamais renvoyé à une page ; l'horaire est relu à chaque visite (mémoire 1 min), jamais enregistré.
- Agenda personnel facultatif (`data.ag`, lien iCal secret Google/iCloud/Outlook) : lu par `agenda.js`, jamais montré aux collègues ;
  injoignable = aucune acceptation automatique.
- Annulation : statut `ann` (`par` : c = collègue, jusqu'à la veille ; m = Michaël). Les autres demandes déjà refusées ne sont pas rouvertes.
- Calendrier à abonner (`cal.js`) : `/functions/v1/echanges/<data.tk>.ics`, demandes en attente et échanges acceptés, jeton créé dans la page de Michaël.
- Roue « Réglages » (section `#R`) : Calabrio, agenda, téléphone, mail, clôture, outil interne.
- Contrôle Calabrio (`controler`) : `r.cv` = ok / att / err. Encodé → retiré du calendrier du téléphone et du tableau du collègue ; écart → encadré rouge + mail après 50 min.
- Page des collègues = secrétariat (29 décembre 2026) : Josiane, personnage dessiné en SVG dans la page ; style sous `body.cli`, répliques dans `replique()`, `dire()` et `BLAGUES`. Police Shantell Sans (licence OFL) dans `shantell-600.woff2`. Page de Michaël inchangée.
- Page de Michaël : tableau du mois (`mois()`, `cel()`), 6 semaines en lignes, jours en colonnes, statut par logos ✅ ❔ ❌ ; titre de ligne = semaine choisie (`W`). Page des collègues : vue par semaine (`semaine()`), à ne pas changer.
- Calcul de l'échange (`partage()`, dans `moteur.js` et recopié dans la page) : le collègue encode son horaire prévu, chacun garde sa durée ; 08:00-16:30 et 14:00-18:00 → collègue 08:00-12:00, Michaël 09:30-18:00. `r.o` = encodé, `r.l` = nouvelles heures du collègue, `r.de`/`r.a` = nouvelles heures de Michaël.
- Heures de la demande : horloge maison (`horloge()`, `cadran()`), minutes 00/15/30/45 ; pas de champ `time` natif (il partait de l'heure actuelle).
- Note de Michaël par jour (`data.nt`, 60 caractères) : visible par les collègues sur l'agenda, dans la bulle de Josiane et le formulaire.
- Option `data.ab` (Réglages, agenda) : tout rendez-vous de l'agenda bloque le jour entier. `data.k` = jours réglés à la main, jamais rebloqués par l'agenda ; une demande qui tombe sur le rendez-vous va alors dans « À toi de choisir ».
- Pas de champ « Remarque » pour les collègues : choix de Michaël, ne pas le remettre.
- Calendrier : échange accepté = « Accord pour échange », vert-jaune ; `cv` ok = « Échange fait » (collègues : « C'est fait »), vert foncé (`fait` dans les jours). Listes : `plie()` range les anciennes demandes dans une zone à déplier (date passée ; chez Michaël aussi refusées et annulées).
- Mails (`mail.js`, Resend) : actifs seulement si le secret Supabase `RESEND_API_KEY` existe (expéditeur `MAIL_FROM`, défaut echanges@time2relax.app).
- Cron `echanges-cloture` toutes les 10 minutes (`supabase/echanges_cron.sql`).
- La note d'un rendez-vous reste dans le navigateur (`ech_notes`) ; seules les heures vont au serveur.
- Outil interne : lien et mode d'emploi réglables dans la page de Michaël (`data.cons`), montrés au collègue quand l'échange est accepté.
- Règles : jour libre, ou 1 h d'écart au plus au début et à la fin, = accepté à la clôture (jeudi 12 h de la semaine d'avant, réglable) ; bloqué, rendez-vous, congé ou moins de 11 h
  de repos = refusé ; sinon Michaël choisit. Plusieurs demandes pour un jour : Michaël choisit toujours (décision du 29 décembre 2026).
- Tant que l'accord n'est pas encodé dans Calabrio, un autre collègue peut encore proposer ce jour (`etat: accord`). Accepter le second annule le premier accord (il est prévenu par mail).
- Case « Prévenir par mail » par demande : décochée, `muet` (réponse ou annulation sans mail, `r.mu`) ; à la suppression, `prev` envoie `supprimee()`. Cochée d'office pour une demande en attente ou acceptée, décochée pour l'historique.
- `modifier` : Michaël corrige une demande en attente (jour, horaire prévu du collègue, heures de chacun après) ; elle attend ensuite toujours sa réponse (`man`, `mo`). Si son horaire ne bouge pas, Calabrio ne peut pas confirmer : l'échange reste « Accord ».
- `r.im` : le collègue demande à Michaël d'introduire l'échange dans l'outil interne (case du formulaire, ou bouton après l'accord, action `confier`) ; mail à Michaël une fois accepté (`r.ni`), encadré `#ai`, « C'est introduit » = `r.imf`.
- Compteurs de Michaël : `calcul()`, total = somme des parties (attente et annulées comprises).
- Surveillance (`surveiller()`) : heures Calabrio des jours bloqués relevées dans `data.bl` ; changement = `data.mv`, mail URGENT (hors plafond), encadré rouge jusqu'à « J'ai vu » (`mvu`).
- Page de Michaël compacte (`body.adm`, dernier bloc `<style>`) : tableau, puis onglets `#tb` (À trancher, Refusées, En attente, Répondu, Agenda ; panneaux `data-p`, choix dans `TAB`), côte à côte dès 1000 px. La page des collègues (`body.cli`) n'est pas touchée.
- Refus automatiques : partie « Refusées par le planning » (Accepter quand même / Garder le refus) et mail à Michaël (`r.nr`), sauf « jour déjà échangé ». Un jour bloqué reste impossible à demander.
- `agListe()` : liste « Trouvé dans ton agenda », page de Michaël seulement (tous les rendez-vous à venir sur 6 semaines et leur effet).
- Activités spéciales (`SPECIAL` dans `moteur.js`, lues dans les titres Calabrio : Training, Teammeeting, Agile review, E-learning, Knowledgetest, Market News…) : jour orange « risque de refus » sur les deux pages, jamais accepté seul, mail à Michaël si l'activité apparaît après l'accord (`r.sg`). Activités normales : Phone, Break, Lunch, E-mail RTBF, Sambrienne, Home.
- `effacer` : Michaël supprime une demande en attente, passée, refusée ou annulée (jamais un échange accepté à venir : l'annuler d'abord). Il voit tout l'historique (12 mois).
