/* CAP-Recherche — connexion, accueil (cartes, Overview, SIGAPS), colonne latérale. */
(function () {
  'use strict';
  var S = PA.S, $ = PA.$, esc = PA.esc, oui = PA.oui, de = PA.de, info = PA.G.info;
  var CLE_CODE = 'proactif.code', CLE_ORDRE = 'proactif.ordre', CLE_EPINGLE = 'proactif.epingles';
  var JOURS_PROCHE = 21;

  // ---------- Connexion ----------
  function montrerConnexion() {
    $('vue-accueil').hidden = true;
    $('vue-projet').hidden = true;
    $('vue-connexion').hidden = false;
    $('note-demo').hidden = !PA.DEMO;
    $('code').value = '';
    setTimeout(function () { $('code').focus(); }, 50);
  }
  $('form-connexion').addEventListener('submit', function (e) {
    e.preventDefault();
    S.code = $('code').value.trim().toUpperCase().replace(/\s/g, '');
    $('erreur-connexion').textContent = '';
    PA.appeler('etat').then(function () { PA.lsSet(CLE_CODE, S.code); montrerAccueil(); })
      .catch(function (err) { S.code = null; $('erreur-connexion').textContent = err.message; });
  });
  $('btn-quitter').addEventListener('click', function () {
    PA.lsSet(CLE_CODE, null); S.code = null; S.etat = null; S.filtre = 'cours'; S.recherche = ''; $('recherche').value = '';
    PA.fermerProjet(true); montrerConnexion();
  });
  $('btn-actualiser').addEventListener('click', function () {
    PA.appeler('etat').then(PA.puis('À jour')).catch(PA.echec);
  });
  function montrerAccueil() {
    $('vue-connexion').hidden = true;
    $('vue-accueil').hidden = false;
    $('bandeau-demo').hidden = !PA.DEMO;
    PA.rendre();
    PA.depuisAdresse();
  }

  // ---------- Ordre et épingles ----------
  // MPT : enregistrés dans le Sheet. Participants : gardés sur leur appareil.
  function epingle(p) {
    if (PA.admin()) return oui(p.epingle);
    return (PA.lsGet(CLE_EPINGLE) || '').split(',').indexOf(p.id) >= 0;
  }
  function ordreLocal() { return (PA.lsGet(CLE_ORDRE) || '').split(',').filter(Boolean); }
  function rangOrdre(p) {
    if (PA.admin()) return parseFloat(p.ordre) || 9999;
    var i = ordreLocal().indexOf(p.id); return i < 0 ? 9999 : i;
  }
  function basculerEpingle(id) {
    var p = PA.projet(id);
    if (PA.admin()) { PA.appeler('epingler', { id: id, epingle: !epingle(p) }, { discret: true }).then(PA.puis()).catch(PA.echec); return; }
    var l = (PA.lsGet(CLE_EPINGLE) || '').split(',').filter(Boolean);
    l = l.indexOf(id) >= 0 ? l.filter(function (x) { return x !== id; }) : l.concat([id]);
    PA.lsSet(CLE_EPINGLE, l.join(',')); PA.rendre();
  }
  function enregistrerOrdre(ids) {
    if (PA.admin()) {
      var tous = S.etat.projets.slice().sort(function (a, b) { return rangOrdre(a) - rangOrdre(b); }).map(function (p) { return p.id; });
      var reste = tous.filter(function (id) { return ids.indexOf(id) < 0; });
      PA.appeler('ordonner', { ids: ids.concat(reste) }, { discret: true }).then(function () { PA.toast('Ordre enregistré'); }).catch(PA.echec);
    } else {
      PA.lsSet(CLE_ORDRE, ids.concat(ordreLocal().filter(function (id) { return ids.indexOf(id) < 0; })).join(','));
    }
  }

  // ---------- Filtres ----------
  var FILTRES = [
    { id: 'cours', nom: 'En cours' },
    { id: 'archives', nom: 'Archivés' },
    { id: 'overview', nom: 'Overview' },
    { id: 'sigaps', nom: 'SIGAPS', admin: true }
  ];
  function archive(p) { return p.statut === 'Publié' || p.statut === 'Abandonné'; }
  function nouveau(p) { return p.nouveau === 'oui'; }
  $('filtres').addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-filtre]'); if (!b) return;
    S.filtre = b.getAttribute('data-filtre'); PA.rendre();
  });
  var minuterie;
  $('recherche').addEventListener('input', function () {
    var v = this.value.trim();
    clearTimeout(minuterie); minuterie = setTimeout(function () { S.recherche = v; PA.rendre(); }, 120);
  });

  // Recherche : sujet (titre, résumé, étape, type) ou participant (auteurs, porteur, comptes).
  function correspond(p, q) {
    var noms = de('auteurs', p.id).map(function (a) { return a.nom; });
    (S.etat.acces || []).forEach(function (a) { if (a.projet_id === p.id) noms.push(PA.nomDe(a.participant_id)); });
    de('taches', p.id).forEach(function (t) { noms.push(PA.nomDe(t.participant_id)); });
    var tout = [p.titre, p.titre_long, p.description, p.etape, p.type, p.statut, p.porteur].concat(noms).join(' ');
    return sansAccent(tout).indexOf(sansAccent(q)) >= 0;
  }
  function sansAccent(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }

  // ---------- Rendu général ----------
  function rendre() {
    if (!S.etat) return;
    var e = S.etat;
    $('bonjour').textContent = PA.admin() ? 'MPT · tous les projets' : e.me.nom;
    $('btn-participants').hidden = !PA.admin();
    var filtres = FILTRES.filter(function (f) { return !f.admin || PA.admin(); });
    if (!filtres.some(function (f) { return f.id === S.filtre; })) S.filtre = 'cours';
    $('filtres').innerHTML = filtres.map(function (f) {
      var n = f.id === 'cours' ? e.projets.filter(function (p) { return !archive(p); }).length : f.id === 'archives' ? e.projets.filter(archive).length : '';
      return '<button class="segment" role="tab" data-filtre="' + f.id + '" aria-selected="' + (f.id === S.filtre) + '">' +
        esc(f.nom) + (n !== '' ? '<span class="nb">' + n + '</span>' : '') + '</button>';
    }).join('');
    $('btn-nouveau').hidden = !PA.admin() || S.filtre === 'sigaps';
    $('recherche').hidden = S.filtre === 'sigaps';

    var vue = $('vue-principale');
    if (S.recherche) vue.innerHTML = vueRecherche();
    else if (S.filtre === 'overview') vue.innerHTML = vueOverview();
    else if (S.filtre === 'sigaps') vue.innerHTML = vueSigaps();
    else vue.innerHTML = vueCartes(S.filtre === 'archives');
    activerTri();
    rendreLaterale();
    if (S.projetOuvert) PA.rendreProjet();
  }
  PA.surRendu(rendre);

  // ---------- Cartes ----------
  function carte(p, deplacable) {
    var ech = PA.prochaineEcheance(p.id), j = ech ? PA.joursAvant(ech.date) : null;
    var auteurs = de('auteurs', p.id).sort(PA.parNum('ordre'));
    var taches = de('taches', p.id), faites = taches.filter(function (t) { return t.statut !== 'À faire'; }).length;
    var attente = de('demandes', p.id).filter(function (q) { return q.statut !== 'Traitée' && ['Question', 'Aide', 'Relecture de thèse'].indexOf(q.type) >= 0; }).length +
      de('taches', p.id).filter(function (t) { return t.statut === 'Terminée' || t.statut === 'Aide demandée'; }).length;
    var flags = '';
    if (oui(p.aveugle)) flags += '<span class="puce aveugle">Aveugle</span>';
    if (attente && PA.investigateur(p)) flags += '<span class="puce info">' + attente + ' à traiter</span>';
    var cls = j === null ? '' : j < 0 ? 'retard' : j <= 14 ? 'urgent' : j <= 45 ? 'bientot' : '';
    return '<article class="carte' + (nouveau(p) ? ' nouveau' : '') + '" data-projet="' + esc(p.id) + '" tabindex="0">' +
      '<div class="carte-haut"><span class="surtitre">' + (nouveau(p) ? '<span class="puce neuf">Nouveau</span> ' : '') + esc(p.type) + '</span>' +
      '<span class="carte-outils">' + (deplacable ? '<span class="poignee" title="Déplacer" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg></span>' : '') +
      '<button class="epingle' + (epingle(p) ? ' actif' : '') + '" data-epingle="' + esc(p.id) + '" title="' + (epingle(p) ? 'Désépingler' : 'Épingler en haut') + '" aria-label="Épingler">' +
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="' + (epingle(p) ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M9 3h6l-1 6 4 4H6l4-4z"/><path d="M12 13v8"/></svg></button></span></div>' +
      '<h3>' + esc(p.titre) + '</h3>' +
      (nouveau(p) && p.nouveaute ? '<p class="carte-neuf">' + esc(p.nouveaute) + '</p>' : '') +
      '<p class="carte-etape">' + esc(p.etape || '—') + '</p>' +
      '<div class="carte-prog"' + info([p.statut, Math.round(PA.avancement(p) * 100) + ' % des étapes']) + '><span style="width:' + Math.round(PA.avancement(p) * 100) + '%"></span></div>' +
      '<div class="carte-bas"><span class="puce point ' + couleurStatut(p.statut) + '">' + esc(p.statut) + '</span>' +
      (ech ? '<span class="puce ' + cls + '"' + info([ech.evenement, PA.dateCourte(ech.date, true), PA.delai(ech.date)]) + '>' + esc(PA.dateCourte(ech.date)) + '</span>' : '') +
      (taches.length ? '<span class="puce">' + faites + '/' + taches.length + ' tâches</span>' : '') + flags + '</div>' +
      (auteurs.length ? '<div class="avatars">' + auteurs.slice(0, 6).map(function (a) { return '<span title="' + esc(a.nom) + '">' + esc(PA.initiales(a.nom)) + '</span>'; }).join('') +
        (auteurs.length > 6 ? '<span>+' + (auteurs.length - 6) + '</span>' : '') + '</div>' : '') +
      '</article>';
  }
  function couleurStatut(s) {
    if (['Accepté', 'Publié'].indexOf(s) >= 0) return 'ok';
    if (s === 'Refusé — à resoumettre') return 'urgent';
    if (['Soumis', 'En révision'].indexOf(s) >= 0) return 'info';
    return '';
  }
  PA.couleurStatut = couleurStatut;

  function vueCartes(archives) {
    var liste = S.etat.projets.filter(function (p) { return archives ? archive(p) : !archive(p); });
    if (!liste.length) return '<p class="vide">' + (archives ? 'Aucun projet archivé (publié ou abandonné) pour l’instant.' : 'Aucun projet en cours.') + '</p>';
    if (archives) return '<div class="cartes">' + liste.sort(function (a, b) { return String(b.maj).localeCompare(String(a.maj)); }).map(function (p) { return carte(p, false); }).join('') + '</div>';
    // Nouveautés depuis la dernière visite : en tête, une seule fois.
    var neufs = liste.filter(nouveau).sort(function (a, b) { return String(b.activite).localeCompare(String(a.activite)); });
    liste = liste.filter(function (p) { return !nouveau(p); });
    var epingles = liste.filter(epingle).sort(function (a, b) { return rangOrdre(a) - rangOrdre(b); });
    var reste = liste.filter(function (p) { return !epingle(p); });
    var proches = reste.filter(function (p) {
      var e = PA.prochaineEcheance(p.id); if (!e) return false;
      var j = PA.joursAvant(e.date); return j !== null && j <= JOURS_PROCHE;
    }).sort(function (a, b) { return PA.prochaineEcheance(a.id).date.localeCompare(PA.prochaineEcheance(b.id).date); });
    var autres = reste.filter(function (p) { return proches.indexOf(p) < 0; })
      .sort(function (a, b) { return (a.statut === 'En pause') - (b.statut === 'En pause') || rangOrdre(a) - rangOrdre(b); });
    var h = '';
    if (neufs.length) h += '<h2 class="groupe">Nouveautés <span class="muted">· depuis votre dernière visite du projet</span></h2><div class="cartes">' + neufs.map(function (p) { return carte(p, false); }).join('') + '</div>';
    if (epingles.length) h += '<h2 class="groupe">Épinglés</h2><div class="cartes triable" data-groupe="epingles">' + epingles.map(function (p) { return carte(p, true); }).join('') + '</div>';
    if (proches.length) h += '<h2 class="groupe">Échéance proche <span class="muted">· moins de ' + JOURS_PROCHE + ' jours ou dépassée</span></h2><div class="cartes">' + proches.map(function (p) { return carte(p, false); }).join('') + '</div>';
    h += '<h2 class="groupe">' + (neufs.length || epingles.length || proches.length ? 'Autres projets' : 'Projets') + ' <span class="muted">· glisser pour réordonner</span></h2>' +
      '<div class="cartes triable" data-groupe="autres">' + autres.map(function (p) { return carte(p, true); }).join('') + '</div>';
    return h;
  }

  function vueRecherche() {
    var q = S.recherche, liste = S.etat.projets.filter(function (p) { return correspond(p, q); });
    return '<h2 class="groupe">' + liste.length + ' résultat' + (liste.length > 1 ? 's' : '') + ' pour « ' + esc(q) + ' »</h2>' +
      (liste.length ? '<div class="cartes">' + liste.map(function (p) { return carte(p, false); }).join('') + '</div>' : '<p class="vide">Aucun projet ne correspond (sujet ou participant).</p>');
  }

  function activerTri() {
    if (!window.Sortable) return;
    Array.prototype.forEach.call(document.querySelectorAll('.cartes.triable'), function (el) {
      Sortable.create(el, {
        handle: '.poignee', animation: 160, ghostClass: 'fantome', delay: 0,
        onEnd: function () {
          var ids = [];
          Array.prototype.forEach.call(document.querySelectorAll('.cartes.triable .carte'), function (c) { ids.push(c.getAttribute('data-projet')); });
          enregistrerOrdre(ids);
        }
      });
    });
  }

  $('vue-principale').addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-epingle]');
    if (b) { ev.stopPropagation(); basculerEpingle(b.getAttribute('data-epingle')); return; }
    if (ev.target.closest('.poignee')) return;
    if ((b = ev.target.closest('[data-export]'))) { exporter(b.getAttribute('data-export')); return; }
    if ((b = ev.target.closest('[data-pub]'))) { PA.fenetreLigne('publications', PA.ligne('publications', b.getAttribute('data-pub'))); return; }
    if (ev.target.closest('#btn-pub-ajout')) { fenetreAjoutPublication(); return; }
    if (ev.target.closest('#btn-sigaps-maj')) { demanderSigaps(); return; }
    var c = ev.target.closest('[data-projet]');
    if (c && !ev.target.closest('a')) PA.ouvrirProjet(c.getAttribute('data-projet'));
  });
  $('vue-principale').addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter' && ev.target.classList.contains('carte')) PA.ouvrirProjet(ev.target.getAttribute('data-projet'));
  });
  $('btn-nouveau').addEventListener('click', function () { PA.fenetreProjet(null); });
  $('btn-participants').addEventListener('click', function () { PA.fenetreParticipants(); });

  // ---------- Overview ----------
  function vueOverview() {
    var actifs = S.etat.projets.filter(function (p) { return !archive(p); });
    if (!actifs.length) return '<p class="vide">Aucun projet en cours.</p>';
    var auj = Date.now();
    function enRetard(p) { return de('echeances', p.id).some(function (e) { return e.statut === 'À faire' && e.date && PA.joursAvant(e.date) < 0; }); }
    function silencieux(p) { return p.maj && (auj - new Date(p.maj).getTime()) / 864e5 > 45; }
    var nbRetard = actifs.filter(enRetard).length;
    var nbSoumis = actifs.filter(function (p) { return ['Soumis', 'En révision', 'Accepté'].indexOf(p.statut) >= 0; }).length;
    var nbSilence = actifs.filter(silencieux).length;
    var tuiles = '<div class="tuiles">' +
      tuile(actifs.length, 'projets en cours') +
      tuile(nbRetard, 'en retard', nbRetard ? 'critique' : '', 'Au moins une échéance dépassée non faite') +
      tuile(nbSoumis, 'soumis ou en révision') +
      tuile(nbSilence, 'sans activité depuis 45 j', nbSilence ? 'attention' : '') + '</div>';

    // Répartition par étape
    var parEtape = PA.ETAPES.slice(0, -1).map(function (e) {
      var l = actifs.filter(function (p) { return PA.rangEtape(p.statut) === PA.ETAPES.indexOf(e) && p.statut !== 'En pause'; });
      return { nom: e, valeur: l.length, detail: l.map(function (p) { return p.titre; }).slice(0, 4).join(' · ') + (l.length > 4 ? '…' : '') };
    });
    var pause = actifs.filter(function (p) { return p.statut === 'En pause'; }).length;
    if (pause) parEtape.push({ nom: 'En pause', valeur: pause });

    // Frise : projets triés par urgence
    var debut = new Date(); debut.setMonth(debut.getMonth() - 2); debut.setDate(1);
    var fin = new Date(); fin.setMonth(fin.getMonth() + 7); fin.setDate(1);
    var lignes = actifs.map(function (p) {
      var m = de('echeances', p.id).filter(function (e) { return e.date && e.statut === 'À faire'; }).map(function (e) {
        return { date: e.date, genre: 'echeance', etat: PA.G.etatEcheance(e.date), libelle: e.evenement, detail: e.nature };
      });
      de('soumissions', p.id).forEach(function (s) {
        if (s.date_soumission) m.push({ date: s.date_soumission, genre: 'soumission', libelle: 'Soumis : ' + s.revue });
        if (s.date_decision) m.push({ date: s.date_decision, genre: 'soumission', libelle: s.revue + ' : ' + s.decision });
      });
      var j = de('journal', p.id).sort(function (a, b) { return b.date.localeCompare(a.date); })[0];
      if (j) m.push({ date: j.date.slice(0, 10), genre: 'journal', libelle: 'Dernière activité', detail: j.type + ' : ' + j.texte.slice(0, 80) });
      var prochaine = PA.prochaineEcheance(p.id);
      return { id: p.id, nom: p.titre, statut: p.statut, progres: PA.avancement(p), marqueurs: m,
        alerte: enRetard(p) ? 'retard' : silencieux(p) ? 'silence' : '',
        tri: enRetard(p) ? -1e9 : prochaine ? PA.enDate(prochaine.date).getTime() : 9e12 };
    }).sort(function (a, b) { return a.tri - b.tri; });

    return tuiles +
      '<section class="bloc-graphe"><h2>Où en sont les projets</h2><p class="muted petit">Nombre de projets en cours à chaque étape.</p>' + PA.G.barresH(parEtape, { unite: 'projet(s)' }) + '</section>' +
      '<section class="bloc-graphe"><h2>Frise des échéances</h2><p class="muted petit">Les projets en retard d’abord, puis par échéance la plus proche. Survolez un repère pour le détail, cliquez sur une ligne pour ouvrir le projet.</p>' +
      PA.G.frise(lignes, debut, fin) + '</section>';
  }
  function tuile(n, libelle, cls, detail) {
    return '<div class="tuile ' + (cls || '') + '"' + (detail ? info([libelle, detail]) : '') + '><span class="tuile-n">' + n + '</span><span class="tuile-l">' + esc(libelle) + '</span></div>';
  }

  // ---------- SIGAPS ----------
  function vueSigaps() {
    var pubs = (S.etat.publications || []).slice().sort(function (a, b) { return String(b.annee).localeCompare(String(a.annee)); });
    var total = 0, connus = 0, premier = 0;
    pubs.forEach(function (p) {
      if (p.points) { total += parseFloat(p.points); connus++; }
      var r = parseInt(p.rang, 10), n = parseInt(p.nb_auteurs, 10);
      if (r === 1 || (n && r === n)) premier++;
    });
    var annees = {};
    pubs.forEach(function (p) { if (p.annee) { annees[p.annee] = annees[p.annee] || { n: 0, pts: 0 }; annees[p.annee].n++; annees[p.annee].pts += parseFloat(p.points) || 0; } });
    var cles = Object.keys(annees).sort();
    var parAn = cles.map(function (a) { return { nom: a, valeur: connus ? annees[a].pts : annees[a].n, detail: annees[a].n + ' publication(s)' }; });
    var officiels = pubs.filter(function (p) { return p.source === 'SIGAPS'; }).length;
    var releve = (pubs.map(function (p) { var m = /relevé (\d\d\/\d\d\/\d{4})/.exec(p.note || ''); return m ? m[1] : ''; }).filter(Boolean)[0]) || '';
    var sigapsDem = (S.etat.demandes || []).filter(function (q) { return q.type === 'Analyse' && /SIGAPS/i.test(q.texte) && q.statut !== 'Traitée'; }).length;

    return '<div class="sigaps-tete"><div><h2>Bibliographie et score SIGAPS</h2>' +
      '<p class="muted petit">Points estimés : coefficient de rang (1er ou dernier 4, 2e ou avant-dernier 3, 3e 2, autres 1) × catégorie de la revue (A 8, B 6, C 4, D 3, E 2, NC 1). Les chiffres officiels sont ceux de SIGAPS.</p></div>' +
      '<div class="boutons"><button class="btn" id="btn-sigaps-maj"' + (sigapsDem ? ' disabled' : '') + '>' + (sigapsDem ? 'Relevé SIGAPS demandé' : 'Relever mon SIGAPS') + '</button>' +
      '<button class="btn btn-plein" id="btn-pub-ajout">Ajouter une publication</button></div></div>' +
      '<div class="tuiles">' + tuile(pubs.length, 'publications') + tuile(connus ? Math.round(total) : '—', officiels === connus && connus ? 'points SIGAPS' : 'points SIGAPS (estimés)', '', officiels === connus && connus ? 'Relevé sur SIGAPS' + (releve ? ' le ' + releve : '') : connus + ' publication(s) avec catégorie connue') +
      tuile(premier, 'en 1er ou dernier auteur') + tuile(pubs.length - connus, 'sans catégorie', pubs.length - connus ? 'attention' : '', 'À compléter depuis SIGAPS') + '</div>' +
      (parAn.length ? '<section class="bloc-graphe"><h2>' + (connus ? 'Points par année' : 'Publications par année') + '</h2>' + PA.G.barresV(parAn, { unite: connus ? 'points' : 'publication(s)' }) + '</section>' : '') +
      '<section class="bloc-graphe"><div class="titre-section"><h2>Exporter</h2></div><p class="muted petit">Pour un CV ou un dossier : liste numérotée au format Vancouver, ou fichiers pour Zotero / EndNote.</p>' +
      '<div class="boutons"><button class="btn" data-export="vancouver">Copier la liste (Vancouver)</button><button class="btn" data-export="cv">Liste imprimable</button>' +
      '<button class="btn" data-export="ris">RIS</button><button class="btn" data-export="bibtex">BibTeX</button><button class="btn" data-export="csv">Tableur (CSV)</button></div></section>' +
      '<section class="bloc-graphe"><h2>Publications</h2>' + (pubs.length ? '<div class="defile"><table class="tableau empile"><thead><tr><th>Année</th><th>Publication</th><th>Rang</th><th>Cat.</th><th>Points</th></tr></thead><tbody>' +
      pubs.map(function (p) {
        var lien = p.doi ? 'https://doi.org/' + p.doi : p.pmid ? 'https://pubmed.ncbi.nlm.nih.gov/' + p.pmid + '/' : '';
        return '<tr class="cliquable" data-pub="' + esc(p.id) + '"><td class="num">' + esc(p.annee) + '</td><td><strong>' + esc(p.titre) + '</strong>' +
          '<div class="sec">' + esc(p.revue) + (p.type_pub ? ' · ' + esc(p.type_pub) : '') + (lien ? ' · <a href="' + esc(lien) + '" target="_blank" rel="noopener noreferrer">lien</a>' : '') + '</div></td>' +
          '<td class="num">' + esc(p.rang ? p.rang + '/' + (p.nb_auteurs || '?') : '—') + '</td><td>' + esc(p.categorie || '?') + '</td><td class="num">' + esc(p.points || '—') + '</td></tr>';
      }).join('') + '</tbody></table></div>' : '<p class="muted petit">Aucune publication.</p>') + '</section>';
  }

  function demanderSigaps() {
    PA.appeler('demander', { projet_id: '', type: 'Analyse', texte: 'SIGAPS : relever mes publications, catégories et points sur le site SIGAPS et mettre à jour l’onglet publications.' })
      .then(PA.puis('Demande envoyée à Zita')).catch(PA.echec);
  }

  function fenetreAjoutPublication() {
    PA.fenetre('Ajouter une publication',
      '<label class="champ">PMID ou DOI<input name="ident" placeholder="41242318 ou 10.1016/j.ejrad…"></label>' +
      '<p class="muted petit">La fiche est remplie depuis PubMed ou Crossref, puis vous complétez la catégorie SIGAPS.</p>',
      function (form) {
        var id = PA.valeurs(form).ident.trim();
        return PA.chercherReference(id).then(function (ref) {
          var noms = ref.auteursListe || [];
          var rang = 0;
          noms.forEach(function (n, i) { if (/talabard/i.test(n) && !rang) rang = i + 1; });
          PA.fermerFenetre();
          setTimeout(function () {
            PA.fenetreLigne('publications', { titre: ref.titre, auteurs: ref.auteurs, revue: ref.revue, annee: ref.annee, pmid: ref.pmid, doi: ref.doi,
              rang: rang ? String(rang) : '', nb_auteurs: noms.length ? String(noms.length) : '', type_pub: ref.type || '', source: ref.pmid ? 'PubMed' : 'Crossref' });
          }, 50);
          return true;
        });
      }, { libelleOk: 'Chercher' });
  }

  // ---------- Exports ----------
  function exporter(format) {
    var pubs = (S.etat.publications || []).slice().sort(function (a, b) { return String(b.annee).localeCompare(String(a.annee)); });
    if (!pubs.length) { PA.toast('Aucune publication.'); return; }
    if (format === 'vancouver') { PA.copier(pubs.map(function (p, i) { return (i + 1) + '. ' + vancouver(p); }).join('\n')); return; }
    if (format === 'ris') { PA.telecharger('bibliographie.ris', pubs.map(ris).join('\n'), 'application/x-research-info-systems'); return; }
    if (format === 'bibtex') { PA.telecharger('bibliographie.bib', pubs.map(bibtex).join('\n\n'), 'application/x-bibtex'); return; }
    if (format === 'csv') {
      var cols = ['annee', 'titre', 'auteurs', 'revue', 'type_pub', 'rang', 'nb_auteurs', 'categorie', 'points', 'doi', 'pmid'];
      PA.telecharger('bibliographie.csv', '﻿' + [cols.join(';')].concat(pubs.map(function (p) {
        return cols.map(function (c) { return '"' + String(p[c] || '').replace(/"/g, '""') + '"'; }).join(';');
      })).join('\n'), 'text/csv;charset=utf-8');
      return;
    }
    if (format === 'cv') {
      var w = window.open('', '_blank');
      if (!w) { PA.toast('Autorisez les fenêtres pour imprimer.'); return; }
      var parAn = {};
      pubs.forEach(function (p) { (parAn[p.annee || 'Sans date'] = parAn[p.annee || 'Sans date'] || []).push(p); });
      w.document.write('<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Publications</title><style>body{font:11pt/1.45 Georgia,serif;max-width:720px;margin:32px auto;padding:0 16px;color:#111}h1{font:600 16pt Inter,Arial,sans-serif}h2{font:600 12pt Inter,Arial,sans-serif;margin-top:20px}li{margin-bottom:6px}b{font-weight:700}</style></head><body><h1>Publications</h1>' +
        Object.keys(parAn).sort().reverse().map(function (a) {
          return '<h2>' + esc(a) + '</h2><ol>' + parAn[a].map(function (p) { return '<li>' + esc(vancouver(p)).replace(/(Talabard\s+M[A-Z]*)/g, '<b>$1</b>') + '</li>'; }).join('') + '</ol>';
        }).join('') + '<script>setTimeout(function(){window.print()},300)<\/script></body></html>');
      w.document.close();
    }
  }
  function vancouver(p) {
    var a = String(p.auteurs || '').split(/,\s*/).filter(Boolean);
    var auteurs = a.length > 6 ? a.slice(0, 6).join(', ') + ', et al' : a.join(', ');
    return (auteurs ? auteurs + '. ' : '') + String(p.titre || '').replace(/\.$/, '') + '. ' + (p.revue ? p.revue + '. ' : '') + (p.annee || '') + '.' +
      (p.doi ? ' doi:' + p.doi : '') + (p.pmid ? ' PMID: ' + p.pmid : '');
  }
  PA.vancouver = vancouver;
  function ris(p) {
    var l = ['TY  - JOUR', 'TI  - ' + p.titre];
    String(p.auteurs || '').split(/,\s*/).filter(Boolean).forEach(function (n) { l.push('AU  - ' + n); });
    if (p.revue) l.push('JO  - ' + p.revue);
    if (p.annee) l.push('PY  - ' + p.annee);
    if (p.doi) l.push('DO  - ' + p.doi);
    if (p.pmid) l.push('AN  - ' + p.pmid);
    l.push('ER  - ');
    return l.join('\n');
  }
  function bibtex(p) {
    var cle = (String(p.auteurs || 'anonyme').split(/[\s,]/)[0] || 'ref').replace(/[^A-Za-z]/g, '') + (p.annee || '') + (p.pmid || p.id).slice(-4);
    var champs = { title: p.titre, author: String(p.auteurs || '').split(/,\s*/).filter(Boolean).join(' and '), journal: p.revue, year: p.annee, doi: p.doi, pmid: p.pmid };
    return '@article{' + cle + ',\n' + Object.keys(champs).filter(function (k) { return champs[k]; }).map(function (k) {
      return '  ' + k + ' = {' + String(champs[k]).replace(/[{}]/g, '') + '}';
    }).join(',\n') + '\n}';
  }

  // ---------- Colonne latérale : à traiter + échéances ----------
  function rendreLaterale() {
    var e = S.etat, h = '';
    if (PA.admin()) {
      var items = [];
      (e.demandes || []).filter(function (q) { return q.statut !== 'Traitée' && ['Question', 'Aide', 'Relecture de thèse'].indexOf(q.type) >= 0; }).forEach(function (q) {
        items.push({ pid: q.projet_id, onglet: 'echanges', quoi: q.type + ' de ' + q.auteur, detail: q.texte || q.lien });
      });
      (e.taches || []).filter(function (t) { return t.statut === 'Aide demandée'; }).forEach(function (t) {
        items.push({ pid: t.projet_id, onglet: 'taches', quoi: 'Aide demandée', detail: t.titre + ' · ' + PA.nomDe(t.participant_id) });
      });
      (e.taches || []).filter(function (t) { return t.statut === 'Terminée'; }).forEach(function (t) {
        items.push({ pid: t.projet_id, onglet: 'taches', quoi: 'Tâche terminée à valider', detail: t.titre + ' · ' + PA.nomDe(t.participant_id) });
      });
      h += '<section class="lat-bloc"><div class="titre-section"><h2>À traiter</h2><span class="muted petit">' + items.length + '</span></div>' +
        (items.length ? '<ul class="lat-liste">' + items.slice(0, 8).map(function (it) {
          var p = PA.projet(it.pid);
          return '<li data-ouvrir="' + esc(it.pid) + '" data-onglet="' + it.onglet + '"><div class="quoi">' + esc(it.quoi) + '</div><div class="ou">' + esc((p ? p.titre + ' · ' : '') + (it.detail || '')) + '</div></li>';
        }).join('') + '</ul>' : '<p class="muted petit">Rien en attente.</p>') + '</section>';
    }
    var liste = (e.echeances || []).filter(function (x) { return x.statut === 'À faire' && x.date && PA.joursAvant(x.date) >= -60; })
      .sort(function (a, b) { return a.date.localeCompare(b.date); });
    h += '<section class="lat-bloc"><div class="titre-section"><h2>Échéances</h2>' + (PA.admin() ? '<button class="lien" id="btn-echeance-globale">Ajouter</button>' : '') + '</div>' +
      (liste.length ? '<ol class="echeances">' + liste.slice(0, 14).map(function (x) {
        var d = PA.enDate(x.date), j = PA.joursAvant(x.date), p = x.projet_id ? PA.projet(x.projet_id) : null;
        var etat = j < 0 ? 'retard' : j <= 14 ? 'urgent' : '';
        return '<li data-echeance="' + esc(x.id) + '"' + info([x.evenement, PA.dateCourte(x.date, true) + ' · ' + PA.delai(x.date), x.notes]) + '>' +
          '<div class="date-bloc ' + etat + '"><div class="j">' + d.getDate() + '</div><div class="m">' + esc(d.toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '')) +
          (d.getFullYear() !== new Date().getFullYear() ? ' ' + String(d.getFullYear()).slice(2) : '') + '</div></div>' +
          '<div class="lat-txt"><div class="quoi">' + esc(x.evenement) + (j < 0 ? ' <span class="puce retard">dépassée</span>' : '') + '</div>' +
          '<div class="ou">' + esc([x.source && x.source !== 'Manuel' ? x.source : '', x.nature, p ? p.titre : 'Général'].filter(Boolean).join(' · ')) + '</div></div></li>';
      }).join('') + '</ol>' : '<p class="muted petit">Aucune échéance à venir.</p>') + '</section>';
    $('laterale').innerHTML = h;
  }
  $('laterale').addEventListener('click', function (ev) {
    var b;
    if (ev.target.closest('#btn-echeance-globale')) { PA.fenetreLigne('echeances', { projet_id: '', source: 'Congrès' }); return; }
    if ((b = ev.target.closest('[data-ouvrir]'))) { PA.ouvrirProjet(b.getAttribute('data-ouvrir'), b.getAttribute('data-onglet')); return; }
    if ((b = ev.target.closest('[data-echeance]'))) {
      var x = PA.ligne('echeances', b.getAttribute('data-echeance'));
      if (!x) return;
      if (x.projet_id) PA.ouvrirProjet(x.projet_id, 'echeances');
      else if (PA.admin()) PA.fenetreLigne('echeances', x);
    }
  });

  // ---------- Recherche de références (PubMed, Crossref) ----------
  PA.chercherReference = function (ident) {
    ident = String(ident || '').trim().replace(/^https?:\/\/(dx\.)?doi\.org\//, '');
    if (!ident) return Promise.reject(new Error('Indiquez un PMID ou un DOI.'));
    if (/^\d{5,9}$/.test(ident)) {
      return fetch('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&retmode=json&id=' + ident)
        .then(function (r) { return r.json(); }).then(function (j) {
          var r = j.result && j.result[ident]; if (!r || r.error) throw new Error('PMID introuvable.');
          var noms = (r.authors || []).map(function (a) { return a.name; });
          var doi = ((r.articleids || []).filter(function (a) { return a.idtype === 'doi'; })[0] || {}).value || '';
          return { pmid: ident, doi: doi, titre: r.title, auteurs: noms.join(', '), auteursListe: noms, revue: r.source, annee: String(r.pubdate || '').slice(0, 4), type: (r.pubtype || [])[0] };
        });
    }
    return fetch('https://api.crossref.org/works/' + encodeURIComponent(ident)).then(function (r) {
      if (!r.ok) throw new Error('DOI introuvable.'); return r.json();
    }).then(function (j) {
      var m = j.message;
      var noms = (m.author || []).map(function (a) { return (a.family || '') + ' ' + String(a.given || '').split(/[\s-]+/).map(function (x) { return x[0] || ''; }).join(''); });
      var an = (m.issued && m.issued['date-parts'] && m.issued['date-parts'][0][0]) || '';
      return { doi: m.DOI, pmid: '', titre: (m.title || [''])[0], auteurs: noms.join(', '), auteursListe: noms, revue: (m['container-title'] || [''])[0], annee: String(an), type: m.type };
    });
  };

  // ---------- Démarrage ----------
  PA.demarrer = function () {
    var memo = PA.lsGet(CLE_CODE);
    if (memo) {
      S.code = memo;
      PA.appeler('etat').then(montrerAccueil).catch(function () { PA.lsSet(CLE_CODE, null); S.code = null; montrerConnexion(); });
    } else montrerConnexion();
  };
})();
