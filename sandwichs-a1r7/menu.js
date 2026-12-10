// Carte Airport One (Jumet), recopiée des photos du dépliant (décembre 2026).
// Pour changer un prix : modifier « p » ici, puis pousser sur GitHub (publié en 1–2 min).
// Pas d'alcool (Jupiler retirée à la demande de Michaël, 10/12/2026).
// Types : sandwich (pain, suppléments, accompagnement, sauce), salade (à composer), simple (+ « choix » éventuel).
window.SW = window.SW || {};
SW.RESTO = {
  nom: 'Airport One', adresse: "Rue d'Édimbourg 3, 6040 Jumet", tel: '071 50 50 52',
  mail: 'info@airportone.be', limite: '10 h', carte: 'décembre 2026'
};
SW.GARNITURES = ['Poulet pané', 'Poulet grillé', 'Saumon', 'Carpaccio de bœuf', 'Thon', 'Bresaola', 'Burrata'];
SW.LEGUMES = ['Artichauts', 'Cornichons', 'Carottes', 'Maïs', 'Olives vertes', 'Olives noires', 'Échalotes', 'Câpres',
  'Concombres', 'Tomates', 'Tomates séchées', 'Poivrons', 'Aubergines grillées', 'Courgettes panées',
  'Copeaux de parmesan', 'Feta', 'Oignons frits', 'Noix', 'Guacamole', 'Pignons de pin', 'Œufs', 'Tzatziki',
  'Roquette', 'Brie', 'Pommes'];
SW.VINAIGRETTES = ['Ciboulette', 'Miel-moutarde', 'Balsamique', 'César', "Huile d'olive"];
SW.PAINS = ['Baguette', 'Baguette grise', 'Wrap'];
SW.SUPP = { garniture: 2.00, legume: 0.35, accompagnement: 3.50, burrata: 4.00 };
// Sandwich à composer (pas sur la carte : prix estimé) : base = sandwich classique le moins cher, 1 garniture comprise,
// garniture en plus +2,00 € (tarif « supp. garniture »), légume +0,35 € (tarif « supp. légume »).
SW.COMPO = { base: 5.50, garnitures: ['Jambon de dinde', 'Fromage', 'Mozzarella', 'Américain maison', 'Thon mayo'].concat(SW.GARNITURES) };

SW.CATS = [
  { id: 'monde', nom: 'Sandwichs du monde', ico: '🌍', type: 'sandwich', items: [
    { n: 'Algérien', p: 7.50, d: 'kefta de bœuf, cheddar, oignons cuits, sauce algérienne' },
    { n: 'Belgium', p: 7.50, d: 'poulet pané, courgettes panées, pommes de terre, sauce au choix', sauce: 1 },
    { n: 'Dagobert', p: 7.00, d: 'jambon, fromage, mayo, salade, tomates, œufs, concombres' },
    { n: 'Carolo', p: 7.00, d: 'burger, cheddar, oignons frits, sauce au choix', sauce: 1 },
    { n: 'Dallas', p: 7.50, d: 'poulet pané, oignons cuits, maïs, cheddar, sauce dallas' },
    { n: 'Espagnol', p: 8.00, d: 'chorizo, mozzarella, tomates séchées, pesto' },
    { n: 'États-Unis', p: 8.00, d: 'américain maison, mayo, cornichons, œufs, échalotes, câpres' },
    { n: 'Été indien (veggie)', p: 7.50, d: 'mozzarella, aubergines grillées, roquette, tomates, pesto, courgette, poivrons', veg: 1 },
    { n: 'Français', p: 7.50, d: 'brie, miel, pommes, noix', veg: 1 },
    { n: 'Grec', p: 7.50, d: 'poulet pané, poivrons, feta, olives noires, tzatziki' },
    { n: 'Airport One', p: 7.50, d: 'poulet grillé, poivrons, oignons cuits, cheddar, sauce au choix', sauce: 1 },
    { n: 'Hollywood', p: 8.50, d: 'poulet pané, bacon croustillant, guacamole, tomates, salade' },
    { n: 'Italien', p: 8.50, d: 'salami, mozzarella, olives, artichauts, aubergines, roquette' },
    { n: 'Milanais', p: 8.00, d: 'bresaola, tomates séchées, roquette, parmesan' },
    { n: 'Sarde', p: 7.50, d: 'poulet pané, aubergines grillées, tomates séchées, parmesan, roquette' },
    { n: 'Suédois', p: 8.50, d: 'saumon fumé, guacamole, échalotes, roquette, balsamique' },
    { n: 'Vénitien', p: 8.50, d: "carpaccio de bœuf, parmesan, roquette, pignons de pin, huile d'olive" },
    { n: "Scampis à l'ail maison", p: 8.50, d: '' },
    { n: 'Kebab', p: 8.00, d: "kebab, sauce à l'ail, salade, tomates, carottes" },
    { n: 'Burrata', p: 8.50, d: 'burrata, pistache, bresaola, roquette, tomates' },
    { n: 'Tenders', p: 8.50, d: 'tenders, cheddar, tomates, oignons secs, concombre, sauce au choix', sauce: 1 },
    { n: 'Fish', p: 8.50, d: 'poisson pané, tartare, cheddar, salade, concombre' }
  ]},
  { id: 'compo', nom: 'Sandwich à composer', ico: '🧑‍🍳', type: 'compose', items: [
    { n: 'Sandwich à composer', p: 5.50, d: 'tes ingrédients au choix · 1 garniture comprise · prix estimé' }
  ]},
  { id: 'classiques', nom: 'Sandwichs classiques', ico: '🥖', type: 'sandwich', items: [
    { n: 'Jambon de dinde ou fromage', p: 5.50, d: '', seul: 1, choix: ['Jambon de dinde', 'Fromage'] },
    { n: 'Jambon de dinde et fromage', p: 6.00, d: '' },
    { n: 'Américain maison', p: 6.50, d: '' },
    { n: 'Poulet andalouse maison', p: 6.00, d: '' },
    { n: 'Thon mayo maison', p: 5.50, d: '' },
    { n: 'Thon pesto rouge maison', p: 6.00, d: '' },
    { n: 'Tomate mozza', p: 6.50, d: "huile d'olive, roquette, pignons de pin", veg: 1 }
  ]},
  { id: 'salades', nom: 'Salades', ico: '🥗', type: 'salade', items: [
    { n: 'Salade à composer', p: 15.50, d: '1 garniture, 5 légumes, 1 vinaigrette · servie avec du pain' }
  ]},
  { id: 'pates', nom: 'Pâtes fraîches', ico: '🍝', type: 'simple', items: [
    { n: "Pâtes ail, huile d'olive, tomates fraîches", p: 13.50, d: '', veg: 1 },
    { n: 'Pâtes poulet', p: 16.50, d: 'poulet, tomates séchées, olives, crème, tapenade, pesto' },
    { n: 'Pâtes scampis crème', p: 18.50, d: '' },
    { n: 'Pâtes 4 fromages', p: 17.50, d: '', veg: 1 }
  ]},
  { id: 'chaud', nom: 'Potage & accompagnements', ico: '🍲', type: 'simple', items: [
    { n: 'Potage maison', p: 7.50, d: 'avec pain et beurre · selon la saison' },
    { n: 'Salade (accompagnement)', p: 5.00, d: 'avec du pain' }
  ]},
  { id: 'petitdej', nom: 'Petit-déj', ico: '🥐', type: 'simple', items: [
    { n: 'Viennoiserie', p: 2.50, d: 'la pièce', seul: 1, choix: ['Croissant', 'Pain au chocolat'] },
    { n: 'Croissant Nutella', p: 3.00, d: '' },
    { n: 'Yaourt granola et fruits', p: 7.50, d: '' },
    { n: 'Plateau de fruits coupés', p: 7.00, d: '' },
    { n: 'Box petit-déjeuner (1 p.)', p: 25.00, d: "jus d'orange frais, pain au chocolat, croissant, jambon, fromage, petit pain, confiture, Nutella, beurre, miel, 1 fruit" },
    { n: 'Box brunch (2 p.)', p: 45.00, d: "2 jus d'orange frais, 2 tartines grillées, 4 viennoiseries, 4 pancakes, demi-baguette, fruits, 2 yaourts granola, assortiment salé, confiture, Nutella, beurre, miel" }
  ]},
  { id: 'desserts', nom: 'Desserts', ico: '🍰', type: 'simple', items: [
    { n: 'Dessert', p: 6.00, d: '', seul: 1, choix: ['Mousse au chocolat', 'Tiramisu'] },
    { n: 'Salade de fruits', p: 5.00, d: '' },
    { n: 'Plateau mix de pâtisseries', p: 6.00, d: '' }
  ]},
  { id: 'plateaux', nom: 'Plateaux & planches (réunions)', ico: '🍱', type: 'simple', items: [
    { n: 'Plateau wraps / sandwichs', p: 8.50, d: '' },
    { n: 'Plateau sandwichs du monde', p: 8.50, d: '' },
    { n: 'Plateau sandwichs classiques', p: 6.50, d: '' },
    { n: 'Planche Airport One (2 p.)', p: 25.00, d: "selon l'humeur du chef · avec pain" }
  ]},
  { id: 'boissons', nom: 'Boissons', ico: '🥤', type: 'simple', items: [
    { n: 'Soft', p: 3.00, d: '', seul: 1, choix: ['Coca', 'Coca zéro', 'Fanta', 'Sprite', 'Gini', 'Oasis', 'Tropico', 'Canada Dry'] },
    { n: 'Fuze Tea', p: 3.00, d: '', choix: ['Pêche et hibiscus', 'Camomille'] },
    { n: 'ChariTea', p: 3.50, d: '', choix: ['Mate', 'Red', 'Black', 'Green'] },
    { n: 'Schweppes', p: 3.00, d: '', choix: ['Tonic', 'Agrumes'] },
    { n: 'Nalu', p: 3.00, d: '', choix: ['Classique', 'Passion'] },
    { n: 'Aquarius', p: 3.00, d: '', choix: ['Rouge', 'Blanc'] },
    { n: 'Red Bull', p: 3.00, d: '', choix: ['Classique', 'Sans sucre', 'Coco-myrtille', 'Pastèque'] },
    { n: 'Chaudfontaine 50 cl', p: 3.00, d: '', choix: ['Plate', 'Pétillante'] },
    { n: "Jus d'orange frais pressé", p: 5.00, d: '' },
    { n: 'Cécémel', p: 3.00, d: '' },
    { n: 'Minute Maid', p: 3.00, d: '', choix: ['Orange', 'Pomme', 'Multivitamine'] },
    { n: 'San Pellegrino', p: 3.00, d: '', choix: ['Aranciata', 'Pompelmo', 'Aranciata rossa', 'Limonata'] }
  ]}
];

// ---- outils communs aux deux pages ----
SW.URL = 'https://gxftbzbvbveocwpdavtt.supabase.co';
SW.KEY = 'sb_publishable_9fKWGXevueh6hHJpGQvmhg_EFOd_-dR';
SW.rpc = function (fn, args) {
  return fetch(SW.URL + '/rest/v1/rpc/' + fn, {
    method: 'POST', headers: { apikey: SW.KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(args || {})
  }).then(function (r) {
    return r.text().then(function (t) {
      var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {}
      if (!r.ok) throw new Error((j && j.message) || ('Erreur serveur ' + r.status));
      return j;
    });
  });
};
SW.eur = function (x) { return (Math.round((+x || 0) * 100) / 100).toFixed(2).replace('.', ',') + ' €'; };
SW.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
SW.jourLong = function (iso) {
  var d = iso ? new Date(iso + 'T12:00:00') : new Date();
  return d.toLocaleDateString('fr-BE', { weekday: 'long', day: 'numeric', month: 'long' });
};
SW.aujourdhui = function () {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(new Date());
};
SW.heure = function (ts) {
  return ts ? new Date(ts).toLocaleTimeString('fr-BE', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Brussels' }).replace(':', ' h ') : '';
};
SW.uuid = function () {
  if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    var r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16);
  });
};
SW.ls = {
  get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
