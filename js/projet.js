/* PRO-actif — page projet et ses onglets. */
(function () {
  'use strict';
  var S = PA.S, $ = PA.$, esc = PA.esc, oui = PA.oui, de = PA.de, info = PA.G.info;

  var ONGLETS = [
    { id: 'apercu', nom: 'Aperçu' },
    { id: 'taches', nom: 'Tâches', table: 'taches' },
    { id: 'biblio', nom: 'Bibliographie', table: 'biblio' },
    { id: 'resultats', nom: 'Résultats', table: 'resultats' },
    { id: 'article', nom: 'Article' },
    { id: 'publication', nom: 'Publication', table: 'soumissions' },
    { id: 'echeances', nom: 'Échéances', table: 'echeances' },
    { id: 'echanges', nom: 'Échanges' },
    { id: 'journal', nom: 'Journal & idées', table: 'journal' }
  ];

  PA.ouvrirPanneau = function (id, onglet) {
    S.projetOuvert = id; S.onglet = onglet || 'apercu'; S.version = null;
    $('panneau').hidden = false;
    document.body.style.overflow = 'hidden';
    PA.rendrePanneau();
    $('panneau').querySelector('.panneau-corps').scrollTop = 0;
  };
  PA.fermerPanneau = function () {
    S.projetOuvert = null; $('panneau').hidden = true; document.body.style.overflow = ''; $('barre-selection').hidden = true;
  };
  $('panneau').addEventListener('click', function (e) { if (e.target.closest('[data-fermer]')) PA.fermerPanneau(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('fenetre').open && S.projetOuvert) PA.fermerPanneau(); });
  $('btn-modifier').addEventListener('click', function () { PA.fenetreProjet(PA.projet(S.projetOuvert)); });
  $('p-onglets').addEventListener('click', function (e) {
    var b = e.target.closest('[data-onglet]'); if (!b) return;
    S.onglet = b.getAttribute('data-onglet'); PA.rendrePanneau();
    $('panneau').querySelector('.panneau-corps').scrollTop = 0;
  });

  function compte(o, p) {
    if (o.id === 'article') { var v = derniereVersion(p.id); return v ? 'v' + v : ''; }
    if (o.id === 'echanges') return de('demandes', p.id).filter(function (q) { return q.statut !== 'Traitée'; }).length || '';
    if (o.id === 'taches') return de('taches', p.id).filter(function (t) { return t.statut === 'À faire'; }).length || '';
    return o.table ? de(o.table, p.id).length || '' : '';
  }

  PA.rendrePanneau = function () {
    var p = PA.projet(S.projetOuvert);
    if (!p) { PA.fermerPanneau(); return; }
    $('p-sur').textContent = [p.type, p.statut].filter(Boolean).join(' · ');
    $('p-titre').textContent = p.titre;
    $('btn-modifier').hidden = !PA.admin();
    $('p-onglets').innerHTML = ONGLETS.map(function (o) {
      var n = compte(o, p);
      return '<button class="onglet" role="tab" data-onglet="' + o.id + '" aria-selected="' + (o.id === S.onglet) + '">' +
        esc(o.nom) + (n ? '<span class="nb">' + n + '</span>' : '') + '</button>';
    }).join('');
    var f = { apercu: ongletApercu, taches: ongletTaches, biblio: ongletBiblio, resultats: ongletResultats, article: ongletArticle,
      publication: ongletPublication, echeances: ongletEcheances, echanges: ongletEchanges, journal: ongletJournal }[S.onglet] || ongletApercu;
    $('p-contenu').innerHTML = f(p);
    PA.chargerImages($('p-contenu'));
    activerTriAuteurs(p);
    var fil = $('p-contenu').querySelector('.fil-zita');
    if (fil) fil.scrollTop = fil.scrollHeight;
  };

  function titreBloc(titre, boutons) { return '<h4><span>' + esc(titre) + '</span><span class="h4-boutons">' + (boutons || '') + '</span></h4>'; }
  function bouton(attr, libelle, plein) { return '<button class="' + (plein ? 'btn btn-plein btn-petit' : 'lien') + '" ' + attr + '>' + esc(libelle) + '</button>'; }
  function btnAjout(table, libelle) { return PA.admin() ? bouton('data-ajout="' + table + '"', libelle || 'Ajouter') : ''; }
  function vide(t) { return '<p class="muted petit">' + esc(t) + '</p>'; }
  function peut(p, n) { return PA.niveau(p) >= ({ lecture: 1, relecteur: 2, contributeur: 3, admin: 9 })[n]; }

  // ================= APERÇU =================
  function ongletApercu(p) {
    var h = '';
    if (oui(p.aveugle)) h += '<div class="alerte">Lecture en aveugle en cours : aucun résultat ni réponse de lecture ne doit être déposé ici tant que la lecture n’est pas terminée.</div>';
    h += '<section class="bloc">' + (p.titre_long ? '<h3 class="titre-etude">' + esc(p.titre_long) + '</h3>' : '') +
      (p.description ? '<div class="texte">' + PA.paragraphes(p.description) + '</div>' : vide('Pas encore de résumé.')) +
      '<dl class="fiche"><dt>Étape</dt><dd>' + esc(p.etape || '—') + '</dd><dt>Porteur</dt><dd>' + esc(p.porteur || '—') + '</dd>' +
      (PA.admin() && oui(p.commun_thomas) ? '<dt>Avec Thomas</dt><dd>Oui : Zita peut partager les idées marquées « À partager ».</dd>' : '') + '</dl></section>';

    // Avancement
    var taches = de('taches', p.id), faites = taches.filter(function (t) { return t.statut !== 'À faire'; }).length;
    var ech = PA.prochaineEcheance(p.id);
    var der = de('journal', p.id).sort(function (a, b) { return b.date.localeCompare(a.date); })[0];
    var sou = de('soumissions', p.id);
    h += '<section class="bloc">' + titreBloc('Avancement') + PA.G.etapes(p) +
      '<div class="tuiles petites">' +
      tuile(taches.length ? faites + '/' + taches.length : '—', 'tâches faites', taches.length ? '<span class="mini-prog"><span style="width:' + Math.round(faites / taches.length * 100) + '%"></span></span>' : '') +
      tuile(ech ? PA.dateCourte(ech.date) : '—', ech ? ech.evenement : 'aucune échéance', '', ech && PA.joursAvant(ech.date) < 0 ? 'critique' : ech && PA.joursAvant(ech.date) <= 14 ? 'attention' : '') +
      tuile(sou.length || '—', 'soumission' + (sou.length > 1 ? 's' : '')) +
      tuile(der ? PA.dateCourte(der.date) : '—', 'dernière activité') + '</div>';
    var marques = [];
    de('echeances', p.id).forEach(function (e) { if (e.date) marques.push({ date: e.date, genre: 'echeance', etat: e.statut === 'À faire' ? PA.G.etatEcheance(e.date) : 'faite', libelle: e.evenement, detail: e.statut }); });
    sou.forEach(function (s) {
      if (s.date_soumission) marques.push({ date: s.date_soumission, genre: 'soumission', libelle: 'Soumis : ' + s.revue });
      if (s.date_decision) marques.push({ date: s.date_decision, genre: 'soumission', libelle: s.revue + ' : ' + s.decision });
    });
    de('journal', p.id).forEach(function (j) { marques.push({ date: j.date.slice(0, 10), genre: 'journal', libelle: j.type, detail: j.texte.slice(0, 90) }); });
    taches.forEach(function (t) { if (t.echeance && t.statut === 'À faire') marques.push({ date: t.echeance, genre: 'echeance', etat: PA.G.etatEcheance(t.echeance), libelle: 'Tâche : ' + t.titre, detail: PA.nomDe(t.participant_id) }); });
    if (marques.length) {
      var ts = marques.map(function (m) { return PA.enDate(m.date).getTime(); }).filter(function (t) { return !isNaN(t); });
      var debut = new Date(Math.min.apply(null, ts.concat([Date.now() - 60 * 864e5]))); debut.setDate(1);
      var fin = new Date(Math.max.apply(null, ts.concat([Date.now() + 90 * 864e5]))); fin.setMonth(fin.getMonth() + 1, 1);
      h += '<div class="frise-projet">' + PA.G.frise([{ id: '', nom: 'Frise', statut: p.statut, progres: PA.avancement(p), marqueurs: marques }], debut, fin) + '</div>';
    }
    h += '</section>';

    // Auteurs
    var auteurs = de('auteurs', p.id).sort(PA.parNum('ordre'));
    var droitDe = {}; (S.etat.acces || []).filter(function (a) { return a.projet_id === p.id; }).forEach(function (a) { droitDe[a.participant_id] = a.droit; });
    h += '<section class="bloc">' + titreBloc('Auteurs', PA.admin() ? bouton('data-ajout="auteurs"', 'Ajouter') + bouton('data-acces-projet', 'Accès') : '') +
      (auteurs.length ? '<ol class="auteurs' + (PA.admin() ? ' triable-auteurs' : '') + '">' + auteurs.map(function (a, i) {
        var d = a.participant_id ? (droitDe[a.participant_id] || (a.participant_id === S.etat.me.id && PA.admin() ? 'coordinatrice' : '')) : '';
        return '<li data-id="' + esc(a.id) + '">' + (PA.admin() ? '<span class="poignee-auteur" aria-hidden="true">⋮⋮</span>' : '') +
          '<span class="rang">' + (i + 1) + '</span><span class="avatar">' + esc(PA.initiales(a.nom)) + '</span>' +
          '<span class="aut-txt"><strong>' + esc(a.nom) + '</strong><span class="sec">' + esc([a.role, a.affiliation].filter(Boolean).join(' · ')) + '</span></span>' +
          '<span class="aut-acces">' + (d ? '<span class="puce ok">' + esc(d) + '</span>' : '<span class="sec">sans accès</span>') +
          (PA.admin() && a.participant_id !== S.etat.me.id ? bouton('data-donner-acces="' + esc(a.id) + '"', d ? 'Changer' : 'Donner accès') : '') +
          (PA.admin() ? bouton('data-modif="auteurs" data-id="' + esc(a.id) + '"', 'Modifier') : '') + '</span></li>';
      }).join('') + '</ol>' + (PA.admin() ? '<p class="muted petit">Glissez ⋮⋮ pour changer l’ordre des auteurs.</p>' : '') : vide('Aucun auteur saisi.')) + '</section>';

    // Liens et documents
    var docs = de('documents', p.id), cats = S.etat.listes.categoriesDoc;
    docs.sort(function (a, b) { return cats.indexOf(a.categorie) - cats.indexOf(b.categorie) || String(b.date).localeCompare(String(a.date)); });
    var liens = String(p.liens || '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
    h += '<section class="bloc">' + titreBloc('Drive de travail et documents', peut(p, 'contributeur') ? bouton('data-ajout-doc', 'Ajouter un lien ou un fichier') : '') +
      ((docs.length || liens.length) ? '<div class="docs">' + liens.map(function (l) {
        var m = l.match(/^(.*?)\s*\|\s*(https?:\/\/\S+)$/), titre = m ? m[1] : 'Lien', u = m ? m[2] : PA.lienSur(l.replace(/\s.*$/, ''));
        return u ? '<a class="doc" href="' + esc(u) + '" target="_blank" rel="noopener noreferrer"><span class="cat">Lien du projet</span><span class="nom">' + esc(titre === 'Lien' ? u.replace(/^https?:\/\//, '').slice(0, 40) : titre) + '</span><span class="sec">' + esc(hote(u)) + '</span></a>' : '';
      }).join('') + docs.map(carteDoc).join('') + '</div>' : vide('Ajoutez le dossier Drive, le protocole, l’article, les reviews…')) + '</section>';
    return h;
  }
  function hote(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } }
  function carteDoc(d) {
    var u = PA.lienSur(d.lien), modifiable = PA.admin() || d.ajoute_par === S.etat.me.id;
    var ouvrir = u ? '<a class="nom" href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + esc(d.titre || 'Ouvrir') + '</a>'
      : d.fichier_id ? '<button class="nom lien-fichier" data-fichier-dl="' + esc(d.fichier_id) + '">' + esc(d.titre) + '</button>' : '<span class="nom">' + esc(d.titre) + '</span>';
    return '<div class="doc"><span class="cat">' + esc(d.categorie) + '</span>' + ouvrir +
      '<span class="sec">' + esc([d.version, PA.dateCourte(d.date), d.fichier_id ? 'fichier' : hote(u)].filter(Boolean).join(' · ') || ' ') + '</span>' +
      (modifiable ? bouton('data-modif="documents" data-id="' + esc(d.id) + '"', 'Modifier') : '') + '</div>';
  }
  function tuile(n, l, extra, cls) {
    return '<div class="tuile ' + (cls || '') + '"><span class="tuile-n">' + esc(n) + '</span><span class="tuile-l">' + esc(l) + '</span>' + (extra || '') + '</div>';
  }
  function activerTriAuteurs(p) {
    var el = $('p-contenu').querySelector('.triable-auteurs');
    if (!el || !window.Sortable) return;
    Sortable.create(el, { handle: '.poignee-auteur', animation: 150, ghostClass: 'fantome', onEnd: function () {
      var ids = Array.prototype.map.call(el.children, function (li) { return li.getAttribute('data-id'); });
      PA.appeler('ordonnerAuteurs', { projet_id: p.id, ids: ids }, { discret: true }).then(PA.puis('Ordre des auteurs enregistré')).catch(PA.echec);
    } });
  }

  // ================= TÂCHES =================
  function ongletTaches(p) {
    var l = de('taches', p.id).sort(function (a, b) {
      var o = { 'À faire': 0, 'Terminée': 1, 'Validée': 2 };
      return o[a.statut] - o[b.statut] || String(a.echeance || '9').localeCompare(String(b.echeance || '9'));
    });
    if (!PA.admin()) l = l.filter(function (t) { return t.participant_id === S.etat.me.id; }).concat(l.filter(function (t) { return t.participant_id !== S.etat.me.id; }));
    var h = '<section class="bloc">' + titreBloc('Tâches', PA.admin() ? bouton('data-ajout="taches"', 'Attribuer une tâche', true) : '') +
      (l.length ? '<ul class="taches">' + l.map(function (t) {
        var moi = t.participant_id === S.etat.me.id, j = t.echeance ? PA.joursAvant(t.echeance) : null;
        var etat = t.statut === 'Validée' ? 'ok' : t.statut === 'Terminée' ? 'info' : j !== null && j < 0 ? 'retard' : '';
        var actions = '';
        if (t.statut === 'À faire' && (moi || PA.admin())) actions += bouton('data-faite="' + esc(t.id) + '"', moi ? 'C’est fait' : 'Marquer faite', moi);
        if (t.statut === 'Terminée' && PA.admin()) actions += bouton('data-valider="' + esc(t.id) + '"', 'Valider', true);
        if (PA.admin()) actions += bouton('data-modif="taches" data-id="' + esc(t.id) + '"', 'Modifier');
        return '<li class="tache ' + (t.statut !== 'À faire' ? 'finie' : '') + '"><span class="case-tache ' + etat + '" aria-hidden="true">' + (t.statut !== 'À faire' ? '✓' : '') + '</span>' +
          '<div class="tache-txt"><strong>' + esc(t.titre) + '</strong>' +
          '<div class="sec">' + esc(['Pour ' + (PA.nomDe(t.participant_id) || '?') + (moi ? ' (vous)' : ''), t.echeance ? 'le ' + PA.dateCourte(t.echeance) + (t.statut === 'À faire' ? ' · ' + PA.delai(t.echeance) : '') : '', t.statut].filter(Boolean).join(' · ')) + '</div>' +
          (t.details ? '<div class="texte petit">' + PA.paragraphes(t.details) + '</div>' : '') +
          (t.resultat || t.fichier_id ? '<div class="resultat-tache"><span class="etiquette">Résultat</span>' + (t.resultat ? PA.paragraphes(t.resultat) : '') +
            (t.fichier_id ? '<button class="lien" data-fichier-dl="' + esc(t.fichier_id) + '">Télécharger le fichier déposé</button>' : '') + '</div>' : '') +
          '</div><div class="tache-actions">' + actions + '</div></li>';
      }).join('') + '</ul>' : vide(PA.admin() ? 'Aucune tâche. Attribuez une tâche à un participant : il la verra ici et pourra signaler quand elle est faite.' : 'Aucune tâche pour l’instant.')) + '</section>';
    return h;
  }
  function fenetreTacheFaite(t) {
    PA.fenetre('Tâche terminée : ' + t.titre,
      PA.champ({ n: 'resultat', l: 'Résultat, remarque ou lien', t: 'textarea', ph: 'Ce qui a été fait, où trouver le résultat…' }, '') +
      PA.champ({ n: 'fichier', l: 'Déposer un fichier (10 Mo max)', t: 'file' }) +
      '<p class="muted petit">Aucune donnée de patient : résultats agrégés ou anonymisés uniquement.</p>',
      function (form) {
        var d = PA.valeurs(form);
        return PA.deposer(t.projet_id, d.fichier).then(function (fid) {
          return PA.appeler('tacheFaite', { id: t.id, resultat: d.resultat, fichier_id: fid });
        }).then(PA.puis('Tâche signalée comme faite'));
      }, { libelleOk: 'Envoyer' });
  }

  // ================= BIBLIOGRAPHIE =================
  function ongletBiblio(p) {
    var l = de('biblio', p.id);
    var inclus = l.filter(function (b) { return oui(b.inclus); }).sort(function (a, b) { return String(b.annee).localeCompare(String(a.annee)); });
    var autres = l.filter(function (b) { return !oui(b.inclus); }).sort(function (a, b) { return String(b.annee).localeCompare(String(a.annee)); });
    var revueDem = de('demandes', p.id).filter(function (q) { return q.type === 'Revue de littérature' && q.statut !== 'Traitée'; }).length;
    var h = '<section class="bloc">' + titreBloc('Synthèse de la littérature', PA.admin() ? bouton('data-synthese', p.synthese ? 'Modifier' : 'Écrire') +
      bouton('data-revue-zita' + (revueDem ? ' disabled' : ''), revueDem ? 'Revue demandée à Zita' : 'Demander une revue à Zita') : '') +
      (p.synthese ? '<div class="texte synthese">' + PA.paragraphes(p.synthese) + '</div>' : vide('Les grandes idées issues de la revue de littérature, qui serviront à l’introduction et à la discussion de l’article.')) + '</section>';
    h += '<section class="bloc">' + titreBloc('Articles inclus dans la bibliographie (' + inclus.length + ')',
      (peut(p, 'contributeur') ? bouton('data-ajout-biblio', 'Ajouter un article', true) : '') + (PA.admin() && (S.etat.publications || []).length ? bouton('data-biblio-mienne', 'Depuis ma bibliographie') : '') +
      (inclus.length ? bouton('data-copier-biblio', 'Copier (Vancouver)') : '')) +
      (inclus.length ? '<ol class="biblio">' + inclus.map(refHtml).join('') + '</ol>' : vide('Aucun article retenu pour l’instant.')) + '</section>';
    if (autres.length) h += '<section class="bloc">' + titreBloc('À trier (' + autres.length + ')') + '<ol class="biblio a-trier">' + autres.map(refHtml).join('') + '</ol></section>';
    return h;
  }
  function refHtml(b) {
    var lien = b.doi ? 'https://doi.org/' + b.doi : b.pmid ? 'https://pubmed.ncbi.nlm.nih.gov/' + b.pmid + '/' : '';
    var a = String(b.auteurs || '').split(/,\s*/).filter(Boolean);
    var modifiable = PA.admin() || b.ajoute_par === S.etat.me.id;
    return '<li><div class="ref-titre">' + (lien ? '<a href="' + esc(lien) + '" target="_blank" rel="noopener noreferrer">' + esc(b.titre) + '</a>' : esc(b.titre)) +
      (oui(b.mien) ? ' <span class="puce thomas">ma publication</span>' : '') + '</div>' +
      '<div class="sec">' + esc((a.length > 3 ? a.slice(0, 3).join(', ') + ' et al.' : a.join(', ')) + (b.revue ? ' · ' + b.revue : '') + (b.annee ? ' · ' + b.annee : '')) + '</div>' +
      (b.note ? '<div class="texte petit">' + PA.paragraphes(b.note) + '</div>' : '') +
      '<div class="ref-actions">' + (PA.admin() ? bouton('data-inclure="' + esc(b.id) + '"', oui(b.inclus) ? 'Retirer de la bibliographie' : 'Inclure') : '') +
      (modifiable ? bouton('data-modif="biblio" data-id="' + esc(b.id) + '"', 'Modifier') : '') + '</div></li>';
  }
  function fenetreAjoutBiblio(p) {
    PA.fenetre('Ajouter un article',
      '<label class="champ">PMID ou DOI<input name="ident" placeholder="41242318 ou 10.1016/…"></label>' +
      '<p class="muted petit">La fiche est remplie depuis PubMed ou Crossref. Laissez vide pour saisir à la main.</p>',
      function (form) {
        var id = PA.valeurs(form).ident.trim();
        var suite = id ? PA.chercherReference(id) : Promise.resolve({});
        return suite.then(function (ref) {
          PA.fermerFenetre();
          setTimeout(function () {
            PA.fenetreLigne('biblio', { projet_id: p.id, titre: ref.titre || '', auteurs: ref.auteurs || '', revue: ref.revue || '', annee: ref.annee || '',
              pmid: ref.pmid || '', doi: ref.doi || '', inclus: PA.admin() ? 'oui' : 'non' });
          }, 50);
          return true;
        });
      }, { libelleOk: 'Continuer' });
  }
  function fenetreBiblioMienne(p) {
    var deja = de('biblio', p.id).map(function (b) { return b.doi || b.pmid; });
    var pubs = (S.etat.publications || []).filter(function (x) { return deja.indexOf(x.doi || x.pmid) < 0; });
    PA.fenetre('Ajouter depuis ma bibliographie', pubs.length ? pubs.map(function (x) {
      return '<label class="case"><input type="checkbox" name="pub_' + esc(x.id) + '"> ' + esc(x.titre) + ' <span class="muted">(' + esc(x.revue + ' ' + x.annee) + ')</span></label>';
    }).join('') : vide('Toutes vos publications sont déjà dans la liste.'), pubs.length ? function (form) {
      var d = PA.valeurs(form), suite = Promise.resolve();
      pubs.forEach(function (x) {
        if (d['pub_' + x.id] === 'oui') suite = suite.then(function () {
          return PA.appeler('enregistrer', { table: 'biblio', ligne: { projet_id: p.id, titre: x.titre, auteurs: x.auteurs, revue: x.revue, annee: x.annee, pmid: x.pmid, doi: x.doi, inclus: 'oui', mien: 'oui' } });
        });
      });
      return suite.then(PA.puis('Ajouté'));
    } : null, { libelleOk: 'Ajouter' });
  }

  // ================= RÉSULTATS =================
  function ongletResultats(p) {
    var l = de('resultats', p.id).sort(PA.parNum('ordre'));
    var anaDem = de('demandes', p.id).filter(function (q) { return q.type === 'Analyse' && q.statut !== 'Traitée'; });
    var h = '';
    if (oui(p.aveugle)) h += '<div class="alerte">Lecture en aveugle en cours : ne pas déposer de résultats avant la levée de l’aveugle.</div>';
    var figures = l.filter(function (r) { return r.type === 'Figure' && r.fichier_id; });
    h += '<section class="bloc">' + titreBloc('Résultats', PA.admin() ? bouton('data-ajout="resultats"', 'Ajouter', true) + bouton('data-analyse', 'Lancer une analyse') +
      (figures.length ? bouton('data-composer', 'Mise en page des figures') : '') : '') +
      (anaDem.length ? '<p class="muted petit">Analyse demandée à Zita : ' + esc(anaDem[0].texte.slice(0, 120)) + '</p>' : '') +
      (l.length ? '<div class="resultats">' + l.map(function (r, i) { return resultatHtml(r, i); }).join('') + '</div>' :
        vide(PA.admin() ? 'Ajoutez les tableaux, graphes et figures de l’analyse, ou demandez une analyse à Zita.' : 'Pas encore de résultats.')) + '</section>';
    return h;
  }
  function resultatHtml(r) {
    var corps = '';
    if (r.type === 'Figure') corps = r.fichier_id ? '<img data-fichier="' + esc(r.fichier_id) + '" alt="' + esc(r.titre) + '" class="figure">' : vide('Image manquante.');
    else if (r.type === 'Tableau') corps = PA.G.tableauHtml(r.contenu);
    else if (r.type === 'Graphe') corps = PA.G.grapheDonnees(r.contenu, r.format) + '<details class="donnees-brutes"><summary>Voir les données</summary>' + PA.G.tableauHtml(r.contenu) + '</details>';
    else corps = '<div class="texte">' + PA.paragraphes(r.contenu) + '</div>';
    return '<figure class="resultat"><figcaption><span class="etiquette">' + esc(r.type) + '</span><strong>' + esc(r.titre) + '</strong>' +
      (PA.admin() ? bouton('data-modif="resultats" data-id="' + esc(r.id) + '"', 'Modifier') : '') +
      (r.type === 'Figure' && r.fichier_id ? bouton('data-fichier-dl="' + esc(r.fichier_id) + '"', 'Télécharger') : '') + '</figcaption>' +
      corps + (r.legende ? '<p class="legende-fig">' + esc(r.legende) + '</p>' : '') + '</figure>';
  }

  // Mise en page des figures selon les contraintes des revues
  var GABARITS = [
    { v: 'springer1', n: 'Springer (Eur Radiol, Skeletal Radiol, CVIR, Insights) · 1 colonne 84 mm', mm: 84, dpi: 300 },
    { v: 'springer2', n: 'Springer · 2 colonnes 174 mm', mm: 174, dpi: 300 },
    { v: 'elsevier1', n: 'Elsevier (EJR, DII, Acad Radiol) · 1 colonne 90 mm', mm: 90, dpi: 300 },
    { v: 'elsevier15', n: 'Elsevier · 1,5 colonne 140 mm', mm: 140, dpi: 300 },
    { v: 'elsevier2', n: 'Elsevier · 2 colonnes 190 mm', mm: 190, dpi: 300 },
    { v: 'libre', n: 'Personnalisé', mm: 170, dpi: 300 }
  ];
  function fenetreComposer(p) {
    var figs = de('resultats', p.id).filter(function (r) { return r.type === 'Figure' && r.fichier_id; }).sort(PA.parNum('ordre'));
    var h = '<div class="composer"><div class="composer-reglages">' +
      '<p class="etiquette">Panneaux (dans l’ordre)</p>' + figs.map(function (r, i) {
        return '<label class="case"><input type="checkbox" name="fig_' + esc(r.id) + '"' + (i < 4 ? ' checked' : '') + '> ' + esc(r.titre) + '</label>';
      }).join('') +
      PA.champ({ n: 'gabarit', l: 'Revue / format', liste: GABARITS.map(function (g) { return { v: g.v, n: g.n }; }) }, 'springer2') +
      '<div class="deux-col">' + PA.champ({ n: 'largeur', l: 'Largeur (mm)', t: 'number' }, '174') + PA.champ({ n: 'dpi', l: 'Résolution (dpi)', liste: ['300', '500', '600'] }, '300') + '</div>' +
      '<div class="deux-col">' + PA.champ({ n: 'colonnes', l: 'Panneaux par ligne', liste: ['1', '2', '3', '4'] }, '2') + PA.champ({ n: 'marge', l: 'Espace (mm)', t: 'number' }, '2') + '</div>' +
      PA.champ({ n: 'lettres', l: 'Lettres A, B, C… sur les panneaux', t: 'case' }, 'oui') +
      '<p class="muted petit">Largeurs usuelles des consignes aux auteurs : vérifiez celles de la revue visée (format TIFF ou EPS parfois exigé).</p></div>' +
      '<div class="composer-apercu"><canvas id="canevas"></canvas><p class="muted petit" id="canevas-info"></p>' +
      '<div class="boutons"><button type="button" class="btn" id="btn-png">Télécharger en PNG</button></div></div></div>';
    PA.fenetre('Mise en page des figures', h, function () {
      var c = $('canevas');
      return new Promise(function (ok) { c.toBlob(ok, 'image/png'); }).then(function (blob) {
        var f = new File([blob], 'figure-composee.png', { type: 'image/png' });
        return PA.deposer(p.id, f);
      }).then(function (fid) {
        return PA.appeler('enregistrer', { table: 'resultats', ligne: { projet_id: p.id, type: 'Figure', titre: 'Figure composée', fichier_id: fid, ordre: '99',
          legende: 'Mise en page : ' + PA.valeurs($('fenetre-form')).largeur + ' mm' } });
      }).then(PA.puis('Figure enregistrée'));
    }, { libelleOk: 'Enregistrer comme figure', large: true, apres: function (racine) {
      var maj = function () { composer(figs); };
      racine.addEventListener('change', function (ev) {
        if (ev.target.name === 'gabarit') {
          var g = GABARITS.filter(function (x) { return x.v === ev.target.value; })[0];
          if (g) { racine.querySelector('[name=largeur]').value = g.mm; racine.querySelector('[name=dpi]').value = String(g.dpi); }
        }
        maj();
      });
      racine.addEventListener('input', function (ev) { if (ev.target.type === 'number') maj(); });
      $('btn-png').addEventListener('click', function () {
        $('canevas').toBlob(function (b) { PA.telecharger('figure.png', b, 'image/png'); }, 'image/png');
      });
      maj();
    } });
  }
  function composer(figs) {
    var d = PA.valeurs($('fenetre-form'));
    var choisies = figs.filter(function (r) { return d['fig_' + r.id] === 'oui'; });
    var dpi = parseInt(d.dpi, 10) || 300, mm = parseFloat(d.largeur) || 174, cols = Math.max(1, parseInt(d.colonnes, 10) || 1);
    var px = function (v) { return Math.round(v / 25.4 * dpi); };
    var W = px(mm), gap = px(parseFloat(d.marge) || 0), c = $('canevas'), ctx = c.getContext('2d');
    if (!choisies.length) { c.width = W; c.height = px(20); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); $('canevas-info').textContent = 'Cochez au moins une figure.'; return; }
    Promise.all(choisies.map(function (r) {
      return PA.lireFichier(r.fichier_id).then(function (u) {
        return new Promise(function (ok) { var im = new Image(); im.onload = function () { ok(im); }; im.onerror = function () { ok(null); }; im.src = u; });
      });
    })).then(function (imgs) {
      var cw = (W - gap * (cols - 1)) / cols, lignes = [], y = 0;
      for (var i = 0; i < imgs.length; i += cols) {
        var rang = imgs.slice(i, i + cols), hMax = 0;
        rang.forEach(function (im) { if (im) hMax = Math.max(hMax, cw * im.height / im.width); });
        lignes.push({ imgs: rang, y: y, h: hMax || cw * 0.75 }); y += (hMax || cw * 0.75) + gap;
      }
      c.width = W; c.height = Math.max(1, Math.round(y - gap));
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, c.width, c.height);
      var k = 0, taille = Math.round(9 / 72 * dpi);
      lignes.forEach(function (l) {
        l.imgs.forEach(function (im, j) {
          var x = j * (cw + gap);
          if (im) { var h = cw * im.height / im.width; ctx.drawImage(im, x, l.y + (l.h - h) / 2, cw, h); }
          if (d.lettres === 'oui') {
            var lettre = String.fromCharCode(65 + k);
            ctx.font = '700 ' + taille + 'px Arial, Helvetica, sans-serif'; ctx.textBaseline = 'top';
            ctx.lineWidth = Math.max(2, taille / 6); ctx.strokeStyle = '#000'; ctx.strokeText(lettre, x + taille / 3, l.y + taille / 3);
            ctx.fillStyle = '#fff'; ctx.fillText(lettre, x + taille / 3, l.y + taille / 3);
          }
          k++;
        });
      });
      $('canevas-info').textContent = c.width + ' × ' + c.height + ' px · ' + mm + ' × ' + Math.round(c.height / dpi * 25.4) + ' mm à ' + dpi + ' dpi';
    });
  }

  // ================= ARTICLE =================
  function derniereVersion(pid) {
    var v = 0; de('article', pid).forEach(function (a) { v = Math.max(v, parseInt(a.version, 10) || 0); }); return v;
  }
  function sectionsVersion(pid, v) {
    return de('article', pid).filter(function (a) { return String(a.version) === String(v); }).sort(PA.parNum('ordre'));
  }
  function ongletArticle(p) {
    var vMax = derniereVersion(p.id), v = S.version && S.version <= vMax ? S.version : vMax;
    var regen = de('demandes', p.id).filter(function (q) { return q.type === 'Régénération article' && q.statut !== 'Traitée'; }).length;
    var outils = PA.admin() ? bouton('data-article-nouveau', vMax ? 'Nouvelle version' : 'Déposer le texte', true) + (vMax ? bouton('data-article-modifier', 'Modifier') : '') : '';
    if (!vMax) return '<section class="bloc">' + titreBloc('Article', outils) + vide(PA.admin() ? 'Collez le texte de l’article : il sera découpé en sections, et les co-auteurs pourront le commenter.' : 'L’article n’est pas encore disponible.') + '</section>';
    var secs = sectionsVersion(p.id, v), tete = secs[0] || {};
    var comms = de('commentaires', p.id).filter(function (k) { return String(k.version) === String(v); });
    var acceptes = de('commentaires', p.id).filter(function (k) { return k.statut === 'Accepté'; }).length;
    var versions = []; for (var i = vMax; i >= 1; i--) versions.push({ v: String(i), n: 'Version ' + i + (i === vMax ? ' (actuelle)' : '') });
    var h = '<section class="bloc">' + titreBloc('Article', outils + bouton('data-article-export', 'Télécharger')) +
      '<div class="article-barre"><select id="choix-version" aria-label="Version">' + PA.options(versions, String(v)) + '</select>' +
      '<span class="muted petit">' + esc(PA.dateCourte(tete.date, true) + (tete.auteur ? ' · ' + tete.auteur : '') + (tete.note ? ' · ' + tete.note : '')) + '</span>' +
      (PA.admin() && v === vMax ? '<button class="btn btn-petit" data-regenerer' + (regen || !acceptes ? ' disabled' : '') + '>' +
        (regen ? 'Régénération demandée à Zita' : !acceptes ? 'Régénérer (aucun commentaire accepté)' : 'Régénérer avec ' + (acceptes > 1 ? 'les ' + acceptes + ' commentaires acceptés' : 'le commentaire accepté')) + '</button>' : '') + '</div>' +
      (v !== vMax ? '<p class="alerte info">Vous lisez une version précédente.</p>' : '') +
      (peut(p, 'relecteur') ? '<p class="muted petit">Sélectionnez un passage pour le commenter, ou utilisez « Commenter » sous une section.</p>' : '') +
      '<div class="grille-article"><div class="article">' + secs.map(function (s) {
        var texteHtml = PA.paragraphes(s.texte);
        comms.filter(function (k) { return k.article_id === s.id && k.extrait; }).forEach(function (k) {
          var e = esc(k.extrait);
          if (e.length > 3 && texteHtml.indexOf(e) >= 0) texteHtml = texteHtml.replace(e, '<mark class="m-' + esc(k.statut.replace(/\s/g, '')) + '" data-comm="' + esc(k.id) + '">' + e + '</mark>');
        });
        return '<section class="article-section" data-section="' + esc(s.id) + '">' + (s.section ? '<h3>' + esc(s.section) + '</h3>' : '') +
          '<div class="texte">' + texteHtml + '</div>' +
          (peut(p, 'relecteur') ? '<button class="lien" data-commenter="' + esc(s.id) + '">Commenter</button>' : '') + '</section>';
      }).join('') + '</div>' +
      '<aside class="commentaires"><h4>Commentaires (' + comms.length + ')</h4>' + (comms.length ? comms.sort(function (a, b) { return b.date.localeCompare(a.date); }).map(function (k) {
        var cls = { 'En attente': 'bientot', 'Accepté': 'ok', 'Rejeté': '', 'Intégré': 'info' }[k.statut];
        return '<div class="comm" data-comm-id="' + esc(k.id) + '"><div class="comm-tete"><strong>' + esc(k.auteur) + '</strong><span class="puce ' + cls + '">' + esc(k.statut) + '</span></div>' +
          (k.extrait ? '<blockquote>' + esc(k.extrait) + '</blockquote>' : '') + '<p>' + esc(k.texte) + '</p>' +
          (k.reponse ? '<p class="comm-rep"><span class="etiquette">Réponse</span> ' + esc(k.reponse) + '</p>' : '') +
          (PA.admin() && k.statut === 'En attente' ? '<div class="boutons">' + bouton('data-comm-statut="Accepté" data-id="' + esc(k.id) + '"', 'Accepter') +
            bouton('data-comm-statut="Rejeté" data-id="' + esc(k.id) + '"', 'Rejeter') + '</div>' : '') +
          (PA.admin() && k.statut !== 'En attente' ? bouton('data-comm-statut="En attente" data-id="' + esc(k.id) + '"', 'Remettre en attente') : '') + '</div>';
      }).join('') : vide('Aucun commentaire sur cette version.')) + '</aside></div></section>';
    return h;
  }
  // Découpe un texte collé en sections (titres usuels ou lignes « # Titre »).
  var TITRES = /^(#{1,3}\s*)?(title|titre|abstract|résumé|resume|key ?points|points clés|introduction|background|materials? and methods|methods|méthodes|matériel et méthodes|patients and methods|results|résultats|discussion|conclusions?|references|références|bibliographie|acknowledg\w*|remerciements|figure legends?|légendes des figures|tables?)\s*:?\s*$/i;
  function decouper(txt) {
    var secs = [], cur = { section: '', texte: [] };
    String(txt || '').replace(/\r/g, '').split('\n').forEach(function (l) {
      var t = l.trim();
      if (t && (TITRES.test(t) || /^#{1,3}\s+\S/.test(t))) {
        if (cur.section || cur.texte.join('').trim()) secs.push(cur);
        cur = { section: t.replace(/^#+\s*/, '').replace(/:$/, ''), texte: [] };
      } else cur.texte.push(l);
    });
    if (cur.section || cur.texte.join('').trim()) secs.push(cur);
    return secs.map(function (s) { return { section: s.section, texte: s.texte.join('\n').replace(/\n{3,}/g, '\n\n').trim() }; });
  }
  function fenetreArticle(p, modifier) {
    var vMax = derniereVersion(p.id), secs = modifier ? sectionsVersion(p.id, vMax) : [];
    var h = modifier ? secs.map(function (s, i) {
      return '<label class="champ">Titre de la section<input name="titre_' + i + '" value="' + esc(s.section) + '"></label>' +
        '<label class="champ"><textarea name="texte_' + i + '" class="grand">' + esc(s.texte) + '</textarea></label>';
    }).join('') : '<label class="champ">Texte complet<textarea name="tout" class="tres-grand" placeholder="Collez l’article. Les titres (Introduction, Materials and methods, Results, Discussion…) ou les lignes « # Titre » créent les sections."></textarea></label>';
    h += PA.champ({ n: 'note', l: 'Note de version', ph: 'Après relecture d’Antoine, R1…' }, '');
    PA.fenetre(modifier ? 'Modifier l’article (version ' + (vMax + 1) + ')' : 'Nouvelle version de l’article', h, function (form) {
      var d = PA.valeurs(form), sections;
      if (modifier) sections = secs.map(function (s, i) { return { section: d['titre_' + i], texte: d['texte_' + i] }; });
      else sections = decouper(d.tout);
      return PA.appeler('nouvelleVersionArticle', { projet_id: p.id, sections: sections, note: d.note })
        .then(function () { S.version = null; PA.rendre(); PA.toast('Version enregistrée'); });
    }, { large: true, libelleOk: 'Enregistrer la version' });
  }
  function fenetreCommenter(p, sectionId, extrait) {
    PA.fenetre('Commenter',
      (extrait ? '<blockquote>' + esc(extrait) + '</blockquote>' : '') +
      PA.champ({ n: 'texte', l: 'Votre commentaire', t: 'textarea', requis: true }, ''),
      function (form) {
        return PA.appeler('commenter', { projet_id: p.id, article_id: sectionId, extrait: extrait || '', texte: PA.valeurs(form).texte })
          .then(PA.puis(PA.admin() ? 'Commentaire ajouté' : 'Commentaire envoyé à la coordinatrice'));
      }, { libelleOk: 'Commenter' });
  }
  // Sélection dans l'article → barre « Commenter la sélection »
  var selection = null;
  document.addEventListener('selectionchange', function () {
    var barre = $('barre-selection');
    if (S.onglet !== 'article' || !S.projetOuvert) { barre.hidden = true; return; }
    var s = window.getSelection(), txt = s ? s.toString().trim() : '';
    var noeud = s && s.anchorNode ? (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentNode) : null;
    var sec = noeud && noeud.closest ? noeud.closest('.article-section') : null;
    var p = PA.projet(S.projetOuvert);
    if (txt.length > 2 && sec && p && peut(p, 'relecteur')) {
      selection = { section: sec.getAttribute('data-section'), extrait: txt.slice(0, 600) };
      barre.hidden = false;
    } else if (!$('fenetre').open) { barre.hidden = true; }
  });
  $('barre-selection').addEventListener('click', function () {
    var p = PA.projet(S.projetOuvert);
    if (p && selection) fenetreCommenter(p, selection.section, selection.extrait);
    $('barre-selection').hidden = true;
  });
  function exporterArticle(p) {
    var v = S.version || derniereVersion(p.id);
    var txt = '# ' + (p.titre_long || p.titre) + '\n\n' + sectionsVersion(p.id, v).map(function (s) { return (s.section ? '## ' + s.section + '\n\n' : '') + s.texte; }).join('\n\n');
    PA.telecharger(p.titre.replace(/[^\wÀ-ÿ-]+/g, '_').slice(0, 50) + '_v' + v + '.md', txt);
  }

  // ================= PUBLICATION =================
  function ongletPublication(p) {
    var cibles = de('cibles', p.id).sort(function (a, b) { return (parseFloat(a.rang) || 99) - (parseFloat(b.rang) || 99); });
    var sou = de('soumissions', p.id).sort(function (a, b) { return String(a.date_soumission || a.date_decision).localeCompare(String(b.date_soumission || b.date_decision)); });
    var maxIf = Math.max.apply(null, cibles.map(function (c) { return parseFloat(c.impact) || 0; }).concat([1]));
    var h = '<section class="bloc">' + titreBloc('Choix de la revue', btnAjout('cibles', 'Ajouter une revue')) +
      (cibles.length ? '<ul class="cibles">' + cibles.map(function (c) {
        var ifn = parseFloat(c.impact) || 0;
        return '<li' + (PA.admin() ? ' class="cliquable" data-modif="cibles" data-id="' + esc(c.id) + '"' : '') + '>' +
          '<span class="rang">' + esc(c.rang) + '</span><div class="cible-txt"><div><strong>' + esc(c.revue) + '</strong> <span class="puce ' + (c.statut === 'À tenter' ? 'info' : '') + '">' + esc(c.statut) + '</span></div>' +
          (c.scope ? '<div class="sec">' + esc(c.scope) + '</div>' : '') + (c.notes ? '<div class="sec">' + esc(c.notes) + '</div>' : '') + '</div>' +
          '<span class="if"' + info([c.revue, 'Impact factor ≈ ' + (c.impact || '?'), 'à vérifier (JCR)']) + '><span class="if-barre"><span style="width:' + (ifn / maxIf * 100) + '%"></span></span><span class="num">' + esc(c.impact || '—') + '</span></span></li>';
      }).join('') + '</ul><p class="muted petit">IF approximatif (JCR), à vérifier. Revues à comité de lecture, classées par ordre de tentative.</p>' : vide('Aucune revue cible.')) + '</section>';

    h += '<section class="bloc">' + titreBloc('Frise des soumissions', btnAjout('soumissions', 'Ajouter une soumission')) +
      (sou.length ? '<ol class="frise-sou">' + sou.map(function (s) {
        var cls = /Refus/.test(s.decision) ? 'retard' : /Accepté|Publié/.test(s.decision) ? 'ok' : /Révision/.test(s.decision) ? 'bientot' : 'info';
        return '<li class="' + cls + (PA.admin() ? ' cliquable' : '') + '"' + (PA.admin() ? ' data-modif="soumissions" data-id="' + esc(s.id) + '"' : '') + '>' +
          '<span class="fs-point"></span><div class="fs-txt"><div class="sec">' + esc(PA.dateCourte(s.date_soumission, true) || 'date ?') + '</div>' +
          '<strong>' + esc(s.revue) + '</strong>' + (s.impact ? ' <span class="muted petit">IF ' + esc(s.impact) + '</span>' : '') +
          '<div class="personnes"><span class="puce ' + cls + '">' + esc(s.decision) + '</span>' + (s.date_decision ? '<span class="puce">' + esc(PA.dateCourte(s.date_decision, true)) + '</span>' : '') +
          (s.reference ? '<span class="puce">' + esc(s.reference) + '</span>' : '') + '</div>' + (s.notes ? '<p class="petit">' + esc(s.notes) + '</p>' : '') + '</div></li>';
      }).join('') + '</ol>' : vide('Pas encore soumis.')) + '</section>';
    return h;
  }

  // ================= ÉCHÉANCES =================
  function ongletEcheances(p) {
    var l = de('echeances', p.id).sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
    return '<section class="bloc">' + titreBloc('Échéances du projet', btnAjout('echeances', 'Ajouter une échéance')) +
      (l.length ? '<div class="defile"><table class="tableau empile"><thead><tr><th>Date</th><th>Quoi</th><th>Nature</th><th>Statut</th></tr></thead><tbody>' +
      l.map(function (x) {
        var fait = x.statut !== 'À faire', j = PA.joursAvant(x.date);
        return '<tr' + (PA.admin() ? ' class="cliquable" data-modif="echeances" data-id="' + esc(x.id) + '"' : '') + (fait ? ' style="opacity:.55"' : '') + '>' +
          '<td class="num">' + esc(PA.dateCourte(x.date, true) || '—') + (fait ? '' : '<div class="sec ' + (j < 0 ? 'rouge' : '') + '">' + esc(PA.delai(x.date)) + '</div>') + '</td>' +
          '<td><strong>' + esc(x.evenement) + '</strong>' + (x.notes ? '<div class="sec">' + esc(x.notes) + '</div>' : '') + (PA.lienSur(x.lien) ? '<div><a href="' + esc(x.lien) + '" target="_blank" rel="noopener noreferrer" class="petit">lien</a></div>' : '') + '</td>' +
          '<td>' + esc(x.nature) + (x.source && x.source !== 'Manuel' ? '<div class="sec">' + esc(x.source) + '</div>' : '') + '</td><td>' + esc(x.statut) + '</td></tr>';
      }).join('') + '</tbody></table></div>' : vide('Aucune échéance : congrès, soumission, comité, ou vos propres dates.')) + '</section>';
  }

  // ================= ÉCHANGES (questions, Zita, relecture) =================
  function ongletEchanges(p) {
    var l = de('demandes', p.id).sort(function (a, b) { return a.date.localeCompare(b.date); });
    var zita = l.filter(function (q) { return q.type === 'Zita'; });
    var autres = l.filter(function (q) { return q.type !== 'Zita'; });
    var h = '';
    if (peut(p, 'relecteur')) {
      h += '<section class="bloc">' + titreBloc('Poser une question') +
        '<form class="ajout" data-form="question"><textarea name="texte" required maxlength="4000" placeholder="Votre question ou demande…"></textarea>' +
        '<div class="rangee"><select name="type">' + PA.options([{ v: 'Question', n: 'À ' + (PA.admin() ? 'moi (note)' : 'Marie-Pauline') }, { v: 'Zita', n: 'À Zita (assistante)' }]) + '</select>' +
        '<button class="btn btn-plein">Envoyer</button></div></form>' +
        (peut(p, 'contributeur') && !PA.admin() ? '<button class="btn" data-relecture-these>Demander une relecture de mon manuscrit de thèse</button>' : '') + '</section>';
    }
    h += '<section class="bloc">' + titreBloc('Discussion avec Zita') +
      '<p class="muted petit">Zita répond à partir de ce qui figure dans le projet, en général dans la journée. Elle ne prend pas de décision : les décisions restent à Marie-Pauline et à Thomas.</p>' +
      (zita.length ? '<div class="fil-zita">' + zita.map(function (q) {
        return '<div class="bulle moi"><span class="qui">' + esc(q.auteur) + ' · ' + esc(PA.dateCourte(q.date)) + '</span>' + PA.paragraphes(q.texte) + '</div>' +
          (q.reponse ? '<div class="bulle zita"><span class="qui">Zita · ' + esc(PA.dateCourte(q.date_reponse)) + '</span>' + PA.paragraphes(q.reponse) + '</div>'
            : '<div class="bulle zita attente"><span class="qui">Zita</span>Réponse à venir…</div>') +
          (PA.admin() ? '<div class="bulle-actions">' + bouton('data-repondre="' + esc(q.id) + '"', 'Répondre à la place de Zita') + '</div>' : '');
      }).join('') + '</div>' : vide('Pas encore de message.')) + '</section>';
    h += '<section class="bloc">' + titreBloc('Questions et demandes') +
      (autres.length ? '<ul class="demandes">' + autres.slice().reverse().map(function (q) {
        var cls = q.statut === 'Traitée' ? 'ok' : q.statut === 'En cours' ? 'info' : 'bientot';
        return '<li><div class="comm-tete"><strong>' + esc(q.type) + '</strong><span class="puce ' + cls + '">' + esc(q.statut) + '</span><span class="sec">' + esc(q.auteur + ' · ' + PA.dateCourte(q.date)) + '</span></div>' +
          (q.texte ? '<div class="texte petit">' + PA.paragraphes(q.texte) + '</div>' : '') + (PA.lienSur(q.lien) ? '<a href="' + esc(q.lien) + '" target="_blank" rel="noopener noreferrer" class="petit">Ouvrir le lien</a>' : '') +
          (q.reponse ? '<p class="comm-rep"><span class="etiquette">Réponse</span> ' + PA.liensHtml(q.reponse) + '</p>' : '') +
          (PA.admin() ? '<div class="boutons">' + bouton('data-repondre="' + esc(q.id) + '"', q.reponse ? 'Modifier la réponse' : 'Répondre') +
            (q.statut !== 'Traitée' ? bouton('data-traitee="' + esc(q.id) + '"', 'Marquer traitée') : '') + bouton('data-suppr="demandes" data-id="' + esc(q.id) + '"', 'Effacer') + '</div>' : '') + '</li>';
      }).join('') + '</ul>' : vide('Aucune question ni demande.')) + '</section>';
    return h;
  }
  function fenetreRepondre(q) {
    PA.fenetre('Répondre : ' + q.type,
      '<blockquote>' + esc(q.texte || q.lien) + '</blockquote>' + PA.champ({ n: 'reponse', l: 'Réponse', t: 'textarea', grand: true, requis: true }, q.reponse) +
      PA.champ({ n: 'statut', l: 'Statut', liste: S.etat.listes.statutsDemande }, 'Traitée'),
      function (form) { var d = PA.valeurs(form); return PA.appeler('repondreDemande', { id: q.id, reponse: d.reponse, statut: d.statut }).then(PA.puis('Réponse enregistrée')); });
  }
  function fenetreRelectureThese(p) {
    PA.fenetre('Demander une relecture de thèse',
      PA.champ({ n: 'lien', l: 'Lien vers le manuscrit (Drive, OneDrive…)', t: 'url', requis: true, ph: 'https://' }, '') +
      PA.champ({ n: 'texte', l: 'Message', t: 'textarea', ph: 'Version, chapitres à relire en priorité, date de soutenance…' }, '') +
      '<p class="muted petit">Pensez à ouvrir le partage du document à Marie-Pauline.</p>',
      function (form) {
        var d = PA.valeurs(form);
        return PA.appeler('demander', { projet_id: p.id, type: 'Relecture de thèse', lien: d.lien, texte: d.texte }).then(function () {
          return PA.appeler('enregistrer', { table: 'documents', ligne: { projet_id: p.id, categorie: 'Manuscrit de thèse', titre: 'Manuscrit de thèse', lien: d.lien, date: new Date().toISOString().slice(0, 10) } });
        }).then(PA.puis('Demande de relecture envoyée'));
      }, { libelleOk: 'Envoyer' });
  }

  // ================= JOURNAL & IDÉES =================
  function ongletJournal(p) {
    var journal = de('journal', p.id).sort(function (a, b) { return b.date.localeCompare(a.date); });
    var idees = de('idees', p.id).sort(function (a, b) { return b.date.localeCompare(a.date); });
    var commun = oui(p.commun_thomas);
    var statuts = S.etat.listes.statutsIdee.filter(function (s) { return commun || (s !== 'À partager' && s !== 'Partagée'); });
    var h = '<section class="bloc">' + titreBloc('Idées');
    if (PA.admin()) h += '<p class="muted petit">' + (commun ? 'Projet commun avec Thomas : une idée marquée « À partager » est transmise à Benoît par Zita, comme une idée et non une décision.' : 'Projet indépendant : les idées restent ici, rien n’est envoyé à Benoît.') + '</p>';
    if (peut(p, 'relecteur')) h += '<form class="ajout" data-form="idee"><textarea name="texte" required maxlength="2000" placeholder="Une idée pour ce projet…"></textarea>' +
      '<div class="rangee">' + (PA.admin() && commun ? '<label class="case" style="margin:0;flex:1"><input type="checkbox" name="partager"> À partager avec Thomas</label>' : '<span class="espace"></span>') +
      '<button class="btn btn-plein">Ajouter</button></div></form>';
    h += idees.length ? idees.map(function (i) {
      var statut = PA.admin() ? '<select data-idee="' + esc(i.id) + '">' + PA.options(statuts.indexOf(i.statut) < 0 ? statuts.concat([i.statut]) : statuts, i.statut) + '</select>' : '<span class="puce">' + esc(i.statut) + '</span>';
      return '<div class="idee"><p class="txt">' + PA.liensHtml(i.texte) + '</p><div class="meta">' + statut + '<span>' + esc(i.auteur) + ' · ' + esc(PA.dateCourte(i.date)) + '</span>' +
        (i.partagee_le ? '<span>partagée le ' + esc(PA.dateCourte(i.partagee_le)) + '</span>' : '') +
        (PA.admin() ? bouton('data-suppr="idees" data-id="' + esc(i.id) + '"', 'Effacer') : '') + '</div></div>';
    }).join('') : vide('Aucune idée pour l’instant.');
    h += '</section><section class="bloc">' + titreBloc('Journal');
    if (peut(p, 'contributeur')) {
      var types = PA.admin() ? S.etat.listes.typesJournal : ['Remarque', 'Proposition'];
      h += '<form class="ajout" data-form="journal"><textarea name="texte" required maxlength="3000" placeholder="Ce qui a changé, une remarque, une proposition…"></textarea>' +
        '<div class="rangee"><select name="type">' + PA.options(types) + '</select><button class="btn btn-plein">Noter</button></div></form>';
    }
    h += journal.length ? '<ol class="chrono">' + journal.map(function (j) {
      return '<li><div class="quand">' + esc(PA.dateCourte(j.date)) + '</div><div><div class="type">' + esc(j.type) + ' <span class="qui">· ' + esc(j.auteur) + '</span>' +
        (PA.admin() ? ' ' + bouton('data-suppr="journal" data-id="' + esc(j.id) + '"', 'Effacer') : '') + '</div><p class="txt">' + PA.liensHtml(j.texte) + '</p></div></li>';
    }).join('') + '</ol>' : vide('Le journal est vide.');
    return h + '</section>';
  }

  // ================= Événements du panneau =================
  $('p-contenu').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var f = ev.target, quoi = f.getAttribute('data-form'), pid = S.projetOuvert;
    var envoi;
    if (quoi === 'idee') envoi = PA.appeler('ajouterIdee', { projet_id: pid, texte: f.texte.value, statut: f.partager && f.partager.checked ? 'À partager' : '' });
    else if (quoi === 'journal') envoi = PA.appeler('ajouterJournal', { projet_id: pid, texte: f.texte.value, type: f.type.value });
    else if (quoi === 'question') envoi = PA.appeler('demander', { projet_id: pid, type: f.type.value, texte: f.texte.value });
    if (envoi) envoi.then(PA.puis({ idee: 'Idée ajoutée', journal: 'Noté au journal', question: 'Message envoyé' }[quoi])).catch(PA.echec);
  });
  $('p-contenu').addEventListener('change', function (ev) {
    var s;
    if ((s = ev.target.closest('[data-idee]'))) {
      PA.appeler('statutIdee', { id: s.getAttribute('data-idee'), statut: s.value }).then(PA.puis('Idée : ' + s.value)).catch(function (e) { PA.toast(e.message); PA.rendre(); });
    } else if (ev.target.id === 'choix-version') { S.version = parseInt(ev.target.value, 10); PA.rendrePanneau(); }
  });
  $('p-contenu').addEventListener('click', function (ev) {
    var b, p = PA.projet(S.projetOuvert); if (!p) return;
    function a(n) { return b.getAttribute(n); }
    if ((b = ev.target.closest('[data-donner-acces]'))) { PA.fenetreDonnerAcces(a('data-donner-acces')); return; }
    if ((b = ev.target.closest('[data-acces-projet]'))) { PA.fenetreAccesProjet(p.id); return; }
    if ((b = ev.target.closest('[data-fichier-dl]'))) { PA.ouvrirFichier(a('data-fichier-dl')); return; }
    if ((b = ev.target.closest('[data-suppr]'))) {
      if (!confirm('Effacer ?')) return;
      PA.appeler('supprimer', { table: a('data-suppr'), id: a('data-id') }).then(PA.puis()).catch(PA.echec); return;
    }
    if ((b = ev.target.closest('[data-ajout]'))) {
      var t = a('data-ajout'), base = { projet_id: p.id };
      if (t === 'taches') base.statut = 'À faire';
      if (t === 'auteurs') base.ordre = String(de('auteurs', p.id).length + 1);
      if (t === 'cibles') base.rang = String(de('cibles', p.id).length + 1);
      PA.fenetreLigne(t, base); return;
    }
    if (ev.target.closest('[data-ajout-doc]')) { PA.fenetreLigne('documents', { projet_id: p.id, categorie: 'Drive de travail', date: new Date().toISOString().slice(0, 10) }); return; }
    if ((b = ev.target.closest('[data-faite]'))) { fenetreTacheFaite(PA.ligne('taches', a('data-faite'))); return; }
    if ((b = ev.target.closest('[data-valider]'))) { PA.appeler('tacheFaite', { id: a('data-valider'), valider: true }).then(PA.puis('Tâche validée')).catch(PA.echec); return; }
    if (ev.target.closest('[data-synthese]')) {
      PA.fenetre('Synthèse de la littérature', PA.champ({ n: 'synthese', l: 'Grandes idées (paragraphes, listes avec « - »)', t: 'textarea', grand: true }, p.synthese),
        function (form) { return PA.appeler('synthese', { projet_id: p.id, synthese: PA.valeurs(form).synthese }).then(PA.puis('Synthèse enregistrée')); }, { large: true });
      return;
    }
    if (ev.target.closest('[data-revue-zita]')) {
      PA.appeler('demander', { projet_id: p.id, type: 'Revue de littérature', texte: 'Revue de la littérature sur le sujet du projet et les sujets connexes : synthèse des grandes idées et articles à inclure.' })
        .then(PA.puis('Revue demandée à Zita')).catch(PA.echec); return;
    }
    if (ev.target.closest('[data-ajout-biblio]')) { fenetreAjoutBiblio(p); return; }
    if (ev.target.closest('[data-biblio-mienne]')) { fenetreBiblioMienne(p); return; }
    if (ev.target.closest('[data-copier-biblio]')) {
      PA.copier(de('biblio', p.id).filter(function (x) { return oui(x.inclus); }).map(function (x, i) { return (i + 1) + '. ' + PA.vancouver(x); }).join('\n')); return;
    }
    if ((b = ev.target.closest('[data-inclure]'))) {
      var r = PA.ligne('biblio', a('data-inclure')), l = {}; for (var k in r) l[k] = r[k];
      l.inclus = oui(r.inclus) ? 'non' : 'oui';
      PA.appeler('enregistrer', { table: 'biblio', ligne: l }).then(PA.puis()).catch(PA.echec); return;
    }
    if (ev.target.closest('[data-analyse]')) {
      PA.fenetre('Lancer une analyse', PA.champ({ n: 'texte', l: 'Analyse demandée à Zita', t: 'textarea', grand: true, requis: true, ph: 'Données (lien Drive, sans patient identifiable), critère principal, tests, figures attendues…' }, ''),
        function (form) { return PA.appeler('demander', { projet_id: p.id, type: 'Analyse', texte: PA.valeurs(form).texte }).then(PA.puis('Analyse demandée à Zita')); }, { libelleOk: 'Demander' });
      return;
    }
    if (ev.target.closest('[data-composer]')) { fenetreComposer(p); return; }
    if (ev.target.closest('[data-article-nouveau]')) { fenetreArticle(p, false); return; }
    if (ev.target.closest('[data-article-modifier]')) { fenetreArticle(p, true); return; }
    if (ev.target.closest('[data-article-export]')) { exporterArticle(p); return; }
    if (ev.target.closest('[data-regenerer]')) {
      PA.appeler('demander', { projet_id: p.id, type: 'Régénération article', texte: 'Régénérer la version ' + derniereVersion(p.id) + ' en intégrant les commentaires acceptés.' })
        .then(PA.puis('Régénération demandée à Zita')).catch(PA.echec); return;
    }
    if ((b = ev.target.closest('[data-commenter]'))) { fenetreCommenter(p, a('data-commenter'), ''); return; }
    if ((b = ev.target.closest('[data-comm-statut]'))) {
      var st = a('data-comm-statut'), id = a('data-id');
      if (st === 'Rejeté') {
        PA.fenetre('Rejeter le commentaire', PA.champ({ n: 'reponse', l: 'Réponse (facultative)', t: 'textarea' }, ''),
          function (form) { return PA.appeler('statutCommentaire', { id: id, statut: st, reponse: PA.valeurs(form).reponse }).then(PA.puis('Commentaire rejeté')); }, { libelleOk: 'Rejeter' });
      } else PA.appeler('statutCommentaire', { id: id, statut: st }).then(PA.puis('Commentaire : ' + st.toLowerCase())).catch(PA.echec);
      return;
    }
    if ((b = ev.target.closest('mark[data-comm]'))) {
      var c = $('p-contenu').querySelector('[data-comm-id="' + a('data-comm') + '"]');
      if (c) { c.scrollIntoView({ behavior: 'smooth', block: 'center' }); c.classList.add('eclair'); setTimeout(function () { c.classList.remove('eclair'); }, 1200); }
      return;
    }
    if ((b = ev.target.closest('[data-repondre]'))) { fenetreRepondre(PA.ligne('demandes', a('data-repondre'))); return; }
    if ((b = ev.target.closest('[data-traitee]'))) { PA.appeler('repondreDemande', { id: a('data-traitee'), statut: 'Traitée' }).then(PA.puis('Traitée')).catch(PA.echec); return; }
    if (ev.target.closest('[data-relecture-these]')) { fenetreRelectureThese(p); return; }
    if (ev.target.closest('a')) return;
    if ((b = ev.target.closest('[data-modif]'))) {
      var r2 = PA.ligne(a('data-modif'), a('data-id'));
      if (r2) PA.fenetreLigne(a('data-modif'), r2);
    }
  });

  // ================= Projet : créer / modifier =================
  PA.fenetreProjet = function (p) {
    var nouveau = !p;
    p = p || { type: 'Étude originale', statut: 'Idée', commun_thomas: 'non', aveugle: 'non' };
    var L = S.etat.listes;
    var h = PA.grille([
      { n: 'titre', l: 'Titre court (carte)', requis: true },
      { n: 'titre_long', l: 'Titre de l’étude', t: 'textarea' },
      { n: 'type', l: 'Type', liste: L.types, demi: true }, { n: 'statut', l: 'Statut', liste: L.statuts, demi: true },
      { n: 'etape', l: 'Étape en cours', ph: 'Ce qui se passe maintenant' },
      { n: 'porteur', l: 'Porteur', ph: 'Interne, thésard, co-auteur principal' },
      { n: 'description', l: 'Résumé', t: 'textarea', grand: true },
      { n: 'liens', l: 'Liens de travail', t: 'textarea', ph: 'Un lien par ligne, éventuellement « Nom | https://… » (dossier Drive, données…)' },
      { n: 'commun_thomas', l: 'Projet commun avec Thomas (Zita peut en parler à Benoît)', t: 'case' },
      { n: 'aveugle', l: 'Lecture en aveugle en cours', t: 'case' }], p) +
      '<p class="muted petit">Aucune donnée de patient : ni nom, ni IPP, ni date de naissance, ni numéro d’examen.</p>';
    PA.fenetre(nouveau ? 'Nouveau projet' : 'Modifier le projet', h, function (form) {
      var d = PA.valeurs(form); d.id = p.id || '';
      return PA.appeler('enregistrerProjet', d).then(function (rep) {
        if (nouveau && rep.id) PA.ouvrirPanneau(rep.id); else PA.rendre();
        PA.toast('Projet enregistré');
      });
    }, { large: true });
  };

  // ================= Accès et participants =================
  var DROITS = [{ v: 'lecture', n: 'Lecture : voit l’avancement, les documents, les résultats, l’article' },
    { v: 'relecteur', n: 'Relecteur : peut aussi commenter l’article et poser des questions' },
    { v: 'contributeur', n: 'Contributeur (interne) : dépose documents et résultats, réalise ses tâches' },
    { v: '', n: 'Aucun accès' }];
  var DROITS_COURTS = [{ v: '', n: 'Aucun' }, { v: 'lecture', n: 'Lecture' }, { v: 'relecteur', n: 'Relecteur' }, { v: 'contributeur', n: 'Contributeur' }];

  PA.fenetreDonnerAcces = function (auteurId) {
    var a = PA.ligne('auteurs', auteurId); if (!a) return;
    var p = PA.projet(a.projet_id);
    var acc = (S.etat.acces || []).filter(function (x) { return x.projet_id === p.id && x.participant_id === a.participant_id; })[0];
    var parts = (S.etat.participants || []).filter(function (u) { return u.role !== 'admin'; });
    var h = '';
    if (!a.participant_id) h += '<label class="champ">Compte<select name="participant_id">' +
      PA.options(parts.map(function (u) { return { v: u.id, n: u.nom + (u.actif ? '' : ' (désactivé)') }; }), '', 'Créer un compte pour ' + a.nom) + '</select></label>';
    h += '<label class="champ">Droit sur « ' + esc(p.titre) + ' »<select name="droit">' + PA.options(DROITS, acc ? acc.droit : 'relecteur') + '</select></label>' +
      '<p class="muted petit">Un co-auteur peut rester sans accès : il figure quand même dans la liste des auteurs.</p>';
    PA.fenetre('Accès pour ' + a.nom, h, function (form) {
      var d = PA.valeurs(form), pid = a.participant_id || d.participant_id;
      var etape = pid ? PA.appeler('enregistrerParticipant', { id: pid, nom: PA.nomDe(pid), email: emailDe(pid) || a.email, auteur_id: a.id, actif: 'oui' })
        : PA.appeler('enregistrerParticipant', { nom: a.nom, email: a.email, auteur_id: a.id });
      return etape.then(function (rep) {
        return PA.appeler('definirAcces', { participant_id: pid || rep.id, projet_id: p.id, droit: d.droit }).then(function () {
          PA.rendre();
          if (rep.code) { PA.montrerCode(a.nom, rep.code); return true; }
          PA.toast(d.droit ? 'Accès : ' + d.droit : 'Accès retiré');
        });
      });
    });
  };
  function emailDe(id) { var u = (S.etat.participants || []).filter(function (x) { return x.id === id; })[0]; return u ? u.email : ''; }

  PA.fenetreAccesProjet = function (pid) {
    var p = PA.projet(pid), parts = (S.etat.participants || []).filter(function (u) { return u.role !== 'admin'; });
    var droitDe = {}; (S.etat.acces || []).filter(function (a) { return a.projet_id === pid; }).forEach(function (a) { droitDe[a.participant_id] = a.droit; });
    var h = parts.length ? parts.map(function (u) {
      return '<div class="ligne-participant"><span class="nom">' + esc(u.nom) + '</span><select name="acc_' + esc(u.id) + '" style="width:auto">' + PA.options(DROITS_COURTS, droitDe[u.id] || '') + '</select></div>';
    }).join('') : vide('Aucun participant. Créez-en un depuis la liste des auteurs ou le bouton Participants.');
    PA.fenetre('Accès à « ' + p.titre + ' »', h, parts.length ? function (form) {
      var d = PA.valeurs(form), suite = Promise.resolve();
      parts.forEach(function (u) {
        var v = d['acc_' + u.id] || '';
        if (v !== (droitDe[u.id] || '')) suite = suite.then(function () { return PA.appeler('definirAcces', { participant_id: u.id, projet_id: pid, droit: v }); });
      });
      return suite.then(PA.puis('Accès mis à jour'));
    } : null);
  };

  PA.fenetreParticipants = function () {
    var parts = S.etat.participants || [];
    var nb = {}; (S.etat.acces || []).forEach(function (a) { nb[a.participant_id] = (nb[a.participant_id] || 0) + 1; });
    PA.fenetre('Participants', parts.map(function (u) {
      return '<div class="ligne-participant"><div><div class="nom">' + esc(u.nom) + (u.actif ? '' : ' <span class="puce">désactivé</span>') + '</div>' +
        '<div class="muted petit">' + (u.role === 'admin' ? 'Coordinatrice · tous les projets' : (nb[u.id] || 0) + ' projet(s)') + '</div></div>' +
        (u.role === 'admin' ? '' : '<button type="button" class="btn" data-participant="' + esc(u.id) + '">Modifier</button>') + '</div>';
    }).join('') + '<p style="margin-top:14px"><button type="button" class="btn" data-participant="">Nouveau participant</button></p>', null);
  };
  $('fenetre-contenu').addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-participant]'); if (b) fenetreParticipant(b.getAttribute('data-participant'));
  });
  function fenetreParticipant(id) {
    var u = id ? (S.etat.participants || []).filter(function (x) { return x.id === id; })[0] : { actif: true };
    var droitDe = {}; (S.etat.acces || []).filter(function (a) { return a.participant_id === id; }).forEach(function (a) { droitDe[a.projet_id] = a.droit; });
    var h = '<label class="champ">Nom<input name="nom" required value="' + esc(u.nom) + '"></label>' +
      '<label class="champ">E-mail (facultatif)<input name="email" type="email" value="' + esc(u.email) + '"></label>' +
      (id ? '<label class="case"><input type="checkbox" name="actif"' + (u.actif ? ' checked' : '') + '> Compte actif</label>' +
        '<label class="case"><input type="checkbox" name="nouveauCode"> Générer un nouveau code (l’ancien ne marchera plus)</label>' : '') +
      '<p class="etiquette" style="margin:16px 0 4px">Projets ouverts</p>' +
      S.etat.projets.map(function (p) {
        return '<div class="ligne-participant"><span class="petit">' + esc(p.titre) + '</span><select name="acc_' + esc(p.id) + '" style="width:auto">' + PA.options(DROITS_COURTS, droitDe[p.id] || '') + '</select></div>';
      }).join('');
    PA.fenetre(id ? u.nom : 'Nouveau participant', h, function (form) {
      var d = PA.valeurs(form);
      return PA.appeler('enregistrerParticipant', { id: id || '', nom: d.nom, email: d.email, actif: id ? d.actif : 'oui', nouveauCode: d.nouveauCode === 'oui' }).then(function (rep) {
        var uid = id || rep.id, suite = Promise.resolve();
        S.etat.projets.forEach(function (p) {
          var v = d['acc_' + p.id] || '';
          if (v !== (droitDe[p.id] || '')) suite = suite.then(function () { return PA.appeler('definirAcces', { participant_id: uid, projet_id: p.id, droit: v }); });
        });
        return suite.then(function () { PA.rendre(); if (rep.code) { PA.montrerCode(d.nom, rep.code); return true; } PA.toast('Participant enregistré'); });
      });
    }, { large: true });
  }
})();
