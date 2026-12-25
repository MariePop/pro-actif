(function () {
  'use strict';

  var API = (window.PROACTIF_API || '').trim();
  var DEMO = !API || /[?&]demo=1/.test(location.search);
  var CLE_CODE = 'proactif.code';

  var S = { code: null, etat: null, filtre: 'tous', recherche: '', projetOuvert: null, onglet: 'apercu', toutesEcheances: false };

  // ---------- Outils ----------
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function oui(v) { return v === true || v === 'oui'; }
  function enDate(iso) { return new Date(iso && iso.length === 10 ? iso + 'T12:00:00' : iso); }
  function dateCourte(iso, toujoursAnnee) {
    if (!iso) return '';
    var d = enDate(iso);
    if (isNaN(d)) return iso;
    var annee = toujoursAnnee || d.getFullYear() !== new Date().getFullYear();
    return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: annee ? 'numeric' : undefined });
  }
  function joursAvant(iso) {
    if (!iso) return null;
    var d = enDate(iso); if (isNaN(d)) return null;
    var auj = new Date(); auj.setHours(12, 0, 0, 0);
    return Math.round((d - auj) / 864e5);
  }
  function delai(iso) {
    var j = joursAvant(iso);
    if (j === null) return '';
    if (j < 0) return 'dépassée de ' + (-j) + ' j';
    if (j === 0) return "aujourd'hui";
    if (j === 1) return 'demain';
    if (j < 60) return 'dans ' + j + ' j';
    return 'dans ' + Math.round(j / 30) + ' mois';
  }
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.classList.add('visible');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('visible'); }, 2600);
  }
  function liensHtml(txt) {
    return esc(txt).replace(/(https?:\/\/[^\s<]+)/g, function (u) {
      return '<a href="' + u + '" target="_blank" rel="noopener noreferrer">' + u + '</a>';
    });
  }
  function lienSur(u) { return /^https?:\/\//i.test(u || '') ? u : ''; }
  function options(liste, choisi, vide) {
    return (vide !== undefined ? '<option value="">' + esc(vide) + '</option>' : '') +
      liste.map(function (o) {
        var v = typeof o === 'string' ? o : o.v, n = typeof o === 'string' ? o : o.n;
        return '<option value="' + esc(v) + '"' + (v === choisi ? ' selected' : '') + '>' + esc(n) + '</option>';
      }).join('');
  }
  function admin() { return S.etat && S.etat.me.role === 'admin'; }
  function projet(id) { return S.etat.projets.filter(function (p) { return p.id === id; })[0]; }
  function de(table, pid) { return (S.etat[table] || []).filter(function (r) { return r.projet_id === pid; }); }
  function parNum(champ) { return function (a, b) { return (parseFloat(a[champ]) || 99) - (parseFloat(b[champ]) || 99); }; }

  // ---------- Appels ----------
  function appeler(action, donnees) {
    var req = { code: S.code, action: action, donnees: donnees || {} };
    var p = DEMO ? ProActifDemo.appeler(req) : fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(req),
      redirect: 'follow'
    }).then(function (r) { return r.json(); });
    document.body.classList.add('chargement');
    return p.then(function (rep) {
      document.body.classList.remove('chargement');
      if (!rep.ok) throw new Error(rep.erreur || 'Erreur.');
      S.etat = rep.etat;
      return rep;
    }, function (e) {
      document.body.classList.remove('chargement');
      throw e && e.message ? e : new Error('Connexion impossible.');
    });
  }

  // ---------- Connexion ----------
  function montrerConnexion() {
    $('vue-accueil').hidden = true;
    $('vue-connexion').hidden = false;
    $('note-demo').hidden = !DEMO;
    $('code').value = '';
    setTimeout(function () { $('code').focus(); }, 50);
  }
  $('form-connexion').addEventListener('submit', function (e) {
    e.preventDefault();
    S.code = $('code').value.trim().toUpperCase().replace(/\s/g, '');
    $('erreur-connexion').textContent = '';
    appeler('etat').then(function () {
      lsSet(CLE_CODE, S.code);
      montrerAccueil();
    }).catch(function (err) {
      S.code = null;
      $('erreur-connexion').textContent = err.message;
    });
  });
  $('btn-quitter').addEventListener('click', function () {
    lsSet(CLE_CODE, null); S.code = null; S.etat = null; S.filtre = 'tous'; S.recherche = ''; $('recherche').value = ''; fermerPanneau(); montrerConnexion();
  });
  $('btn-actualiser').addEventListener('click', function () {
    appeler('etat').then(function () { rendre(); toast('À jour'); }).catch(function (e) { toast(e.message); });
  });

  function montrerAccueil() {
    $('vue-connexion').hidden = true;
    $('vue-accueil').hidden = false;
    $('bandeau-demo').hidden = !DEMO;
    rendre();
  }

  // ---------- Accueil ----------
  var TERMINE = ['Publié', 'En pause'];
  var FILTRES = [
    { id: 'tous', nom: 'En cours', f: function (p) { return TERMINE.indexOf(p.statut) < 0; } },
    { id: 'etudes', nom: 'Études', f: function (p) { return TERMINE.indexOf(p.statut) < 0 && ['Étude originale', 'Case report'].indexOf(p.type) >= 0; } },
    { id: 'theses', nom: 'Thèses', f: function (p) { return TERMINE.indexOf(p.statut) < 0 && p.type === 'Thèse / mémoire'; } },
    { id: 'commandes', nom: 'Commandes', f: function (p) { return TERMINE.indexOf(p.statut) < 0 && ['Revue sur commande', 'Chapitre / ouvrage', 'Éditorial'].indexOf(p.type) >= 0; } },
    { id: 'thomas', nom: 'Avec Thomas', admin: true, f: function (p) { return oui(p.commun_thomas); } },
    { id: 'archives', nom: 'Publiés / en pause', f: function (p) { return TERMINE.indexOf(p.statut) >= 0; } }
  ];
  function prochaineEcheance(pid) {
    return de('echeances', pid).filter(function (e) { return e.statut === 'À faire' && e.date; })
      .sort(function (a, b) { return a.date.localeCompare(b.date); })[0];
  }
  function puceDelai(date) {
    var j = joursAvant(date);
    var cls = j === null ? '' : j < 0 ? 'urgent' : j <= 14 ? 'urgent' : j <= 45 ? 'bientot' : '';
    return '<span class="puce ' + cls + '">' + esc(dateCourte(date)) + '</span>';
  }
  function couleurStatut(s) {
    if (['Accepté', 'Publié'].indexOf(s) >= 0) return 'ok';
    if (['Refusé — à resoumettre'].indexOf(s) >= 0) return 'urgent';
    if (['Soumis', 'En révision'].indexOf(s) >= 0) return 'info';
    return '';
  }

  function rendre() {
    if (!S.etat) return;
    var e = S.etat;
    $('bonjour').textContent = e.me.nom + (admin() ? ' · coordinatrice' : '');
    $('btn-participants').hidden = !admin();
    $('btn-nouveau').hidden = !admin();
    $('btn-echeance-globale').hidden = !admin();

    var filtres = FILTRES.filter(function (f) { return !f.admin || admin(); });
    if (!filtres.some(function (f) { return f.id === S.filtre; })) S.filtre = 'tous';
    $('filtres').innerHTML = filtres.map(function (f) {
      var n = e.projets.filter(f.f).length;
      return '<button class="segment" role="tab" data-filtre="' + f.id + '" aria-selected="' + (f.id === S.filtre) + '">' +
        esc(f.nom) + '<span class="nb">' + n + '</span></button>';
    }).join('');

    var filtre = filtres.filter(function (f) { return f.id === S.filtre; })[0];
    var q = S.recherche.toLowerCase();
    var liste = e.projets.filter(filtre.f).filter(function (p) {
      if (!q) return true;
      var auteurs = de('auteurs', p.id).map(function (a) { return a.nom; }).join(' ');
      return (p.titre + ' ' + p.porteur + ' ' + p.etape + ' ' + p.type + ' ' + auteurs).toLowerCase().indexOf(q) >= 0;
    });
    // Groupes par type, dans un ordre fixe
    var ordre = e.listes.types;
    liste.sort(function (a, b) {
      var t = ordre.indexOf(a.type) - ordre.indexOf(b.type);
      if (t) return t;
      var ea = prochaineEcheance(a.id), eb = prochaineEcheance(b.id);
      if (ea && eb) return ea.date.localeCompare(eb.date);
      if (ea || eb) return ea ? -1 : 1;
      return String(b.maj).localeCompare(String(a.maj));
    });
    var h = '', groupe = null;
    liste.forEach(function (p) {
      if (p.type !== groupe) { groupe = p.type; h += '<div class="groupe">' + esc(groupe || 'Autre') + '</div>'; }
      h += ligneProjet(p);
    });
    $('liste').innerHTML = h || '<p class="vide">' + (q ? 'Aucun projet ne correspond.' : 'Aucun projet ici.') + '</p>';

    rendreEcheances();
    if (S.projetOuvert) rendrePanneau();
  }

  function ligneProjet(p) {
    var ech = prochaineEcheance(p.id);
    var sous = [p.etape, p.porteur].filter(Boolean).join(' · ');
    var droite = '<span class="puce point ' + couleurStatut(p.statut) + '">' + esc(p.statut) + '</span>';
    var flags = '';
    if (oui(p.commun_thomas) && admin()) flags += '<span class="puce thomas">Thomas</span>';
    if (oui(p.aveugle)) flags += '<span class="puce aveugle">Aveugle</span>';
    if (ech) flags += puceDelai(ech.date);
    return '<button class="ligne-projet" data-projet="' + esc(p.id) + '">' +
      '<h3>' + esc(p.titre) + '</h3>' +
      '<div class="droite">' + droite + (flags ? '<span class="personnes">' + flags + '</span>' : '') + '</div>' +
      '<p class="sous muted">' + esc(sous || '—') + '</p></button>';
  }

  function rendreEcheances() {
    var e = S.etat;
    var liste = (e.echeances || []).filter(function (x) { return x.statut === 'À faire' && x.date; })
      .sort(function (a, b) { return a.date.localeCompare(b.date); });
    var ol = $('echeances');
    ol.classList.toggle('tout', S.toutesEcheances);
    ol.innerHTML = liste.length ? liste.map(function (x) {
      var d = enDate(x.date), j = joursAvant(x.date);
      var p = x.projet_id ? projet(x.projet_id) : null;
      return '<li data-echeance="' + esc(x.id) + '" title="' + esc(delai(x.date)) + '">' +
        '<div class="date-bloc' + (j !== null && j <= 14 ? ' urgent' : '') + '"><div class="j">' + d.getDate() + '</div>' +
        '<div class="m">' + esc(d.toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '')) +
        (d.getFullYear() !== new Date().getFullYear() ? ' ' + String(d.getFullYear()).slice(2) : '') + '</div></div>' +
        '<div style="min-width:0"><div class="quoi">' + esc(x.evenement) + '</div>' +
        '<div class="ou">' + esc([x.nature, p ? p.titre : 'Congrès / général'].join(' · ')) + '</div></div></li>';
    }).join('') : '<li class="muted petit" style="display:block;cursor:default">Aucune échéance à venir.</li>';
    var plus = $('plus-echeances');
    if (!plus) {
      plus = document.createElement('button'); plus.id = 'plus-echeances'; plus.className = 'lien';
      plus.style.marginTop = '10px';
      plus.addEventListener('click', function () { S.toutesEcheances = !S.toutesEcheances; rendreEcheances(); });
      ol.after(plus);
    }
    plus.hidden = liste.length <= 4 || window.matchMedia('(min-width: 980px)').matches;
    plus.textContent = S.toutesEcheances ? 'Réduire' : 'Voir les ' + liste.length;
  }

  $('filtres').addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-filtre]'); if (!b) return;
    S.filtre = b.getAttribute('data-filtre'); rendre();
  });
  $('recherche').addEventListener('input', function () { S.recherche = this.value.trim(); rendre(); });
  $('liste').addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-projet]'); if (b) ouvrirPanneau(b.getAttribute('data-projet'));
  });
  $('echeances').addEventListener('click', function (ev) {
    var li = ev.target.closest('[data-echeance]'); if (!li) return;
    var x = S.etat.echeances.filter(function (r) { return r.id === li.getAttribute('data-echeance'); })[0];
    if (!x) return;
    if (x.projet_id) { ouvrirPanneau(x.projet_id, 'echeances'); }
    else if (admin()) fenetreLigne('echeances', x);
  });
  $('btn-nouveau').addEventListener('click', function () { fenetreProjet(null); });
  $('btn-echeance-globale').addEventListener('click', function () { fenetreLigne('echeances', { projet_id: '' }); });
  $('btn-participants').addEventListener('click', fenetreParticipants);

  // ---------- Panneau projet ----------
  var ONGLETS = [
    { id: 'apercu', nom: 'Aperçu' },
    { id: 'auteurs', nom: 'Auteurs', table: 'auteurs' },
    { id: 'publication', nom: 'Publication', table: 'soumissions' },
    { id: 'echeances', nom: 'Échéances', table: 'echeances' },
    { id: 'journal', nom: 'Journal', table: 'journal' },
    { id: 'idees', nom: 'Idées', table: 'idees' }
  ];
  function ouvrirPanneau(id, onglet) {
    S.projetOuvert = id; S.onglet = onglet || 'apercu';
    $('panneau').hidden = false;
    document.body.style.overflow = 'hidden';
    rendrePanneau();
    $('panneau').querySelector('.panneau-corps').scrollTop = 0;
  }
  function fermerPanneau() {
    S.projetOuvert = null; $('panneau').hidden = true; document.body.style.overflow = '';
  }
  $('panneau').addEventListener('click', function (e) { if (e.target.closest('[data-fermer]')) fermerPanneau(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('fenetre').open && S.projetOuvert) fermerPanneau(); });
  $('btn-modifier').addEventListener('click', function () { fenetreProjet(projet(S.projetOuvert)); });
  $('p-onglets').addEventListener('click', function (e) {
    var b = e.target.closest('[data-onglet]'); if (!b) return;
    S.onglet = b.getAttribute('data-onglet'); rendrePanneau();
  });

  function rendrePanneau() {
    var p = projet(S.projetOuvert);
    if (!p) { fermerPanneau(); return; }
    $('p-sur').textContent = [p.type, p.statut].filter(Boolean).join(' · ');
    $('p-titre').textContent = p.titre;
    $('btn-modifier').hidden = !admin();
    $('p-onglets').innerHTML = ONGLETS.map(function (o) {
      var n = o.table ? de(o.table, p.id).length : 0;
      return '<button class="onglet" role="tab" data-onglet="' + o.id + '" aria-selected="' + (o.id === S.onglet) + '">' +
        esc(o.nom) + (n ? '<span class="nb">' + n + '</span>' : '') + '</button>';
    }).join('');
    var f = { apercu: ongletApercu, auteurs: ongletAuteurs, publication: ongletPublication,
      echeances: ongletEcheances, journal: ongletJournal, idees: ongletIdees }[S.onglet] || ongletApercu;
    $('p-contenu').innerHTML = f(p);
  }

  function titreBloc(titre, bouton) {
    return '<h4><span>' + esc(titre) + '</span>' + (bouton || '') + '</h4>';
  }
  function btnAjout(table, libelle) {
    return admin() ? '<button class="lien" data-ajout="' + table + '">' + esc(libelle || 'Ajouter') + '</button>' : '';
  }

  function ongletApercu(p) {
    var h = '';
    if (oui(p.aveugle)) h += '<div class="alerte">Lecture en aveugle en cours : aucun résultat ni réponse de lecture ne doit être déposé ici tant que la lecture n’est pas terminée.</div>';
    var ech = prochaineEcheance(p.id);
    var sou = de('soumissions', p.id).sort(function (a, b) { return String(b.date_soumission).localeCompare(String(a.date_soumission)); })[0];
    h += '<section class="bloc"><dl class="fiche">' +
      '<dt>Étape</dt><dd>' + esc(p.etape || '—') + '</dd>' +
      '<dt>Porteur</dt><dd>' + esc(p.porteur || '—') + '</dd>' +
      (ech ? '<dt>Prochaine échéance</dt><dd>' + esc(ech.evenement) + ' · ' + esc(dateCourte(ech.date, true)) + ' <span class="muted">(' + esc(delai(ech.date)) + ')</span></dd>' : '') +
      (sou ? '<dt>Dernière soumission</dt><dd>' + esc(sou.revue) + ' · ' + esc(sou.decision) + '</dd>' : '') +
      (admin() && oui(p.commun_thomas) ? '<dt>Avec Thomas</dt><dd>Oui : Zita peut partager les idées marquées « À partager ».</dd>' : '') +
      (p.description ? '<dt>Résumé</dt><dd>' + esc(p.description) + '</dd>' : '') +
      (p.liens ? '<dt>Liens</dt><dd>' + liensHtml(p.liens) + '</dd>' : '') +
      '</dl></section>';

    var docs = de('documents', p.id);
    var cats = S.etat.listes.categoriesDoc;
    docs.sort(function (a, b) { return cats.indexOf(a.categorie) - cats.indexOf(b.categorie) || String(b.date).localeCompare(String(a.date)); });
    h += '<section class="bloc">' + titreBloc('Documents', btnAjout('documents')) +
      (docs.length ? '<div class="docs">' + docs.map(function (d) {
        var u = lienSur(d.lien);
        return '<div class="doc">' +
          '<span class="cat">' + esc(d.categorie) + '</span>' +
          (u ? '<a class="nom" href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + esc(d.titre || 'Ouvrir') + '</a>' : '<span class="nom">' + esc(d.titre || d.lien) + '</span>') +
          '<span class="sec">' + esc([d.version, dateCourte(d.date)].filter(Boolean).join(' · ') || ' ') + '</span>' +
          (admin() ? '<button class="lien doc-edit" data-modif="documents" data-id="' + esc(d.id) + '">Modifier</button>' : '') +
          '</div>';
      }).join('') + '</div>' : '<p class="muted petit">Protocole, article, résultats, reviews… ajoutez les liens Drive ici.</p>') +
      '</section>';
    return h;
  }

  function ongletAuteurs(p) {
    var auteurs = de('auteurs', p.id).sort(parNum('ordre'));
    var acces = (S.etat.acces || []).filter(function (a) { return a.projet_id === p.id; });
    var droitDe = {}; acces.forEach(function (a) { droitDe[a.participant_id] = a.droit; });
    var h = '<section class="bloc">' + titreBloc('Auteurs (ordre de l’article)', btnAjout('auteurs')) +
      (auteurs.length ? '<div class="defile"><table class="tableau empile"><thead><tr><th>#</th><th>Nom</th><th>Affiliation</th><th>Rôle</th><th>Accès</th></tr></thead><tbody>' +
      auteurs.map(function (a) {
        var d = a.participant_id ? droitDe[a.participant_id] || (a.participant_id === S.etat.me.id && admin() ? 'coordinatrice' : '') : '';
        var acc = d ? '<span class="puce ok">' + esc(d) + '</span>' : '<span class="sec">sans accès</span>';
        if (admin() && a.participant_id !== S.etat.me.id) acc += ' <button class="lien" data-donner-acces="' + esc(a.id) + '">' + (d ? 'Changer' : 'Donner accès') + '</button>';
        return '<tr' + (admin() ? ' class="cliquable" data-modif="auteurs" data-id="' + esc(a.id) + '"' : '') + '>' +
          '<td class="num">' + esc(a.ordre) + '</td><td><strong>' + esc(a.nom) + '</strong></td>' +
          '<td class="sec">' + esc(a.affiliation) + '</td><td>' + esc(a.role) + '</td><td>' + acc + '</td></tr>';
      }).join('') + '</tbody></table></div>' : '<p class="muted petit">Aucun auteur saisi.</p>') + '</section>';

    // Accès sans auteur (ex. un relecteur)
    var auteursIds = auteurs.map(function (a) { return a.participant_id; });
    var noms = {}; (S.etat.participants || []).forEach(function (u) { noms[u.id] = u.nom; });
    var autres = acces.filter(function (a) { return auteursIds.indexOf(a.participant_id) < 0; });
    if (admin() || autres.length) {
      h += '<section class="bloc">' + titreBloc('Autres accès', admin() ? '<button class="lien" data-acces-projet>Gérer</button>' : '') +
        (autres.length ? '<div class="personnes">' + autres.map(function (a) {
          return '<span class="puce">' + esc(noms[a.participant_id] || '?') + ' · ' + esc(a.droit) + '</span>';
        }).join('') + '</div>' : '<p class="muted petit">Seuls les auteurs ci-dessus ont accès.</p>') + '</section>';
    }
    return h;
  }

  function ongletPublication(p) {
    var cibles = de('cibles', p.id).sort(parNum('rang'));
    var sou = de('soumissions', p.id).sort(function (a, b) { return String(b.date_soumission).localeCompare(String(a.date_soumission)); });
    var h = '<section class="bloc">' + titreBloc('Revues cibles', btnAjout('cibles')) +
      (cibles.length ? '<div class="defile"><table class="tableau empile"><thead><tr><th>#</th><th>Revue</th><th>IF</th><th>Statut</th><th>Notes</th></tr></thead><tbody>' +
      cibles.map(function (c) {
        return '<tr' + (admin() ? ' class="cliquable" data-modif="cibles" data-id="' + esc(c.id) + '"' : '') + '>' +
          '<td class="num">' + esc(c.rang) + '</td><td><strong>' + esc(c.revue) + '</strong></td>' +
          '<td class="num">' + esc(c.impact || '—') + '</td>' +
          '<td><span class="puce ' + (c.statut === 'Tentée' ? '' : c.statut === 'Écartée' ? '' : 'info') + '">' + esc(c.statut) + '</span></td>' +
          '<td class="sec">' + esc(c.notes) + '</td></tr>';
      }).join('') + '</tbody></table></div><p class="muted petit" style="margin-top:8px">IF approximatif (JCR), à vérifier avant soumission. Revues à comité de lecture.</p>' :
      '<p class="muted petit">Aucune revue cible.</p>') + '</section>';

    h += '<section class="bloc">' + titreBloc('Historique des soumissions', btnAjout('soumissions')) +
      (sou.length ? '<ol class="chrono">' + sou.map(function (s) {
        var cls = /Refus/.test(s.decision) ? 'urgent' : /Accepté|Publié/.test(s.decision) ? 'ok' : /Révision/.test(s.decision) ? 'bientot' : 'info';
        return '<li' + (admin() ? ' class="cliquable" style="cursor:pointer" data-modif="soumissions" data-id="' + esc(s.id) + '"' : '') + '>' +
          '<div class="quand">' + esc(dateCourte(s.date_soumission, true) || '—') + '</div>' +
          '<div><div><strong>' + esc(s.revue) + '</strong>' + (s.impact ? ' <span class="muted petit">IF ' + esc(s.impact) + '</span>' : '') + '</div>' +
          '<div class="personnes" style="margin-top:4px"><span class="puce ' + cls + '">' + esc(s.decision) + '</span>' +
          (s.date_decision ? '<span class="puce">' + esc(dateCourte(s.date_decision, true)) + '</span>' : '') +
          (s.reference ? '<span class="puce">' + esc(s.reference) + '</span>' : '') + '</div>' +
          (s.notes ? '<p class="txt">' + esc(s.notes) + '</p>' : '') + '</div></li>';
      }).join('') + '</ol>' : '<p class="muted petit">Pas encore soumis.</p>') + '</section>';
    return h;
  }

  function ongletEcheances(p) {
    var l = de('echeances', p.id).sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
    return '<section class="bloc">' + titreBloc('Échéances', btnAjout('echeances')) +
      (l.length ? '<div class="defile"><table class="tableau empile"><thead><tr><th>Date</th><th>Quoi</th><th>Nature</th><th>Statut</th></tr></thead><tbody>' +
      l.map(function (x) {
        var fait = x.statut !== 'À faire';
        return '<tr' + (admin() ? ' class="cliquable" data-modif="echeances" data-id="' + esc(x.id) + '"' : '') + (fait ? ' style="opacity:.55"' : '') + '>' +
          '<td class="num">' + esc(dateCourte(x.date, true) || '—') + (fait ? '' : '<div class="sec">' + esc(delai(x.date)) + '</div>') + '</td>' +
          '<td><strong>' + esc(x.evenement) + '</strong>' + (x.notes ? '<div class="sec">' + esc(x.notes) + '</div>' : '') + '</td>' +
          '<td>' + esc(x.nature) + '</td><td>' + esc(x.statut) + '</td></tr>';
      }).join('') + '</tbody></table></div>' : '<p class="muted petit">Aucune échéance : congrès, soumission, comité…</p>') + '</section>';
  }

  function peutContribuer(p) { return p.droit === 'admin' || p.droit === 'contributeur'; }

  function ongletJournal(p) {
    var journal = de('journal', p.id).sort(function (a, b) { return b.date.localeCompare(a.date); });
    var h = '<section class="bloc">';
    if (peutContribuer(p)) {
      var types = admin() ? S.etat.listes.typesJournal : ['Remarque', 'Proposition'];
      h += '<form class="ajout" data-form="journal"><textarea name="texte" required maxlength="3000" placeholder="Ce qui a changé, une remarque, une proposition…"></textarea>' +
        '<div class="rangee"><select name="type">' + options(types) + '</select><button class="btn btn-plein">Noter</button></div></form>';
    }
    h += journal.length ? '<ol class="chrono">' + journal.map(function (j) {
      return '<li><div class="quand">' + esc(dateCourte(j.date)) + '</div><div>' +
        '<div class="type">' + esc(j.type) + ' <span class="qui">· ' + esc(j.auteur) + '</span>' +
        (admin() ? ' <button class="lien" data-suppr="journal" data-id="' + esc(j.id) + '">Effacer</button>' : '') + '</div>' +
        '<p class="txt">' + liensHtml(j.texte) + '</p></div></li>';
    }).join('') + '</ol>' : '<p class="muted petit">Le journal est vide.</p>';
    return h + '</section>';
  }

  function ongletIdees(p) {
    var idees = de('idees', p.id).sort(function (a, b) { return b.date.localeCompare(a.date); });
    var commun = oui(p.commun_thomas);
    var statuts = S.etat.listes.statutsIdee.filter(function (s) { return commun || (s !== 'À partager' && s !== 'Partagée'); });
    var h = '<section class="bloc">';
    if (admin()) h += '<p class="muted petit" style="margin-bottom:10px">' + (commun ?
      'Projet commun avec Thomas : une idée marquée « À partager » est transmise à Benoît par Zita, comme une idée et non une décision.' :
      'Projet indépendant : les idées restent ici, rien n’est envoyé à Benoît.') + '</p>';
    if (peutContribuer(p)) {
      h += '<form class="ajout" data-form="idee"><textarea name="texte" required maxlength="2000" placeholder="Une idée pour ce projet…"></textarea>' +
        '<div class="rangee">' + (admin() && commun ? '<label class="case" style="margin:0;flex:1"><input type="checkbox" name="partager"> À partager avec Thomas</label>' : '<span class="espace"></span>') +
        '<button class="btn btn-plein">Ajouter</button></div></form>';
    }
    h += idees.length ? idees.map(function (i) {
      var statut = admin() ? '<select data-idee="' + esc(i.id) + '">' + options(statuts.indexOf(i.statut) < 0 ? statuts.concat([i.statut]) : statuts, i.statut) + '</select>'
        : '<span class="puce">' + esc(i.statut) + '</span>';
      return '<div class="idee"><p class="txt">' + liensHtml(i.texte) + '</p><div class="meta">' + statut +
        '<span>' + esc(i.auteur) + ' · ' + esc(dateCourte(i.date)) + '</span>' +
        (i.partagee_le ? '<span>partagée le ' + esc(dateCourte(i.partagee_le)) + '</span>' : '') +
        (admin() ? '<button class="lien" data-suppr="idees" data-id="' + esc(i.id) + '">Effacer</button>' : '') + '</div></div>';
    }).join('') : '<p class="muted petit">Aucune idée pour l’instant.</p>';
    return h + '</section>';
  }

  $('p-contenu').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var f = ev.target, quoi = f.getAttribute('data-form');
    var d = { projet_id: S.projetOuvert, texte: f.texte.value };
    var action = quoi === 'idee' ? 'ajouterIdee' : 'ajouterJournal';
    if (quoi === 'journal') d.type = f.type.value;
    if (quoi === 'idee' && f.partager && f.partager.checked) d.statut = 'À partager';
    appeler(action, d).then(function () { rendre(); toast(quoi === 'idee' ? 'Idée ajoutée' : 'Noté au journal'); })
      .catch(function (e) { toast(e.message); });
  });
  $('p-contenu').addEventListener('change', function (ev) {
    var s = ev.target.closest('[data-idee]'); if (!s) return;
    appeler('statutIdee', { id: s.getAttribute('data-idee'), statut: s.value })
      .then(function () { rendre(); toast('Idée : ' + s.value); })
      .catch(function (e) { toast(e.message); rendre(); });
  });
  $('p-contenu').addEventListener('click', function (ev) {
    var b;
    if ((b = ev.target.closest('[data-donner-acces]'))) { ev.stopPropagation(); fenetreDonnerAcces(b.getAttribute('data-donner-acces')); return; }
    if ((b = ev.target.closest('[data-suppr]'))) {
      if (!confirm('Effacer cette ligne ?')) return;
      appeler('supprimer', { table: b.getAttribute('data-suppr'), id: b.getAttribute('data-id') }).then(rendre).catch(function (e) { toast(e.message); });
      return;
    }
    if ((b = ev.target.closest('[data-ajout]'))) { fenetreLigne(b.getAttribute('data-ajout'), { projet_id: S.projetOuvert }); return; }
    if (ev.target.closest('a')) return;
    if ((b = ev.target.closest('[data-modif]'))) {
      var t = b.getAttribute('data-modif'), id = b.getAttribute('data-id');
      var r = S.etat[t].filter(function (x) { return x.id === id; })[0];
      if (r) fenetreLigne(t, r);
      return;
    }
    if (ev.target.closest('[data-acces-projet]')) fenetreAccesProjet(S.projetOuvert);
  });

  // ---------- Fenêtre générique ----------
  function fenetre(titre, html, surOk, opts) {
    opts = opts || {};
    $('fenetre-titre').textContent = titre;
    $('fenetre-contenu').innerHTML = html;
    $('fenetre-erreur').textContent = '';
    $('fenetre-ok').textContent = opts.libelleOk || 'Enregistrer';
    $('fenetre-ok').hidden = !surOk;
    $('fenetre-suppr').hidden = !opts.surSuppr;
    var dlg = $('fenetre');
    dlg._surOk = surOk; dlg._surSuppr = opts.surSuppr;
    if (!dlg.open) dlg.showModal();
    var premier = dlg.querySelector('#fenetre-contenu input:not([type=checkbox]), #fenetre-contenu textarea');
    if (premier && window.matchMedia('(hover: hover)').matches) setTimeout(function () { premier.focus(); }, 30);
  }
  $('fenetre-form').addEventListener('submit', function (ev) {
    var dlg = $('fenetre');
    var bouton = ev.submitter ? ev.submitter.value : 'ok';
    var fn = bouton === 'ok' ? dlg._surOk : bouton === 'supprimer' ? dlg._surSuppr : null;
    if (!fn) return; // fermeture normale
    ev.preventDefault();
    var form = $('fenetre-form');
    if (bouton === 'ok' && !form.reportValidity()) return;
    if (bouton === 'supprimer' && !confirm('Supprimer définitivement ?')) return;
    Promise.resolve(fn(form)).then(function (garder) { if (!garder) dlg.close(); })
      .catch(function (e) { $('fenetre-erreur').textContent = e.message; });
  });
  function valeurs(form) {
    var d = {};
    Array.prototype.forEach.call(form.querySelectorAll('#fenetre-contenu [name]'), function (el) {
      d[el.name] = el.type === 'checkbox' ? (el.checked ? 'oui' : 'non') : el.value;
    });
    return d;
  }
  function champ(c, v) {
    var val = v === undefined || v === null ? '' : v;
    var attr = ' name="' + c.n + '"' + (c.requis ? ' required' : '') + (c.ph ? ' placeholder="' + esc(c.ph) + '"' : '');
    var input;
    if (c.liste) input = '<select' + attr + '>' + options(c.liste, val || c.defaut, c.vide) + '</select>';
    else if (c.t === 'textarea') input = '<textarea' + attr + '>' + esc(val) + '</textarea>';
    else input = '<input type="' + (c.t || 'text') + '"' + attr + (c.t === 'number' ? ' step="any"' : '') + ' value="' + esc(val) + '">';
    return '<label class="champ">' + esc(c.l) + input + '</label>';
  }
  function grille(champs, r) {
    var h = '', paire = [];
    champs.forEach(function (c) {
      if (c.demi) { paire.push(champ(c, r[c.n])); if (paire.length === 2) { h += '<div class="deux-col">' + paire.join('') + '</div>'; paire = []; } }
      else { if (paire.length) { h += '<div class="deux-col">' + paire.join('') + '</div>'; paire = []; } h += champ(c, r[c.n]); }
    });
    if (paire.length) h += '<div class="deux-col">' + paire.join('') + '</div>';
    return h;
  }

  var FORMES = {
    auteurs: { titre: 'Auteur', champs: function (L) { return [
      { n: 'nom', l: 'Nom', requis: true },
      { n: 'ordre', l: 'Ordre', t: 'number', demi: true }, { n: 'role', l: 'Rôle', liste: L.rolesAuteur, defaut: 'Co-auteur', demi: true },
      { n: 'affiliation', l: 'Affiliation', t: 'textarea' },
      { n: 'email', l: 'E-mail (facultatif)', t: 'email' }]; } },
    documents: { titre: 'Document', champs: function (L) { return [
      { n: 'categorie', l: 'Catégorie', liste: L.categoriesDoc, demi: true }, { n: 'version', l: 'Version', ph: 'v2, R1…', demi: true },
      { n: 'titre', l: 'Titre' },
      { n: 'lien', l: 'Lien (Drive, OneDrive…)', t: 'url', requis: true, ph: 'https://' },
      { n: 'date', l: 'Date', t: 'date' }]; },
      note: 'Un lien vers le fichier, jamais le fichier lui-même. Pas de données de patient.' },
    soumissions: { titre: 'Soumission', champs: function (L) { return [
      { n: 'revue', l: 'Revue', requis: true },
      { n: 'impact', l: 'Impact factor', demi: true, ph: '≈ 4,7' }, { n: 'reference', l: 'Référence du manuscrit', demi: true },
      { n: 'date_soumission', l: 'Soumis le', t: 'date', demi: true }, { n: 'decision', l: 'Décision', liste: L.decisions, demi: true },
      { n: 'date_decision', l: 'Décision le', t: 'date' },
      { n: 'notes', l: 'Notes (reviewers, motifs…)', t: 'textarea' }]; } },
    cibles: { titre: 'Revue cible', champs: function (L) { return [
      { n: 'revue', l: 'Revue', requis: true },
      { n: 'rang', l: 'Rang', t: 'number', demi: true }, { n: 'impact', l: 'Impact factor', demi: true, ph: '≈ 4,7' },
      { n: 'statut', l: 'Statut', liste: L.statutsCible },
      { n: 'notes', l: 'Notes', t: 'textarea' }]; } },
    echeances: { titre: 'Échéance', champs: function (L, r) {
      var c = [];
      if (!r.projet_id || !r.id) c.push({ n: 'projet_id', l: 'Projet', liste: S.etat.projets.map(function (p) { return { v: p.id, n: p.titre }; }), vide: 'Congrès / général (aucun projet)' });
      return c.concat([
        { n: 'evenement', l: 'Quoi', requis: true, ph: 'ECR 2027 : dépôt EPOS' },
        { n: 'date', l: 'Date', t: 'date', demi: true }, { n: 'nature', l: 'Nature', liste: L.natures, demi: true },
        { n: 'statut', l: 'Statut', liste: L.statutsEcheance },
        { n: 'notes', l: 'Notes', t: 'textarea', ph: 'Lien de l’appel, date à vérifier…' }]); } }
  };

  function fenetreLigne(table, r) {
    var F = FORMES[table], L = S.etat.listes;
    r = r || {};
    var h = grille(F.champs(L, r), r) + (F.note ? '<p class="muted petit">' + esc(F.note) + '</p>' : '');
    var ok = function (form) {
      var d = valeurs(form);
      d.id = r.id || '';
      if (d.projet_id === undefined) d.projet_id = r.projet_id || '';
      return appeler('enregistrer', { table: table, ligne: d }).then(function () { rendre(); toast('Enregistré'); });
    };
    var suppr = r.id ? function () {
      return appeler('supprimer', { table: table, id: r.id }).then(function () { rendre(); toast('Supprimé'); });
    } : null;
    fenetre((r.id ? 'Modifier : ' : 'Ajouter : ') + F.titre.toLowerCase(), h, ok, { surSuppr: suppr });
  }

  // ---------- Projet : créer / modifier ----------
  function fenetreProjet(p) {
    var nouveau = !p;
    p = p || { type: 'Étude originale', statut: 'Idée', commun_thomas: 'non', aveugle: 'non' };
    var L = S.etat.listes;
    var h = grille([
      { n: 'titre', l: 'Titre', requis: true },
      { n: 'type', l: 'Type', liste: L.types, demi: true }, { n: 'statut', l: 'Statut', liste: L.statuts, demi: true },
      { n: 'etape', l: 'Étape en cours', ph: 'Ce qui se passe maintenant' },
      { n: 'porteur', l: 'Porteur', ph: 'Interne, thésard, co-auteur principal' },
      { n: 'description', l: 'Résumé', t: 'textarea' },
      { n: 'liens', l: 'Liens utiles', t: 'textarea', ph: 'Un lien par ligne (dossier Drive…)' }], p) +
      '<label class="case"><input type="checkbox" name="commun_thomas"' + (oui(p.commun_thomas) ? ' checked' : '') + '> Projet commun avec Thomas (Zita peut en parler à Benoît)</label>' +
      '<label class="case"><input type="checkbox" name="aveugle"' + (oui(p.aveugle) ? ' checked' : '') + '> Lecture en aveugle en cours</label>' +
      '<p class="muted petit">Aucune donnée de patient : ni nom, ni IPP, ni date de naissance, ni numéro d’examen.</p>';
    fenetre(nouveau ? 'Nouveau projet' : 'Modifier le projet', h, function (form) {
      var d = valeurs(form); d.id = p.id || '';
      return appeler('enregistrerProjet', d).then(function (rep) {
        if (nouveau && rep.id) ouvrirPanneau(rep.id); else rendre();
        toast('Projet enregistré');
      });
    });
  }

  // ---------- Accès ----------
  function montrerCode(nom, code) {
    fenetre('Code de ' + nom,
      '<p>Transmettez ce code à ' + esc(nom) + ' en privé (SMS, de vive voix). Il ne sera plus affiché ensuite.</p>' +
      '<div class="code-affiche">' + esc(code) + '</div>' +
      '<p class="muted petit">Adresse de la page : ' + esc(location.origin + location.pathname) + '</p>', null);
  }

  function fenetreDonnerAcces(auteurId) {
    var a = S.etat.auteurs.filter(function (x) { return x.id === auteurId; })[0];
    if (!a) return;
    var p = projet(a.projet_id);
    var acc = (S.etat.acces || []).filter(function (x) { return x.projet_id === p.id && x.participant_id === a.participant_id; })[0];
    var parts = (S.etat.participants || []).filter(function (u) { return u.role !== 'admin'; });
    var h = '';
    if (!a.participant_id) {
      h += '<label class="champ">Compte<select name="participant_id">' +
        options(parts.map(function (u) { return { v: u.id, n: u.nom + (u.actif ? '' : ' (désactivé)') }; }), '', 'Créer un compte pour ' + a.nom) + '</select></label>';
    }
    h += '<label class="champ">Droit sur « ' + esc(p.titre) + ' »<select name="droit">' +
      options([{ v: 'lecture', n: 'Lecture : voit l’avancement, les documents, la publication' },
        { v: 'contributeur', n: 'Contributeur : peut aussi noter des remarques et des idées' },
        { v: '', n: 'Aucun accès' }], acc ? acc.droit : 'lecture') + '</select></label>' +
      '<p class="muted petit">Un co-auteur peut rester sans accès : il figure quand même dans la liste des auteurs.</p>';
    fenetre('Accès pour ' + a.nom, h, function (form) {
      var d = valeurs(form);
      var pid = a.participant_id || d.participant_id;
      var etape = pid ? appeler('enregistrerParticipant', { id: pid, nom: nomDe(pid), email: emailDe(pid) || a.email, auteur_id: a.id, actif: 'oui' })
        : appeler('enregistrerParticipant', { nom: a.nom, email: a.email, auteur_id: a.id });
      return etape.then(function (rep) {
        var uid = pid || rep.id;
        return appeler('definirAcces', { participant_id: uid, projet_id: p.id, droit: d.droit }).then(function () {
          rendre();
          if (rep.code) { montrerCode(a.nom, rep.code); return true; }
          toast(d.droit ? 'Accès : ' + d.droit : 'Accès retiré');
        });
      });
    });
  }
  function nomDe(id) { var u = (S.etat.participants || []).filter(function (x) { return x.id === id; })[0]; return u ? u.nom : ''; }
  function emailDe(id) { var u = (S.etat.participants || []).filter(function (x) { return x.id === id; })[0]; return u ? u.email : ''; }

  function fenetreAccesProjet(pid) {
    var p = projet(pid);
    var parts = (S.etat.participants || []).filter(function (u) { return u.role !== 'admin'; });
    var droitDe = {}; (S.etat.acces || []).filter(function (a) { return a.projet_id === pid; }).forEach(function (a) { droitDe[a.participant_id] = a.droit; });
    var h = parts.length ? parts.map(function (u) {
      return '<div class="ligne-participant"><span class="nom">' + esc(u.nom) + '</span>' +
        '<select name="acc_' + esc(u.id) + '" style="width:auto">' + options([{ v: '', n: 'Aucun' }, { v: 'lecture', n: 'Lecture' }, { v: 'contributeur', n: 'Contributeur' }], droitDe[u.id] || '') + '</select></div>';
    }).join('') : '<p class="muted">Aucun participant. Créez-en un depuis la liste des auteurs ou le bouton Participants.</p>';
    fenetre('Accès à « ' + p.titre + ' »', h, parts.length ? function (form) {
      var d = valeurs(form), suite = Promise.resolve();
      parts.forEach(function (u) {
        var v = d['acc_' + u.id] || '';
        if (v !== (droitDe[u.id] || '')) suite = suite.then(function () { return appeler('definirAcces', { participant_id: u.id, projet_id: pid, droit: v }); });
      });
      return suite.then(function () { rendre(); toast('Accès mis à jour'); });
    } : null);
  }

  function fenetreParticipants() {
    var parts = S.etat.participants || [];
    var nb = {}; (S.etat.acces || []).forEach(function (a) { nb[a.participant_id] = (nb[a.participant_id] || 0) + 1; });
    var h = parts.map(function (u) {
      return '<div class="ligne-participant"><div><div class="nom">' + esc(u.nom) + (u.actif ? '' : ' <span class="puce">désactivé</span>') + '</div>' +
        '<div class="muted petit">' + (u.role === 'admin' ? 'Coordinatrice · tous les projets' : (nb[u.id] || 0) + ' projet(s)') + '</div></div>' +
        (u.role === 'admin' ? '' : '<button type="button" class="btn" data-participant="' + esc(u.id) + '">Modifier</button>') + '</div>';
    }).join('') + '<p style="margin-top:14px"><button type="button" class="btn" data-participant="">Nouveau participant</button></p>';
    fenetre('Participants', h, null);
  }
  $('fenetre-contenu').addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-participant]'); if (!b) return;
    fenetreParticipant(b.getAttribute('data-participant'));
  });
  function fenetreParticipant(id) {
    var u = id ? (S.etat.participants || []).filter(function (x) { return x.id === id; })[0] : { actif: true };
    var droitDe = {}; (S.etat.acces || []).filter(function (a) { return a.participant_id === id; }).forEach(function (a) { droitDe[a.projet_id] = a.droit; });
    var h = '<label class="champ">Nom<input name="nom" required value="' + esc(u.nom) + '"></label>' +
      '<label class="champ">E-mail (facultatif)<input name="email" type="email" value="' + esc(u.email) + '"></label>' +
      (id ? '<label class="case"><input type="checkbox" name="actif"' + (u.actif ? ' checked' : '') + '> Compte actif</label>' +
        '<label class="case"><input type="checkbox" name="nouveauCode"> Générer un nouveau code (l’ancien ne marchera plus)</label>' : '') +
      '<h4 class="etiquette" style="margin:16px 0 4px">Projets ouverts</h4>' +
      S.etat.projets.map(function (p) {
        return '<div class="ligne-participant"><span class="petit">' + esc(p.titre) + '</span>' +
          '<select name="acc_' + esc(p.id) + '" style="width:auto">' + options([{ v: '', n: 'Aucun' }, { v: 'lecture', n: 'Lecture' }, { v: 'contributeur', n: 'Contributeur' }], droitDe[p.id] || '') + '</select></div>';
      }).join('');
    fenetre(id ? u.nom : 'Nouveau participant', h, function (form) {
      var d = valeurs(form);
      var envoi = { id: id || '', nom: d.nom, email: d.email, actif: id ? d.actif : 'oui', nouveauCode: d.nouveauCode === 'oui' };
      return appeler('enregistrerParticipant', envoi).then(function (rep) {
        var uid = id || rep.id, suite = Promise.resolve();
        S.etat.projets.forEach(function (p) {
          var v = d['acc_' + p.id] || '';
          if (v !== (droitDe[p.id] || '')) suite = suite.then(function () { return appeler('definirAcces', { participant_id: uid, projet_id: p.id, droit: v }); });
        });
        return suite.then(function () {
          rendre();
          if (rep.code) { montrerCode(d.nom, rep.code); return true; }
          toast('Participant enregistré');
        });
      });
    });
  }

  // ---------- Démarrage ----------
  var memo = lsGet(CLE_CODE);
  if (memo) {
    S.code = memo;
    appeler('etat').then(montrerAccueil).catch(function () { lsSet(CLE_CODE, null); S.code = null; montrerConnexion(); });
  } else montrerConnexion();
})();
