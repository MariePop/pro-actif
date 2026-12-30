/*
 * CAP-Recherche — moteur commun (v4).
 * Tourne dans le navigateur (mode démo) et dans Google Apps Script (collé dans Code.gs).
 * Il reçoit les tables, les modifie et dit lesquelles ont changé. Les fichiers passent
 * par un « stockage » fourni par l'hôte ; les mails de Zita sont renvoyés à l'hôte, qui les envoie.
 *
 * Droits :
 * - MPT (compte admin) : tout.
 * - Investigateur (principal ou secondaire) : porteur du projet. Attribue les tâches, valide le
 *   protocole, lance la revue de littérature, l'analyse, le poster, la rédaction, envoie en relecture.
 * - Collaborateur : voit tout le projet, réalise ses tâches, dépose des fichiers, ajoute des articles.
 * - Co-auteur : pas d'accès à la plateforme ; reçoit par mail le lien Drive pour la relecture.
 */
var ProActifCore = (function () {
  var TABLES = {
    projets: ['id', 'titre', 'titre_long', 'type', 'statut', 'etape', 'description', 'porteur',
      'commun_thomas', 'aveugle', 'liens', 'synthese', 'epingle', 'ordre', 'maj',
      'protocole_resume', 'protocole_lien', 'protocole_statut', 'protocole_version', 'protocole_valide_le', 'protocole_valide_par',
      'poster_choix', 'poster_format_type', 'poster_congres', 'poster_format', 'revue_choisie', 'article_dossier', 'dossier_drive'],
    participants: ['id', 'nom', 'email', 'role', 'code_hash', 'actif'],
    acces: ['participant_id', 'projet_id', 'droit'],
    auteurs: ['id', 'projet_id', 'ordre', 'nom', 'affiliation', 'role', 'participant_id', 'email', 'auteur', 'contact_id'],
    contacts: ['id', 'nom', 'email', 'affiliation', 'participant_id', 'maj'],
    documents: ['id', 'projet_id', 'categorie', 'titre', 'lien', 'version', 'date', 'fichier_id', 'ajoute_par', 'statut'],
    soumissions: ['id', 'projet_id', 'revue', 'impact', 'reference', 'date_soumission', 'decision', 'date_decision', 'notes', 'date_limite'],
    cibles: ['id', 'projet_id', 'rang', 'revue', 'impact', 'scope', 'notes', 'statut', 'quartile', 'source', 'justification'],
    echeances: ['id', 'projet_id', 'evenement', 'nature', 'date', 'statut', 'notes', 'source', 'lien', 'dernier_rappel'],
    journal: ['id', 'projet_id', 'date', 'auteur', 'type', 'texte'],
    idees: ['id', 'projet_id', 'date', 'auteur', 'texte', 'statut', 'partagee_le'],
    taches: ['id', 'projet_id', 'participant_id', 'titre', 'details', 'echeance', 'statut', 'resultat', 'fichier_id', 'date_fin', 'maj',
      'categorie', 'aide', 'dernier_rappel', 'attribuee_par', 'lien', 'notifie'],
    biblio: ['id', 'projet_id', 'pmid', 'doi', 'titre', 'auteurs', 'revue', 'annee', 'note', 'inclus', 'mien', 'ajoute_par', 'date', 'impact', 'source'],
    resultats: ['id', 'projet_id', 'type', 'titre', 'legende', 'contenu', 'format', 'fichier_id', 'ordre', 'maj'],
    article: ['id', 'projet_id', 'version', 'ordre', 'section', 'texte', 'date', 'auteur', 'note'],
    commentaires: ['id', 'projet_id', 'version', 'article_id', 'extrait', 'texte', 'auteur', 'auteur_id', 'date', 'statut', 'reponse'],
    demandes: ['id', 'projet_id', 'type', 'auteur', 'auteur_id', 'texte', 'lien', 'statut', 'reponse', 'date', 'date_reponse',
      'tache_id', 'notifie'],
    amendements: ['id', 'projet_id', 'numero', 'date', 'motif', 'resume', 'lien', 'statut', 'valide_le', 'valide_par'],
    envois: ['id', 'projet_id', 'type', 'date', 'auteur', 'destinataires', 'lien', 'date_limite', 'message'],
    publications: ['id', 'pmid', 'doi', 'titre', 'auteurs', 'revue', 'annee', 'type_pub', 'rang', 'nb_auteurs', 'categorie', 'points', 'source', 'note'],
    fichiers: ['id', 'projet_id', 'nom', 'mime', 'drive_id', 'taille', 'auteur', 'date', 'objet_id'],
    // Dernière visite de chaque personne sur chaque projet (projet_id « * » = point de départ), pour signaler les nouveautés.
    vus: ['participant_id', 'projet_id', 'date']
  };

  var LISTES = {
    types: ['Étude originale', 'Thèse / mémoire', 'Revue sur commande', 'Case report', 'Chapitre / ouvrage', 'Éditorial', 'Autre'],
    statuts: ['Idée', 'Protocole', 'Démarches éthiques', 'Recueil', 'Lecture', 'Analyse', 'Rédaction',
      'Relecture co-auteurs', 'Soumis', 'En révision', 'Refusé — à resoumettre', 'Accepté', 'Publié', 'En pause', 'Abandonné'],
    rolesProjet: ['Investigateur principal', 'Investigateur secondaire', 'Collaborateur', 'Co-auteur'],
    categoriesDoc: ['Drive de travail', 'Protocole', 'Éthique', 'Données (sans patient)', 'Résultats', 'Poster',
      'Manuscrit', 'Page de titre', 'Figures', 'Tableaux', 'Matériel supplémentaire', 'Lettre à l’éditeur',
      'Reviews', 'Réponse aux reviewers', 'Manuscrit de thèse', 'Abstract', 'Autre'],
    categoriesSoumission: ['Manuscrit', 'Page de titre', 'Figures', 'Tableaux', 'Matériel supplémentaire', 'Lettre à l’éditeur', 'Réponse aux reviewers'],
    statutsDoc: ['Brouillon', 'Prêt'],
    decisions: ['En évaluation', 'Refus sans review', 'Refus après review', 'Révision mineure', 'Révision majeure', 'Révision soumise', 'Accepté', 'Publié', 'Retiré'],
    statutsCible: ['Proposée', 'Choisie', 'Tentée', 'Écartée'],
    natures: ['Abstract', 'Poster / EPOS', 'Présentation', 'Manuscrit', 'Révision', 'Relecture', 'Comité / éthique', 'Inscription', 'Autre'],
    statutsEcheance: ['À faire', 'Fait', 'Abandonné'],
    sources: ['Manuel', 'Congrès', 'Mail', 'Zita'],
    statutsTache: ['À faire', 'Aide demandée', 'Terminée', 'Validée'],
    categoriesTache: ['Recueil / traitement des données', 'Rédaction', 'Autre'],
    typesResultat: ['Figure', 'Tableau', 'Graphe', 'Texte'],
    formatsGraphe: ['barres', 'lignes'],
    typesDemande: ['Question', 'Zita', 'Benoît', 'Aide', 'Résumé protocole', 'Revue de littérature', 'Analyse', 'Poster', 'Choix des revues', 'Rédaction article', 'Relecture de thèse'],
    statutsDemande: ['Ouverte', 'En cours', 'Traitée'],
    statutsProtocole: ['Brouillon', 'Validé'],
    categoriesSigaps: ['A', 'B', 'C', 'D', 'E', 'NC'],
    // Anciennes listes, gardées pour les données déjà saisies.
    typesJournal: ['Étape terminée', 'Modification', 'Remarque', 'Proposition', 'Décision'],
    statutsIdee: ['Idée', 'À partager', 'Partagée', 'Retenue', 'Écartée'],
    statutsCommentaire: ['En attente', 'Accepté', 'Rejeté', 'Intégré']
  };

  // Tables génériques : qui peut écrire (niveau minimal), préfixe des identifiants, champ obligatoire.
  var SOUS_TABLES = {
    documents: { prefixe: 'd', requis: 'titre', niveau: 'collaborateur', proprietaire: true },
    biblio: { prefixe: 'b', requis: 'titre', niveau: 'collaborateur', proprietaire: true },
    soumissions: { prefixe: 's', requis: 'revue', niveau: 'investigateur' },
    cibles: { prefixe: 'c', requis: 'revue', niveau: 'investigateur' },
    echeances: { prefixe: 'e', requis: 'evenement', niveau: 'investigateur', global: true },
    taches: { prefixe: 't', requis: 'titre', niveau: 'investigateur' },
    resultats: { prefixe: 'r', requis: 'titre', niveau: 'investigateur' },
    amendements: { prefixe: 'am', requis: 'motif', niveau: 'investigateur' },
    publications: { prefixe: 'pub', requis: 'titre', niveau: 'admin', global: true, sansProjet: true }
  };
  var NIVEAU = { collaborateur: 3, investigateur: 5, admin: 9 };
  var SIGNATURE = '\n\nZita\nAssistante de recherche de Marie-Pauline Talabard (CAP-Recherche)\n' +
    'Je ne prends aucune décision : pour toute décision, adressez-vous à Marie-Pauline Talabard.';

  function nouvelId(prefixe) {
    return prefixe + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }
  function maintenant() { return new Date().toISOString(); }
  function aujourdhui() { return maintenant().slice(0, 10); }
  function texte(v, max) {
    v = (v === undefined || v === null) ? '' : String(v).trim();
    return v.slice(0, max || 4000);
  }
  function oui(v) { return v === true || v === 'oui' || v === 'TRUE' || v === 'true'; }
  function erreur(msg) { var e = new Error(msg); e.utilisateur = true; throw e; }
  function trouver(liste, id) {
    for (var i = 0; i < liste.length; i++) if (liste[i].id === id) return liste[i];
    return null;
  }
  function dans(liste, v, defaut) { return liste.indexOf(v) >= 0 ? v : defaut; }
  function nombre(v, defaut) { var n = parseFloat(String(v).replace(',', '.')); return isNaN(n) ? defaut : String(n); }
  function email(v) { v = texte(v, 200).toLowerCase(); return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? v : ''; }
  function jours(iso, ref) {
    if (!iso) return null;
    var a = new Date(String(iso).slice(0, 10) + 'T12:00:00Z'), b = new Date((ref || aujourdhui()) + 'T12:00:00Z');
    return isNaN(a) ? null : Math.round((a - b) / 864e5);
  }
  function dateFr(iso) {
    if (!iso) return '';
    var m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? m[3] + '/' + m[2] + '/' + m[1] : iso;
  }
  function plusJours(n) { var d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }

  // ---------- Rôles ----------
  function estAdmin(me) { return me.role === 'admin'; }
  function estInvestigateur(role) { return role === 'Investigateur principal' || role === 'Investigateur secondaire'; }
  function droitDuRole(role) {
    return estInvestigateur(role) ? 'investigateur' : role === 'Collaborateur' ? 'collaborateur' : '';
  }
  function membresDe(db, pid) { return db.auteurs.filter(function (a) { return a.projet_id === pid; }); }
  // Échanges avec Benoît (agent de Thomas) : possibles seulement si Thomas est collaborateur ou investigateur du projet.
  var THOMAS = /thomas\s+lef[eèé]vre/i;
  function thomasActif(db, pid) {
    return membresDe(db, pid).some(function (a) { return THOMAS.test(a.nom) && droitDuRole(a.role); });
  }
  function verifierBenoit(db, pid, me) {
    var p = trouver(db.projets, pid);
    if (p && p.commun_thomas === 'oui' && !thomasActif(db, pid)) {
      p.commun_thomas = 'non';
      noter(db, pid, me.nom, 'Modification', 'Échanges avec Benoît coupés : Thomas n’est plus collaborateur ni investigateur du projet.');
      return true;
    }
    return false;
  }
  function droitSur(db, me, projetId) {
    if (estAdmin(me)) return 'admin';
    var best = '';
    db.auteurs.forEach(function (a) {
      if (a.projet_id === projetId && a.participant_id === me.id) {
        var d = droitDuRole(a.role);
        if (d && (!best || NIVEAU[d] > NIVEAU[best])) best = d;
      }
    });
    return best || null;
  }
  function exiger(db, me, projetId, niveau) {
    var d = droitSur(db, me, projetId);
    if (!d) erreur('Ce projet ne vous est pas ouvert.');
    if (NIVEAU[d] < NIVEAU[niveau || 'collaborateur']) {
      erreur(niveau === 'admin' ? 'Réservé à MPT.' : niveau === 'investigateur' ? 'Réservé aux investigateurs du projet.' : 'Votre accès ne permet pas cette action.');
    }
    return d;
  }
  function exigerAdmin(me) { if (!estAdmin(me)) erreur('Réservé à MPT.'); }
  function projetOu(db, pid) { var p = trouver(db.projets, pid); if (!p) erreur('Projet introuvable.'); return p; }
  function toucher(db, pid) { var p = trouver(db.projets, pid); if (p) p.maj = maintenant(); }
  function noter(db, pid, auteur, type, t) {
    db.journal.push({ id: nouvelId('j'), projet_id: pid, date: maintenant(), auteur: auteur, type: type, texte: t });
  }
  function emailParticipant(db, pid, participantId) {
    if (!participantId) return '';
    var m = db.auteurs.filter(function (a) { return a.projet_id === pid && (a.participant_id === participantId || a.id === participantId) && email(a.email); })[0];
    if (m) return email(m.email);
    var u = trouver(db.participants, participantId);
    return u ? email(u.email) : '';
  }
  function nomParticipant(db, id) {
    var u = trouver(db.participants, id); if (u) return u.nom;
    var a = trouver(db.auteurs, id); return a ? a.nom : '';
  }
  // Destinataires d'un projet : rôles donnés, avec une adresse.
  function destinataires(db, pid, filtre) {
    var vus = {}, l = [];
    membresDe(db, pid).forEach(function (a) {
      var e = email(a.email) || (a.participant_id ? emailParticipant(db, pid, a.participant_id) : '');
      if (e && !vus[e] && filtre(a)) { vus[e] = 1; l.push({ email: e, nom: a.nom }); }
    });
    return l;
  }
  function ouvrir(db, pid, type, me, t, extra) {
    var q = { id: nouvelId('q'), projet_id: pid, type: type, auteur: me.nom, auteur_id: me.id, texte: t, lien: '',
      statut: 'Ouverte', reponse: '', date: maintenant(), date_reponse: '', tache_id: '', notifie: '' };
    for (var k in (extra || {})) q[k] = extra[k];
    db.demandes.push(q);
    return q;
  }
  function demandeOuverte(db, pid, type) {
    return db.demandes.some(function (q) { return q.projet_id === pid && q.type === type && q.statut !== 'Traitée'; });
  }

  // ---------- Mise à niveau des anciennes données (v3 → v4), sans perte ----------
  function migrer(db) {
    var ch = {};
    db.auteurs.forEach(function (a) {
      if (LISTES.rolesProjet.indexOf(a.role) < 0) {
        var acc = a.participant_id && db.acces.some(function (x) { return x.participant_id === a.participant_id && x.projet_id === a.projet_id; });
        var u = a.participant_id && trouver(db.participants, a.participant_id);
        var pr = trouver(db.projets, a.projet_id);
        if (u && u.role === 'admin') a.role = 'Investigateur principal';
        else if (THOMAS.test(a.nom) && pr && pr.commun_thomas === 'oui') a.role = 'Collaborateur';
        else a.role = acc ? 'Collaborateur' : 'Co-auteur';
        ch.auteurs = 1;
      }
      if (a.auteur !== 'oui' && a.auteur !== 'non') { a.auteur = 'oui'; ch.auteurs = 1; }
    });
    // Anciens accès sans ligne dans l'équipe : on les ajoute comme collaborateurs.
    db.acces.forEach(function (x) {
      var deja = db.auteurs.some(function (a) { return a.projet_id === x.projet_id && a.participant_id === x.participant_id; });
      var u = trouver(db.participants, x.participant_id);
      if (!deja && u && trouver(db.projets, x.projet_id)) {
        db.auteurs.push({ id: nouvelId('au'), projet_id: x.projet_id, ordre: '99', nom: u.nom, affiliation: '', role: 'Collaborateur',
          participant_id: u.id, email: u.email || '', auteur: 'non', contact_id: '' });
        ch.auteurs = 1;
      }
    });
    db.taches.forEach(function (t) {
      if (LISTES.statutsTache.indexOf(t.statut) < 0) { t.statut = 'À faire'; ch.taches = 1; }
      if (!t.categorie) { t.categorie = 'Autre'; ch.taches = 1; }
      if (t.notifie === undefined) { t.notifie = 'oui'; ch.taches = 1; }
    });
    db.cibles.forEach(function (c) {
      if (LISTES.statutsCible.indexOf(c.statut) < 0) { c.statut = c.statut === 'À tenter' ? 'Proposée' : 'Écartée'; ch.cibles = 1; }
    });
    db.projets.forEach(function (p) { if (!p.protocole_statut) { p.protocole_statut = 'Brouillon'; ch.projets = 1; } });
    return Object.keys(ch);
  }

  // ---------- Nouveautés ----------
  // Dernière activité d'un projet, avec une phrase qui la décrit.
  function activite(db, pid) {
    var p = trouver(db.projets, pid), best = { date: p ? String(p.maj || '') : '', quoi: 'Projet mis à jour' };
    function voir(d, quoi) { d = String(d || ''); if (d && d > best.date) best = { date: d, quoi: quoi }; }
    db.journal.forEach(function (j) { if (j.projet_id === pid) voir(j.date, j.texte); });
    db.documents.forEach(function (d) { if (d.projet_id === pid) voir(d.date, 'Document : ' + d.titre); });
    db.taches.forEach(function (t) { if (t.projet_id === pid) voir(t.maj, 'Tâche : ' + t.titre + (t.statut !== 'À faire' ? ' (' + t.statut.toLowerCase() + ')' : '')); });
    db.demandes.forEach(function (q) {
      if (q.projet_id !== pid) return;
      voir(q.date, 'Message : ' + (q.type === 'Zita' ? 'pour Zita' : q.type));
      voir(q.date_reponse, 'Réponse : ' + q.type);
    });
    db.soumissions.forEach(function (x) { if (x.projet_id === pid) voir(x.date_decision || x.date_soumission, 'Soumission : ' + x.revue + (x.decision ? ' — ' + x.decision : '')); });
    db.resultats.forEach(function (r) { if (r.projet_id === pid) voir(r.maj, 'Résultat : ' + r.titre); });
    db.biblio.forEach(function (b) { if (b.projet_id === pid) voir(b.date, 'Bibliographie mise à jour'); });
    db.amendements.forEach(function (a) { if (a.projet_id === pid) voir(a.date, 'Amendement ' + a.numero); });
    db.fichiers.forEach(function (f) { if (f.projet_id === pid) voir(f.date, 'Fichier : ' + f.nom); });
    return best;
  }
  function vuLe(db, meId, pid) {
    var r = db.vus.filter(function (v) { return v.participant_id === meId && v.projet_id === pid; })[0];
    if (r) return r.date;
    var base = db.vus.filter(function (v) { return v.participant_id === meId && v.projet_id === '*'; })[0];
    return base ? base.date : '';
  }
  function marquerVu(db, meId, pid, date) {
    var r = db.vus.filter(function (v) { return v.participant_id === meId && v.projet_id === pid; })[0];
    if (!r) { r = { participant_id: meId, projet_id: pid, date: '' }; db.vus.push(r); }
    r.date = date || maintenant();
  }
  // Première visite : les nouveautés comptent à partir de deux jours avant.
  function pointDeDepart(db, me) {
    if (db.vus.some(function (v) { return v.participant_id === me.id && v.projet_id === '*'; })) return false;
    var d = new Date(); d.setDate(d.getDate() - 2);
    db.vus.push({ participant_id: me.id, projet_id: '*', date: d.toISOString() });
    return true;
  }

  // ---------- Ce que chacun reçoit ----------
  function etat(db, me) {
    var ids = {};
    db.projets.forEach(function (p) { var d = droitSur(db, me, p.id); if (d) ids[p.id] = d; });
    var filtre = function (t) { return db[t].filter(function (r) { return ids[r.projet_id]; }); };
    var admin = estAdmin(me);
    var res = {
      me: { id: me.id, nom: admin ? 'MPT' : me.nom, role: me.role },
      projets: db.projets.filter(function (p) { return ids[p.id]; }).map(function (p) {
        var c = {}; for (var k in p) c[k] = p[k]; c.droit = ids[p.id];
        c.benoit_possible = thomasActif(db, p.id) ? 'oui' : 'non';
        c.benoit = c.benoit_possible === 'oui' && p.commun_thomas === 'oui' ? 'oui' : 'non';
        var act = activite(db, p.id), vu = vuLe(db, me.id, p.id);
        c.activite = act.date;
        c.nouveau = vu && act.date > vu ? 'oui' : 'non';
        c.nouveaute = c.nouveau === 'oui' ? act.quoi : '';
        return c;
      }),
      listes: LISTES
    };
    ['documents', 'soumissions', 'cibles', 'journal', 'taches', 'biblio', 'resultats', 'fichiers', 'amendements', 'envois', 'commentaires']
      .forEach(function (t) { res[t] = filtre(t); });
    // Équipe : les adresses ne sont visibles que de MPT et des investigateurs.
    res.auteurs = filtre('auteurs').map(function (a) {
      var c = {}; for (var k in a) c[k] = a[k];
      if (!admin && ids[a.projet_id] !== 'investigateur') c.email = '';
      return c;
    });
    res.echeances = db.echeances.filter(function (r) { return ids[r.projet_id] || (!r.projet_id && (admin || r.source === 'Congrès')); });
    // Demandes : MPT voit tout ; un investigateur, celles de ses projets ; un collaborateur, les siennes
    // et le suivi du travail de Zita (pas les questions des autres).
    var privees = ['Question', 'Zita', 'Benoît', 'Aide', 'Relecture de thèse'];
    res.demandes = db.demandes.filter(function (r) {
      if (admin) return true;
      if (!ids[r.projet_id]) return false;
      return r.auteur_id === me.id || ids[r.projet_id] === 'investigateur' || privees.indexOf(r.type) < 0;
    });
    res.acces = res.auteurs.filter(function (a) { return a.participant_id && droitDuRole(a.role); })
      .map(function (a) { return { participant_id: a.participant_id, projet_id: a.projet_id, droit: droitDuRole(a.role) }; });
    if (admin) {
      res.participants = db.participants.map(function (p) {
        return { id: p.id, nom: p.role === 'admin' ? 'MPT' : p.nom, email: p.email, role: p.role, actif: oui(p.actif) };
      });
      res.contacts = db.contacts.slice();
      res.publications = db.publications.slice();
    } else {
      var noms = {}; db.participants.forEach(function (p) { noms[p.id] = p.role === 'admin' ? 'MPT' : p.nom; });
      var vus = {};
      res.auteurs.forEach(function (a) { if (a.participant_id) vus[a.participant_id] = 1; });
      db.taches.forEach(function (t) { if (ids[t.projet_id] && t.participant_id) vus[t.participant_id] = 1; });
      db.participants.forEach(function (p) { if (p.role === 'admin') vus[p.id] = 1; });
      res.participants = Object.keys(vus).map(function (id) { return { id: id, nom: noms[id] || '?' }; });
      res.contacts = [];
      res.publications = [];
    }
    return res;
  }

  function genererCode() {
    var alpha = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = '';
    for (var i = 0; i < 12; i++) {
      s += alpha.charAt(Math.floor(Math.random() * alpha.length));
      if (i === 3 || i === 7) s += '-';
    }
    return s;
  }

  // Points SIGAPS : coefficient de position × coefficient de catégorie (grille usuelle, à vérifier sur SIGAPS).
  var COEF_CAT = { A: 8, B: 6, C: 4, D: 3, E: 2, NC: 1 };
  function pointsSigaps(rang, nb, categorie) {
    rang = parseInt(rang, 10); nb = parseInt(nb, 10);
    if (!rang || !COEF_CAT[categorie]) return '';
    var pos = 1;
    if (rang === 1 || (nb && rang === nb)) pos = 4;
    else if (rang === 2 || (nb && rang === nb - 1)) pos = 3;
    else if (rang === 3) pos = 2;
    return String(pos * COEF_CAT[categorie]);
  }

  // Nettoie une ligne de table générique.
  function nettoyer(table, d) {
    var L = LISTES;
    switch (table) {
      case 'documents': return { categorie: dans(L.categoriesDoc, d.categorie, 'Autre'), titre: texte(d.titre, 200),
        lien: texte(d.lien, 1000), version: texte(d.version, 40), date: texte(d.date, 10), fichier_id: texte(d.fichier_id, 60),
        statut: dans(L.statutsDoc, d.statut, 'Brouillon') };
      case 'soumissions': return { revue: texte(d.revue, 200), impact: texte(d.impact, 20), reference: texte(d.reference, 80),
        date_soumission: texte(d.date_soumission, 10), decision: dans(L.decisions, d.decision, 'En évaluation'),
        date_decision: texte(d.date_decision, 10), notes: texte(d.notes, 3000), date_limite: texte(d.date_limite, 10) };
      case 'cibles': return { rang: nombre(d.rang, '9'), revue: texte(d.revue, 200), impact: texte(d.impact, 20),
        scope: texte(d.scope, 600), notes: texte(d.notes, 1000), statut: dans(L.statutsCible, d.statut, 'Proposée'),
        quartile: texte(d.quartile, 20), source: texte(d.source, 20) || 'Manuel', justification: texte(d.justification, 2000) };
      case 'echeances': return { evenement: texte(d.evenement, 200), nature: dans(L.natures, d.nature, 'Autre'),
        date: texte(d.date, 10), statut: dans(L.statutsEcheance, d.statut, 'À faire'), notes: texte(d.notes, 1000),
        source: dans(L.sources, d.source, 'Manuel'), lien: texte(d.lien, 1000) };
      case 'taches': return { participant_id: texte(d.participant_id, 60), titre: texte(d.titre, 200), details: texte(d.details, 3000),
        echeance: texte(d.echeance, 10), categorie: dans(L.categoriesTache, d.categorie, 'Autre'), lien: texte(d.lien, 1000) };
      case 'biblio': return { pmid: texte(d.pmid, 20), doi: texte(d.doi, 200), titre: texte(d.titre, 500), auteurs: texte(d.auteurs, 1500),
        revue: texte(d.revue, 200), annee: texte(d.annee, 4), note: texte(d.note, 2000), inclus: oui(d.inclus) ? 'oui' : 'non',
        mien: oui(d.mien) ? 'oui' : 'non', impact: texte(d.impact, 20), source: texte(d.source, 20) || 'Manuel' };
      case 'resultats': return { type: dans(L.typesResultat, d.type, 'Texte'), titre: texte(d.titre, 200), legende: texte(d.legende, 2000),
        contenu: texte(d.contenu, 45000), format: dans(L.formatsGraphe, d.format, 'barres'), fichier_id: texte(d.fichier_id, 60),
        ordre: nombre(d.ordre, '99') };
      case 'amendements': return { motif: texte(d.motif, 500), resume: texte(d.resume, 20000), lien: texte(d.lien, 1000) };
      case 'publications': var c = dans(L.categoriesSigaps, d.categorie, '');
        return { pmid: texte(d.pmid, 20), doi: texte(d.doi, 200), titre: texte(d.titre, 500), auteurs: texte(d.auteurs, 3000),
          revue: texte(d.revue, 200), annee: texte(d.annee, 4), type_pub: texte(d.type_pub, 60), rang: texte(d.rang, 4),
          nb_auteurs: texte(d.nb_auteurs, 4), categorie: c, points: pointsSigaps(d.rang, d.nb_auteurs, c),
          source: texte(d.source, 40) || 'Manuel', note: texte(d.note, 1000) };
    }
    erreur('Table inconnue.');
  }

  function verifierEcriture(db, me, table, pid, existante) {
    var cfg = SOUS_TABLES[table];
    if (!cfg) erreur('Table inconnue.');
    if (estAdmin(me)) return 'admin';
    if (cfg.niveau === 'admin' || !pid) erreur('Réservé à MPT.');
    var d = exiger(db, me, pid, cfg.niveau);
    if (existante && cfg.proprietaire && d !== 'investigateur' && existante.ajoute_par !== me.id) {
      erreur('Vous ne pouvez modifier que ce que vous avez ajouté.');
    }
    return d;
  }

  // Mail d'une tâche : qui la confie, pourquoi, le lien, où la retrouver.
  function mailDeTache(db, t, p, url, nouveau) {
    var a = emailParticipant(db, t.projet_id, t.participant_id);
    if (!a) return null;
    var compte = !!trouver(db.participants, t.participant_id);
    var par = t.attribuee_par === 'zita' ? 'Zita' : nomParticipant(db, t.attribuee_par);
    var lignes = ['Bonjour ' + nomParticipant(db, t.participant_id) + ',', '',
      (nouveau ? (par ? par + ' vous confie une tâche' : 'Une tâche vous est confiée') : 'Une de vos tâches a été modifiée') +
        ' pour le projet « ' + p.titre + ' »' + (p.titre_long ? ' (' + p.titre_long + ')' : '') + '.', '',
      'Tâche : ' + t.titre];
    if (t.echeance) lignes.push('À faire pour le : ' + dateFr(t.echeance));
    if (t.details) lignes.push('', 'Contexte :', t.details);
    if (t.lien) lignes.push('', 'Lien : ' + t.lien);
    if (p.etape) lignes.push('', 'Où en est le projet : ' + p.etape);
    lignes.push('');
    if (compte) lignes.push('Vous la retrouvez dans l’onglet Tâches du projet : ' + url + '#/p/' + p.id + '/taches',
      'Quand elle est faite, marquez-la comme terminée et joignez vos fichiers. Si vous bloquez, utilisez « Demander de l’aide ».');
    else lignes.push('Quand elle est faite, répondez simplement à ce mail.');
    lignes.push('Vous pouvez aussi répondre à ce mail : je réponds aux questions sur la tâche quand je connais la réponse.');
    return { a: a, sujet: '[CAP] ' + (nouveau ? 'Nouvelle tâche' : 'Tâche modifiée') + ' · ' + p.titre + ' : ' + t.titre,
      corps: lignes.join('\n') + SIGNATURE };
  }
  function mailTache(ctx, db, t, p, nouveau) {
    var m = mailDeTache(db, t, p, ctx.url, nouveau);
    t.notifie = 'oui';
    if (m) ctx.mails.push(m);
  }

  var ACTIONS = {
    etat: function (db, me) { return { changes: pointDeDepart(db, me) ? ['vus'] : [] }; },

    // ---------- Projet ----------
    enregistrerProjet: function (db, me, d) {
      exigerAdmin(me);
      var p = d.id ? trouver(db.projets, d.id) : null;
      if (d.id && !p) erreur('Projet introuvable.');
      var titre = texte(d.titre, 200);
      if (!titre) erreur('Le projet doit avoir un titre.');
      var nouveau = !p;
      if (!p) { p = { id: nouvelId('p'), epingle: 'non', ordre: '0', synthese: '', protocole_statut: 'Brouillon', commun_thomas: 'non' }; db.projets.push(p); }
      var avant = p.statut;
      p.titre = titre;
      p.titre_long = texte(d.titre_long, 500);
      p.type = dans(LISTES.types, d.type, 'Étude originale');
      p.statut = dans(LISTES.statuts, d.statut, 'Idée');
      p.etape = texte(d.etape, 500);
      p.description = texte(d.description, 4000);
      p.porteur = texte(d.porteur, 200);
      p.aveugle = oui(d.aveugle) ? 'oui' : 'non';
      p.liens = texte(d.liens, 3000);
      p.maj = maintenant();
      if (nouveau) noter(db, p.id, me.nom, 'Modification', 'Projet créé.');
      else if (avant !== p.statut) noter(db, p.id, me.nom, 'Modification', 'Statut : ' + (avant || '—') + ' → ' + p.statut + '.');
      return { changes: ['projets', 'journal'], id: p.id };
    },
    // Supprime le projet et tout ce qui s'y rattache dans CAP. Les fichiers du Drive ne sont pas touchés.
    supprimerProjet: function (db, me, d) {
      exigerAdmin(me);
      var p = projetOu(db, d.id);
      var changes = ['projets'];
      db.projets = db.projets.filter(function (x) { return x.id !== p.id; });
      Object.keys(TABLES).forEach(function (t) {
        if (t === 'projets' || TABLES[t].indexOf('projet_id') < 0) return;
        var avant = db[t].length;
        db[t] = db[t].filter(function (r) { return r.projet_id !== p.id; });
        if (db[t].length !== avant) changes.push(t);
      });
      return { changes: changes };
    },
    vu: function (db, me, d) {
      projetOu(db, d.id);
      marquerVu(db, me.id, d.id);
      return { changes: ['vus'] };
    },
    ordonner: function (db, me, d) {
      exigerAdmin(me);
      (d.ids || []).forEach(function (id, i) { var p = trouver(db.projets, id); if (p) p.ordre = String(i + 1); });
      return { changes: ['projets'] };
    },
    epingler: function (db, me, d) {
      exigerAdmin(me);
      var p = projetOu(db, d.id);
      p.epingle = oui(d.epingle) ? 'oui' : 'non';
      return { changes: ['projets'] };
    },
    synthese: function (db, me, d) {
      exiger(db, me, d.projet_id, 'investigateur');
      var p = projetOu(db, d.projet_id);
      p.synthese = texte(d.synthese, 45000); p.maj = maintenant();
      return { changes: ['projets'] };
    },

    // ---------- Équipe, auteurs, carnet d'adresses ----------
    enregistrerMembre: function (db, me, d) {
      exigerAdmin(me);
      var p = projetOu(db, d.projet_id);
      var nom = texte(d.nom, 160); if (!nom) erreur('Il faut un nom.');
      var m = d.id ? trouver(db.auteurs, d.id) : null;
      if (d.id && (!m || m.projet_id !== p.id)) erreur('Membre introuvable.');
      var mail = email(d.email);
      if (texte(d.email) && !mail) erreur('Adresse mail invalide.');
      // Carnet d'adresses : on retrouve la personne par son mail, sinon par son nom.
      var c = (d.contact_id && trouver(db.contacts, d.contact_id)) ||
        (mail && db.contacts.filter(function (x) { return email(x.email) === mail; })[0]) ||
        db.contacts.filter(function (x) { return x.nom.toLowerCase() === nom.toLowerCase(); })[0];
      if (!c) { c = { id: nouvelId('ct'), participant_id: '' }; db.contacts.push(c); }
      c.nom = nom; c.email = mail || c.email || ''; c.affiliation = texte(d.affiliation, 400) || c.affiliation || ''; c.maj = maintenant();
      var nouveau = !m;
      if (!m) {
        m = { id: nouvelId('au'), projet_id: p.id, ordre: String(membresDe(db, p.id).length + 1) };
        db.auteurs.push(m);
      }
      m.nom = nom; m.email = mail || c.email || ''; m.affiliation = texte(d.affiliation, 400) || c.affiliation || '';
      m.role = dans(LISTES.rolesProjet, d.role, 'Co-auteur');
      m.auteur = d.auteur === 'non' ? 'non' : 'oui';
      m.contact_id = c.id;
      // Déjà venu sur un autre projet avec un compte : il retrouve son accès (même code).
      if (!m.participant_id && c.participant_id && droitDuRole(m.role)) m.participant_id = c.participant_id;
      if (m.participant_id && !c.participant_id) c.participant_id = m.participant_id;
      toucher(db, p.id);
      verifierBenoit(db, p.id, me);
      if (nouveau) noter(db, p.id, me.nom, 'Modification', 'Équipe : ' + nom + ' ajouté(e) (' + m.role + ').');
      return { changes: ['auteurs', 'contacts', 'projets', 'journal'], id: m.id };
    },
    supprimerMembre: function (db, me, d) {
      exigerAdmin(me);
      var m = trouver(db.auteurs, d.id);
      db.auteurs = db.auteurs.filter(function (a) { return a.id !== d.id; });
      if (m) verifierBenoit(db, m.projet_id, me);
      return { changes: ['auteurs', 'projets', 'journal'] };
    },
    optionBenoit: function (db, me, d) {
      exigerAdmin(me);
      var p = projetOu(db, d.projet_id);
      if (oui(d.actif) && !thomasActif(db, p.id)) erreur('Ajoutez d’abord Thomas Lefevre à l’équipe comme collaborateur ou investigateur.');
      p.commun_thomas = oui(d.actif) ? 'oui' : 'non';
      noter(db, p.id, me.nom, 'Décision', 'Échanges avec Benoît ' + (oui(d.actif) ? 'activés.' : 'désactivés.'));
      return { changes: ['projets', 'journal'] };
    },
    ordonnerAuteurs: function (db, me, d) {
      exigerAdmin(me);
      (d.ids || []).forEach(function (id, i) {
        var a = trouver(db.auteurs, id);
        if (a && a.projet_id === d.projet_id) a.ordre = String(i + 1);
      });
      toucher(db, d.projet_id);
      return { changes: ['auteurs', 'projets'] };
    },
    donnerAcces: function (db, me, d) {
      exigerAdmin(me);
      var m = trouver(db.auteurs, d.id); if (!m) erreur('Membre introuvable.');
      if (!droitDuRole(m.role)) erreur('Un co-auteur n’a pas accès à la plateforme : il reçoit les relectures par mail.');
      var code = null, u = m.participant_id ? trouver(db.participants, m.participant_id) : null;
      if (!u) {
        u = { id: nouvelId('u'), nom: m.nom, email: m.email, role: 'participant', actif: 'oui' };
        db.participants.push(u);
        code = genererCode(); u.code_hash = this._hash(code);
      } else if (oui(d.nouveauCode)) {
        code = genererCode(); u.code_hash = this._hash(code); u.actif = 'oui';
      }
      m.participant_id = u.id;
      var c = m.contact_id && trouver(db.contacts, m.contact_id);
      if (c) c.participant_id = u.id;
      return { changes: ['participants', 'auteurs', 'contacts'], code: code, id: u.id };
    },
    enregistrerParticipant: function (db, me, d) {
      exigerAdmin(me);
      var u = trouver(db.participants, d.id); if (!u) erreur('Compte introuvable.');
      var code = null;
      u.nom = texte(d.nom, 120) || u.nom;
      u.email = email(d.email) || '';
      if (u.id !== me.id) u.actif = oui(d.actif) ? 'oui' : 'non';
      if (oui(d.nouveauCode) && u.id !== me.id) { code = genererCode(); u.code_hash = this._hash(code); }
      return { changes: ['participants'], code: code };
    },
    enregistrerContact: function (db, me, d) {
      exigerAdmin(me);
      var c = trouver(db.contacts, d.id); if (!c) erreur('Contact introuvable.');
      c.nom = texte(d.nom, 160) || c.nom; c.email = email(d.email); c.affiliation = texte(d.affiliation, 400); c.maj = maintenant();
      return { changes: ['contacts'] };
    },

    // ---------- Tables génériques ----------
    enregistrer: function (db, me, d) {
      var table = d.table, cfg = SOUS_TABLES[table];
      if (!cfg) erreur('Table inconnue.');
      var l = d.ligne || {};
      var r = l.id ? trouver(db[table], l.id) : null;
      if (l.id && !r) erreur('Ligne introuvable.');
      var pid = cfg.sansProjet ? '' : texte(r ? r.projet_id : l.projet_id, 60);
      if (pid) projetOu(db, pid);
      if (!pid && !cfg.global) erreur('Projet manquant.');
      verifierEcriture(db, me, table, pid, r);
      var p = pid ? trouver(db.projets, pid) : null;
      var propre = nettoyer(table, l);
      if (!propre[cfg.requis]) erreur('Champ obligatoire manquant.');
      if (table === 'documents' && !propre.lien && !propre.fichier_id) erreur('Il faut un lien ou un fichier.');
      if (propre.fichier_id) {
        var f = trouver(db.fichiers, propre.fichier_id);
        if (!f || f.projet_id !== pid) erreur('Fichier introuvable pour ce projet.');
      }
      if (table === 'taches') {
        if (!propre.participant_id) erreur('Choisissez la personne qui fera la tâche.');
        var membre = propre.participant_id === me.id || db.auteurs.some(function (a) {
          return a.projet_id === pid && ((a.participant_id === propre.participant_id && droitDuRole(a.role)) || (a.id === propre.participant_id && email(a.email)));
        }) ||
          (trouver(db.participants, propre.participant_id) || {}).role === 'admin';
        if (!membre) erreur('Cette personne n’a pas accès au projet.');
      }
      if (table === 'amendements' && (!p || p.protocole_statut !== 'Validé')) erreur('Un amendement ne se fait qu’après la validation du protocole.');
      if (table === 'amendements' && r && r.statut === 'Validé') erreur('Cet amendement est validé : il ne peut plus être modifié.');
      var nouveau = !r, ancien = r ? { decision: r.decision, participant_id: r.participant_id, titre: r.titre, echeance: r.echeance, details: r.details, lien: r.lien } : {};
      if (!r) {
        r = { id: nouvelId(cfg.prefixe) };
        if (!cfg.sansProjet) r.projet_id = pid;
        if (table === 'documents' || table === 'biblio') r.ajoute_par = me.id;
        if (table === 'biblio') r.date = maintenant();
        if (table === 'taches') { r.statut = 'À faire'; r.attribuee_par = me.id; r.resultat = ''; r.fichier_id = ''; r.aide = ''; r.dernier_rappel = ''; r.notifie = ''; }
        if (table === 'amendements') {
          r.numero = String(db.amendements.filter(function (x) { return x.projet_id === pid; }).length + 1);
          r.date = aujourdhui(); r.statut = 'Brouillon';
        }
        db[table].push(r);
      }
      if (table === 'biblio' && !estAdmin(me) && droitSur(db, me, pid) !== 'investigateur') propre.inclus = r.inclus || 'oui';
      for (var k in propre) r[k] = propre[k];
      if (table === 'echeances') r.projet_id = pid;
      if (table === 'taches' || table === 'resultats') r.maj = maintenant();
      var changes = [table];
      if (pid) { toucher(db, pid); changes.push('projets'); }

      if (table === 'taches') {
        var reattribuee = !nouveau && ancien.participant_id !== r.participant_id;
        var modifiee = !nouveau && (ancien.titre !== r.titre || ancien.echeance !== r.echeance || ancien.details !== r.details || ancien.lien !== r.lien);
        if (nouveau || reattribuee || modifiee) mailTache(this, db, r, p, nouveau || reattribuee);
        if (nouveau) { noter(db, pid, me.nom, 'Modification', 'Tâche attribuée à ' + nomParticipant(db, r.participant_id) + ' : ' + r.titre + '.'); changes.push('journal'); }
      }
      if (table === 'soumissions') {
        if (nouveau || ancien.decision !== r.decision) {
          noter(db, pid, me.nom, 'Étape terminée', (nouveau ? 'Soumission : ' : 'Décision : ') + r.revue + ' — ' + r.decision + '.');
          changes.push('journal');
          if (nouveau && r.decision === 'En évaluation') p.statut = 'Soumis';
          if (/^Révision (mineure|majeure)$/.test(r.decision)) p.statut = 'En révision';
          if (r.decision === 'Accepté') p.statut = 'Accepté';
          if (r.decision === 'Publié') p.statut = 'Publié';
          if (/^Refus/.test(r.decision)) p.statut = 'Refusé — à resoumettre';
        }
        // Révision : Zita ajoute l'échéance (date donnée, sinon 30 j pour une mineure, 60 j pour une majeure).
        if (/^Révision (mineure|majeure)$/.test(r.decision)) {
          if (!r.date_limite) r.date_limite = plusJours(r.decision === 'Révision mineure' ? 30 : 60);
          var nomEch = 'Rendre la révision : ' + r.revue;
          var ech = db.echeances.filter(function (e) { return e.projet_id === pid && e.evenement === nomEch && e.statut === 'À faire'; })[0];
          if (!ech) {
            ech = { id: nouvelId('e'), projet_id: pid, evenement: nomEch, nature: 'Révision', statut: 'À faire', source: 'Zita', lien: '', dernier_rappel: '',
              notes: 'Ajoutée automatiquement à la décision ' + r.decision.toLowerCase() + '.' };
            db.echeances.push(ech);
          }
          ech.date = r.date_limite;
          changes.push('echeances');
        }
        if (r.decision === 'Révision soumise') {
          db.echeances.forEach(function (e) { if (e.projet_id === pid && e.nature === 'Révision' && e.statut === 'À faire') e.statut = 'Fait'; });
          changes.push('echeances');
        }
      }
      if (table === 'documents' && nouveau && !estAdmin(me)) { noter(db, pid, me.nom, 'Remarque', 'Document ajouté : ' + r.titre + '.'); changes.push('journal'); }
      return { changes: changes, id: r.id };
    },

    supprimer: function (db, me, d) {
      var table = d.table, cfg = SOUS_TABLES[table];
      if (!cfg && ['journal', 'demandes'].indexOf(table) < 0) erreur('Table inconnue.');
      var r = trouver(db[table], d.id);
      if (!r) return { changes: [] };
      if (cfg) verifierEcriture(db, me, table, r.projet_id || '', r);
      else exigerAdmin(me);
      if (table === 'amendements' && r.statut === 'Validé') erreur('Un amendement validé ne peut pas être supprimé.');
      db[table] = db[table].filter(function (x) { return x.id !== d.id; });
      return { changes: [table] };
    },

    // ---------- Tâches ----------
    tacheFaite: function (db, me, d) {
      var t = trouver(db.taches, d.id); if (!t) erreur('Tâche introuvable.');
      var droit = exiger(db, me, t.projet_id, 'collaborateur');
      var porteur = droit === 'admin' || droit === 'investigateur';
      if (!porteur && t.participant_id !== me.id) erreur("Cette tâche n'est pas la vôtre.");
      joindre(db, t, d.fichiers);
      if (texte(d.resultat)) t.resultat = texte(d.resultat, 3000);
      t.statut = 'Terminée'; t.date_fin = maintenant(); t.maj = t.date_fin;
      noter(db, t.projet_id, me.nom, 'Étape terminée', 'Tâche terminée : ' + t.titre + '.');
      toucher(db, t.projet_id);
      // Les investigateurs sont prévenus pour valider.
      var p = trouver(db.projets, t.projet_id), ctx = this;
      if (t.participant_id === me.id) {
        destinataires(db, t.projet_id, function (a) { return estInvestigateur(a.role) && a.participant_id !== me.id; }).forEach(function (x) {
          ctx.mails.push({ a: x.email, sujet: '[CAP] Tâche terminée : ' + t.titre,
            corps: 'Bonjour ' + x.nom + ',\n\n' + me.nom + ' a terminé la tâche « ' + t.titre + ' » du projet « ' + p.titre + ' ».' +
              (t.resultat ? '\n\nSon message : ' + t.resultat : '') + '\n\nVous pouvez la valider dans l’onglet Tâches : ' + ctx.url + SIGNATURE });
        });
      }
      return { changes: ['taches', 'journal', 'projets', 'fichiers'] };
    },
    tacheValider: function (db, me, d) {
      var t = trouver(db.taches, d.id); if (!t) erreur('Tâche introuvable.');
      exiger(db, me, t.projet_id, 'investigateur');
      t.statut = d.rouvrir ? 'À faire' : 'Validée'; t.maj = maintenant();
      noter(db, t.projet_id, me.nom, 'Étape terminée', 'Tâche ' + (d.rouvrir ? 'rouverte' : 'validée') + ' : ' + t.titre + '.');
      return { changes: ['taches', 'journal'] };
    },
    tacheAide: function (db, me, d) {
      var t = trouver(db.taches, d.id); if (!t) erreur('Tâche introuvable.');
      var droit = exiger(db, me, t.projet_id, 'collaborateur');
      if (droit === 'collaborateur' && t.participant_id !== me.id) erreur("Cette tâche n'est pas la vôtre.");
      var msg = texte(d.texte, 3000); if (!msg) erreur('Expliquez ce qui bloque.');
      var vers = d.vers === 'Zita' ? 'Zita' : 'Aide';
      t.statut = 'Aide demandée'; t.aide = msg; t.maj = maintenant();
      joindre(db, t, d.fichiers);
      ouvrir(db, t.projet_id, vers, me, 'Aide sur la tâche « ' + t.titre + ' » : ' + msg, { tache_id: t.id });
      var p = trouver(db.projets, t.projet_id), ctx = this;
      destinataires(db, t.projet_id, function (a) { return estInvestigateur(a.role) && a.participant_id !== me.id; }).forEach(function (x) {
        ctx.mails.push({ a: x.email, sujet: '[CAP] Demande d’aide : ' + t.titre,
          corps: 'Bonjour ' + x.nom + ',\n\n' + me.nom + ' demande de l’aide sur la tâche « ' + t.titre + ' » (projet « ' + p.titre + ' ») :\n\n' + msg +
            '\n\n' + (vers === 'Zita' ? 'La question m’est posée ; je réponds si je connais la réponse.' : 'Répondez dans l’onglet Échanges : ') + ' ' + ctx.url + SIGNATURE });
      });
      return { changes: ['taches', 'demandes', 'fichiers'] };
    },
    tacheJoindre: function (db, me, d) {
      var t = trouver(db.taches, d.id); if (!t) erreur('Tâche introuvable.');
      var droit = exiger(db, me, t.projet_id, 'collaborateur');
      if (droit === 'collaborateur' && t.participant_id !== me.id) erreur("Cette tâche n'est pas la vôtre.");
      joindre(db, t, d.fichiers); t.maj = maintenant();
      return { changes: ['taches', 'fichiers'] };
    },

    // ---------- Protocole ----------
    enregistrerProtocole: function (db, me, d) {
      exiger(db, me, d.projet_id, 'investigateur');
      var p = projetOu(db, d.projet_id);
      if (p.protocole_statut === 'Validé') erreur('Le protocole est validé : passez par un amendement.');
      p.protocole_resume = texte(d.resume, 30000);
      p.protocole_lien = texte(d.lien, 1000);
      p.maj = maintenant();
      return { changes: ['projets'] };
    },
    validerProtocole: function (db, me, d) {
      exiger(db, me, d.projet_id, 'investigateur');
      var p = projetOu(db, d.projet_id);
      if (p.protocole_statut === 'Validé') erreur('Déjà validé.');
      if (!p.protocole_resume && !p.protocole_lien) erreur('Ajoutez le lien du protocole sur le Drive ou son résumé avant de valider.');
      p.protocole_statut = 'Validé'; p.protocole_version = '1'; p.protocole_valide_le = aujourdhui(); p.protocole_valide_par = me.nom;
      noter(db, p.id, me.nom, 'Décision', 'Protocole validé.');
      var changes = ['projets', 'journal'];
      // Zita lance la revue de littérature dès la validation.
      if (!demandeOuverte(db, p.id, 'Revue de littérature')) {
        ouvrir(db, p.id, 'Revue de littérature', me, 'Revue de littérature à partir du protocole validé (lancée automatiquement à la validation).');
        changes.push('demandes');
      }
      return { changes: changes };
    },
    validerAmendement: function (db, me, d) {
      var am = trouver(db.amendements, d.id); if (!am) erreur('Amendement introuvable.');
      exiger(db, me, am.projet_id, 'investigateur');
      if (am.statut === 'Validé') erreur('Déjà validé.');
      var p = projetOu(db, am.projet_id);
      am.statut = 'Validé'; am.valide_le = aujourdhui(); am.valide_par = me.nom;
      p.protocole_version = String((parseInt(p.protocole_version, 10) || 1) + 1);
      noter(db, p.id, me.nom, 'Décision', 'Amendement n° ' + am.numero + ' validé : ' + am.motif + '.');
      return { changes: ['amendements', 'projets', 'journal'] };
    },

    // ---------- Travaux confiés à Zita ----------
    confierZita: function (db, me, d) {
      var p = projetOu(db, d.projet_id);
      exiger(db, me, p.id, 'investigateur');
      var type = dans(['Résumé protocole', 'Revue de littérature', 'Analyse', 'Poster', 'Choix des revues', 'Rédaction article'], d.type, '');
      if (!type) erreur('Demande inconnue.');
      var valide = p.protocole_statut === 'Validé';
      var resultats = db.resultats.some(function (r) { return r.projet_id === p.id; });
      if (type === 'Revue de littérature' && !valide) erreur('La revue de littérature se lance une fois le protocole validé.');
      if (type === 'Analyse') {
        if (!valide) erreur('L’analyse suit les méthodes du protocole : validez-le d’abord.');
        if (oui(p.aveugle)) erreur('Lecture en aveugle en cours : pas d’analyse avant la levée de l’aveugle.');
        var restantes = db.taches.filter(function (t) { return t.projet_id === p.id && t.categorie === 'Recueil / traitement des données' && t.statut !== 'Terminée' && t.statut !== 'Validée'; });
        if (restantes.length) erreur('Il reste ' + restantes.length + ' tâche(s) de recueil ou de traitement des données à terminer.');
      }
      if ((type === 'Poster' || type === 'Choix des revues') && !resultats) erreur('Attendez que les résultats soient sortis.');
      if (type === 'Rédaction article' && !texte(d.revue) && !p.revue_choisie) erreur('Choisissez la revue.');
      if (demandeOuverte(db, p.id, type) && type !== 'Poster') erreur('Une demande de ce type est déjà en cours.');
      var t = texte(d.texte, 6000);
      var reviews = texte(d.reviews_texte, 30000);
      var changes = ['demandes'];
      if (type === 'Poster') {
        if (d.choix === 'non') { p.poster_choix = 'non'; noter(db, p.id, me.nom, 'Décision', 'Pas de poster.'); return { changes: ['projets', 'journal'] }; }
        if (d.choix === 'oui') {
          p.poster_choix = 'oui';
          p.poster_format_type = d.format_type === 'Congrès' ? 'Congrès' : 'Libre';
          p.poster_congres = texte(d.congres, 200);
          p.poster_format = texte(d.format, 2000);
          if (!p.poster_format && p.poster_format_type === 'Libre') erreur('Décrivez le format attendu.');
          changes.push('projets');
          noter(db, p.id, me.nom, 'Décision', 'Poster : ' + (p.poster_format_type === 'Congrès' ? p.poster_congres : 'format libre') + '.'); changes.push('journal');
        }
        if (p.poster_choix !== 'oui') erreur('Choisissez d’abord de faire un poster.');
        var n = db.documents.filter(function (x) { return x.projet_id === p.id && x.categorie === 'Poster'; }).length + 1;
        t = 'Poster version ' + n + ' — format : ' + (p.poster_format_type === 'Congrès' ? 'imposé par ' + p.poster_congres : 'libre') +
          (p.poster_format ? ' (' + p.poster_format + ')' : '') + (t ? '\nRemarques à intégrer : ' + t : '');
      }
      if (type === 'Rédaction article') {
        var c = trouver(db.cibles, texte(d.revue) || p.revue_choisie);
        if (!c || c.projet_id !== p.id) erreur('Revue introuvable.');
        db.cibles.forEach(function (x) { if (x.projet_id === p.id && x.statut === 'Choisie') x.statut = 'Proposée'; });
        c.statut = 'Choisie'; p.revue_choisie = c.id;
        if (d.mode === 'version') {
          // Nouvelle version : Zita intègre les reviews des reviewers et les commentaires, et rédige la réponse point par point.
          var docs = (d.reviews || []).map(function (id) { return trouver(db.documents, id); })
            .filter(function (x) { return x && x.projet_id === p.id; });
          t = 'Nouvelle version de l’article pour ' + c.revue + ', selon les consignes aux auteurs de la revue.\n' +
            'Intégrer directement chaque remarque des reviewers et rédiger la réponse aux reviewers point par point.' +
            (docs.length ? '\nReviews : ' + docs.map(function (x) { return x.titre + (x.lien ? ' (' + x.lien + ')' : x.fichier_id ? ' (fichier ' + x.fichier_id + ')' : ''); }).join(' ; ') : '') +
            (reviews ? '\nReviews collées :\n' + reviews : '') +
            (t ? '\nCommentaires des investigateurs : ' + t : '');
          if (!docs.length && !reviews && !texte(d.texte)) erreur('Ajoutez les reviews ou des commentaires.');
        } else {
          t = (d.mode === 'forme' ? 'Ajuster la forme de l’article existant' : 'Rédiger l’article') + ' pour ' + c.revue +
            ', selon les consignes aux auteurs de la revue.' + (t ? '\nConsignes : ' + t : '');
        }
        changes.push('cibles', 'projets');
      }
      ouvrir(db, p.id, type, me, t || type + ' demandé(e).');
      noter(db, p.id, me.nom, 'Proposition', type + ' confié(e) à Zita.'); changes.push('journal');
      toucher(db, p.id);
      return { changes: changes };
    },
    ordonnerCibles: function (db, me, d) {
      exiger(db, me, d.projet_id, 'investigateur');
      (d.ids || []).forEach(function (id, i) { var c = trouver(db.cibles, id); if (c && c.projet_id === d.projet_id) c.rang = String(i + 1); });
      return { changes: ['cibles'] };
    },
    choisirRevue: function (db, me, d) {
      var c = trouver(db.cibles, d.id); if (!c) erreur('Revue introuvable.');
      exiger(db, me, c.projet_id, 'investigateur');
      var p = projetOu(db, c.projet_id);
      db.cibles.forEach(function (x) { if (x.projet_id === p.id && x.statut === 'Choisie') x.statut = 'Proposée'; });
      c.statut = 'Choisie'; p.revue_choisie = c.id;
      noter(db, p.id, me.nom, 'Décision', 'Revue choisie : ' + c.revue + '.');
      return { changes: ['cibles', 'projets', 'journal'] };
    },
    dossierArticle: function (db, me, d) {
      exiger(db, me, d.projet_id, 'investigateur');
      var p = projetOu(db, d.projet_id);
      p.article_dossier = texte(d.lien, 1000);
      return { changes: ['projets'] };
    },

    // ---------- Relecture par les auteurs : un mail avec le lien Drive, sans accès à la plateforme ----------
    envoyerRelecture: function (db, me, d) {
      exiger(db, me, d.projet_id, 'investigateur');
      var p = projetOu(db, d.projet_id);
      var lien = texte(d.lien, 1000);
      if (!/^https?:\/\//.test(lien)) erreur('Il faut le lien du dossier Drive de soumission.');
      var limite = texte(d.date_limite, 10);
      var revision = /^En révision/.test(p.statut) || oui(d.revision);
      if (revision && !limite) erreur('C’est une révision : indiquez la date limite de retour.');
      var ids = d.ids || [];
      var dest = destinataires(db, p.id, function (a) { return a.auteur === 'oui' && (!ids.length || ids.indexOf(a.id) >= 0); });
      if (!dest.length) erreur('Aucun auteur sélectionné n’a d’adresse mail.');
      var c = p.revue_choisie && trouver(db.cibles, p.revue_choisie);
      var ctx = this, msg = texte(d.message, 4000);
      dest.forEach(function (x) {
        ctx.mails.push({ a: x.email, sujet: '[Relecture] ' + (p.titre_long || p.titre) + (revision ? ' — révision' : ''),
          corps: 'Bonjour ' + x.nom + ',\n\n' +
            (revision ? 'La révision de l’article' : 'L’article') + ' « ' + (p.titre_long || p.titre) + ' »' + (c ? ' (pour ' + c.revue + ')' : '') +
            ' est prêt pour votre relecture.\n\nTous les fichiers de la soumission sont dans ce dossier :\n' + lien + '\n\n' +
            (limite ? 'Merci de nous faire part de vos commentaires avant le ' + dateFr(limite) + (revision ? ', date limite de la révision' : '') + '.\n\n' : '') +
            (msg ? msg + '\n\n' : '') + 'Vous pouvez répondre directement à ce mail.' + SIGNATURE });
      });
      db.envois.push({ id: nouvelId('en'), projet_id: p.id, type: revision ? 'Relecture de la révision' : 'Relecture', date: maintenant(), auteur: me.nom,
        destinataires: dest.map(function (x) { return x.nom; }).join(', '), lien: lien, date_limite: limite, message: msg });
      var changes = ['envois', 'journal', 'projets'];
      if (limite) {
        db.echeances.push({ id: nouvelId('e'), projet_id: p.id, evenement: 'Retour des relectures', nature: 'Relecture', date: limite, statut: 'À faire',
          notes: 'Envoyé à ' + dest.length + ' auteur(s).', source: 'Zita', lien: lien, dernier_rappel: '' });
        changes.push('echeances');
      }
      if (!revision) p.statut = 'Relecture co-auteurs';
      noter(db, p.id, me.nom, 'Étape terminée', 'Envoyé en relecture à ' + dest.length + ' auteur(s).');
      toucher(db, p.id);
      return { changes: changes };
    },

    // ---------- Échanges ----------
    demander: function (db, me, d) {
      var admin = estAdmin(me);
      if (!d.projet_id) { exigerAdmin(me); }
      else exiger(db, me, d.projet_id, 'collaborateur');
      var type = dans(['Question', 'Zita', 'Benoît', 'Relecture de thèse', 'Analyse'], d.type, 'Question');
      if (type === 'Analyse' && !admin) erreur('Passez par l’onglet Résultats.');
      if (type === 'Benoît') {
        var pb = projetOu(db, d.projet_id);
        exiger(db, me, pb.id, 'investigateur');
        if (pb.commun_thomas !== 'oui' || !thomasActif(db, pb.id)) erreur('Les échanges avec Benoît ne sont pas activés sur ce projet.');
      }
      var t = texte(d.texte, 4000), lien = texte(d.lien, 1000);
      if (!t && !lien) erreur('Le message est vide.');
      ouvrir(db, d.projet_id || '', type, me, t, { lien: lien });
      return { changes: ['demandes'] };
    },
    repondreDemande: function (db, me, d) {
      exigerAdmin(me);
      var q = trouver(db.demandes, d.id); if (!q) erreur('Demande introuvable.');
      q.statut = dans(LISTES.statutsDemande, d.statut, q.statut);
      var changes = ['demandes'];
      if (d.reponse !== undefined && d.reponse !== null && texte(d.reponse)) {
        q.reponse = texte(d.reponse, 8000); q.date_reponse = maintenant();
        var a = q.auteur_id && q.auteur_id !== me.id ? emailParticipant(db, q.projet_id, q.auteur_id) : '';
        if (a) {
          var p = trouver(db.projets, q.projet_id);
          this.mails.push({ a: a, sujet: '[CAP] Réponse : ' + (p ? p.titre : q.type),
            corps: 'Bonjour ' + q.auteur + ',\n\nMarie-Pauline Talabard a répondu à votre message' + (p ? ' sur le projet « ' + p.titre + ' »' : '') + ' :\n\n' +
              q.reponse + '\n\nVotre message : ' + q.texte + '\n\n' + this.url + SIGNATURE });
        }
        q.notifie = 'oui';
        if (q.tache_id) { var t = trouver(db.taches, q.tache_id); if (t && t.statut === 'Aide demandée') { t.statut = 'À faire'; changes.push('taches'); } }
      }
      return { changes: changes };
    },

    // ---------- Fichiers ----------
    deposer: function (db, me, d) {
      exiger(db, me, d.projet_id, 'collaborateur');
      if (!this._stockage) erreur('Dépôt de fichiers indisponible.');
      var nom = texte(d.nom, 200) || 'fichier', mime = texte(d.mime, 100) || 'application/octet-stream';
      var b64 = String(d.base64 || '');
      if (!b64) erreur('Fichier vide.');
      if (b64.length > 14000000) erreur('Fichier trop lourd (10 Mo au maximum).');
      var p = projetOu(db, d.projet_id), dossierAvant = p.dossier_drive;
      var driveId = this._stockage.enregistrer(nom, mime, b64, p);
      var f = { id: nouvelId('f'), projet_id: d.projet_id, nom: nom, mime: mime, drive_id: driveId,
        taille: String(Math.round(b64.length * 0.75)), auteur: me.nom, date: maintenant(), objet_id: texte(d.objet_id, 60) };
      db.fichiers.push(f);
      return { changes: p.dossier_drive !== dossierAvant ? ['fichiers', 'projets'] : ['fichiers'], id: f.id };
    },
    lireFichier: function (db, me, d) {
      var f = trouver(db.fichiers, d.id); if (!f) erreur('Fichier introuvable.');
      exiger(db, me, f.projet_id, 'collaborateur');
      if (!this._stockage) erreur('Lecture de fichiers indisponible.');
      return { changes: [], brut: { nom: f.nom, mime: f.mime, base64: this._stockage.lire(f.drive_id) } };
    }
  };

  // Rattache des fichiers déjà déposés à une tâche.
  function joindre(db, t, ids) {
    (ids || []).forEach(function (fid) {
      var f = trouver(db.fichiers, fid);
      if (!f || f.projet_id !== t.projet_id) erreur('Fichier introuvable.');
      f.objet_id = t.id;
    });
  }

  // ---------- Rappels quotidiens de Zita (déclencheur Apps Script) ----------
  function rappels(db, url, ref, notificationsSeules) {
    Object.keys(TABLES).forEach(function (t) { if (!db[t]) db[t] = []; });
    migrer(db);
    ref = ref || aujourdhui();
    var mails = [], ch = {};
    // Tâches entrées par Zita (ou dans le Sheet) : prévenir la personne, avec le contexte.
    db.taches.forEach(function (t) {
      if (t.notifie === 'oui' || t.statut !== 'À faire') return;
      var p = trouver(db.projets, t.projet_id); if (!p) return;
      t.notifie = 'oui'; ch.taches = 1;
      var m = mailDeTache(db, t, p, url, true);
      if (m) mails.push(m);
    });
    if (notificationsSeules) return notifierReponses(db, url, mails, ch);
    var depuis = function (iso) { return iso ? -jours(String(iso).slice(0, 10), ref) : 9999; };
    db.taches.forEach(function (t) {
      if (t.statut !== 'À faire') return;
      var p = trouver(db.projets, t.projet_id); if (!p || p.statut === 'En pause') return;
      var a = emailParticipant(db, t.projet_id, t.participant_id); if (!a) return;
      var j = jours(t.echeance, ref), motif = '';
      if (j !== null && j <= 2 && depuis(t.dernier_rappel) >= 3) motif = j < 0 ? 'est en retard de ' + (-j) + ' jour(s)' : j === 0 ? 'est à rendre aujourd’hui' : 'est à rendre le ' + dateFr(t.echeance);
      else if (j === null && depuis(t.maj) >= 14 && depuis(t.dernier_rappel) >= 14) motif = 'n’a pas avancé depuis deux semaines';
      if (!motif) return;
      t.dernier_rappel = ref; ch.taches = 1;
      mails.push({ a: a, sujet: '[CAP] Rappel : ' + t.titre,
        corps: 'Bonjour ' + nomParticipant(db, t.participant_id) + ',\n\nLa tâche « ' + t.titre + ' » (projet « ' + p.titre + ' ») ' + motif + '.\n\n' +
          'Si elle est faite, marquez-la comme terminée dans l’onglet Tâches. Si vous bloquez, utilisez « Demander de l’aide » ou répondez à ce mail.\n' + url + SIGNATURE });
    });
    db.echeances.forEach(function (e) {
      if (e.statut !== 'À faire' || ['Révision', 'Relecture'].indexOf(e.nature) < 0 || !e.projet_id) return;
      var j = jours(e.date, ref);
      if (j === null || j > 7 || j < -3 || depuis(e.dernier_rappel) < 3) return;
      var p = trouver(db.projets, e.projet_id); if (!p) return;
      var dest = destinataires(db, p.id, function (a) { return estInvestigateur(a.role) || a.role === 'Collaborateur'; });
      if (!dest.length) return;
      e.dernier_rappel = ref; ch.echeances = 1;
      dest.forEach(function (x) {
        mails.push({ a: x.email, sujet: '[CAP] Échéance proche : ' + e.evenement,
          corps: 'Bonjour ' + x.nom + ',\n\n« ' + e.evenement + ' » (projet « ' + p.titre + ' ») ' +
            (j < 0 ? 'est dépassée depuis ' + (-j) + ' jour(s)' : j === 0 ? 'tombe aujourd’hui' : 'tombe le ' + dateFr(e.date) + ', dans ' + j + ' jour(s)') +
            ', et ce n’est pas encore marqué comme fait.\n\n' + url + SIGNATURE });
      });
    });
    return notifierReponses(db, url, mails, ch);
  }
  // Réponses de Zita (écrites dans le Sheet) : prévenir la personne qui a posé la question.
  function notifierReponses(db, url, mails, ch) {
    db.demandes.forEach(function (q) {
      if (!q.reponse || q.notifie === 'oui') return;
      q.notifie = 'oui'; ch.demandes = 1;
      var u = trouver(db.participants, q.auteur_id);
      if (!u || u.role === 'admin') return;
      var a = emailParticipant(db, q.projet_id, q.auteur_id); if (!a) return;
      var p = trouver(db.projets, q.projet_id);
      mails.push({ a: a, sujet: '[CAP] Réponse de Zita' + (p ? ' : ' + p.titre : ''),
        corps: 'Bonjour ' + q.auteur + ',\n\nVotre message : ' + q.texte + '\n\nMa réponse :\n' + q.reponse + '\n\n' + url + SIGNATURE });
    });
    return { mails: mails, changes: Object.keys(ch) };
  }

  function traiter(db, req, hash, stockage, url) {
    try {
      Object.keys(TABLES).forEach(function (t) { if (!db[t]) db[t] = []; });
      var migres = migrer(db);
      var me = identifier(db, req.code, hash);
      var fn = ACTIONS[req.action];
      if (!fn) erreur('Action inconnue.');
      var ctx = { _hash: hash, _stockage: stockage, mails: [], url: url || 'https://mariepop.github.io/cap-recherche/' };
      var debut = maintenant();
      var r = fn.call(ctx, db, me, req.donnees || {});
      if (req.action !== 'etat' && req.action !== 'vu' && r.changes && r.changes.length) {
        var vus = false;
        db.projets.forEach(function (p) { if (activite(db, p.id).date >= debut) { marquerVu(db, me.id, p.id); vus = true; } });
        if (vus) r.changes = r.changes.concat(['vus']);
      }
      if (r.brut) return { reponse: { ok: true, fichier: r.brut }, changes: [], mails: [] };
      var rep = { ok: true, etat: etat(db, me) };
      if (r.code) rep.code = r.code;
      if (r.id) rep.id = r.id;
      if (ctx.mails.length) rep.mails = ctx.mails.map(function (m) { return m.a; });
      var changes = (r.changes || []).concat(r.changes && r.changes.length ? migres : []);
      return { reponse: rep, changes: changes, mails: ctx.mails };
    } catch (e) {
      return { reponse: { ok: false, erreur: e.utilisateur ? e.message : 'Erreur interne : ' + e.message }, changes: [], mails: [] };
    }
  }
  function identifier(db, code, hash) {
    code = texte(code, 200);
    if (!code) erreur('Code manquant.');
    var h = hash(code);
    for (var i = 0; i < db.participants.length; i++) {
      var p = db.participants[i];
      if (p.code_hash === h && oui(p.actif)) return p;
    }
    erreur('Code inconnu ou désactivé.');
  }

  return { TABLES: TABLES, LISTES: LISTES, traiter: traiter, rappels: rappels, migrer: migrer, genererCode: genererCode, pointsSigaps: pointsSigaps };
})();

if (typeof module !== 'undefined') module.exports = ProActifCore;

/*
 * CAP-Recherche — serveur Google Apps Script.
 * À coller dans Extensions > Apps Script du Google Sheet « PRO-actif — données »,
 * avec le fichier core.gs (copie de core.js).
 *
 * Première fois : exécuter initialiser() une fois ; le code MPT s'affiche
 * dans le journal d'exécution. Puis Déployer > Nouveau déploiement > Application Web,
 * « Exécuter en tant que : moi », « Accès : tout le monde ».
 */

function feuille_(nom) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(nom);
  if (!sh) sh = ss.insertSheet(nom);
  return sh;
}

function sel_() {
  var props = PropertiesService.getScriptProperties();
  var s = props.getProperty('SEL');
  if (!s) { s = Utilities.getUuid(); props.setProperty('SEL', s); }
  return s;
}

function hash_(code) {
  var octets = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, sel_() + '|' + String(code).toUpperCase().replace(/\s/g, ''));
  return octets.map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}

function lire_() {
  var db = {};
  Object.keys(ProActifCore.TABLES).forEach(function (t) {
    var cols = ProActifCore.TABLES[t];
    var sh = feuille_(t);
    var n = sh.getLastRow();
    db[t] = [];
    if (n < 2) return;
    var entetes = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
    var valeurs = sh.getRange(2, 1, n - 1, entetes.length).getDisplayValues();
    valeurs.forEach(function (ligne) {
      if (ligne.join('') === '') return;
      var o = {};
      cols.forEach(function (c) {
        var i = entetes.indexOf(c);
        o[c] = i >= 0 ? ligne[i] : '';
      });
      db[t].push(o);
    });
  });
  return db;
}

function ecrire_(db, tables) {
  tables.filter(function (v, i, a) { return a.indexOf(v) === i; }).forEach(function (t) {
    var cols = ProActifCore.TABLES[t];
    var sh = feuille_(t);
    sh.clearContents();
    var lignes = [cols].concat(db[t].map(function (o) {
      return cols.map(function (c) { return o[c] === undefined ? '' : o[c]; });
    }));
    var rng = sh.getRange(1, 1, lignes.length, cols.length);
    rng.setNumberFormat('@');
    rng.setValues(lignes);
    sh.setFrozenRows(1);
  });
}

// Fichiers déposés : un dossier par projet dans « Médecine > Etudes en cours » du Drive de MPT.
// (Propriété DOSSIER_ETUDES pour changer de dossier racine.)
var ETUDES_EN_COURS_ = '1w-dhUSiTldJ-_JY7qAZ0s46kYFOPc7Gc';
function racine_() {
  var id = PropertiesService.getScriptProperties().getProperty('DOSSIER_ETUDES') || ETUDES_EN_COURS_;
  return DriveApp.getFolderById(id);
}
function dossierProjet_(p) {
  if (p.dossier_drive) { try { return DriveApp.getFolderById(p.dossier_drive); } catch (e) {} }
  var racine = racine_(), nom = String(p.titre || p.id).replace(/[\/:*?"<>|]/g, '-').slice(0, 120);
  var it = racine.getFoldersByName(nom);
  var d = it.hasNext() ? it.next() : racine.createFolder(nom);
  p.dossier_drive = d.getId();
  return d;
}
var STOCKAGE_ = {
  enregistrer: function (nom, mime, base64, projet) {
    var blob = Utilities.newBlob(Utilities.base64Decode(base64), mime, nom);
    var f = dossierProjet_(projet).createFile(blob);
    f.setDescription('CAP-Recherche · ' + projet.titre);
    return f.getId();
  },
  lire: function (driveId) {
    return Utilities.base64Encode(DriveApp.getFileById(driveId).getBlob().getBytes());
  }
};

function repondre_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return repondre_({ ok: false, erreur: 'Requête illisible.' }); }
  var verrou = LockService.getScriptLock();
  verrou.waitLock(20000);
  try {
    var db = lire_();
    var r = ProActifCore.traiter(db, req, hash_, STOCKAGE_, url_());
    if (r.changes.length) ecrire_(db, r.changes);
    envoyer_(r.mails);
    return repondre_(r.reponse);
  } finally {
    verrou.releaseLock();
  }
}

// Adresse de la plateforme, citée dans les mails de Zita.
function url_() {
  return PropertiesService.getScriptProperties().getProperty('URL_PLATEFORME') || 'https://mariepop.github.io/cap-recherche/';
}

// Mails de Zita : envoyés depuis le compte Google de MPT, au nom de « Zita · CAP-Recherche ».
function envoyer_(mails) {
  (mails || []).forEach(function (m) {
    try {
      MailApp.sendEmail({ to: m.a, subject: m.sujet, body: m.corps, name: 'Zita · CAP-Recherche' });
    } catch (e) {
      Logger.log('Mail non envoyé à ' + m.a + ' : ' + e.message);
    }
  });
}

/** Lancé chaque jour par le déclencheur : rappels des tâches, des révisions, réponses de Zita. */
function rappelsQuotidiens() {
  var verrou = LockService.getScriptLock();
  verrou.waitLock(30000);
  try {
    var db = lire_();
    var r = ProActifCore.rappels(db, url_());
    if (r.changes.length) ecrire_(db, r.changes);
    envoyer_(r.mails);
    Logger.log(r.mails.length + ' mail(s) envoyé(s).');
  } finally {
    verrou.releaseLock();
  }
}

/** Lancé toutes les heures : tâches entrées par Zita dans le Sheet et réponses de Zita (mail avec le contexte). */
function notificationsZita() {
  var verrou = LockService.getScriptLock();
  verrou.waitLock(30000);
  try {
    var db = lire_();
    var r = ProActifCore.rappels(db, url_(), null, true);
    if (r.changes.length) ecrire_(db, r.changes);
    envoyer_(r.mails);
  } finally {
    verrou.releaseLock();
  }
}

/** Installe les déclencheurs : rappels chaque jour à 8 h, notifications toutes les heures. */
function installerRappels_() {
  var noms = ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); });
  if (noms.indexOf('rappelsQuotidiens') < 0) ScriptApp.newTrigger('rappelsQuotidiens').timeBased().everyDays(1).atHour(8).create();
  if (noms.indexOf('notificationsZita') < 0) ScriptApp.newTrigger('notificationsZita').timeBased().everyHours(1).create();
}

function doGet() {
  return repondre_({ ok: true, service: 'CAP-Recherche' });
}

/** À exécuter une fois après une mise à jour : crée les onglets manquants et autorise le Drive (sans changer de code). */
function mettreAJour() {
  var db = lire_();
  ProActifCore.migrer(db);
  ecrire_(db, Object.keys(ProActifCore.TABLES));
  racine_();
  installerRappels_();
  Logger.log('Onglets à jour, Drive « Etudes en cours » accessible, rappels (8 h) et notifications (toutes les heures) installés.');
}

/** À exécuter une seule fois : crée les onglets et le compte MPT. */
function initialiser() {
  var db = lire_();
  var tables = Object.keys(ProActifCore.TABLES);
  var admin = db.participants.filter(function (p) { return p.role === 'admin'; })[0];
  var code = ProActifCore.genererCode();
  if (!admin) {
    admin = { id: 'u-mp', nom: 'MPT', email: '', role: 'admin', actif: 'oui' };
    db.participants.push(admin);
  }
  admin.code_hash = hash_(code);
  ecrire_(db, tables);
  racine_();
  installerRappels_();
  Logger.log('Code MPT (à garder, il ne sera plus affiché) : ' + code);
}
