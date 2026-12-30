/* CAP-Recherche — page projet (pleine page) et ses onglets. v4 */
(function () {
  'use strict';
  var S = PA.S, $ = PA.$, esc = PA.esc, oui = PA.oui, de = PA.de, info = PA.G.info;

  var ONGLETS = [
    { id: 'apercu', nom: 'Aperçu' },
    { id: 'taches', nom: 'Tâches' },
    { id: 'protocole', nom: 'Protocole' },
    { id: 'biblio', nom: 'Bibliographie' },
    { id: 'resultats', nom: 'Résultats' },
    { id: 'poster', nom: 'Poster' },
    { id: 'revue', nom: 'Revue' },
    { id: 'article', nom: 'Article' },
    { id: 'echeances', nom: 'Échéances' },
    { id: 'echanges', nom: 'Échanges' }
  ];
  var DONNEES = 'Recueil / traitement des données';

  // ================= Navigation : #/p/<id>/<onglet> =================
  PA.ouvrirProjet = function (id, onglet) {
    var h = '#/p/' + encodeURIComponent(id) + '/' + (onglet || 'apercu');
    if (location.hash === h) PA.depuisAdresse(); else location.hash = h;
  };
  PA.fermerProjet = function (sansHistorique) {
    S.projetOuvert = null;
    if (sansHistorique) { history.replaceState(null, '', location.pathname + location.search); PA.depuisAdresse(); }
    else location.hash = '';
    PA.rendre();
  };
  PA.depuisAdresse = function () {
    if (!S.etat) return;
    var m = location.hash.match(/^#\/p\/([^/]+)\/?([a-z]*)/);
    var p = m ? PA.projet(decodeURIComponent(m[1])) : null;
    if (!p) {
      var revenu = !!S.projetOuvert;
      document.title = 'CAP';
      S.projetOuvert = null;
      $('vue-projet').hidden = true; $('vue-accueil').hidden = false;
      if (revenu) PA.rendre(); // les nouveautés vues disparaissent de l'accueil
      return;
    }
    var change = S.projetOuvert !== p.id || S.onglet !== (m[2] || 'apercu');
    S.projetOuvert = p.id;
    S.onglet = ONGLETS.some(function (o) { return o.id === m[2]; }) ? m[2] : 'apercu';
    $('vue-accueil').hidden = true; $('vue-projet').hidden = false;
    $('bandeau-demo-p').hidden = !PA.DEMO;
    PA.rendreProjet();
    if (change) window.scrollTo(0, 0);
    // Projet ouvert : ses nouveautés sont vues.
    if (p.nouveau === 'oui') {
      p.nouveau = 'non';
      PA.appeler('vu', { id: p.id }, { discret: true }).catch(function () {});
    }
  };
  window.addEventListener('hashchange', PA.depuisAdresse);
  $('vue-projet').addEventListener('click', function (e) { if (e.target.closest('[data-retour]')) PA.fermerProjet(); });
  $('btn-modifier').addEventListener('click', function () { PA.fenetreProjet(PA.projet(S.projetOuvert)); });
  $('p-onglets').addEventListener('click', function (e) {
    var b = e.target.closest('[data-onglet]'); if (!b) return;
    PA.ouvrirProjet(S.projetOuvert, b.getAttribute('data-onglet'));
  });

  function inv(p) { return PA.investigateur(p); }
  function compte(o, p) {
    switch (o.id) {
      case 'taches': return de('taches', p.id).filter(function (t) { return t.statut === 'À faire' || t.statut === 'Aide demandée'; }).length || '';
      case 'protocole': return p.protocole_statut === 'Validé' ? 'v' + (p.protocole_version || 1) : '';
      case 'biblio': return de('biblio', p.id).length || '';
      case 'resultats': return de('resultats', p.id).length || '';
      case 'poster': return de('documents', p.id).filter(function (d) { return d.categorie === 'Poster'; }).length || '';
      case 'revue': return de('cibles', p.id).length || '';
      case 'echeances': return de('echeances', p.id).filter(function (e) { return e.statut === 'À faire'; }).length || '';
      case 'echanges': return de('demandes', p.id).filter(function (q) { return q.statut !== 'Traitée' && ['Question', 'Zita', 'Aide'].indexOf(q.type) >= 0; }).length || '';
    }
    return '';
  }
  function monRole(p) {
    if (PA.admin()) return 'MPT : vous pouvez tout faire sur ce projet.';
    var m = de('auteurs', p.id).filter(function (a) { return a.participant_id === S.etat.me.id; })[0];
    return 'Votre rôle : ' + (m ? m.role.toLowerCase() : p.droit) + '.';
  }

  PA.rendreProjet = function () {
    var p = PA.projet(S.projetOuvert);
    if (!p) { PA.fermerProjet(true); return; }
    document.title = p.titre + ' · CAP';
    $('p-sur').textContent = [p.type, p.statut].filter(Boolean).join(' · ');
    $('p-titre').textContent = p.titre;
    $('p-role').textContent = monRole(p);
    $('btn-modifier').hidden = !PA.admin();
    $('p-onglets').innerHTML = ONGLETS.map(function (o) {
      var n = compte(o, p);
      return '<button class="onglet" role="tab" data-onglet="' + o.id + '" aria-selected="' + (o.id === S.onglet) + '">' +
        esc(o.nom) + (n ? '<span class="nb">' + n + '</span>' : '') + '</button>';
    }).join('');
    var f = { apercu: ongletApercu, taches: ongletTaches, protocole: ongletProtocole, biblio: ongletBiblio, resultats: ongletResultats,
      poster: ongletPoster, revue: ongletRevue, article: ongletArticle, echeances: ongletEcheances, echanges: ongletEchanges }[S.onglet] || ongletApercu;
    $('p-contenu').innerHTML = f(p);
    PA.chargerImages($('p-contenu'));
    activerTri(p);
    var sel = $('p-onglets').querySelector('[aria-selected="true"]');
    if (sel && sel.scrollIntoView) sel.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };

  // ---------- Petits outils de rendu ----------
  function titreBloc(titre, boutons) { return '<h4><span>' + esc(titre) + '</span><span class="h4-boutons">' + (boutons || '') + '</span></h4>'; }
  function bouton(attr, libelle, plein) { return '<button class="' + (plein ? 'btn btn-plein btn-petit' : 'lien') + '" ' + attr + '>' + esc(libelle) + '</button>'; }
  function vide(t) { return '<p class="muted petit">' + esc(t) + '</p>'; }
  function hote(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } }
  function lienExterne(u, txt) { u = PA.lienSur(u); return u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + esc(txt || u) + '</a>' : ''; }
  function tuile(n, l, extra, cls) {
    return '<div class="tuile ' + (cls || '') + '"><span class="tuile-n">' + esc(n) + '</span><span class="tuile-l">' + esc(l) + '</span>' + (extra || '') + '</div>';
  }
  // Où en est le travail confié à Zita (dernière demande de ce type).
  function suiviZita(p, type) {
    var q = de('demandes', p.id).filter(function (x) { return x.type === type; }).sort(function (a, b) { return b.date.localeCompare(a.date); })[0];
    if (!q) return '';
    if (q.statut !== 'Traitée') return '<div class="etat-zita encours"><span class="pastille"></span><div><strong>Zita s’en occupe</strong> · demandé le ' + esc(PA.dateCourte(q.date)) +
      ' par ' + esc(q.auteur) + '<div class="sec">' + esc(q.texte.slice(0, 220)) + '</div></div></div>';
    return '<div class="etat-zita fait"><span class="pastille"></span><div><strong>Fait par Zita</strong> le ' + esc(PA.dateCourte(q.date_reponse || q.date)) +
      (q.reponse ? '<div class="texte petit">' + PA.paragraphes(q.reponse) + '</div>' : '') + '</div></div>';
  }
  function zitaEnCours(p, type) { return de('demandes', p.id).some(function (q) { return q.type === type && q.statut !== 'Traitée'; }); }
  function fichiersDe(objetId) { return (S.etat.fichiers || []).filter(function (f) { return f.objet_id === objetId; }); }
  function listeFichiers(objetId) {
    var l = fichiersDe(objetId);
    return l.length ? '<div class="pj">' + l.map(function (f) {
      return '<button class="pj-item" data-fichier-dl="' + esc(f.id) + '" title="Télécharger">📎 ' + esc(f.nom) + '</button>';
    }).join('') + '</div>' : '';
  }
  function champFichiers(libelle) {
    return '<label class="champ">' + esc(libelle || 'Fichiers (10 Mo max chacun)') + '<input type="file" name="fichiers" multiple></label>';
  }
  function fichiersDuFormulaire(form) { var el = form.querySelector('[name=fichiers]'); return el ? el.files : []; }

  // ================= APERÇU =================
  function ongletApercu(p) {
    var h = '';
    if (oui(p.aveugle)) h += '<div class="alerte">Lecture en aveugle en cours : aucun résultat ni réponse de lecture ne doit être déposé ici tant que la lecture n’est pas terminée.</div>';
    var choisie = p.revue_choisie ? PA.ligne('cibles', p.revue_choisie) : null;
    h += '<section class="bloc">' + (p.titre_long ? '<h3 class="titre-etude">' + esc(p.titre_long) + '</h3>' : '') +
      (p.description ? '<div class="texte">' + PA.paragraphes(p.description) + '</div>' : vide('Pas encore de résumé.')) +
      '<dl class="fiche"><dt>Étape</dt><dd>' + esc(p.etape || '—') + '</dd>' +
      '<dt>Protocole</dt><dd>' + (p.protocole_statut === 'Validé' ? 'Validé · version ' + esc(p.protocole_version || '1') : 'En cours de rédaction') + '</dd>' +
      (choisie ? '<dt>Revue visée</dt><dd>' + esc(choisie.revue) + '</dd>' : '') +
      (p.benoit === 'oui' && inv(p) ? '<dt>Benoît</dt><dd>Échanges activés (onglet Échanges)</dd>' : '') + '</dl></section>';

    // Avancement
    var taches = de('taches', p.id), faites = taches.filter(function (t) { return t.statut === 'Terminée' || t.statut === 'Validée'; }).length;
    var ech = PA.prochaineEcheance(p.id);
    var sou = de('soumissions', p.id);
    h += '<section class="bloc">' + titreBloc('Avancement') + PA.G.etapes(p) +
      '<div class="tuiles petites">' +
      tuile(taches.length ? faites + '/' + taches.length : '—', 'tâches faites', taches.length ? '<span class="mini-prog"><span style="width:' + Math.round(faites / taches.length * 100) + '%"></span></span>' : '') +
      tuile(ech ? PA.dateCourte(ech.date) : '—', ech ? ech.evenement : 'aucune échéance', '', ech && PA.joursAvant(ech.date) < 0 ? 'critique' : ech && PA.joursAvant(ech.date) <= 14 ? 'attention' : '') +
      tuile(sou.length || '—', 'soumission' + (sou.length > 1 ? 's' : '')) +
      tuile(de('auteurs', p.id).length || '—', 'personnes dans l’équipe') + '</div>';
    var marques = [];
    de('echeances', p.id).forEach(function (e) { if (e.date) marques.push({ date: e.date, genre: 'echeance', etat: e.statut === 'À faire' ? PA.G.etatEcheance(e.date) : 'faite', libelle: e.evenement, detail: e.statut }); });
    sou.forEach(function (s) {
      if (s.date_soumission) marques.push({ date: s.date_soumission, genre: 'soumission', libelle: 'Soumis : ' + s.revue });
      if (s.date_decision) marques.push({ date: s.date_decision, genre: 'soumission', libelle: s.revue + ' : ' + s.decision });
    });
    if (p.protocole_valide_le) marques.push({ date: p.protocole_valide_le, genre: 'journal', libelle: 'Protocole validé' });
    taches.forEach(function (t) { if (t.echeance && t.statut === 'À faire') marques.push({ date: t.echeance, genre: 'echeance', etat: PA.G.etatEcheance(t.echeance), libelle: 'Tâche : ' + t.titre, detail: PA.nomDe(t.participant_id) }); });
    if (marques.length) {
      var ts = marques.map(function (m) { return PA.enDate(m.date).getTime(); }).filter(function (t) { return !isNaN(t); });
      var debut = new Date(Math.min.apply(null, ts.concat([Date.now() - 60 * 864e5]))); debut.setDate(1);
      var fin = new Date(Math.max.apply(null, ts.concat([Date.now() + 90 * 864e5]))); fin.setMonth(fin.getMonth() + 1, 1);
      h += '<div class="frise-projet">' + PA.G.frise([{ id: '', nom: 'Frise', statut: p.statut, progres: PA.avancement(p), marqueurs: marques }], debut, fin) + '</div>';
    }
    h += '</section>';

    h += blocEquipe(p);

    // Documents de travail (le poster et les fichiers de soumission ont leurs onglets)
    var exclus = ['Poster'].concat(S.etat.listes.categoriesSoumission);
    var docs = de('documents', p.id).filter(function (d) { return exclus.indexOf(d.categorie) < 0; }), cats = S.etat.listes.categoriesDoc;
    docs.sort(function (a, b) { return cats.indexOf(a.categorie) - cats.indexOf(b.categorie) || String(b.date).localeCompare(String(a.date)); });
    var liens = String(p.liens || '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
    h += '<section class="bloc">' + titreBloc('Drive de travail et documents', bouton('data-ajout-doc', 'Ajouter un lien ou un fichier')) +
      ((docs.length || liens.length) ? '<div class="docs">' + liens.map(function (l) {
        var m = l.match(/^(.*?)\s*\|\s*(https?:\/\/\S+)$/), titre = m ? m[1] : 'Lien', u = m ? m[2] : PA.lienSur(l.replace(/\s.*$/, ''));
        return u ? '<a class="doc" href="' + esc(u) + '" target="_blank" rel="noopener noreferrer"><span class="cat">Lien du projet</span><span class="nom">' + esc(titre === 'Lien' ? u.replace(/^https?:\/\//, '').slice(0, 40) : titre) + '</span><span class="sec">' + esc(hote(u)) + '</span></a>' : '';
      }).join('') + docs.map(carteDoc).join('') + '</div>' : vide('Ajoutez le dossier Drive, les documents d’éthique, les données sans patient…')) + '</section>';
    return h;
  }
  function carteDoc(d) {
    var u = PA.lienSur(d.lien), p = PA.projet(d.projet_id), modifiable = PA.admin() || (p && inv(p)) || d.ajoute_par === S.etat.me.id;
    var ouvrir = u ? '<a class="nom" href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + esc(d.titre || 'Ouvrir') + '</a>'
      : d.fichier_id ? '<button class="nom lien-fichier" data-fichier-dl="' + esc(d.fichier_id) + '">' + esc(d.titre) + '</button>' : '<span class="nom">' + esc(d.titre) + '</span>';
    return '<div class="doc"><span class="cat">' + esc(d.categorie) + '</span>' + ouvrir +
      '<span class="sec">' + esc([d.version, PA.dateCourte(d.date), d.fichier_id ? 'fichier' : hote(u)].filter(Boolean).join(' · ') || ' ') + '</span>' +
      (modifiable ? bouton('data-modif="documents" data-id="' + esc(d.id) + '"', 'Modifier') : '') + '</div>';
  }

  // ---------- Équipe et auteurs ----------
  var ROLE_COURT = { 'Investigateur principal': 'Investigateur principal', 'Investigateur secondaire': 'Investigateur secondaire', 'Collaborateur': 'Collaborateur', 'Co-auteur': 'Co-auteur' };
  function classeRole(r) { return /^Investigateur/.test(r) ? 'info' : r === 'Collaborateur' ? 'ok' : ''; }
  function blocEquipe(p) {
    var tous = de('auteurs', p.id).sort(PA.parNum('ordre'));
    var auteurs = tous.filter(function (a) { return a.auteur !== 'non'; }), autres = tous.filter(function (a) { return a.auteur === 'non'; });
    var adm = PA.admin();
    function ligne(a, rang) {
      var acces = '';
      if (a.role === 'Co-auteur') acces = '<span class="sec">notifié(e) par mail</span>';
      else if (a.participant_id) acces = '<span class="puce ok">accès</span>' + (adm && a.participant_id !== S.etat.me.id ? bouton('data-acces="' + esc(a.id) + '"', 'Nouveau code') : '');
      else acces = adm ? bouton('data-acces="' + esc(a.id) + '"', 'Donner accès') : '<span class="sec">pas encore d’accès</span>';
      return '<li data-id="' + esc(a.id) + '">' + (adm ? '<span class="poignee-auteur" aria-hidden="true">⋮⋮</span>' : '') +
        '<span class="rang">' + (rang || '·') + '</span><span class="avatar">' + esc(PA.initiales(a.nom)) + '</span>' +
        '<span class="aut-txt"><strong>' + esc(a.nom) + '</strong> <span class="puce ' + classeRole(a.role) + '">' + esc(ROLE_COURT[a.role] || a.role) + '</span>' +
        '<span class="sec">' + esc([a.affiliation, a.email].filter(Boolean).join(' · ')) + '</span></span>' +
        '<span class="aut-acces">' + acces + (adm ? bouton('data-membre="' + esc(a.id) + '"', 'Modifier') : '') + '</span></li>';
    }
    return '<section class="bloc">' + titreBloc('Équipe et auteurs', adm ? bouton('data-membre=""', 'Ajouter une personne', true) : '') +
      (auteurs.length ? '<ol class="auteurs' + (adm ? ' triable-auteurs' : '') + '">' + auteurs.map(function (a, i) { return ligne(a, i + 1); }).join('') + '</ol>' : vide('Aucun auteur saisi.')) +
      (autres.length ? '<p class="etiquette" style="margin-top:14px">Hors liste des auteurs</p><ol class="auteurs">' + autres.map(function (a) { return ligne(a, ''); }).join('') + '</ol>' : '') +
      '<p class="muted petit">Ordre de la liste = ordre des auteurs' + (adm ? ' (glissez ⋮⋮ pour le changer)' : '') + '. ' +
      'Investigateurs : portent le projet et attribuent les tâches. Collaborateurs : accès à tout le projet. Co-auteurs : pas d’accès, ils reçoivent l’article par mail pour relecture.</p></section>';
  }
  function fenetreMembre(p, m) {
    m = m || { role: 'Co-auteur', auteur: 'oui' };
    var contacts = (S.etat.contacts || []).slice().sort(function (a, b) { return a.nom.localeCompare(b.nom); });
    var affs = {};
    contacts.forEach(function (c) { if (c.affiliation) affs[c.affiliation] = 1; });
    (S.etat.auteurs || []).forEach(function (a) { if (a.affiliation) affs[a.affiliation] = 1; });
    var h = '<datalist id="dl-contacts">' + contacts.map(function (c) { return '<option value="' + esc(c.nom) + '">' + esc([c.email, c.affiliation].filter(Boolean).join(' · ')) + '</option>'; }).join('') + '</datalist>' +
      '<datalist id="dl-affs">' + Object.keys(affs).sort().map(function (a) { return '<option value="' + esc(a) + '">'; }).join('') + '</datalist>' +
      '<label class="champ">Nom<input name="nom" required list="dl-contacts" autocomplete="off" value="' + esc(m.nom) + '"><span class="aide">Une personne déjà venue sur un autre projet est proposée : son adresse et son affiliation se remplissent seules.</span></label>' +
      '<div class="deux-col">' + PA.champ({ n: 'role', l: 'Rôle dans le projet', liste: S.etat.listes.rolesProjet }, m.role) +
      PA.champ({ n: 'email', l: 'Adresse mail', t: 'email', ph: 'pour les notifications' }, m.email) + '</div>' +
      '<label class="champ">Affiliation<input name="affiliation" list="dl-affs" autocomplete="off" value="' + esc(m.affiliation) + '"><span class="aide">Les affiliations déjà saisies sont proposées.</span></label>' +
      PA.champ({ n: 'auteur', l: 'Figure dans la liste des auteurs', t: 'case' }, m.auteur === 'non' ? 'non' : 'oui') +
      '<input type="hidden" name="contact_id" value="' + esc(m.contact_id || '') + '">' +
      '<p class="muted petit">Investigateur ou collaborateur : « Donner accès » crée son code personnel (le même pour tous ses projets).</p>';
    PA.fenetre(m.id ? 'Modifier : ' + m.nom : 'Ajouter une personne', h, function (form) {
      var d = PA.valeurs(form);
      d.id = m.id || ''; d.projet_id = p.id;
      return PA.appeler('enregistrerMembre', d).then(PA.puis('Équipe mise à jour'));
    }, {
      surSuppr: m.id ? function () { return PA.appeler('supprimerMembre', { id: m.id }).then(PA.puis('Retiré(e) du projet')); } : null,
      apres: function (racine) {
        racine.querySelector('[name=nom]').addEventListener('input', function () {
          var c = contacts.filter(function (x) { return x.nom === this.value; }, this)[0];
          if (!c) return;
          var f = function (n, v) { var el = racine.querySelector('[name=' + n + ']'); if (el && !el.value && v) el.value = v; };
          f('email', c.email); f('affiliation', c.affiliation);
          racine.querySelector('[name=contact_id]').value = c.id;
        });
      }
    });
  }
  function fenetreAcces(m) {
    var nouveau = !m.participant_id;
    PA.fenetre(nouveau ? 'Donner accès à ' + m.nom : 'Nouveau code pour ' + m.nom,
      '<p>' + (nouveau ? esc(m.nom) + ' recevra un code personnel pour se connecter. Il verra tous les projets où il est investigateur ou collaborateur.'
        : 'L’ancien code de ' + esc(m.nom) + ' ne marchera plus.') + '</p>',
      function () {
        return PA.appeler('donnerAcces', { id: m.id, nouveauCode: !nouveau }).then(function (rep) {
          PA.rendre();
          if (rep.code) { PA.montrerCode(m.nom, rep.code); return true; }
          PA.toast('Accès rétabli');
        });
      }, { libelleOk: nouveau ? 'Créer le code' : 'Changer le code' });
  }

  // ================= TÂCHES =================
  function ongletTaches(p) {
    var ordre = { 'Aide demandée': 0, 'À faire': 1, 'Terminée': 2, 'Validée': 3 };
    var l = de('taches', p.id).sort(function (a, b) {
      return ordre[a.statut] - ordre[b.statut] || String(a.echeance || '9').localeCompare(String(b.echeance || '9'));
    });
    if (!inv(p)) l = l.filter(function (t) { return t.participant_id === S.etat.me.id; }).concat(l.filter(function (t) { return t.participant_id !== S.etat.me.id; }));
    var h = '<section class="bloc">' + titreBloc('Tâches', inv(p) ? bouton('data-ajout="taches"', 'Attribuer une tâche', true) : '') +
      (inv(p) ? '<p class="muted petit">Zita envoie la tâche par mail, répond aux questions quand elle connaît la réponse et relance si la tâche n’avance pas.</p>' : '') +
      (l.length ? '<ul class="taches">' + l.map(function (t) { return tacheHtml(p, t); }).join('') + '</ul>' :
        vide(inv(p) ? 'Aucune tâche. Seuls les investigateurs attribuent les tâches.' : 'Aucune tâche pour l’instant.')) + '</section>';
    return h;
  }
  function tacheHtml(p, t) {
    var moi = t.participant_id === S.etat.me.id, j = t.echeance ? PA.joursAvant(t.echeance) : null;
    var ouverte = t.statut === 'À faire' || t.statut === 'Aide demandée';
    var etat = t.statut === 'Validée' ? 'ok' : t.statut === 'Terminée' ? 'info' : t.statut === 'Aide demandée' ? 'bientot' : j !== null && j < 0 ? 'retard' : '';
    var a = '';
    if (ouverte && (moi || inv(p))) {
      a += bouton('data-faite="' + esc(t.id) + '"', 'Terminée', moi);
      a += bouton('data-aide="' + esc(t.id) + '"', 'Demander de l’aide');
      a += bouton('data-joindre="' + esc(t.id) + '"', 'Joindre des fichiers');
    }
    if (t.statut === 'Terminée' && inv(p)) { a += bouton('data-valider="' + esc(t.id) + '"', 'Valider', true); a += bouton('data-rouvrir="' + esc(t.id) + '"', 'Rouvrir'); }
    if (inv(p)) a += bouton('data-modif="taches" data-id="' + esc(t.id) + '"', 'Modifier');
    return '<li class="tache ' + (ouverte ? '' : 'finie') + '"><span class="case-tache ' + etat + '" aria-hidden="true">' + (ouverte ? '' : '✓') + '</span>' +
      '<div class="tache-txt"><strong>' + esc(t.titre) + '</strong> <span class="puce ' + etat + '">' + esc(t.statut) + '</span>' +
      '<div class="sec">' + esc(['Pour ' + (PA.nomDe(t.participant_id) || '?') + (moi ? ' (vous)' : ''), t.echeance ? 'le ' + PA.dateCourte(t.echeance) + (ouverte ? ' · ' + PA.delai(t.echeance) : '') : '', t.categorie].filter(Boolean).join(' · ')) + '</div>' +
      (t.details ? '<div class="texte petit">' + PA.paragraphes(t.details) + '</div>' : '') +
      (PA.lienSur(t.lien) ? '<p><a class="btn btn-petit" href="' + esc(t.lien) + '" target="_blank" rel="noopener noreferrer">Ouvrir le lien de la tâche ↗</a></p>' : '') +
      (t.statut === 'Aide demandée' && t.aide ? '<div class="resultat-tache aide"><span class="etiquette">Aide demandée</span>' + PA.paragraphes(t.aide) + '</div>' : '') +
      (t.resultat ? '<div class="resultat-tache"><span class="etiquette">Message</span>' + PA.paragraphes(t.resultat) + '</div>' : '') +
      listeFichiers(t.id) +
      '</div><div class="tache-actions">' + a + '</div></li>';
  }
  function fenetreTacheFaite(t) {
    PA.fenetre('Tâche terminée : ' + t.titre,
      PA.champ({ n: 'resultat', l: 'Message (ce qui a été fait, où trouver le résultat)', t: 'textarea' }, '') + champFichiers() +
      '<p class="muted petit">Aucune donnée de patient : résultats agrégés ou anonymisés uniquement.</p>',
      function (form) {
        var d = PA.valeurs(form);
        return PA.deposerPlusieurs(t.projet_id, fichiersDuFormulaire(form), t.id).then(function (ids) {
          return PA.appeler('tacheFaite', { id: t.id, resultat: d.resultat, fichiers: ids });
        }).then(PA.puis('Tâche marquée comme terminée'));
      }, { libelleOk: 'Marquer terminée' });
  }
  function fenetreAide(t) {
    PA.fenetre('Demander de l’aide : ' + t.titre,
      PA.champ({ n: 'texte', l: 'Ce qui bloque', t: 'textarea', requis: true }, '') +
      PA.champ({ n: 'vers', l: 'Demander à', liste: [{ v: 'Aide', n: 'Aux investigateurs et à MPT' }, { v: 'Zita', n: 'À Zita (explications sur la tâche)' }] }, 'Aide') +
      champFichiers('Fichiers utiles (facultatif)'),
      function (form) {
        var d = PA.valeurs(form);
        return PA.deposerPlusieurs(t.projet_id, fichiersDuFormulaire(form), t.id).then(function (ids) {
          return PA.appeler('tacheAide', { id: t.id, texte: d.texte, vers: d.vers, fichiers: ids });
        }).then(PA.puis('Demande d’aide envoyée'));
      }, { libelleOk: 'Envoyer' });
  }
  function fenetreJoindre(t) {
    PA.fenetre('Joindre des fichiers : ' + t.titre, champFichiers() + '<p class="muted petit">Aucune donnée de patient.</p>', function (form) {
      var f = fichiersDuFormulaire(form);
      if (!f.length) throw new Error('Choisissez au moins un fichier.');
      return PA.deposerPlusieurs(t.projet_id, f, t.id).then(function (ids) {
        return PA.appeler('tacheJoindre', { id: t.id, fichiers: ids });
      }).then(PA.puis('Fichiers joints'));
    }, { libelleOk: 'Joindre' });
  }

  // ================= PROTOCOLE =================
  function ongletProtocole(p) {
    var valide = p.protocole_statut === 'Validé';
    var outils = '';
    if (inv(p) && !valide) outils = bouton('data-protocole-modifier', 'Modifier') +
      bouton('data-zita="Résumé protocole"' + (zitaEnCours(p, 'Résumé protocole') ? ' disabled' : ''), 'Faire résumer par Zita') +
      bouton('data-protocole-valider', 'Valider le protocole', true);
    var h = '<section class="bloc">' + titreBloc('Protocole', outils) +
      '<div class="statut-protocole">' + (valide
        ? '<span class="puce ok">Validé</span> <span class="sec">version ' + esc(p.protocole_version || '1') + ' · le ' + esc(PA.dateCourte(p.protocole_valide_le, true)) + ' par ' + esc(p.protocole_valide_par) + '</span>'
        : '<span class="puce bientot">En rédaction</span> <span class="sec">Le protocole se rédige sur le Drive ; ce résumé le présente.</span>') + '</div>' +
      (PA.lienSur(p.protocole_lien) ? '<p><a class="btn btn-petit" href="' + esc(p.protocole_lien) + '" target="_blank" rel="noopener noreferrer">Ouvrir le protocole original sur le Drive ↗</a></p>' : vide('Lien vers le fichier Drive du protocole : pas encore ajouté.')) +
      suiviZita(p, 'Résumé protocole') +
      (p.protocole_resume ? '<div class="texte resume-protocole">' + PA.paragraphes(p.protocole_resume) + '</div>' : vide('Pas encore de résumé : objectif, population, critère de jugement, méthodes, analyse statistique.')) +
      (valide ? '<p class="muted petit">Le protocole validé ne se modifie plus : toute modification passe par un amendement.</p>' : '') + '</section>';
    if (valide) {
      var ams = de('amendements', p.id).sort(PA.parNum('numero'));
      h += '<section class="bloc">' + titreBloc('Amendements', inv(p) ? bouton('data-ajout="amendements"', 'Nouvel amendement', true) : '') +
        (ams.length ? '<ul class="amendements">' + ams.map(function (a) {
          var ok = a.statut === 'Validé';
          return '<li><div class="comm-tete"><strong>Amendement n° ' + esc(a.numero) + ' : ' + esc(a.motif) + '</strong>' +
            '<span class="puce ' + (ok ? 'ok' : 'bientot') + '">' + esc(a.statut) + '</span><span class="sec">' + esc(ok ? 'validé le ' + PA.dateCourte(a.valide_le, true) + ' par ' + a.valide_par : 'créé le ' + PA.dateCourte(a.date, true)) + '</span></div>' +
            (a.resume ? '<div class="texte petit">' + PA.paragraphes(a.resume) + '</div>' : '') + (PA.lienSur(a.lien) ? lienExterne(a.lien, 'Document sur le Drive ↗') : '') +
            (inv(p) && !ok ? '<div class="boutons">' + bouton('data-modif="amendements" data-id="' + esc(a.id) + '"', 'Modifier') + bouton('data-amendement-valider="' + esc(a.id) + '"', 'Valider l’amendement') + '</div>' : '') + '</li>';
        }).join('') + '</ul>' : vide('Aucun amendement.')) + '</section>';
    }
    return h;
  }

  // ================= BIBLIOGRAPHIE =================
  function ongletBiblio(p) {
    var valide = p.protocole_statut === 'Validé';
    var l = de('biblio', p.id).sort(function (a, b) {
      return (oui(b.mien) - oui(a.mien)) || ((parseFloat(b.impact) || 0) - (parseFloat(a.impact) || 0)) || String(b.annee).localeCompare(String(a.annee));
    });
    var gardes = l.filter(function (b) { return b.inclus !== 'non'; }), ecartes = l.filter(function (b) { return b.inclus === 'non'; });
    var h = '';
    if (!valide) h += '<div class="alerte info">Zita fera la revue de la littérature dès que le protocole sera validé (onglet Protocole).</div>';
    h += '<section class="bloc">' + titreBloc('Synthèse de la littérature', inv(p) ? bouton('data-synthese', p.synthese ? 'Modifier' : 'Écrire') +
      (valide ? bouton('data-zita="Revue de littérature"' + (zitaEnCours(p, 'Revue de littérature') ? ' disabled' : ''), 'Relancer une revue par Zita') : '') : '') +
      suiviZita(p, 'Revue de littérature') +
      (p.synthese ? '<div class="texte synthese">' + PA.paragraphes(p.synthese) + '</div>' : vide('Les grandes idées de la littérature, qui serviront à l’introduction et à la discussion.')) +
      '<p class="muted petit">Zita privilégie les revues à fort impact et les articles du service.</p></section>';
    h += '<section class="bloc">' + titreBloc('Articles (' + gardes.length + ')',
      bouton('data-ajout-biblio', 'Ajouter un article', true) + (PA.admin() && (S.etat.publications || []).length ? bouton('data-biblio-mienne', 'Depuis mes publications') : '') +
      (gardes.length ? bouton('data-copier-biblio', 'Copier (Vancouver)') : '')) +
      (gardes.length ? '<ol class="biblio">' + gardes.map(function (b) { return refHtml(p, b); }).join('') + '</ol>' : vide('Aucun article pour l’instant.')) + '</section>';
    if (ecartes.length) h += '<section class="bloc">' + titreBloc('Écartés (' + ecartes.length + ')') + '<ol class="biblio a-trier">' + ecartes.map(function (b) { return refHtml(p, b); }).join('') + '</ol></section>';
    return h;
  }
  function refHtml(p, b) {
    var lien = b.doi ? 'https://doi.org/' + b.doi : b.pmid ? 'https://pubmed.ncbi.nlm.nih.gov/' + b.pmid + '/' : '';
    var a = String(b.auteurs || '').split(/,\s*/).filter(Boolean);
    var modifiable = inv(p) || b.ajoute_par === S.etat.me.id;
    return '<li><div class="ref-titre">' + (lien ? '<a href="' + esc(lien) + '" target="_blank" rel="noopener noreferrer">' + esc(b.titre) + '</a>' : esc(b.titre)) +
      (oui(b.mien) ? ' <span class="puce thomas">service</span>' : '') + (b.impact ? ' <span class="puce">IF ' + esc(b.impact) + '</span>' : '') +
      (b.source === 'Zita' ? ' <span class="puce info">Zita</span>' : '') + '</div>' +
      '<div class="sec">' + esc((a.length > 3 ? a.slice(0, 3).join(', ') + ' et al.' : a.join(', ')) + (b.revue ? ' · ' + b.revue : '') + (b.annee ? ' · ' + b.annee : '')) + '</div>' +
      (b.note ? '<div class="texte petit">' + PA.paragraphes(b.note) + '</div>' : '') +
      '<div class="ref-actions">' + (inv(p) ? bouton('data-inclure="' + esc(b.id) + '"', b.inclus === 'non' ? 'Réintégrer' : 'Écarter') : '') +
      (modifiable ? bouton('data-modif="biblio" data-id="' + esc(b.id) + '"', 'Modifier') : '') + '</div></li>';
  }
  function fenetreAjoutBiblio(p) {
    PA.fenetre('Ajouter un article',
      '<label class="champ">PMID ou DOI<input name="ident" placeholder="41242318 ou 10.1016/…"></label>' +
      '<p class="muted petit">La fiche est remplie depuis PubMed ou Crossref. Laissez vide pour tout saisir à la main.</p>',
      function (form) {
        var id = PA.valeurs(form).ident.trim();
        return (id ? PA.chercherReference(id) : Promise.resolve({})).then(function (ref) {
          PA.fermerFenetre();
          setTimeout(function () {
            PA.fenetreLigne('biblio', { projet_id: p.id, titre: ref.titre || '', auteurs: ref.auteurs || '', revue: ref.revue || '', annee: ref.annee || '',
              pmid: ref.pmid || '', doi: ref.doi || '', inclus: 'oui', source: 'Manuel' });
          }, 50);
          return true;
        });
      }, { libelleOk: 'Continuer' });
  }
  function fenetreBiblioMienne(p) {
    var deja = de('biblio', p.id).map(function (b) { return b.doi || b.pmid; });
    var pubs = (S.etat.publications || []).filter(function (x) { return deja.indexOf(x.doi || x.pmid) < 0; });
    PA.fenetre('Ajouter depuis mes publications', pubs.length ? pubs.map(function (x) {
      return '<label class="case"><input type="checkbox" name="pub_' + esc(x.id) + '"> ' + esc(x.titre) + ' <span class="muted">(' + esc(x.revue + ' ' + x.annee) + ')</span></label>';
    }).join('') : vide('Toutes vos publications sont déjà dans la liste.'), pubs.length ? function (form) {
      var d = PA.valeurs(form), suite = Promise.resolve();
      pubs.forEach(function (x) {
        if (d['pub_' + x.id] === 'oui') suite = suite.then(function () {
          return PA.appeler('enregistrer', { table: 'biblio', ligne: { projet_id: p.id, titre: x.titre, auteurs: x.auteurs, revue: x.revue, annee: x.annee, pmid: x.pmid, doi: x.doi, inclus: 'oui', mien: 'oui', source: 'Manuel' } });
        });
      });
      return suite.then(PA.puis('Ajouté'));
    } : null, { libelleOk: 'Ajouter' });
  }

  // ================= RÉSULTATS =================
  function conditionsAnalyse(p) {
    var data = de('taches', p.id).filter(function (t) { return t.categorie === DONNEES; });
    var finies = data.filter(function (t) { return t.statut === 'Terminée' || t.statut === 'Validée'; }).length;
    return [
      { ok: p.protocole_statut === 'Validé', txt: 'Protocole validé (Zita suit ses méthodes)' },
      { ok: finies === data.length, txt: data.length ? 'Tâches de recueil / traitement des données terminées : ' + finies + '/' + data.length : 'Aucune tâche de recueil en cours' },
      { ok: !oui(p.aveugle), txt: oui(p.aveugle) ? 'Lecture en aveugle en cours' : 'Pas de lecture en aveugle en cours' }
    ];
  }
  function ongletResultats(p) {
    var l = de('resultats', p.id).sort(PA.parNum('ordre'));
    var h = '';
    if (oui(p.aveugle)) h += '<div class="alerte">Lecture en aveugle en cours : ne pas déposer de résultats avant la levée de l’aveugle.</div>';
    var conds = conditionsAnalyse(p), pret = conds.every(function (c) { return c.ok; });
    h += '<section class="bloc">' + titreBloc('Analyse', inv(p) ? bouton('data-analyse' + (pret && !zitaEnCours(p, 'Analyse') ? '' : ' disabled'), 'Lancer l’analyse', true) : '') +
      '<ul class="conditions">' + conds.map(function (c) { return '<li class="' + (c.ok ? 'ok' : 'non') + '"><span aria-hidden="true">' + (c.ok ? '✓' : '·') + '</span>' + esc(c.txt) + '</li>'; }).join('') + '</ul>' +
      suiviZita(p, 'Analyse') +
      '<p class="muted petit">Seuls les investigateurs lancent l’analyse. Zita la fait en suivant les méthodes du protocole et présente ici tous les résultats (agrégés, sans donnée de patient).</p></section>';
    var figures = l.filter(function (r) { return r.type === 'Figure' && r.fichier_id; });
    h += '<section class="bloc">' + titreBloc('Résultats', inv(p) ? bouton('data-ajout="resultats"', 'Ajouter') + (figures.length ? bouton('data-composer', 'Mise en page des figures') : '') : '') +
      (l.length ? '<div class="resultats">' + l.map(resultatHtml).join('') + '</div>' : vide('Pas encore de résultats.')) + '</section>';
    return h;
  }
  function resultatHtml(r) {
    var corps = '', p = PA.projet(r.projet_id);
    if (r.type === 'Figure') corps = r.fichier_id ? '<img data-fichier="' + esc(r.fichier_id) + '" alt="' + esc(r.titre) + '" class="figure">' : vide('Image manquante.');
    else if (r.type === 'Tableau') corps = PA.G.tableauHtml(r.contenu);
    else if (r.type === 'Graphe') corps = PA.G.grapheDonnees(r.contenu, r.format) + '<details class="donnees-brutes"><summary>Voir les données</summary>' + PA.G.tableauHtml(r.contenu) + '</details>';
    else corps = '<div class="texte">' + PA.paragraphes(r.contenu) + '</div>';
    return '<figure class="resultat"><figcaption><span class="etiquette">' + esc(r.type) + '</span><strong>' + esc(r.titre) + '</strong>' +
      (p && inv(p) ? bouton('data-modif="resultats" data-id="' + esc(r.id) + '"', 'Modifier') : '') +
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
      '<p class="muted petit">Largeurs usuelles des consignes aux auteurs : vérifiez celles de la revue visée.</p></div>' +
      '<div class="composer-apercu"><canvas id="canevas"></canvas><p class="muted petit" id="canevas-info"></p>' +
      '<div class="boutons"><button type="button" class="btn" id="btn-png">Télécharger en PNG</button></div></div></div>';
    PA.fenetre('Mise en page des figures', h, function () {
      var c = $('canevas');
      return new Promise(function (ok) { c.toBlob(ok, 'image/png'); }).then(function (blob) {
        return PA.deposer(p.id, new File([blob], 'figure-composee.png', { type: 'image/png' }));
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
      $('btn-png').addEventListener('click', function () { $('canevas').toBlob(function (b) { PA.telecharger('figure.png', b, 'image/png'); }, 'image/png'); });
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

  // ================= POSTER =================
  function resultatsSortis(p) { return de('resultats', p.id).length > 0; }
  function ongletPoster(p) {
    if (!resultatsSortis(p) && !p.poster_choix) return '<section class="bloc">' + titreBloc('Poster') + vide('Le poster se décide quand les résultats sont sortis (onglet Résultats).') + '</section>';
    var versions = de('documents', p.id).filter(function (d) { return d.categorie === 'Poster'; }).sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    var h = '<section class="bloc">' + titreBloc('Poster');
    if (!p.poster_choix) {
      h += (inv(p) ? '<p>Les résultats sont sortis. Faire un poster ?</p><div class="boutons">' + bouton('data-poster-oui', 'Faire un poster', true) + bouton('data-poster-non', 'Pas de poster') + '</div>'
        : vide('Les investigateurs n’ont pas encore décidé s’il y aura un poster.')) + '</section>';
      return h;
    }
    if (p.poster_choix === 'non') return h + '<p>Pas de poster prévu.</p>' + (inv(p) ? bouton('data-poster-oui', 'Changer d’avis : faire un poster') : '') + '</section>';
    h += '<dl class="fiche"><dt>Format</dt><dd>' + esc(p.poster_format_type === 'Congrès' ? 'Imposé par le congrès : ' + p.poster_congres : 'Libre') + '</dd>' +
      (p.poster_format ? '<dt>Consignes</dt><dd>' + esc(p.poster_format) + '</dd>' : '') + '</dl>' +
      (inv(p) ? '<div class="boutons">' + bouton('data-poster-suivant' + (zitaEnCours(p, 'Poster') ? ' disabled' : ''), versions.length ? 'Générer la version ' + (versions.length + 1) : 'Demander la version 1 à Zita', true) +
        bouton('data-poster-oui', 'Changer le format') + bouton('data-ajout-poster', 'Ajouter une version à la main') + '</div>' : '') +
      suiviZita(p, 'Poster') + '</section>';
    h += '<section class="bloc">' + titreBloc('Versions (' + versions.length + ')') +
      (versions.length ? '<ul class="versions">' + versions.map(function (d, i) {
        return '<li><span class="v">' + esc(d.version || 'v' + (versions.length - i)) + '</span><div class="cible-txt">' +
          (PA.lienSur(d.lien) ? lienExterne(d.lien, d.titre + ' ↗') : esc(d.titre)) + '<div class="sec">' + esc(PA.dateCourte(d.date, true)) + (i === 0 ? ' · dernière version' : '') + '</div></div>' +
          (inv(p) ? bouton('data-modif="documents" data-id="' + esc(d.id) + '"', 'Modifier') : '') + '</li>';
      }).join('') + '</ul>' : vide('Pas encore de version.')) +
      '<p class="muted petit">La version suivante intègre les remarques des investigateurs saisies ici et celles envoyées à Zita dans l’onglet Échanges.</p></section>';
    return h;
  }
  function fenetrePosterFormat(p) {
    PA.fenetre('Poster : format',
      PA.champ({ n: 'format_type', l: 'Format', liste: [{ v: 'Congrès', n: 'Imposé par un congrès' }, { v: 'Libre', n: 'Libre' }] }, p.poster_format_type || 'Congrès') +
      PA.champ({ n: 'congres', l: 'Congrès', ph: 'ECR 2027, JFR 2027…' }, p.poster_congres) +
      PA.champ({ n: 'format', l: 'Format attendu', t: 'textarea', ph: 'Dimensions, orientation, nombre de diapositives (EPOS), polices, logos… Obligatoire pour un format libre.' }, p.poster_format),
      function (form) {
        var d = PA.valeurs(form); d.projet_id = p.id; d.type = 'Poster'; d.choix = 'oui';
        return PA.appeler('confierZita', d).then(PA.puis('Poster demandé à Zita'));
      }, { libelleOk: 'Demander le poster à Zita' });
  }
  function fenetrePosterSuivant(p) {
    PA.fenetre('Nouvelle version du poster',
      PA.champ({ n: 'texte', l: 'Remarques à intégrer', t: 'textarea', grand: true, ph: 'Commentaires des investigateurs sur la version précédente…' }, ''),
      function (form) {
        return PA.appeler('confierZita', { projet_id: p.id, type: 'Poster', texte: PA.valeurs(form).texte }).then(PA.puis('Nouvelle version demandée à Zita'));
      }, { libelleOk: 'Demander à Zita' });
  }

  // ================= REVUE =================
  function ongletRevue(p) {
    if (!resultatsSortis(p) && !de('cibles', p.id).length) return '<section class="bloc">' + titreBloc('Choix de la revue') + vide('Le choix de la revue se fait quand les résultats sont sortis.') + '</section>';
    var cibles = de('cibles', p.id).sort(PA.parNum('rang'));
    var maxIf = Math.max.apply(null, cibles.map(function (c) { return parseFloat(c.impact) || 0; }).concat([1]));
    var h = '<section class="bloc">' + titreBloc('Choix de la revue', inv(p) ? bouton('data-zita="Choix des revues"' + (zitaEnCours(p, 'Choix des revues') ? ' disabled' : ''), cibles.length ? 'Redemander une liste à Zita' : 'Demander une liste à Zita', !cibles.length) +
      bouton('data-ajout="cibles"', 'Ajouter une revue') : '') +
      suiviZita(p, 'Choix des revues') +
      (cibles.length ? '<ul class="cibles' + (inv(p) ? ' triable-cibles' : '') + '">' + cibles.map(function (c, i) {
        var ifn = parseFloat(c.impact) || 0;
        return '<li data-id="' + esc(c.id) + '"' + (c.statut === 'Choisie' ? ' class="choisie"' : '') + '>' + (inv(p) ? '<span class="poignee-auteur" aria-hidden="true">⋮⋮</span>' : '') +
          '<span class="rang">' + (i + 1) + '</span><div class="cible-txt"><div><strong>' + esc(c.revue) + '</strong> ' +
          (c.statut === 'Choisie' ? '<span class="puce ok">choisie</span>' : c.statut !== 'Proposée' ? '<span class="puce">' + esc(c.statut.toLowerCase()) + '</span>' : '') +
          (c.quartile ? ' <span class="puce">' + esc(c.quartile) + '</span>' : '') + (c.source === 'Zita' ? ' <span class="puce info">Zita</span>' : '') + '</div>' +
          (c.justification ? '<div class="sec">' + esc(c.justification) + '</div>' : '') + (c.scope ? '<div class="sec">' + esc(c.scope) + '</div>' : '') +
          (inv(p) ? '<div class="boutons">' + (c.statut !== 'Choisie' ? bouton('data-choisir="' + esc(c.id) + '"', 'Choisir cette revue') : '') + bouton('data-modif="cibles" data-id="' + esc(c.id) + '"', 'Modifier') + '</div>' : '') + '</div>' +
          '<span class="if"' + info([c.revue, 'Impact factor ≈ ' + (c.impact || '?'), 'à vérifier (JCR)']) + '><span class="if-barre"><span style="width:' + (ifn / maxIf * 100) + '%"></span></span><span class="num">' + esc(c.impact || '—') + '</span></span></li>';
      }).join('') + '</ul><p class="muted petit">Ordre de soumission' + (inv(p) ? ' : glissez ⋮⋮ pour le changer' : '') + '. Zita classe les revues selon la littérature récente, l’impact factor et le rang ; IF à vérifier (JCR).</p>'
        : vide('Pas encore de liste de revues.')) + '</section>';
    return h;
  }

  // ================= ARTICLE =================
  function ongletArticle(p) {
    var cibles = de('cibles', p.id).sort(PA.parNum('rang'));
    var choisie = p.revue_choisie ? PA.ligne('cibles', p.revue_choisie) : null;
    var dejaEcrit = de('documents', p.id).some(function (d) { return d.categorie === 'Manuscrit'; });
    var enCours = zitaEnCours(p, 'Rédaction article');
    var revision = de('soumissions', p.id).filter(function (s) { return /^Révision (mineure|majeure)$/.test(s.decision); })
      .sort(function (a, b) { return String(b.date_decision).localeCompare(String(a.date_decision)); })[0];
    var cta = !inv(p) ? '' : dejaEcrit
      ? bouton('data-article-version' + (choisie && !enCours ? '' : ' disabled'), 'Nouvelle version', true)
      : bouton('data-article-lancer' + (cibles.length && !enCours ? '' : ' disabled'), 'Lancer la rédaction', true);
    var h = (revision && p.statut === 'En révision' ? '<div class="alerte info">' + esc(revision.revue) + ' demande une ' + esc(revision.decision.toLowerCase()) +
        (revision.date_limite ? ', à rendre le ' + esc(PA.dateCourte(revision.date_limite, true)) : '') +
        '. « Nouvelle version » : Zita intègre les reviews des reviewers et rédige la réponse point par point.</div>' : '') +
      '<section class="bloc">' + titreBloc('Rédaction', cta) +
      (choisie ? '<p>Revue : <strong>' + esc(choisie.revue) + '</strong></p>' : vide('Choisissez d’abord la revue dans l’onglet Revue.')) +
      suiviZita(p, 'Rédaction article') +
      '<p class="muted petit">Zita rédige l’article selon les consignes aux auteurs de la revue, ou ajuste seulement la forme d’un article déjà écrit. Pour une nouvelle version, elle intègre vos commentaires et les reviews des reviewers.</p></section>';

    // Fichiers de la soumission, par catégorie, avec leurs versions
    var cats = S.etat.listes.categoriesSoumission, docs = de('documents', p.id).filter(function (d) { return cats.indexOf(d.categorie) >= 0; });
    h += '<section class="bloc">' + titreBloc('Documents à soumettre', (inv(p) ? bouton('data-dossier-article', p.article_dossier ? 'Changer le dossier' : 'Dossier Drive de soumission') : '') + bouton('data-ajout-soumission', 'Ajouter une version')) +
      (PA.lienSur(p.article_dossier) ? '<p><a class="btn btn-petit" href="' + esc(p.article_dossier) + '" target="_blank" rel="noopener noreferrer">Ouvrir le dossier de soumission ↗</a></p>' : '') +
      (docs.length ? '<div class="soumission-docs">' + cats.map(function (c) {
        var l = docs.filter(function (d) { return d.categorie === c; }).sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
        if (!l.length) return '';
        return '<div class="cat-docs"><p class="etiquette">' + esc(c) + '</p><ul class="versions">' + l.map(function (d, i) {
          return '<li><span class="v">' + esc(d.version || '—') + '</span><div class="cible-txt">' + (PA.lienSur(d.lien) ? lienExterne(d.lien, d.titre + ' ↗') : d.fichier_id ? '<button class="lien" data-fichier-dl="' + esc(d.fichier_id) + '">' + esc(d.titre) + '</button>' : esc(d.titre)) +
            '<div class="sec">' + esc(PA.dateCourte(d.date, true)) + (i === 0 ? ' · dernière' : '') + '</div></div>' +
            '<span class="puce ' + (d.statut === 'Prêt' ? 'ok' : 'bientot') + '">' + esc(d.statut === 'Prêt' ? 'prêt à soumettre' : 'brouillon') + '</span>' +
            (inv(p) || d.ajoute_par === S.etat.me.id ? bouton('data-modif="documents" data-id="' + esc(d.id) + '"', 'Modifier') : '') + '</li>';
        }).join('') + '</ul></div>';
      }).join('') + '</div>' : vide('Manuscrit, page de titre, figures, tableaux, lettre à l’éditeur… : chaque fichier du Drive avec ses versions.')) + '</section>';

    // Relecture par les auteurs
    var envois = de('envois', p.id).sort(function (a, b) { return b.date.localeCompare(a.date); });
    h += '<section class="bloc">' + titreBloc('Relecture par les auteurs', inv(p) ? bouton('data-relecture', 'Envoyer aux auteurs pour relecture', true) : '') +
      '<p class="muted petit">Chaque auteur reçoit un mail avec le lien du dossier Drive de soumission (pas d’accès à la plateforme), et la date limite s’il s’agit d’une révision.</p>' +
      (envois.length ? '<ul class="demandes">' + envois.map(function (e) {
        return '<li><div class="comm-tete"><strong>' + esc(e.type) + '</strong><span class="sec">' + esc(PA.dateCourte(e.date, true) + ' · ' + e.auteur) + '</span>' +
          (e.date_limite ? '<span class="puce bientot">retour avant le ' + esc(PA.dateCourte(e.date_limite, true)) + '</span>' : '') + '</div>' +
          '<div class="sec">À : ' + esc(e.destinataires) + '</div>' + (e.message ? '<div class="texte petit">' + PA.paragraphes(e.message) + '</div>' : '') + '</li>';
      }).join('') + '</ul>' : '') + '</section>';

    // Soumission et décisions
    var sou = de('soumissions', p.id).sort(function (a, b) { return String(a.date_soumission || a.date_decision).localeCompare(String(b.date_soumission || b.date_decision)); });
    h += '<section class="bloc">' + titreBloc('Soumission', inv(p) ? bouton('data-soumettre', 'Signaler la soumission', true) : '') +
      (sou.length ? '<ol class="frise-sou">' + sou.map(function (s) {
        var cls = /Refus/.test(s.decision) ? 'retard' : /Accepté|Publié/.test(s.decision) ? 'ok' : /Révision/.test(s.decision) ? 'bientot' : 'info';
        return '<li class="' + cls + (inv(p) ? ' cliquable' : '') + '"' + (inv(p) ? ' data-modif="soumissions" data-id="' + esc(s.id) + '"' : '') + '>' +
          '<span class="fs-point"></span><div class="fs-txt"><div class="sec">' + esc(PA.dateCourte(s.date_soumission, true) || 'date ?') + '</div>' +
          '<strong>' + esc(s.revue) + '</strong>' + (s.impact ? ' <span class="muted petit">IF ' + esc(s.impact) + '</span>' : '') +
          '<div class="personnes"><span class="puce ' + cls + '">' + esc(s.decision) + '</span>' + (s.date_decision ? '<span class="puce">' + esc(PA.dateCourte(s.date_decision, true)) + '</span>' : '') +
          (s.date_limite && /Révision (mineure|majeure)/.test(s.decision) ? '<span class="puce urgent">à rendre le ' + esc(PA.dateCourte(s.date_limite, true)) + '</span>' : '') +
          (s.reference ? '<span class="puce">' + esc(s.reference) + '</span>' : '') + '</div>' + (s.notes ? '<p class="petit">' + esc(s.notes) + '</p>' : '') + '</div></li>';
      }).join('') + '</ol>' + (inv(p) ? '<p class="muted petit">Cliquez sur une soumission pour noter la décision. En cas de révision, Zita ajoute l’échéance et relance l’équipe quand elle approche.</p>' : '') : vide('Pas encore soumis.')) + '</section>';
    return h;
  }
  function fenetreLancerArticle(p) {
    var cibles = de('cibles', p.id).sort(PA.parNum('rang'));
    PA.fenetre('Lancer la rédaction',
      PA.champ({ n: 'revue', l: 'Revue', liste: cibles.map(function (c) { return { v: c.id, n: c.revue + (c.impact ? ' (IF ' + c.impact + ')' : '') }; }) }, p.revue_choisie) +
      PA.champ({ n: 'mode', l: 'Travail demandé', liste: [{ v: 'complet', n: 'Rédiger l’article' }, { v: 'forme', n: 'L’article est écrit : ajuster la forme aux consignes de la revue' }] }, 'complet') +
      PA.champ({ n: 'texte', l: 'Consignes (facultatif)', t: 'textarea', ph: 'Lien vers le texte existant, points à soigner, nombre de mots…' }, ''),
      function (form) {
        var d = PA.valeurs(form); d.projet_id = p.id; d.type = 'Rédaction article';
        return PA.appeler('confierZita', d).then(PA.puis('Rédaction confiée à Zita'));
      }, { libelleOk: 'Confier à Zita' });
  }
  function fenetreNouvelleVersion(p) {
    var reviews = de('documents', p.id).filter(function (d) { return d.categorie === 'Reviews'; }).sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    var h = '<p class="etiquette">Reviews des reviewers</p>' +
      (reviews.length ? reviews.map(function (d, i) {
        return '<label class="case"><input type="checkbox" name="rv_' + esc(d.id) + '"' + (i === 0 ? ' checked' : '') + '> ' + esc(d.titre) + ' <span class="muted">' + esc(PA.dateCourte(d.date, true)) + '</span></label>';
      }).join('') : '<p class="muted petit">Aucune review enregistrée dans le projet.</p>') +
      champFichiers('Ajouter les reviews en fichier (PDF, Word…)') +
      PA.champ({ n: 'reviews_texte', l: 'ou les coller ici', t: 'textarea', grand: true, ph: 'Texte du mail de décision : Reviewer 1… Reviewer 2…' }, '') +
      PA.champ({ n: 'texte', l: 'Vos commentaires pour cette version', t: 'textarea', ph: 'Points à changer, ce qu’il faut garder, réponses à donner aux reviewers…' }, '') +
      '<p class="muted petit">Zita intègre directement chaque remarque des reviewers dans le manuscrit, rédige la réponse point par point, et dépose les nouvelles versions dans « Documents à soumettre ». Elle cherche aussi le mail de décision de la revue dans la boîte de MPT.</p>';
    PA.fenetre('Nouvelle version de l’article', h, function (form) {
      var d = PA.valeurs(form), ids = reviews.filter(function (x) { return d['rv_' + x.id] === 'oui'; }).map(function (x) { return x.id; });
      var aujourdhui = new Date().toISOString().slice(0, 10), files = fichiersDuFormulaire(form), suite = Promise.resolve();
      Array.prototype.forEach.call(files, function (f) {
        suite = suite.then(function () { return PA.deposer(p.id, f); }).then(function (fid) {
          return PA.appeler('enregistrer', { table: 'documents', ligne: { projet_id: p.id, categorie: 'Reviews', titre: 'Reviews : ' + f.name, fichier_id: fid, date: aujourdhui, statut: 'Prêt' } });
        }).then(function (rep) { ids.push(rep.id); });
      });
      return suite.then(function () {
        return PA.appeler('confierZita', { projet_id: p.id, type: 'Rédaction article', mode: 'version', reviews: ids, reviews_texte: d.reviews_texte, texte: d.texte });
      }).then(PA.puis('Nouvelle version confiée à Zita'));
    }, { libelleOk: 'Confier à Zita', large: true });
  }
  function fenetreRelecture(p) {
    var auteurs = de('auteurs', p.id).filter(function (a) { return a.auteur !== 'non'; }).sort(PA.parNum('ordre'));
    var revision = /^En révision/.test(p.statut);
    var ech = revision ? de('echeances', p.id).filter(function (e) { return e.nature === 'Révision' && e.statut === 'À faire'; }).sort(function (a, b) { return a.date.localeCompare(b.date); })[0] : null;
    var h = (revision ? '<div class="alerte info">Révision en cours' + (ech ? ' : à rendre le ' + esc(PA.dateCourte(ech.date, true)) : '') + '. La date limite figurera dans le mail.</div>' : '') +
      PA.champ({ n: 'lien', l: 'Lien du dossier Drive de soumission', t: 'url', requis: true, ph: 'https://drive.google.com/…' }, p.article_dossier) +
      PA.champ({ n: 'date_limite', l: 'Retour des commentaires avant le', t: 'date', requis: revision }, ech ? PA.enDate(ech.date).toISOString().slice(0, 10) : '') +
      PA.champ({ n: 'message', l: 'Message (facultatif)', t: 'textarea' }, '') +
      '<p class="etiquette">Destinataires</p>' + auteurs.map(function (a) {
        var ok = !!a.email;
        return '<label class="case"><input type="checkbox" name="dest_' + esc(a.id) + '"' + (ok ? ' checked' : ' disabled') + '> ' + esc(a.nom) +
          ' <span class="muted">' + esc(ok ? a.email : '(pas d’adresse : ajoutez-la dans l’équipe)') + '</span></label>';
      }).join('') +
      '<p class="muted petit">Vérifiez le partage du dossier Drive : chaque auteur doit pouvoir l’ouvrir.</p>';
    PA.fenetre('Envoyer aux auteurs pour relecture', h, function (form) {
      var d = PA.valeurs(form), ids = auteurs.filter(function (a) { return d['dest_' + a.id] === 'oui'; }).map(function (a) { return a.id; });
      if (!ids.length) throw new Error('Choisissez au moins un destinataire.');
      return PA.appeler('envoyerRelecture', { projet_id: p.id, lien: d.lien, date_limite: d.date_limite, message: d.message, ids: ids, revision: revision })
        .then(PA.puis('Relecture envoyée'));
    }, { libelleOk: 'Envoyer les mails', large: true });
  }

  // ================= ÉCHÉANCES =================
  function ongletEcheances(p) {
    var l = de('echeances', p.id).sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
    return '<section class="bloc">' + titreBloc('Échéances du projet', inv(p) ? bouton('data-ajout="echeances"', 'Ajouter une échéance', true) : '') +
      '<p class="muted petit">On peut en ajouter à tout moment. Zita en ajoute aussi d’elle-même : révisions demandées, et dates trouvées dans les mails de relance (abstracts, posters, révisions).</p>' +
      (l.length ? '<div class="defile"><table class="tableau empile"><thead><tr><th>Date</th><th>Quoi</th><th>Nature</th><th>Statut</th></tr></thead><tbody>' +
      l.map(function (x) {
        var fait = x.statut !== 'À faire', j = PA.joursAvant(x.date);
        return '<tr' + (inv(p) ? ' class="cliquable" data-modif="echeances" data-id="' + esc(x.id) + '"' : '') + (fait ? ' style="opacity:.55"' : '') + '>' +
          '<td class="num">' + esc(PA.dateCourte(x.date, true) || '—') + (fait ? '' : '<div class="sec ' + (j < 0 ? 'rouge' : '') + '">' + esc(PA.delai(x.date)) + '</div>') + '</td>' +
          '<td><strong>' + esc(x.evenement) + '</strong>' + (x.notes ? '<div class="sec">' + esc(x.notes) + '</div>' : '') + (PA.lienSur(x.lien) ? '<div>' + lienExterne(x.lien, 'lien') + '</div>' : '') + '</td>' +
          '<td>' + esc(x.nature) + (x.source && x.source !== 'Manuel' ? '<div class="sec">' + esc(x.source) + '</div>' : '') + '</td><td>' + esc(x.statut) + '</td></tr>';
      }).join('') + '</tbody></table></div>' : vide('Aucune échéance.')) + '</section>';
  }

  // ================= ÉCHANGES =================
  var TRAVAUX = ['Résumé protocole', 'Revue de littérature', 'Analyse', 'Poster', 'Choix des revues', 'Rédaction article'];
  function ongletEchanges(p) {
    var l = de('demandes', p.id).filter(function (q) { return TRAVAUX.indexOf(q.type) < 0; }).sort(function (a, b) { return a.date.localeCompare(b.date); });
    var dest = PA.admin() ? [{ v: 'Zita', n: 'À Zita' }, { v: 'Question', n: 'Note pour moi' }] : [{ v: 'Question', n: 'À MPT' }, { v: 'Zita', n: 'À Zita' }];
    if (p.benoit === 'oui' && inv(p)) dest.push({ v: 'Benoît', n: 'À Benoît, l’agent de Thomas (transmis par Zita)' });
    var h = '<section class="bloc">' + titreBloc('Échanges') +
      '<p class="muted petit">Zita répond d’elle-même aux points déjà connus et décidés (protocole, tâches, méthodes), en général dans la journée, et vous prévient par mail. Elle ne prend aucune décision : celles-ci restent à MPT et aux investigateurs.</p>' +
      (l.length ? '<div class="fil-zita">' + l.map(function (q) {
        var qui = q.type === 'Zita' ? 'Zita' : q.type === 'Benoît' ? 'Benoît (via Zita)' : 'MPT';
        var vers = q.type === 'Zita' ? 'à Zita' : q.type === 'Benoît' ? 'à Benoît' : q.type === 'Aide' ? 'demande d’aide' : q.type === 'Relecture de thèse' ? 'relecture de thèse' : 'à MPT';
        return '<div class="bulle moi"><span class="qui">' + esc(q.auteur) + ' · ' + esc(vers) + ' · ' + esc(PA.dateCourte(q.date)) + '</span>' + PA.paragraphes(q.texte) +
          (PA.lienSur(q.lien) ? lienExterne(q.lien, 'Ouvrir le lien') : '') + '</div>' +
          (q.reponse ? '<div class="bulle zita"><span class="qui">' + esc(qui) + ' · ' + esc(PA.dateCourte(q.date_reponse)) + '</span>' + PA.paragraphes(q.reponse) + '</div>'
            : '<div class="bulle zita attente"><span class="qui">' + esc(qui) + '</span>Réponse à venir…</div>') +
          (PA.admin() ? '<div class="bulle-actions">' + bouton('data-repondre="' + esc(q.id) + '"', q.reponse ? 'Modifier la réponse' : 'Répondre') +
            (q.statut !== 'Traitée' ? bouton('data-traitee="' + esc(q.id) + '"', 'Marquer traitée') : '') + bouton('data-suppr="demandes" data-id="' + esc(q.id) + '"', 'Effacer') + '</div>' : '');
      }).join('') + '</div>' : vide('Pas encore de message.')) +
      '<form class="ajout" data-form="question"><textarea name="texte" required maxlength="4000" placeholder="Votre message…"></textarea>' +
      '<div class="rangee"><select name="type">' + PA.options(dest) + '</select><button class="btn btn-plein">Envoyer</button></div></form></section>';
    // Benoît : seulement si Thomas est collaborateur ou investigateur du projet.
    if (PA.admin() && p.benoit_possible === 'oui') {
      h += '<section class="bloc">' + titreBloc('Benoît, l’agent de Thomas') +
        '<label class="case"><input type="checkbox" data-option-benoit' + (p.benoit === 'oui' ? ' checked' : '') + '> Échanger avec Benoît sur ce projet</label>' +
        '<p class="muted petit">Thomas est dans l’équipe de ce projet. Activé, Zita peut transmettre vos messages à Benoît et lui résumer l’avancement (comme des informations, jamais comme des décisions). Si Thomas quitte l’équipe ou devient co-auteur, les échanges se coupent d’eux-mêmes.</p></section>';
    }
    if (inv(p)) {
      var travaux = de('demandes', p.id).filter(function (q) { return TRAVAUX.indexOf(q.type) >= 0; }).sort(function (a, b) { return b.date.localeCompare(a.date); });
      if (travaux.length) h += '<section class="bloc">' + titreBloc('Travaux confiés à Zita') + '<ul class="demandes">' + travaux.map(function (q) {
        var cls = q.statut === 'Traitée' ? 'ok' : q.statut === 'En cours' ? 'info' : 'bientot';
        return '<li><div class="comm-tete"><strong>' + esc(q.type) + '</strong><span class="puce ' + cls + '">' + esc(q.statut === 'Traitée' ? 'fait' : 'en cours') + '</span><span class="sec">' + esc(q.auteur + ' · ' + PA.dateCourte(q.date)) + '</span></div>' +
          '<div class="texte petit">' + PA.paragraphes(q.texte) + '</div>' + (q.reponse ? '<p class="comm-rep"><span class="etiquette">Zita</span> ' + PA.liensHtml(q.reponse) + '</p>' : '') +
          (PA.admin() ? '<div class="boutons">' + bouton('data-repondre="' + esc(q.id) + '"', 'Répondre') + (q.statut !== 'Traitée' ? bouton('data-traitee="' + esc(q.id) + '"', 'Marquer traitée') : '') + '</div>' : '') + '</li>';
      }).join('') + '</ul></section>';
    }
    return h;
  }
  function fenetreRepondre(q) {
    PA.fenetre('Répondre',
      '<blockquote>' + esc(q.texte || q.lien) + '</blockquote>' + PA.champ({ n: 'reponse', l: 'Réponse', t: 'textarea', grand: true, requis: true }, q.reponse) +
      PA.champ({ n: 'statut', l: 'Statut', liste: S.etat.listes.statutsDemande }, 'Traitée') +
      '<p class="muted petit">La personne reçoit la réponse par mail si elle a une adresse.</p>',
      function (form) { var d = PA.valeurs(form); return PA.appeler('repondreDemande', { id: q.id, reponse: d.reponse, statut: d.statut }).then(PA.puis('Réponse enregistrée')); });
  }

  // ================= Tri (auteurs, revues) =================
  function activerTri(p) {
    if (!window.Sortable) return;
    var el = $('p-contenu').querySelector('.triable-auteurs');
    if (el) Sortable.create(el, { handle: '.poignee-auteur', animation: 150, ghostClass: 'fantome', onEnd: function () {
      var ids = Array.prototype.map.call(el.children, function (li) { return li.getAttribute('data-id'); });
      PA.appeler('ordonnerAuteurs', { projet_id: p.id, ids: ids }, { discret: true }).then(PA.puis('Ordre des auteurs enregistré')).catch(PA.echec);
    } });
    var cl = $('p-contenu').querySelector('.triable-cibles');
    if (cl) Sortable.create(cl, { handle: '.poignee-auteur', animation: 150, ghostClass: 'fantome', onEnd: function () {
      var ids = Array.prototype.map.call(cl.children, function (li) { return li.getAttribute('data-id'); });
      PA.appeler('ordonnerCibles', { projet_id: p.id, ids: ids }, { discret: true }).then(PA.puis('Ordre de soumission enregistré')).catch(PA.echec);
    } });
  }

  // ================= Événements =================
  $('p-contenu').addEventListener('change', function (ev) {
    if (ev.target.matches('[data-option-benoit]')) {
      PA.appeler('optionBenoit', { projet_id: S.projetOuvert, actif: ev.target.checked ? 'oui' : 'non' })
        .then(PA.puis(ev.target.checked ? 'Échanges avec Benoît activés' : 'Échanges avec Benoît désactivés')).catch(function (e) { PA.toast(e.message); PA.rendre(); });
    }
  });
  $('p-contenu').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var f = ev.target;
    if (f.getAttribute('data-form') === 'question') {
      PA.appeler('demander', { projet_id: S.projetOuvert, type: f.type.value, texte: f.texte.value }).then(PA.puis('Message envoyé')).catch(PA.echec);
    }
  });
  $('p-contenu').addEventListener('click', function (ev) {
    var b, p = PA.projet(S.projetOuvert); if (!p) return;
    function a(n) { return b.getAttribute(n); }
    function quand(sel) { b = ev.target.closest(sel); return !!b; }
    if (quand('[disabled]')) return;
    if (quand('[data-fichier-dl]')) { PA.ouvrirFichier(a('data-fichier-dl')); return; }
    if (quand('[data-membre]')) { fenetreMembre(p, a('data-membre') ? PA.ligne('auteurs', a('data-membre')) : null); return; }
    if (quand('[data-acces]')) { fenetreAcces(PA.ligne('auteurs', a('data-acces'))); return; }
    if (quand('[data-suppr]')) {
      if (!confirm('Effacer ?')) return;
      PA.appeler('supprimer', { table: a('data-suppr'), id: a('data-id') }).then(PA.puis()).catch(PA.echec); return;
    }
    if (quand('[data-ajout]')) {
      var t = a('data-ajout'), base = { projet_id: p.id };
      if (t === 'cibles') { base.rang = String(de('cibles', p.id).length + 1); base.source = 'Manuel'; }
      if (t === 'taches') base.categorie = 'Autre';
      PA.fenetreLigne(t, base); return;
    }
    if (quand('[data-ajout-doc]')) { PA.fenetreLigne('documents', { projet_id: p.id, categorie: 'Drive de travail', date: new Date().toISOString().slice(0, 10) }); return; }
    if (quand('[data-ajout-poster]')) {
      var n = de('documents', p.id).filter(function (d) { return d.categorie === 'Poster'; }).length + 1;
      PA.fenetreLigne('documents', { projet_id: p.id, categorie: 'Poster', titre: 'Poster v' + n, version: 'v' + n, statut: 'Prêt', date: new Date().toISOString().slice(0, 10) }); return;
    }
    if (quand('[data-ajout-soumission]')) { PA.fenetreLigne('documents', { projet_id: p.id, categorie: 'Manuscrit', statut: 'Brouillon', date: new Date().toISOString().slice(0, 10) }); return; }
    // Tâches
    if (quand('[data-faite]')) { fenetreTacheFaite(PA.ligne('taches', a('data-faite'))); return; }
    if (quand('[data-aide]')) { fenetreAide(PA.ligne('taches', a('data-aide'))); return; }
    if (quand('[data-joindre]')) { fenetreJoindre(PA.ligne('taches', a('data-joindre'))); return; }
    if (quand('[data-valider]')) { PA.appeler('tacheValider', { id: a('data-valider') }).then(PA.puis('Tâche validée')).catch(PA.echec); return; }
    if (quand('[data-rouvrir]')) { PA.appeler('tacheValider', { id: a('data-rouvrir'), rouvrir: true }).then(PA.puis('Tâche rouverte')).catch(PA.echec); return; }
    // Protocole
    if (quand('[data-protocole-modifier]')) {
      PA.fenetre('Protocole', PA.champ({ n: 'lien', l: 'Lien vers le protocole original (Drive)', t: 'url', ph: 'https://docs.google.com/…' }, p.protocole_lien) +
        PA.champ({ n: 'resume', l: 'Résumé (titres « ## », listes « - »)', t: 'textarea', grand: true }, p.protocole_resume),
        function (form) { var d = PA.valeurs(form); d.projet_id = p.id; return PA.appeler('enregistrerProtocole', d).then(PA.puis('Protocole enregistré')); }, { large: true });
      return;
    }
    if (quand('[data-protocole-valider]')) {
      PA.fenetre('Valider le protocole', '<p>Une fois validé, le protocole ne pourra plus être modifié, sauf par un amendement.</p><p>Zita lancera alors la revue de la littérature.</p>',
        function () { return PA.appeler('validerProtocole', { projet_id: p.id }).then(PA.puis('Protocole validé')); }, { libelleOk: 'Valider' });
      return;
    }
    if (quand('[data-amendement-valider]')) {
      var am = a('data-amendement-valider');
      PA.fenetre('Valider l’amendement', '<p>Une fois validé, l’amendement ne pourra plus être modifié.</p>',
        function () { return PA.appeler('validerAmendement', { id: am }).then(PA.puis('Amendement validé')); }, { libelleOk: 'Valider' });
      return;
    }
    if (quand('[data-zita]')) {
      var type = a('data-zita');
      PA.appeler('confierZita', { projet_id: p.id, type: type }).then(PA.puis(type + ' : demandé à Zita')).catch(PA.echec); return;
    }
    // Bibliographie
    if (quand('[data-synthese]')) {
      PA.fenetre('Synthèse de la littérature', PA.champ({ n: 'synthese', l: 'Grandes idées (paragraphes, listes avec « - »)', t: 'textarea', grand: true }, p.synthese),
        function (form) { return PA.appeler('synthese', { projet_id: p.id, synthese: PA.valeurs(form).synthese }).then(PA.puis('Synthèse enregistrée')); }, { large: true });
      return;
    }
    if (quand('[data-ajout-biblio]')) { fenetreAjoutBiblio(p); return; }
    if (quand('[data-biblio-mienne]')) { fenetreBiblioMienne(p); return; }
    if (quand('[data-copier-biblio]')) {
      PA.copier(de('biblio', p.id).filter(function (x) { return x.inclus !== 'non'; }).map(function (x, i) { return (i + 1) + '. ' + PA.vancouver(x); }).join('\n')); return;
    }
    if (quand('[data-inclure]')) {
      var r = PA.ligne('biblio', a('data-inclure')), l = {}; for (var k in r) l[k] = r[k];
      l.inclus = r.inclus === 'non' ? 'oui' : 'non';
      PA.appeler('enregistrer', { table: 'biblio', ligne: l }).then(PA.puis()).catch(PA.echec); return;
    }
    // Résultats
    if (quand('[data-analyse]')) {
      PA.fenetre('Lancer l’analyse', '<p>Zita fera l’analyse en suivant les méthodes du protocole validé, puis présentera les résultats dans cet onglet.</p>' +
        PA.champ({ n: 'texte', l: 'Précisions (facultatif)', t: 'textarea', ph: 'Lien vers les données sur le Drive (sans patient identifiable), analyses en plus…' }, ''),
        function (form) { return PA.appeler('confierZita', { projet_id: p.id, type: 'Analyse', texte: PA.valeurs(form).texte }).then(PA.puis('Analyse confiée à Zita')); }, { libelleOk: 'Lancer' });
      return;
    }
    if (quand('[data-composer]')) { fenetreComposer(p); return; }
    // Poster
    if (quand('[data-poster-oui]')) { fenetrePosterFormat(p); return; }
    if (quand('[data-poster-non]')) { PA.appeler('confierZita', { projet_id: p.id, type: 'Poster', choix: 'non' }).then(PA.puis('Pas de poster')).catch(PA.echec); return; }
    if (quand('[data-poster-suivant]')) { fenetrePosterSuivant(p); return; }
    // Revue
    if (quand('[data-choisir]')) { PA.appeler('choisirRevue', { id: a('data-choisir') }).then(PA.puis('Revue choisie')).catch(PA.echec); return; }
    // Article
    if (quand('[data-article-lancer]')) { fenetreLancerArticle(p); return; }
    if (quand('[data-article-version]')) { fenetreNouvelleVersion(p); return; }
    if (quand('[data-dossier-article]')) {
      PA.fenetre('Dossier Drive de soumission', PA.champ({ n: 'lien', l: 'Lien du dossier (tous les fichiers de la soumission)', t: 'url', ph: 'https://drive.google.com/…' }, p.article_dossier),
        function (form) { return PA.appeler('dossierArticle', { projet_id: p.id, lien: PA.valeurs(form).lien }).then(PA.puis('Dossier enregistré')); });
      return;
    }
    if (quand('[data-relecture]')) { fenetreRelecture(p); return; }
    if (quand('[data-soumettre]')) {
      var c = p.revue_choisie ? PA.ligne('cibles', p.revue_choisie) : null;
      PA.fenetreLigne('soumissions', { projet_id: p.id, revue: c ? c.revue : '', impact: c ? c.impact : '', date_soumission: new Date().toISOString().slice(0, 10), decision: 'En évaluation' });
      return;
    }
    // Échanges
    if (quand('[data-repondre]')) { fenetreRepondre(PA.ligne('demandes', a('data-repondre'))); return; }
    if (quand('[data-traitee]')) { PA.appeler('repondreDemande', { id: a('data-traitee'), statut: 'Traitée' }).then(PA.puis('Traitée')).catch(PA.echec); return; }
    if (ev.target.closest('a')) return;
    if (quand('[data-modif]')) {
      var r2 = PA.ligne(a('data-modif'), a('data-id'));
      if (r2) PA.fenetreLigne(a('data-modif'), r2);
    }
  });

  // ================= Projet : créer / modifier (MPT) =================
  PA.fenetreProjet = function (p) {
    var nouveau = !p;
    p = p || { type: 'Étude originale', statut: 'Idée', commun_thomas: 'non', aveugle: 'non' };
    var L = S.etat.listes;
    var h = PA.grille([
      { n: 'titre', l: 'Titre court (carte)', requis: true },
      { n: 'titre_long', l: 'Titre de l’étude', t: 'textarea' },
      { n: 'type', l: 'Type', liste: L.types, demi: true }, { n: 'statut', l: 'Statut', liste: L.statuts, demi: true },
      { n: 'etape', l: 'Étape en cours', ph: 'Ce qui se passe maintenant' },
      { n: 'description', l: 'Résumé', t: 'textarea', grand: true },
      { n: 'liens', l: 'Liens de travail', t: 'textarea', ph: 'Un lien par ligne, éventuellement « Nom | https://… » (dossier Drive, données…)' },
      { n: 'aveugle', l: 'Lecture en aveugle en cours', t: 'case' }], p) +
      '<input type="hidden" name="porteur" value="' + esc(p.porteur || '') + '">' +
      '<p class="muted petit">L’équipe (investigateurs, collaborateurs, co-auteurs) se gère dans l’Aperçu du projet. Un projet qui n’est plus d’actualité : statut « Abandonné » (il passe dans Archivés) ou suppression. Aucune donnée de patient : ni nom, ni IPP, ni date de naissance, ni numéro d’examen.</p>' +
      (nouveau ? '' : '<p><button type="button" class="btn btn-petit danger" data-supprimer-projet>Supprimer le projet</button></p>');
    PA.fenetre(nouveau ? 'Nouveau projet' : 'Modifier le projet', h, function (form) {
      var d = PA.valeurs(form); d.id = p.id || '';
      return PA.appeler('enregistrerProjet', d).then(function (rep) {
        if (nouveau && rep.id) PA.ouvrirProjet(rep.id); else PA.rendre();
        PA.toast('Projet enregistré');
      });
    }, { large: true });
    var sup = document.querySelector('#fenetre-contenu [data-supprimer-projet]');
    if (sup) sup.addEventListener('click', function () {
      if (!confirm('Supprimer « ' + p.titre + ' » de CAP ?\n\nL’équipe, les tâches, les documents et les échanges du projet seront retirés de CAP. Les fichiers du Drive ne sont pas touchés. C’est définitif.')) return;
      PA.appeler('supprimerProjet', { id: p.id }).then(function () {
        PA.fermerFenetre(); PA.fermerProjet(); PA.rendre(); PA.toast('Projet supprimé');
      }).catch(PA.echec);
    });
  };

  // ================= Carnet d'adresses et comptes (MPT) =================
  PA.fenetreParticipants = function () {
    var contacts = (S.etat.contacts || []).slice().sort(function (a, b) { return a.nom.localeCompare(b.nom); });
    var nbProjets = {};
    (S.etat.auteurs || []).forEach(function (a) { if (a.contact_id) nbProjets[a.contact_id] = (nbProjets[a.contact_id] || 0) + 1; });
    var comptes = (S.etat.participants || []).filter(function (u) { return u.role !== 'admin'; });
    var h = '<p class="etiquette">Carnet d’adresses (' + contacts.length + ')</p>' +
      '<p class="muted petit">Chaque personne ajoutée à un projet y entre une fois ; elle est proposée automatiquement sur les projets suivants.</p>' +
      (contacts.length ? contacts.map(function (c) {
        return '<div class="ligne-participant"><div><div class="nom">' + esc(c.nom) + (c.participant_id ? ' <span class="puce ok">accès</span>' : '') + '</div>' +
          '<div class="muted petit">' + esc([c.email, c.affiliation, (nbProjets[c.id] || 0) + ' projet(s)'].filter(Boolean).join(' · ')) + '</div></div>' +
          '<button type="button" class="btn" data-contact="' + esc(c.id) + '">Modifier</button></div>';
      }).join('') : vide('Vide pour l’instant : ajoutez des personnes depuis l’Aperçu d’un projet.')) +
      (comptes.length ? '<p class="etiquette" style="margin-top:18px">Comptes d’accès (' + comptes.length + ')</p>' + comptes.map(function (u) {
        return '<div class="ligne-participant"><div><div class="nom">' + esc(u.nom) + (u.actif ? '' : ' <span class="puce">désactivé</span>') + '</div>' +
          '<div class="muted petit">' + esc(u.email || 'pas d’adresse') + '</div></div>' +
          '<button type="button" class="btn" data-compte="' + esc(u.id) + '">Modifier</button></div>';
      }).join('') : '');
    PA.fenetre('Carnet d’adresses', h, null, { large: true });
  };
  $('fenetre-contenu').addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-contact]');
    if (b) {
      var c = (S.etat.contacts || []).filter(function (x) { return x.id === b.getAttribute('data-contact'); })[0];
      PA.fenetre(c.nom, PA.champ({ n: 'nom', l: 'Nom', requis: true }, c.nom) + PA.champ({ n: 'email', l: 'Adresse mail', t: 'email' }, c.email) +
        PA.champ({ n: 'affiliation', l: 'Affiliation', t: 'textarea' }, c.affiliation) +
        '<p class="muted petit">Les projets déjà en cours gardent leurs propres valeurs ; elles servent aux prochains ajouts.</p>',
        function (form) { var d = PA.valeurs(form); d.id = c.id; return PA.appeler('enregistrerContact', d).then(PA.puis('Contact enregistré')); });
      return;
    }
    b = ev.target.closest('[data-compte]');
    if (b) {
      var u = (S.etat.participants || []).filter(function (x) { return x.id === b.getAttribute('data-compte'); })[0];
      PA.fenetre(u.nom, PA.champ({ n: 'nom', l: 'Nom', requis: true }, u.nom) + PA.champ({ n: 'email', l: 'Adresse mail', t: 'email' }, u.email) +
        PA.champ({ n: 'actif', l: 'Compte actif', t: 'case' }, u.actif ? 'oui' : 'non') +
        PA.champ({ n: 'nouveauCode', l: 'Générer un nouveau code (l’ancien ne marchera plus)', t: 'case' }, 'non'),
        function (form) {
          var d = PA.valeurs(form); d.id = u.id;
          return PA.appeler('enregistrerParticipant', d).then(function (rep) { PA.rendre(); if (rep.code) { PA.montrerCode(d.nom, rep.code); return true; } PA.toast('Compte enregistré'); });
        });
    }
  });
})();
