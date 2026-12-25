(function () {
  'use strict';

  var API = (window.PROACTIF_API || '').trim();
  var DEMO = !API || /[?&]demo=1/.test(location.search);
  var CLE_CODE = 'proactif.code';

  var S = { code: null, etat: null, filtre: 'actifs', projetOuvert: null };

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
  function dateCourte(iso) {
    if (!iso) return '';
    var d = new Date(iso.length === 10 ? iso + 'T12:00:00' : iso);
    if (isNaN(d)) return iso;
    return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
  }
  function joursAvant(iso) {
    if (!iso) return null;
    var d = new Date(iso + 'T12:00:00'); if (isNaN(d)) return null;
    var auj = new Date(); auj.setHours(12, 0, 0, 0);
    return Math.round((d - auj) / 864e5);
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
      throw e.message ? e : new Error('Connexion impossible.');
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
    S.code = $('code').value.trim().toUpperCase();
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
    lsSet(CLE_CODE, null); S.code = null; S.etat = null; fermerPanneau(); montrerConnexion();
  });
  $('btn-actualiser').addEventListener('click', function () {
    appeler('etat').then(function () { rendre(); toast('À jour'); }).catch(function (e) { toast(e.message); });
  });

  function admin() { return S.etat && S.etat.me.role === 'admin'; }

  // ---------- Accueil ----------
  var FILTRES = [
    { id: 'actifs', nom: 'En cours', f: function (p) { return ['Publié', 'En pause'].indexOf(p.statut) < 0; } },
    { id: 'thomas', nom: 'Avec Thomas', f: function (p) { return oui(p.commun_thomas); } },
    { id: 'idees', nom: 'Idées à partager', f: function (p) { return nbIdeesAPartager(p.id) > 0; } },
    { id: 'echeances', nom: 'Échéance < 30 j', f: function (p) { var j = joursAvant(p.echeance); return j !== null && j <= 30; } },
    { id: 'tous', nom: 'Tous', f: function () { return true; } }
  ];
  function nbIdeesAPartager(pid) {
    return S.etat.idees.filter(function (i) { return i.projet_id === pid && i.statut === 'À partager'; }).length;
  }

  function montrerAccueil() {
    $('vue-connexion').hidden = true;
    $('vue-accueil').hidden = false;
    $('bandeau-demo').hidden = !DEMO;
    rendre();
  }

  function rendre() {
    if (!S.etat) return;
    var e = S.etat;
    $('bonjour').textContent = 'Bonjour ' + e.me.nom.split(' ')[0] + (admin() ? ' · coordinatrice' : '');
    $('btn-participants').hidden = !admin();
    $('btn-nouveau').hidden = !admin();

    var filtres = admin() ? FILTRES : FILTRES.filter(function (f) { return f.id !== 'idees' && f.id !== 'thomas'; });
    if (!filtres.some(function (f) { return f.id === S.filtre; })) S.filtre = 'actifs';
    $('filtres').innerHTML = filtres.map(function (f) {
      var n = e.projets.filter(f.f).length;
      return '<button class="filtre" role="tab" data-filtre="' + f.id + '" aria-selected="' + (S.filtre === f.id) + '">' +
        esc(f.nom) + '<span class="nb">' + n + '</span></button>';
    }).join('');

    var filtre = filtres.filter(function (f) { return f.id === S.filtre; })[0];
    var liste = e.projets.filter(filtre.f).sort(function (a, b) {
      var ja = joursAvant(a.echeance), jb = joursAvant(b.echeance);
      if (ja === null && jb === null) return (b.maj || '').localeCompare(a.maj || '');
      if (ja === null) return 1; if (jb === null) return -1; return ja - jb;
    });

    var nbP = e.projets.length;
    $('resume').textContent = nbP + ' projet' + (nbP > 1 ? 's' : '') + (admin() ? '' : ' ouvert' + (nbP > 1 ? 's' : '') + ' pour vous');

    $('liste').innerHTML = liste.length ? liste.map(carteProjet).join('') :
      '<p class="vide">' + (nbP ? 'Aucun projet dans ce filtre.' : 'Aucun projet pour l’instant.') + '</p>';

    if (S.projetOuvert) rendrePanneau();
  }

  function pucesProjet(p) {
    var h = '<span class="puce statut">' + esc(p.statut) + '</span>';
    var j = joursAvant(p.echeance);
    if (j !== null) {
      var lib = (p.echeance_libelle ? p.echeance_libelle + ' · ' : '') + dateCourte(p.echeance);
      h += '<span class="puce echeance' + (j <= 14 ? ' proche' : '') + '">⏱ ' + esc(lib) + (j < 0 ? ' (passée)' : '') + '</span>';
    }
    if (oui(p.commun_thomas)) h += '<span class="puce thomas">★ Avec Thomas</span>';
    if (oui(p.aveugle)) h += '<span class="puce aveugle">Lecture en aveugle</span>';
    return h;
  }

  function carteProjet(p) {
    var n = admin() ? nbIdeesAPartager(p.id) : 0;
    return '<button class="carte projet" data-projet="' + esc(p.id) + '">' +
      '<h3>' + esc(p.titre) + '</h3>' +
      (p.etape ? '<p class="etape">' + esc(p.etape) + '</p>' : '') +
      '<div class="pied">' + pucesProjet(p) +
      (n ? '<span class="puce idee-a-partager">💡 ' + n + ' à partager</span>' : '') +
      '</div></button>';
  }

  $('filtres').addEventListener('click', function (e) {
    var b = e.target.closest('[data-filtre]'); if (!b) return;
    S.filtre = b.getAttribute('data-filtre'); rendre();
  });
  $('liste').addEventListener('click', function (e) {
    var b = e.target.closest('[data-projet]'); if (!b) return;
    ouvrirPanneau(b.getAttribute('data-projet'));
  });

  // ---------- Panneau projet ----------
  function projet(id) { return S.etat.projets.filter(function (p) { return p.id === id; })[0]; }

  function ouvrirPanneau(id) {
    S.projetOuvert = id; $('panneau').hidden = false; document.body.style.overflow = 'hidden';
    rendrePanneau();
    $('panneau').querySelector('.panneau-corps').scrollTop = 0;
  }
  function fermerPanneau() {
    S.projetOuvert = null; $('panneau').hidden = true; document.body.style.overflow = '';
  }
  $('panneau').addEventListener('click', function (e) { if (e.target.closest('[data-fermer]')) fermerPanneau(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('fenetre').open && S.projetOuvert) fermerPanneau(); });

  function rendrePanneau() {
    var p = projet(S.projetOuvert);
    if (!p) { fermerPanneau(); return; }
    var e = S.etat, ad = admin(), peutEcrire = p.droit === 'admin' || p.droit === 'contributeur';
    $('p-titre').textContent = p.titre;
    $('btn-modifier').hidden = !ad;

    var h = '';
    if (oui(p.aveugle)) {
      h += '<div class="alerte aveugle">Lecture en aveugle en cours : ne rien écrire ici sur les résultats, les comptes rendus ni les réponses aux lectures.</div>';
    }

    // Fiche
    h += '<section class="carte section fiche"><div class="pied" style="display:flex;flex-wrap:wrap;gap:6px">' + pucesProjet(p) + '</div><dl>';
    if (p.etape) h += '<dt>Étape</dt><dd>' + esc(p.etape) + '</dd>';
    if (p.porteur) h += '<dt>Porteur</dt><dd>' + esc(p.porteur) + '</dd>';
    if (p.description) h += '<dt>Résumé</dt><dd>' + esc(p.description) + '</dd>';
    if (p.liens) h += '<dt>Liens</dt><dd>' + liensHtml(p.liens) + '</dd>';
    h += '<dt>Mis à jour</dt><dd>' + esc(dateCourte(p.maj)) + '</dd></dl></section>';

    // Idées
    var idees = e.idees.filter(function (i) { return i.projet_id === p.id; }).sort(function (a, b) { return b.date.localeCompare(a.date); });
    h += '<section class="carte section"><h4>Idées</h4>';
    if (peutEcrire) {
      h += '<form class="ligne-ajout" data-form="idee"><textarea name="texte" placeholder="Une idée pour ce projet (elle reste une idée tant qu’elle n’est pas retenue)" required></textarea>' +
        '<div class="rangee">' +
        (ad && oui(p.commun_thomas) ? '<label class="case" style="margin:0"><input type="checkbox" name="partager"> À partager avec Benoît et Thomas</label>' : '') +
        '<span style="flex:1"></span><button class="bouton principal petit">Ajouter l’idée</button></div></form>';
    }
    h += idees.length ? idees.map(function (i) {
      var statut = ad ? '<select data-idee="' + esc(i.id) + '">' + e.listes.statutsIdee.map(function (s) {
        var interdit = s === 'À partager' && !oui(p.commun_thomas);
        return '<option' + (s === i.statut ? ' selected' : '') + (interdit ? ' disabled' : '') + '>' + esc(s) + '</option>';
      }).join('') + '</select>' : '<span class="puce">' + esc(i.statut) + '</span>';
      return '<div class="idee"><p class="txt">' + esc(i.texte) + '</p><div class="meta">' + statut +
        '<span>' + esc(i.auteur) + ' · ' + esc(dateCourte(i.date)) + '</span>' +
        (i.partagee_le ? '<span>· partagée le ' + esc(dateCourte(i.partagee_le)) + '</span>' : '') + '</div></div>';
    }).join('') : '<p class="note" style="text-align:left;margin:0">Aucune idée pour l’instant.</p>';
    if (ad && !oui(p.commun_thomas)) h += '<p class="note" style="text-align:left;margin:8px 0 0">Projet indépendant : ses idées ne sont pas partagées avec Benoît.</p>';
    h += '</section>';

    // Journal
    var journal = e.journal.filter(function (j) { return j.projet_id === p.id; }).sort(function (a, b) { return b.date.localeCompare(a.date); });
    h += '<section class="carte section"><h4>Journal des étapes</h4>';
    if (peutEcrire) {
      var types = ad ? e.listes.types : e.listes.types.filter(function (t) { return t === 'Remarque' || t === 'Proposition'; });
      h += '<form class="ligne-ajout" data-form="journal"><textarea name="texte" placeholder="Ce qui a changé, une remarque, une proposition…" required></textarea>' +
        '<div class="rangee"><select name="type">' + types.map(function (t) { return '<option>' + esc(t) + '</option>'; }).join('') + '</select>' +
        '<button class="bouton principal petit">Noter</button></div></form>';
    }
    h += journal.length ? '<ol class="chrono">' + journal.map(function (j) {
      return '<li class="type-' + esc(j.type.replace(/\s/g, '-')) + '"><div class="meta"><b>' + esc(j.type) + '</b><span>' + esc(j.auteur) + ' · ' + esc(dateCourte(j.date)) + '</span>' +
        (ad ? '<button class="lien-texte" data-suppr-journal="' + esc(j.id) + '">supprimer</button>' : '') + '</div>' +
        '<p class="txt">' + esc(j.texte) + '</p></li>';
    }).join('') + '</ol>' : '<p class="note" style="text-align:left;margin:0">Rien de noté pour l’instant.</p>';
    h += '</section>';

    // Participants
    var acces = (e.acces || []).filter(function (a) { return a.projet_id === p.id; });
    var noms = {}; (e.participants || []).forEach(function (u) { noms[u.id] = u.nom; });
    h += '<section class="carte section"><h4>Participants' + (ad ? '<button class="bouton discret petit" data-acces-projet="' + esc(p.id) + '">Gérer</button>' : '') + '</h4>';
    h += acces.length ? '<div class="personnes">' + acces.map(function (a) {
      return '<span class="puce">' + esc(noms[a.participant_id] || '?') + ' · ' + esc(a.droit) + '</span>';
    }).join('') + '</div>' : '<p class="note" style="text-align:left;margin:0">Aucun participant invité. Seule la coordinatrice voit ce projet.</p>';
    h += '</section>';

    $('p-contenu').innerHTML = h;
  }

  $('p-contenu').addEventListener('submit', function (ev) {
    var f = ev.target.closest('[data-form]'); if (!f) return;
    ev.preventDefault();
    var pid = S.projetOuvert, texte = f.texte.value.trim(); if (!texte) return;
    var action = f.getAttribute('data-form') === 'idee' ? 'ajouterIdee' : 'ajouterJournal';
    var d = { projet_id: pid, texte: texte };
    if (action === 'ajouterIdee' && f.partager && f.partager.checked) d.statut = 'À partager';
    if (action === 'ajouterJournal') d.type = f.type.value;
    appeler(action, d).then(function () { rendre(); toast(action === 'ajouterIdee' ? 'Idée ajoutée' : 'Noté au journal'); })
      .catch(function (e) { toast(e.message); });
  });
  $('p-contenu').addEventListener('change', function (ev) {
    var s = ev.target.closest('[data-idee]'); if (!s) return;
    appeler('statutIdee', { id: s.getAttribute('data-idee'), statut: s.value })
      .then(function () { rendre(); toast('Idée : ' + s.value); })
      .catch(function (e) { toast(e.message); rendre(); });
  });
  $('p-contenu').addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-suppr-journal]');
    if (b) {
      if (!confirm('Supprimer cette entrée du journal ?')) return;
      appeler('supprimerJournal', { id: b.getAttribute('data-suppr-journal') }).then(rendre).catch(function (e) { toast(e.message); });
      return;
    }
    var g = ev.target.closest('[data-acces-projet]');
    if (g) fenetreAccesProjet(g.getAttribute('data-acces-projet'));
  });

  // ---------- Fenêtre générique ----------
  function fenetre(titre, html, surOk, libelleOk) {
    $('fenetre-titre').textContent = titre;
    $('fenetre-contenu').innerHTML = html;
    $('fenetre-erreur').textContent = '';
    $('fenetre-ok').textContent = libelleOk || 'Enregistrer';
    $('fenetre-ok').hidden = !surOk;
    var dlg = $('fenetre');
    dlg._surOk = surOk;
    if (!dlg.open) dlg.showModal();
    var premier = dlg.querySelector('input, textarea, select');
    if (premier) setTimeout(function () { premier.focus(); }, 30);
  }
  $('fenetre-form').addEventListener('submit', function (ev) {
    var dlg = $('fenetre');
    var bouton = ev.submitter ? ev.submitter.value : 'ok';
    if (bouton !== 'ok' || !dlg._surOk) return; // fermeture normale
    ev.preventDefault();
    var form = $('fenetre-form');
    if (!form.reportValidity()) return;
    Promise.resolve(dlg._surOk(form)).then(function (garder) { if (!garder) dlg.close(); })
      .catch(function (e) { $('fenetre-erreur').textContent = e.message; });
  });

  // ---------- Projet : créer / modifier ----------
  function fenetreProjet(p) {
    p = p || { statut: 'Idée', commun_thomas: 'non', aveugle: 'non' };
    var L = S.etat.listes;
    var html =
      '<label class="champ">Titre<input name="titre" required maxlength="200" value="' + esc(p.titre) + '"></label>' +
      '<div class="deux-col"><label class="champ">Statut<select name="statut">' + L.statuts.map(function (s) {
        return '<option' + (s === p.statut ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select></label>' +
      '<label class="champ">Porteur<input name="porteur" value="' + esc(p.porteur) + '"></label></div>' +
      '<label class="champ">Étape en cours<input name="etape" value="' + esc(p.etape) + '"></label>' +
      '<div class="deux-col"><label class="champ">Prochaine échéance<input type="date" name="echeance" value="' + esc(p.echeance) + '"></label>' +
      '<label class="champ">Libellé de l’échéance<input name="echeance_libelle" placeholder="Soumission, comité…" value="' + esc(p.echeance_libelle) + '"></label></div>' +
      '<label class="champ">Résumé<textarea name="description">' + esc(p.description) + '</textarea></label>' +
      '<label class="champ">Liens (un par ligne)<textarea name="liens" placeholder="Drive, protocole, manuscrit…">' + esc(p.liens) + '</textarea></label>' +
      '<label class="case"><input type="checkbox" name="commun_thomas"' + (oui(p.commun_thomas) ? ' checked' : '') + '> Projet commun avec Thomas (suivi par Benoît)</label>' +
      '<label class="case"><input type="checkbox" name="aveugle"' + (oui(p.aveugle) ? ' checked' : '') + '> Lecture en aveugle en cours</label>' +
      '<p class="note" style="text-align:left">Jamais de donnée patient (nom, IPP, date de naissance, n° d’examen) dans PRO-actif.</p>';
    fenetre(p.id ? 'Modifier le projet' : 'Nouveau projet', html, function (f) {
      var d = { id: p.id, titre: f.titre.value, statut: f.statut.value, porteur: f.porteur.value, etape: f.etape.value,
        echeance: f.echeance.value, echeance_libelle: f.echeance_libelle.value, description: f.description.value,
        liens: f.liens.value, commun_thomas: f.commun_thomas.checked, aveugle: f.aveugle.checked };
      return appeler('enregistrerProjet', d).then(function (r) {
        rendre(); toast('Projet enregistré');
        if (!p.id && r.id) ouvrirPanneau(r.id);
      });
    });
  }
  $('btn-nouveau').addEventListener('click', function () { fenetreProjet(null); });
  $('btn-modifier').addEventListener('click', function () { fenetreProjet(projet(S.projetOuvert)); });

  // ---------- Participants ----------
  function fenetreParticipants() {
    var e = S.etat;
    var html = '<p class="note" style="text-align:left;margin-top:0">Chaque participant reçoit un code personnel et ne voit que les projets que vous lui ouvrez.</p>' +
      e.participants.map(function (u) {
        var nb = e.acces.filter(function (a) { return a.participant_id === u.id; }).length;
        return '<div class="participant-ligne"><div><div class="nom">' + esc(u.nom) + (u.actif ? '' : ' (désactivé)') + '</div>' +
          '<div class="sub">' + (u.role === 'admin' ? 'Coordinatrice · tous les projets' : nb + ' projet' + (nb > 1 ? 's' : '')) + (u.email ? ' · ' + esc(u.email) : '') + '</div></div>' +
          (u.role === 'admin' ? '' : '<button type="button" class="bouton discret petit" data-modif-participant="' + esc(u.id) + '">Modifier</button>') + '</div>';
      }).join('') +
      '<div style="margin-top:14px"><button type="button" class="bouton principal petit" id="btn-ajout-participant">+ Inviter un participant</button></div>';
    fenetre('Participants', html, null);
    $('btn-ajout-participant').onclick = function () { fenetreParticipant(null); };
    Array.prototype.forEach.call(document.querySelectorAll('[data-modif-participant]'), function (b) {
      b.onclick = function () {
        fenetreParticipant(e.participants.filter(function (u) { return u.id === b.getAttribute('data-modif-participant'); })[0]);
      };
    });
  }
  $('btn-participants').addEventListener('click', fenetreParticipants);

  function montrerCode(nom, code) {
    fenetre('Code de ' + nom,
      '<p>Transmettez ce code à ' + esc(nom) + ' par un moyen privé. Il ne sera plus affiché.</p>' +
      '<div class="code-affiche">' + esc(code) + '</div>' +
      '<p class="note" style="text-align:left">Adresse de la plateforme : ' + esc(location.origin + location.pathname) + '</p>', null);
  }

  function fenetreParticipant(u) {
    var e = S.etat;
    var acces = u ? e.acces.filter(function (a) { return a.participant_id === u.id; }) : [];
    var droitDe = function (pid) { var a = acces.filter(function (x) { return x.projet_id === pid; })[0]; return a ? a.droit : ''; };
    var html = '<div class="deux-col"><label class="champ">Nom<input name="nom" required value="' + esc(u && u.nom) + '"></label>' +
      '<label class="champ">E-mail (facultatif)<input name="email" type="email" value="' + esc(u && u.email) + '"></label></div>' +
      (u ? '<label class="case"><input type="checkbox" name="actif"' + (u.actif ? ' checked' : '') + '> Accès actif</label>' +
        '<label class="case"><input type="checkbox" name="nouveauCode"> Générer un nouveau code (l’ancien ne marchera plus)</label>' : '') +
      '<h4 style="margin:12px 0 6px;font-family:Fredoka,sans-serif">Projets ouverts</h4><table class="table-acces">' +
      e.projets.map(function (p) {
        var d = droitDe(p.id);
        return '<tr><td>' + esc(p.titre) + '</td><td><select name="acces-' + esc(p.id) + '">' +
          '<option value=""' + (d ? '' : ' selected') + '>Pas d’accès</option>' +
          '<option value="lecture"' + (d === 'lecture' ? ' selected' : '') + '>Lecture</option>' +
          '<option value="contributeur"' + (d === 'contributeur' ? ' selected' : '') + '>Contributeur</option></select></td></tr>';
      }).join('') + '</table>' +
      '<p class="note" style="text-align:left">Lecture : voit la fiche, le journal et les idées. Contributeur : peut aussi proposer des idées et noter des remarques.</p>';
    fenetre(u ? 'Modifier ' + u.nom : 'Inviter un participant', html, function (f) {
      var d = { id: u && u.id, nom: f.nom.value, email: f.email.value };
      if (u) { d.actif = f.actif.checked; d.nouveauCode = f.nouveauCode.checked; }
      return appeler('enregistrerParticipant', d).then(function (r) {
        var pid = r.id, chaine = Promise.resolve();
        e.projets.forEach(function (p) {
          var voulu = f['acces-' + p.id].value;
          if (voulu !== droitDe(p.id)) chaine = chaine.then(function () { return appeler('definirAcces', { participant_id: pid, projet_id: p.id, droit: voulu }); });
        });
        return chaine.then(function () {
          rendre();
          if (r.code) { montrerCode(f.nom.value, r.code); return true; }
          toast('Participant enregistré'); fenetreParticipants(); return true;
        });
      });
    });
  }

  function fenetreAccesProjet(pid) {
    var e = S.etat, p = projet(pid);
    var autres = e.participants.filter(function (u) { return u.role !== 'admin'; });
    var droitDe = function (uid) { var a = e.acces.filter(function (x) { return x.projet_id === pid && x.participant_id === uid; })[0]; return a ? a.droit : ''; };
    var html = autres.length ? '<table class="table-acces">' + autres.map(function (u) {
      var d = droitDe(u.id);
      return '<tr><td>' + esc(u.nom) + '</td><td><select name="u-' + esc(u.id) + '">' +
        '<option value=""' + (d ? '' : ' selected') + '>Pas d’accès</option>' +
        '<option value="lecture"' + (d === 'lecture' ? ' selected' : '') + '>Lecture</option>' +
        '<option value="contributeur"' + (d === 'contributeur' ? ' selected' : '') + '>Contributeur</option></select></td></tr>';
    }).join('') + '</table>' : '<p>Aucun participant pour l’instant. Invitez-en un depuis « Participants ».</p>';
    fenetre('Accès · ' + p.titre, html, autres.length ? function (f) {
      var chaine = Promise.resolve();
      autres.forEach(function (u) {
        var voulu = f['u-' + u.id].value;
        if (voulu !== droitDe(u.id)) chaine = chaine.then(function () { return appeler('definirAcces', { participant_id: u.id, projet_id: pid, droit: voulu }); });
      });
      return chaine.then(function () { rendre(); toast('Accès mis à jour'); });
    } : null);
  }

  // ---------- Démarrage ----------
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then(function (rs) { rs.forEach(function (r) { r.unregister(); }); }).catch(function () {});
  }
  var memo = lsGet(CLE_CODE);
  if (memo && !DEMO) {
    S.code = memo;
    appeler('etat').then(montrerAccueil).catch(function () { lsSet(CLE_CODE, null); S.code = null; montrerConnexion(); });
  } else {
    montrerConnexion();
  }
})();
