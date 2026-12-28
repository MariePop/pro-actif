/* CAP-Recherche — outils communs, état, appels au serveur, fenêtres. */
window.PA = (function () {
  'use strict';
  var API = (window.PROACTIF_API || '').trim();
  var DEMO = !API || /[?&]demo=1/.test(location.search);
  var S = { code: null, etat: null, filtre: 'cours', recherche: '', projetOuvert: null, onglet: 'apercu', version: null };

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
  function dateCourte(iso, annee) {
    if (!iso) return '';
    var d = enDate(iso); if (isNaN(d)) return iso;
    var a = annee || d.getFullYear() !== new Date().getFullYear();
    return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: a ? 'numeric' : undefined });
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
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('visible'); }, 2800);
  }
  function liensHtml(txt) {
    return esc(txt).replace(/(https?:\/\/[^\s<]+)/g, function (u) {
      return '<a href="' + u + '" target="_blank" rel="noopener noreferrer">' + u + '</a>';
    });
  }
  // Texte simple → paragraphes et listes (lignes commençant par « - »), liens cliquables.
  function paragraphes(txt) {
    if (!txt) return '';
    return String(txt).split(/\n{2,}/).map(function (bloc) {
      var lignes = bloc.split('\n');
      if (lignes.every(function (l) { return /^\s*[-•*]\s+/.test(l); })) {
        return '<ul>' + lignes.map(function (l) { return '<li>' + liensHtml(l.replace(/^\s*[-•*]\s+/, '')) + '</li>'; }).join('') + '</ul>';
      }
      if (/^#{1,3}\s/.test(lignes[0])) return '<h5>' + esc(lignes[0].replace(/^#+\s*/, '')) + '</h5>' + (lignes.length > 1 ? '<p>' + liensHtml(lignes.slice(1).join('\n')) + '</p>' : '');
      return '<p>' + liensHtml(bloc) + '</p>';
    }).join('');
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
  function ligne(table, id) { return (S.etat[table] || []).filter(function (r) { return r.id === id; })[0]; }
  function parNum(champ) { return function (a, b) { return (parseFloat(a[champ]) || 99) - (parseFloat(b[champ]) || 99); }; }
  function nomDe(id) { var u = (S.etat.participants || []).filter(function (x) { return x.id === id; })[0]; return u ? u.nom : ''; }
  function niveau(p) { return { collaborateur: 3, investigateur: 5, admin: 9 }[p.droit] || 0; }
  function investigateur(p) { return niveau(p) >= 5; }
  function initiales(nom) { return String(nom || '?').split(/[\s-]+/).filter(Boolean).map(function (m) { return m[0]; }).slice(0, 2).join('').toUpperCase(); }

  // Étapes « actives » pour mesurer l'avancement.
  var ETAPES = ['Idée', 'Protocole', 'Démarches éthiques', 'Recueil', 'Lecture', 'Analyse', 'Rédaction', 'Relecture co-auteurs', 'Soumis', 'En révision', 'Accepté', 'Publié'];
  function rangEtape(statut) {
    if (statut === 'Refusé — à resoumettre') return ETAPES.indexOf('Soumis');
    var i = ETAPES.indexOf(statut);
    return i < 0 ? 0 : i;
  }
  function avancement(p) { return (rangEtape(p.statut) + 1) / ETAPES.length; }

  function prochaineEcheance(pid) {
    return de('echeances', pid).filter(function (e) { return e.statut === 'À faire' && e.date; })
      .sort(function (a, b) { return a.date.localeCompare(b.date); })[0];
  }

  // ---------- Appels ----------
  var rendreTout = function () {};
  function appeler(action, donnees, opts) {
    var req = { code: S.code, action: action, donnees: donnees || {} };
    var p = DEMO ? ProActifDemo.appeler(req) : fetch(API, {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(req), redirect: 'follow'
    }).then(function (r) { return r.json(); });
    if (!(opts && opts.discret)) document.body.classList.add('chargement');
    return p.then(function (rep) {
      document.body.classList.remove('chargement');
      if (!rep.ok) throw new Error(rep.erreur || 'Erreur.');
      if (rep.etat) S.etat = rep.etat;
      if (rep.mails && rep.mails.length) {
        var n = rep.mails.length;
        setTimeout(function () { toast(DEMO ? 'Démo : ' + n + ' mail(s) de Zita préparé(s), non envoyé(s)' : n + ' mail(s) envoyé(s) par Zita'); }, 1700);
      }
      return rep;
    }, function (e) {
      document.body.classList.remove('chargement');
      throw e && e.message ? e : new Error('Connexion impossible.');
    });
  }
  function puis(msg) { return function () { rendreTout(); if (msg) toast(msg); }; }
  function echec(e) { toast(e.message); }

  // ---------- Fichiers ----------
  var cacheFichiers = {};
  function lireFichier(id) {
    if (cacheFichiers[id]) return cacheFichiers[id];
    cacheFichiers[id] = appeler('lireFichier', { id: id }, { discret: true }).then(function (rep) {
      return 'data:' + rep.fichier.mime + ';base64,' + rep.fichier.base64;
    });
    cacheFichiers[id].catch(function () { delete cacheFichiers[id]; });
    return cacheFichiers[id];
  }
  function lireEnBase64(file) {
    return new Promise(function (ok, ko) {
      var r = new FileReader();
      r.onload = function () { ok(String(r.result).split(',')[1]); };
      r.onerror = function () { ko(new Error('Lecture du fichier impossible.')); };
      r.readAsDataURL(file);
    });
  }
  function deposer(pid, file, objetId) {
    if (!file) return Promise.resolve('');
    if (file.size > 10 * 1024 * 1024) return Promise.reject(new Error('Fichier trop lourd (10 Mo au maximum) : ' + file.name));
    return lireEnBase64(file).then(function (b64) {
      return appeler('deposer', { projet_id: pid, nom: file.name, mime: file.type || 'application/octet-stream', base64: b64, objet_id: objetId || '' });
    }).then(function (rep) { return rep.id; });
  }
  // Plusieurs fichiers à la suite ; renvoie la liste des identifiants.
  function deposerPlusieurs(pid, files, objetId) {
    var ids = [], suite = Promise.resolve();
    Array.prototype.forEach.call(files || [], function (f) {
      suite = suite.then(function () { return deposer(pid, f, objetId).then(function (id) { ids.push(id); }); });
    });
    return suite.then(function () { return ids; });
  }
  function ouvrirFichier(id) {
    var f = ligne('fichiers', id);
    lireFichier(id).then(function (url) {
      var a = document.createElement('a'); a.href = url; a.download = f ? f.nom : 'fichier';
      document.body.appendChild(a); a.click(); a.remove();
    }).catch(echec);
  }
  // Remplit les <img data-fichier> présents dans un conteneur.
  function chargerImages(racine) {
    Array.prototype.forEach.call((racine || document).querySelectorAll('img[data-fichier]:not([src])'), function (img) {
      lireFichier(img.getAttribute('data-fichier')).then(function (u) { img.src = u; })
        .catch(function () { img.alt = 'Image indisponible'; img.classList.add('casse'); });
    });
  }

  // ---------- Fenêtre ----------
  function fenetre(titre, html, surOk, opts) {
    opts = opts || {};
    $('fenetre-titre').textContent = titre;
    $('fenetre-contenu').innerHTML = html;
    $('fenetre-erreur').textContent = '';
    $('fenetre-ok').textContent = opts.libelleOk || 'Enregistrer';
    $('fenetre-ok').hidden = !surOk;
    $('fenetre-suppr').hidden = !opts.surSuppr;
    var dlg = $('fenetre');
    dlg.classList.toggle('large', !!opts.large);
    dlg._surOk = surOk; dlg._surSuppr = opts.surSuppr;
    if (!dlg.open) dlg.showModal();
    if (opts.apres) opts.apres($('fenetre-contenu'));
    var premier = dlg.querySelector('#fenetre-contenu input:not([type=checkbox]):not([type=file]), #fenetre-contenu textarea');
    if (premier && window.matchMedia('(hover: hover)').matches) setTimeout(function () { premier.focus(); }, 30);
  }
  function fermerFenetre() { if ($('fenetre').open) $('fenetre').close(); }
  function valeurs(form) {
    var d = {};
    Array.prototype.forEach.call(form.querySelectorAll('#fenetre-contenu [name]'), function (el) {
      if (el.type === 'file') { d[el.name] = el.files[0] || null; return; }
      d[el.name] = el.type === 'checkbox' ? (el.checked ? 'oui' : 'non') : el.value;
    });
    return d;
  }
  function champ(c, v) {
    var val = v === undefined || v === null ? '' : v;
    var attr = ' name="' + c.n + '"' + (c.requis ? ' required' : '') + (c.ph ? ' placeholder="' + esc(c.ph) + '"' : '');
    var input;
    if (c.t === 'case') return '<label class="case"><input type="checkbox"' + attr + (oui(val) ? ' checked' : '') + '> ' + esc(c.l) + '</label>';
    if (c.liste) input = '<select' + attr + '>' + options(c.liste, val || c.defaut, c.vide) + '</select>';
    else if (c.t === 'textarea') input = '<textarea' + attr + (c.grand ? ' class="grand"' : '') + '>' + esc(val) + '</textarea>';
    else if (c.t === 'file') input = '<input type="file"' + attr + (c.accept ? ' accept="' + c.accept + '"' : '') + '>';
    else input = '<input type="' + (c.t || 'text') + '"' + attr + (c.t === 'number' ? ' step="any"' : '') + ' value="' + esc(val) + '">';
    return '<label class="champ">' + esc(c.l) + input + (c.aide ? '<span class="aide">' + esc(c.aide) + '</span>' : '') + '</label>';
  }
  function grille(champs, r) {
    var h = '', paire = [];
    function vider() { if (paire.length) { h += '<div class="deux-col">' + paire.join('') + '</div>'; paire = []; } }
    champs.forEach(function (c) {
      if (c.demi) { paire.push(champ(c, r[c.n])); if (paire.length === 2) vider(); }
      else { vider(); h += champ(c, r[c.n]); }
    });
    vider();
    return h;
  }

  // ---------- Formulaires des tables ----------
  // Personnes à qui on peut confier une tâche : membres du projet qui ont un accès, et MPT.
  function listeParticipantsProjet(pid) {
    var l = [{ v: S.etat.me.id, n: S.etat.me.nom + ' (moi)' }], vus = {}; vus[S.etat.me.id] = 1;
    de('auteurs', pid).forEach(function (a) {
      if (a.participant_id && !vus[a.participant_id] && (a.role === 'Collaborateur' || /^Investigateur/.test(a.role))) {
        vus[a.participant_id] = 1; l.push({ v: a.participant_id, n: a.nom + ' · ' + a.role.toLowerCase() });
      }
    });
    (S.etat.participants || []).forEach(function (u) { if (u.role === 'admin' && !vus[u.id]) l.push({ v: u.id, n: 'MPT' }); });
    return l;
  }
  var FORMES = {
    documents: { titre: 'Document ou lien', fichier: true, champs: function (L) { return [
      { n: 'titre', l: 'Titre', requis: true },
      { n: 'categorie', l: 'Catégorie', liste: L.categoriesDoc, demi: true }, { n: 'version', l: 'Version', ph: 'v2, R1…', demi: true },
      { n: 'lien', l: 'Lien (Drive, OneDrive…)', t: 'url', ph: 'https://' },
      { n: 'fichier', l: 'ou déposer un fichier (10 Mo max)', t: 'file' },
      { n: 'date', l: 'Date', t: 'date', demi: true }, { n: 'statut', l: 'État', liste: L.statutsDoc, demi: true }]; },
      note: 'Jamais de donnée de patient (nom, IPP, date de naissance, numéro d’examen).' },
    soumissions: { titre: 'Soumission', champs: function (L) { return [
      { n: 'revue', l: 'Revue', requis: true },
      { n: 'impact', l: 'Impact factor', demi: true, ph: '≈ 4,7' }, { n: 'reference', l: 'Référence du manuscrit', demi: true },
      { n: 'date_soumission', l: 'Soumis le', t: 'date', demi: true }, { n: 'decision', l: 'Décision', liste: L.decisions, demi: true },
      { n: 'date_decision', l: 'Décision le', t: 'date', demi: true },
      { n: 'date_limite', l: 'Date limite de la révision', t: 'date', demi: true, aide: 'En cas de révision. Vide : 30 j (mineure) ou 60 j (majeure).' },
      { n: 'notes', l: 'Notes (reviewers, motifs…)', t: 'textarea' }]; },
      note: 'Une révision ajoute automatiquement l’échéance, et Zita relance l’équipe quand elle approche.' },
    cibles: { titre: 'Revue', champs: function (L) { return [
      { n: 'revue', l: 'Revue', requis: true },
      { n: 'impact', l: 'Impact factor', demi: true, ph: '≈ 4,7' }, { n: 'quartile', l: 'Rang (quartile)', demi: true, ph: 'Q1' },
      { n: 'scope', l: 'Thématique / type d’article', t: 'textarea' },
      { n: 'justification', l: 'Pourquoi cette revue', t: 'textarea' },
      { n: 'statut', l: 'Statut', liste: L.statutsCible }]; } },
    taches: { titre: 'Tâche', champs: function (L, r) { return [
      { n: 'titre', l: 'Tâche', requis: true },
      { n: 'participant_id', l: 'Pour', liste: listeParticipantsProjet(r.projet_id), requis: true, demi: true }, { n: 'echeance', l: 'Pour le', t: 'date', demi: true },
      { n: 'categorie', l: 'Type', liste: L.categoriesTache, aide: 'L’analyse se lance quand toutes les tâches de recueil / traitement des données sont terminées.' },
      { n: 'details', l: 'Explications', t: 'textarea', ph: 'Ce qu’il faut faire, où trouver les fichiers, ce qu’on attend…' }]; },
      note: 'Zita envoie la tâche par mail à la personne, répond à ses questions quand elle connaît la réponse, et la relance si la tâche n’avance pas.' },
    biblio: { titre: 'Article de la bibliographie', champs: function () { return [
      { n: 'titre', l: 'Titre', requis: true },
      { n: 'auteurs', l: 'Auteurs', t: 'textarea' },
      { n: 'revue', l: 'Revue', demi: true }, { n: 'annee', l: 'Année', demi: true },
      { n: 'pmid', l: 'PMID', demi: true }, { n: 'doi', l: 'DOI', demi: true },
      { n: 'impact', l: 'Impact factor', demi: true }, { n: 'mien', l: 'Article du service', t: 'case', demi: true },
      { n: 'note', l: 'Ce qu’on en retient', t: 'textarea' }]; } },
    amendements: { titre: 'Amendement au protocole', champs: function () { return [
      { n: 'motif', l: 'Motif', requis: true, ph: 'Ajout d’un lecteur, changement de critère…' },
      { n: 'resume', l: 'Ce qui change', t: 'textarea', grand: true },
      { n: 'lien', l: 'Document sur le Drive', t: 'url', ph: 'https://' }]; },
      note: 'Une fois validé, l’amendement ne peut plus être modifié.' },
    echeances: { titre: 'Échéance', champs: function (L, r) {
      var c = [];
      if (!r.id) c.push({ n: 'projet_id', l: 'Projet', liste: S.etat.projets.map(function (p) { return { v: p.id, n: p.titre }; }), vide: 'Congrès / général (aucun projet)' });
      return c.concat([
        { n: 'evenement', l: 'Quoi', requis: true, ph: 'ECR 2027 : dépôt EPOS' },
        { n: 'date', l: 'Date', t: 'date', demi: true }, { n: 'nature', l: 'Nature', liste: L.natures, demi: true },
        { n: 'statut', l: 'Statut', liste: L.statutsEcheance, demi: true }, { n: 'source', l: 'Source', liste: L.sources, demi: true },
        { n: 'lien', l: 'Lien (appel à communications, mail…)', t: 'url', ph: 'https://' },
        { n: 'notes', l: 'Notes', t: 'textarea', ph: 'Date à vérifier…' }]); } },
    taches: { titre: 'Tâche', champs: function (L, r) { return [
      { n: 'titre', l: 'Tâche', requis: true },
      { n: 'participant_id', l: 'Pour', liste: listeParticipantsProjet(r.projet_id), demi: true }, { n: 'echeance', l: 'Pour le', t: 'date', demi: true },
      { n: 'details', l: 'Détails', t: 'textarea' },
      { n: 'statut', l: 'Statut', liste: L.statutsTache },
      { n: 'resultat', l: 'Résultat / remarque', t: 'textarea' }]; } },
    biblio: { titre: 'Article de la bibliographie', champs: function () {
      var c = [
        { n: 'titre', l: 'Titre', requis: true },
        { n: 'auteurs', l: 'Auteurs', t: 'textarea' },
        { n: 'revue', l: 'Revue', demi: true }, { n: 'annee', l: 'Année', demi: true },
        { n: 'pmid', l: 'PMID', demi: true }, { n: 'doi', l: 'DOI', demi: true },
        { n: 'note', l: 'Ce qu’on en retient', t: 'textarea' }];
      if (admin()) c.push({ n: 'inclus', l: 'Inclus dans la bibliographie de l’article', t: 'case' }, { n: 'mien', l: 'Fait partie de ma bibliographie', t: 'case' });
      return c; } },
    resultats: { titre: 'Résultat', fichier: true, champs: function (L) { return [
      { n: 'titre', l: 'Titre', requis: true },
      { n: 'type', l: 'Type', liste: L.typesResultat, demi: true }, { n: 'ordre', l: 'Ordre', t: 'number', demi: true },
      { n: 'fichier', l: 'Image de la figure (PNG, JPG)', t: 'file', accept: 'image/*', aide: 'Pour une figure.' },
      { n: 'contenu', l: 'Données ou texte', t: 'textarea', grand: true, aide: 'Tableau ou graphe : collez le tableau (Excel ou CSV), 1re ligne = en-têtes. Texte : le paragraphe de résultats.' },
      { n: 'format', l: 'Graphe en', liste: L.formatsGraphe },
      { n: 'legende', l: 'Légende', t: 'textarea' }]; },
      note: 'Résultats agrégés uniquement : aucune donnée individuelle de patient.' },
    publications: { titre: 'Publication', champs: function (L) { return [
      { n: 'titre', l: 'Titre', requis: true },
      { n: 'auteurs', l: 'Auteurs (dans l’ordre)', t: 'textarea' },
      { n: 'revue', l: 'Revue', demi: true }, { n: 'annee', l: 'Année', demi: true },
      { n: 'rang', l: 'Mon rang', t: 'number', demi: true }, { n: 'nb_auteurs', l: 'Nombre d’auteurs', t: 'number', demi: true },
      { n: 'categorie', l: 'Catégorie SIGAPS', liste: L.categoriesSigaps, vide: 'Inconnue', demi: true }, { n: 'type_pub', l: 'Type', demi: true, ph: 'Article, revue, lettre…' },
      { n: 'pmid', l: 'PMID', demi: true }, { n: 'doi', l: 'DOI', demi: true },
      { n: 'note', l: 'Note', t: 'textarea' }]; } }
  };

  function fenetreLigne(table, r, apresOk) {
    var F = FORMES[table], L = S.etat.listes;
    r = r || {};
    var h = grille(F.champs(L, r), r) + (F.note ? '<p class="muted petit">' + esc(F.note) + '</p>' : '');
    var ok = function (form) {
      var d = valeurs(form), fichier = d.fichier; delete d.fichier;
      d.id = r.id || '';
      if (d.projet_id === undefined) d.projet_id = r.projet_id || '';
      Object.keys(r).forEach(function (k) { if (d[k] === undefined && k !== 'id' && k !== 'droit') d[k] = r[k]; });
      return (fichier ? deposer(d.projet_id, fichier) : Promise.resolve(d.fichier_id || '')).then(function (fid) {
        d.fichier_id = fid || '';
        return appeler('enregistrer', { table: table, ligne: d });
      }).then(function (rep) { rendreTout(); toast('Enregistré'); if (apresOk) apresOk(rep); });
    };
    var pr = r.projet_id ? projet(r.projet_id) : null;
    var peutSuppr = r.id && !(table === 'amendements' && r.statut === 'Validé') &&
      (admin() || (pr && investigateur(pr)) || (r.ajoute_par && r.ajoute_par === S.etat.me.id));
    var suppr = peutSuppr ? function () {
      return appeler('supprimer', { table: table, id: r.id }).then(puis('Supprimé'));
    } : null;
    fenetre((r.id ? 'Modifier : ' : 'Ajouter : ') + F.titre.toLowerCase(), h, ok, { surSuppr: suppr });
  }

  function montrerCode(nom, code) {
    fenetre('Code de ' + nom,
      '<p>Transmettez ce code à ' + esc(nom) + ' en privé (SMS, de vive voix). Il ne sera plus affiché ensuite.</p>' +
      '<div class="code-affiche">' + esc(code) + '</div>' +
      '<p class="muted petit">Adresse : ' + esc(location.origin + location.pathname) + '</p>', null);
  }

  function telecharger(nom, contenu, type) {
    var blob = new Blob([contenu], { type: type || 'text/plain;charset=utf-8' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nom;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }
  function copier(txt) {
    return (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { toast('Copié'); },
      function () { telecharger('texte.txt', txt); });
  }

  // Formulaire et fenêtre : gestion des boutons
  document.addEventListener('DOMContentLoaded', function () {
    $('fenetre-form').addEventListener('submit', function (ev) {
      var dlg = $('fenetre');
      var bouton = ev.submitter ? ev.submitter.value : 'ok';
      var fn = bouton === 'ok' ? dlg._surOk : bouton === 'supprimer' ? dlg._surSuppr : null;
      if (!fn) return;
      ev.preventDefault();
      var form = $('fenetre-form');
      if (bouton === 'ok' && !form.reportValidity()) return;
      if (bouton === 'supprimer' && !confirm('Supprimer définitivement ?')) return;
      $('fenetre-ok').disabled = true;
      Promise.resolve(fn(form)).then(function (garder) { $('fenetre-ok').disabled = false; if (!garder) dlg.close(); })
        .catch(function (e) { $('fenetre-ok').disabled = false; $('fenetre-erreur').textContent = e.message; });
    });
  });

  // Infobulle partagée par les graphes
  function infobulle(ev, lignes) {
    var t = $('infobulle');
    if (!lignes) { t.hidden = true; return; }
    t.textContent = '';
    lignes.forEach(function (l, i) { var d = document.createElement('div'); d.textContent = l; if (i === 0) d.className = 'fort'; t.appendChild(d); });
    t.hidden = false;
    var x = ev.clientX + 14, y = ev.clientY + 14, r = t.getBoundingClientRect();
    if (x + r.width > window.innerWidth - 8) x = ev.clientX - r.width - 14;
    if (y + r.height > window.innerHeight - 8) y = ev.clientY - r.height - 14;
    t.style.left = Math.max(8, x) + 'px'; t.style.top = Math.max(8, y) + 'px';
  }

  return {
    S: S, DEMO: DEMO, $: $, esc: esc, lsGet: lsGet, lsSet: lsSet, oui: oui, enDate: enDate, dateCourte: dateCourte,
    joursAvant: joursAvant, delai: delai, toast: toast, liensHtml: liensHtml, paragraphes: paragraphes, lienSur: lienSur,
    options: options, admin: admin, projet: projet, de: de, ligne: ligne, parNum: parNum, nomDe: nomDe, niveau: niveau, investigateur: investigateur,
    initiales: initiales, ETAPES: ETAPES, rangEtape: rangEtape, avancement: avancement, prochaineEcheance: prochaineEcheance,
    appeler: appeler, puis: puis, echec: echec, lireFichier: lireFichier, deposer: deposer, deposerPlusieurs: deposerPlusieurs, ouvrirFichier: ouvrirFichier,
    chargerImages: chargerImages, fenetre: fenetre, fermerFenetre: fermerFenetre, valeurs: valeurs, grille: grille, champ: champ,
    FORMES: FORMES, fenetreLigne: fenetreLigne, montrerCode: montrerCode, telecharger: telecharger, copier: copier,
    infobulle: infobulle,
    surRendu: function (fn) { rendreTout = fn; }, rendre: function () { rendreTout(); }
  };
})();
