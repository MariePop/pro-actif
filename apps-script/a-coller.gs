// PRO-actif v3 — fichier unique à coller dans Code.gs (généré : core.js + apps-script/Code.gs)
/*
 * PRO-actif — moteur commun (v3).
 * Tourne dans le navigateur (mode démo) et dans Google Apps Script (collé dans Code.gs).
 * Il reçoit les tables, les modifie et dit lesquelles ont changé. Les fichiers
 * (figures, documents déposés) passent par un « stockage » fourni par l'hôte.
 */
var ProActifCore = (function () {
  var TABLES = {
    projets: ['id', 'titre', 'titre_long', 'type', 'statut', 'etape', 'description', 'porteur',
      'commun_thomas', 'aveugle', 'liens', 'synthese', 'epingle', 'ordre', 'maj'],
    participants: ['id', 'nom', 'email', 'role', 'code_hash', 'actif'],
    acces: ['participant_id', 'projet_id', 'droit'],
    auteurs: ['id', 'projet_id', 'ordre', 'nom', 'affiliation', 'role', 'participant_id', 'email'],
    documents: ['id', 'projet_id', 'categorie', 'titre', 'lien', 'version', 'date', 'fichier_id', 'ajoute_par'],
    soumissions: ['id', 'projet_id', 'revue', 'impact', 'reference', 'date_soumission', 'decision', 'date_decision', 'notes'],
    cibles: ['id', 'projet_id', 'rang', 'revue', 'impact', 'scope', 'notes', 'statut'],
    echeances: ['id', 'projet_id', 'evenement', 'nature', 'date', 'statut', 'notes', 'source', 'lien'],
    journal: ['id', 'projet_id', 'date', 'auteur', 'type', 'texte'],
    idees: ['id', 'projet_id', 'date', 'auteur', 'texte', 'statut', 'partagee_le'],
    taches: ['id', 'projet_id', 'participant_id', 'titre', 'details', 'echeance', 'statut', 'resultat', 'fichier_id', 'date_fin', 'maj'],
    biblio: ['id', 'projet_id', 'pmid', 'doi', 'titre', 'auteurs', 'revue', 'annee', 'note', 'inclus', 'mien', 'ajoute_par', 'date'],
    resultats: ['id', 'projet_id', 'type', 'titre', 'legende', 'contenu', 'format', 'fichier_id', 'ordre', 'maj'],
    article: ['id', 'projet_id', 'version', 'ordre', 'section', 'texte', 'date', 'auteur', 'note'],
    commentaires: ['id', 'projet_id', 'version', 'article_id', 'extrait', 'texte', 'auteur', 'auteur_id', 'date', 'statut', 'reponse'],
    demandes: ['id', 'projet_id', 'type', 'auteur', 'auteur_id', 'texte', 'lien', 'statut', 'reponse', 'date', 'date_reponse'],
    publications: ['id', 'pmid', 'doi', 'titre', 'auteurs', 'revue', 'annee', 'type_pub', 'rang', 'nb_auteurs', 'categorie', 'points', 'source', 'note'],
    fichiers: ['id', 'projet_id', 'nom', 'mime', 'drive_id', 'taille', 'auteur', 'date']
  };

  var LISTES = {
    types: ['Étude originale', 'Thèse / mémoire', 'Revue sur commande', 'Case report', 'Chapitre / ouvrage', 'Éditorial', 'Autre'],
    statuts: ['Idée', 'Protocole', 'Démarches éthiques', 'Recueil', 'Lecture', 'Analyse', 'Rédaction',
      'Relecture co-auteurs', 'Soumis', 'En révision', 'Refusé — à resoumettre', 'Accepté', 'Publié', 'En pause'],
    typesJournal: ['Étape terminée', 'Modification', 'Remarque', 'Proposition', 'Décision'],
    statutsIdee: ['Idée', 'À partager', 'Partagée', 'Retenue', 'Écartée'],
    droits: ['lecture', 'relecteur', 'contributeur'],
    rolesAuteur: ['Premier auteur', 'Co-premier auteur', 'Co-auteur', 'Dernier auteur', 'Auteur correspondant', 'Encadrement'],
    categoriesDoc: ['Drive de travail', 'Protocole', 'Éthique', 'Données (sans patient)', 'Résultats', 'Article', 'Manuscrit de thèse', 'Abstract', 'Poster', 'Reviews', 'Réponse aux reviewers', 'Autre'],
    decisions: ['En évaluation', 'Refus sans review', 'Refus après review', 'Révision mineure', 'Révision majeure', 'Révision soumise', 'Accepté', 'Publié', 'Retiré'],
    statutsCible: ['À tenter', 'Tentée', 'Écartée'],
    natures: ['Abstract', 'Poster / EPOS', 'Présentation', 'Manuscrit', 'Révision', 'Comité / éthique', 'Inscription', 'Autre'],
    statutsEcheance: ['À faire', 'Fait', 'Abandonné'],
    sources: ['Manuel', 'Congrès', 'Mail'],
    statutsTache: ['À faire', 'Terminée', 'Validée'],
    typesResultat: ['Figure', 'Tableau', 'Graphe', 'Texte'],
    formatsGraphe: ['barres', 'lignes'],
    statutsCommentaire: ['En attente', 'Accepté', 'Rejeté', 'Intégré'],
    typesDemande: ['Question', 'Zita', 'Relecture de thèse', 'Analyse', 'Régénération article', 'Revue de littérature'],
    statutsDemande: ['Ouverte', 'En cours', 'Traitée'],
    categoriesSigaps: ['A', 'B', 'C', 'D', 'E', 'NC']
  };

  // Ce que chacun peut écrire dans les tables génériques.
  var SOUS_TABLES = {
    auteurs: { prefixe: 'au', requis: 'nom' },
    documents: { prefixe: 'd', requis: 'titre', contributeur: true },
    soumissions: { prefixe: 's', requis: 'revue' },
    cibles: { prefixe: 'c', requis: 'revue' },
    echeances: { prefixe: 'e', requis: 'evenement', global: true },
    taches: { prefixe: 't', requis: 'titre' },
    biblio: { prefixe: 'b', requis: 'titre', contributeur: true },
    resultats: { prefixe: 'r', requis: 'titre' },
    publications: { prefixe: 'pub', requis: 'titre', global: true, sansProjet: true }
  };
  var NIVEAU = { lecture: 1, relecteur: 2, contributeur: 3, admin: 9 };

  function nouvelId(prefixe) {
    return prefixe + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }
  function maintenant() { return new Date().toISOString(); }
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
  function estAdmin(me) { return me.role === 'admin'; }
  function droitSur(db, me, projetId) {
    if (estAdmin(me)) return 'admin';
    for (var i = 0; i < db.acces.length; i++) {
      var a = db.acces[i];
      if (a.participant_id === me.id && a.projet_id === projetId) return a.droit || 'lecture';
    }
    return null;
  }
  function exiger(db, me, projetId, niveau) {
    var d = droitSur(db, me, projetId);
    if (!d) erreur('Ce projet ne vous est pas ouvert.');
    if (NIVEAU[d] < NIVEAU[niveau || 'lecture']) {
      erreur(niveau === 'admin' ? 'Réservé à la coordinatrice.' : 'Votre accès ne permet pas cette action.');
    }
    return d;
  }
  function exigerAdmin(me) { if (!estAdmin(me)) erreur('Réservé à la coordinatrice.'); }
  function toucher(db, pid) { var p = trouver(db.projets, pid); if (p) p.maj = maintenant(); }
  function noter(db, pid, auteur, type, t) {
    db.journal.push({ id: nouvelId('j'), projet_id: pid, date: maintenant(), auteur: auteur, type: type, texte: t });
  }

  function etat(db, me) {
    var ids = {};
    db.projets.forEach(function (p) { var d = droitSur(db, me, p.id); if (d) ids[p.id] = d; });
    var filtre = function (t) { return db[t].filter(function (r) { return ids[r.projet_id]; }); };
    var admin = estAdmin(me);
    var res = {
      me: { id: me.id, nom: me.nom, role: me.role },
      projets: db.projets.filter(function (p) { return ids[p.id]; }).map(function (p) {
        var c = {}; for (var k in p) c[k] = p[k]; c.droit = ids[p.id]; return c;
      }),
      listes: LISTES
    };
    ['auteurs', 'documents', 'soumissions', 'cibles', 'journal', 'idees', 'taches', 'biblio',
      'resultats', 'article', 'commentaires', 'fichiers'].forEach(function (t) { res[t] = filtre(t); });
    res.echeances = db.echeances.filter(function (r) { return ids[r.projet_id] || (!r.projet_id && (admin || r.source === 'Congrès')); });
    // Demandes : la coordinatrice voit tout ; un participant voit les siennes.
    res.demandes = db.demandes.filter(function (r) { return admin ? true : (r.auteur_id === me.id && ids[r.projet_id]); });
    if (admin) {
      res.participants = db.participants.map(function (p) {
        return { id: p.id, nom: p.nom, email: p.email, role: p.role, actif: oui(p.actif) };
      });
      res.acces = db.acces.slice();
      res.publications = db.publications.slice();
    } else {
      var noms = {}; db.participants.forEach(function (p) { noms[p.id] = p.nom; });
      res.acces = db.acces.filter(function (a) { return ids[a.projet_id]; });
      var vus = {};
      res.acces.forEach(function (a) { vus[a.participant_id] = 1; });
      db.taches.forEach(function (t) { if (ids[t.projet_id] && t.participant_id) vus[t.participant_id] = 1; });
      res.participants = Object.keys(vus).map(function (id) { return { id: id, nom: noms[id] || '?' }; });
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
      case 'auteurs': return { ordre: nombre(d.ordre, '99'), nom: texte(d.nom, 160), affiliation: texte(d.affiliation, 400),
        role: dans(L.rolesAuteur, d.role, 'Co-auteur'), participant_id: texte(d.participant_id, 60), email: texte(d.email, 200) };
      case 'documents': return { categorie: dans(L.categoriesDoc, d.categorie, 'Autre'), titre: texte(d.titre, 200),
        lien: texte(d.lien, 1000), version: texte(d.version, 40), date: texte(d.date, 10), fichier_id: texte(d.fichier_id, 60) };
      case 'soumissions': return { revue: texte(d.revue, 200), impact: texte(d.impact, 20), reference: texte(d.reference, 80),
        date_soumission: texte(d.date_soumission, 10), decision: dans(L.decisions, d.decision, 'En évaluation'),
        date_decision: texte(d.date_decision, 10), notes: texte(d.notes, 3000) };
      case 'cibles': return { rang: nombre(d.rang, '9'), revue: texte(d.revue, 200), impact: texte(d.impact, 20),
        scope: texte(d.scope, 600), notes: texte(d.notes, 1000), statut: dans(L.statutsCible, d.statut, 'À tenter') };
      case 'echeances': return { evenement: texte(d.evenement, 200), nature: dans(L.natures, d.nature, 'Autre'),
        date: texte(d.date, 10), statut: dans(L.statutsEcheance, d.statut, 'À faire'), notes: texte(d.notes, 1000),
        source: dans(L.sources, d.source, 'Manuel'), lien: texte(d.lien, 1000) };
      case 'taches': return { participant_id: texte(d.participant_id, 60), titre: texte(d.titre, 200), details: texte(d.details, 3000),
        echeance: texte(d.echeance, 10), statut: dans(L.statutsTache, d.statut, 'À faire'), resultat: texte(d.resultat, 3000),
        fichier_id: texte(d.fichier_id, 60) };
      case 'biblio': return { pmid: texte(d.pmid, 20), doi: texte(d.doi, 200), titre: texte(d.titre, 500), auteurs: texte(d.auteurs, 1500),
        revue: texte(d.revue, 200), annee: texte(d.annee, 4), note: texte(d.note, 2000), inclus: oui(d.inclus) ? 'oui' : 'non',
        mien: oui(d.mien) ? 'oui' : 'non' };
      case 'resultats': return { type: dans(L.typesResultat, d.type, 'Texte'), titre: texte(d.titre, 200), legende: texte(d.legende, 2000),
        contenu: texte(d.contenu, 45000), format: dans(L.formatsGraphe, d.format, 'barres'), fichier_id: texte(d.fichier_id, 60),
        ordre: nombre(d.ordre, '99') };
      case 'publications': var c = dans(L.categoriesSigaps, d.categorie, '');
        return { pmid: texte(d.pmid, 20), doi: texte(d.doi, 200), titre: texte(d.titre, 500), auteurs: texte(d.auteurs, 3000),
          revue: texte(d.revue, 200), annee: texte(d.annee, 4), type_pub: texte(d.type_pub, 60), rang: texte(d.rang, 4),
          nb_auteurs: texte(d.nb_auteurs, 4), categorie: c, points: pointsSigaps(d.rang, d.nb_auteurs, c),
          source: texte(d.source, 40) || 'Manuel', note: texte(d.note, 1000) };
    }
    erreur('Table inconnue.');
  }

  // Peut-on écrire (créer / modifier / supprimer) cette ligne ?
  function verifierEcriture(db, me, table, ligne, existante) {
    var cfg = SOUS_TABLES[table];
    if (!cfg) erreur('Table inconnue.');
    if (estAdmin(me)) return;
    if (!cfg.contributeur) erreur('Réservé à la coordinatrice.');
    exiger(db, me, ligne.projet_id, 'contributeur');
    if (existante && existante.ajoute_par !== me.id) erreur('Vous ne pouvez modifier que ce que vous avez ajouté.');
  }

  function sectionsDepuis(liste) {
    return (liste || []).map(function (s) { return { section: texte(s.section, 120), texte: texte(s.texte, 45000) }; })
      .filter(function (s) { return s.section || s.texte; }).slice(0, 40);
  }
  function derniereVersion(db, pid) {
    var v = 0;
    db.article.forEach(function (a) { if (a.projet_id === pid) v = Math.max(v, parseInt(a.version, 10) || 0); });
    return v;
  }

  var ACTIONS = {
    etat: function () { return { changes: [] }; },

    enregistrerProjet: function (db, me, d) {
      exigerAdmin(me);
      var p = d.id ? trouver(db.projets, d.id) : null;
      if (d.id && !p) erreur('Projet introuvable.');
      var titre = texte(d.titre, 200);
      if (!titre) erreur('Le projet doit avoir un titre.');
      var nouveau = !p;
      if (!p) { p = { id: nouvelId('p'), epingle: 'non', ordre: '0', synthese: '' }; db.projets.push(p); }
      var avant = { statut: p.statut, etape: p.etape };
      p.titre = titre;
      p.titre_long = texte(d.titre_long, 500);
      p.type = dans(LISTES.types, d.type, 'Étude originale');
      p.statut = dans(LISTES.statuts, d.statut, 'Idée');
      p.etape = texte(d.etape, 500);
      p.description = texte(d.description, 4000);
      p.porteur = texte(d.porteur, 200);
      p.commun_thomas = oui(d.commun_thomas) ? 'oui' : 'non';
      p.aveugle = oui(d.aveugle) ? 'oui' : 'non';
      p.liens = texte(d.liens, 3000);
      p.maj = maintenant();
      var resume = nouveau ? 'Projet créé.' : '';
      if (!nouveau && avant.statut !== p.statut) resume = 'Statut : ' + (avant.statut || '—') + ' → ' + p.statut + '.';
      if (!nouveau && avant.etape !== p.etape && p.etape) resume += (resume ? ' ' : '') + 'Étape : ' + p.etape;
      if (resume) noter(db, p.id, me.nom, 'Modification', resume);
      return { changes: resume ? ['projets', 'journal'] : ['projets'], id: p.id };
    },

    synthese: function (db, me, d) {
      exigerAdmin(me);
      var p = trouver(db.projets, d.projet_id); if (!p) erreur('Projet introuvable.');
      p.synthese = texte(d.synthese, 45000); p.maj = maintenant();
      return { changes: ['projets'] };
    },

    ordonner: function (db, me, d) {
      exigerAdmin(me);
      (d.ids || []).forEach(function (id, i) { var p = trouver(db.projets, id); if (p) p.ordre = String(i + 1); });
      return { changes: ['projets'] };
    },
    epingler: function (db, me, d) {
      exigerAdmin(me);
      var p = trouver(db.projets, d.id); if (!p) erreur('Projet introuvable.');
      p.epingle = oui(d.epingle) ? 'oui' : 'non';
      return { changes: ['projets'] };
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

    enregistrer: function (db, me, d) {
      var table = d.table, cfg = SOUS_TABLES[table];
      if (!cfg) erreur('Table inconnue.');
      var l = d.ligne || {};
      var r = l.id ? trouver(db[table], l.id) : null;
      if (l.id && !r) erreur('Ligne introuvable.');
      var pid = cfg.sansProjet ? '' : texte(r ? r.projet_id : l.projet_id, 60);
      if (pid && !trouver(db.projets, pid)) erreur('Projet introuvable.');
      if (!pid && !cfg.global) erreur('Projet manquant.');
      if (cfg.global && !estAdmin(me) && !pid) erreur('Réservé à la coordinatrice.');
      verifierEcriture(db, me, table, { projet_id: pid }, r);
      var propre = nettoyer(table, l);
      if (!propre[cfg.requis]) erreur('Champ obligatoire manquant.');
      if (table === 'documents' && !propre.lien && !propre.fichier_id) erreur('Il faut un lien ou un fichier.');
      if (propre.fichier_id) {
        var f = trouver(db.fichiers, propre.fichier_id);
        if (!f || f.projet_id !== pid) erreur('Fichier introuvable pour ce projet.');
      }
      var nouveau = !r;
      if (!r) {
        r = { id: nouvelId(cfg.prefixe) };
        if (!cfg.sansProjet) r.projet_id = pid;
        if (table === 'documents' || table === 'biblio') { r.ajoute_par = me.id; }
        if (table === 'biblio') r.date = maintenant();
        db[table].push(r);
      }
      var ancien = { decision: r.decision, statut: r.statut };
      if (table === 'biblio' && !estAdmin(me)) { propre.inclus = r.inclus || 'non'; }
      for (var k in propre) r[k] = propre[k];
      if (table === 'echeances') r.projet_id = pid;
      if (table === 'taches') r.maj = maintenant();
      if (table === 'resultats') r.maj = maintenant();
      var changes = [table];
      if (pid) { toucher(db, pid); changes.push('projets'); }
      if (table === 'soumissions' && (nouveau || ancien.decision !== r.decision)) {
        noter(db, pid, me.nom, 'Étape terminée', (nouveau ? 'Soumission : ' : 'Décision : ') + r.revue + ' — ' + r.decision + '.');
        changes.push('journal');
      }
      if (table === 'taches' && nouveau) {
        noter(db, pid, me.nom, 'Modification', 'Tâche attribuée : ' + r.titre + '.'); changes.push('journal');
      }
      if (table === 'documents' && nouveau && !estAdmin(me)) {
        noter(db, pid, me.nom, 'Remarque', 'Document ajouté : ' + r.titre + '.'); changes.push('journal');
      }
      return { changes: changes, id: r.id };
    },

    supprimer: function (db, me, d) {
      var table = d.table;
      var cfg = SOUS_TABLES[table];
      if (!cfg && ['journal', 'idees', 'commentaires', 'demandes', 'article'].indexOf(table) < 0) erreur('Table inconnue.');
      var r = trouver(db[table], d.id);
      if (!r) return { changes: [] };
      if (cfg) verifierEcriture(db, me, table, { projet_id: r.projet_id }, r);
      else exigerAdmin(me);
      db[table] = db[table].filter(function (x) { return x.id !== d.id; });
      return { changes: [table] };
    },

    tacheFaite: function (db, me, d) {
      var t = trouver(db.taches, d.id); if (!t) erreur('Tâche introuvable.');
      var droit = exiger(db, me, t.projet_id, 'lecture');
      if (droit !== 'admin' && t.participant_id !== me.id) erreur("Cette tâche n'est pas la vôtre.");
      var fid = texte(d.fichier_id, 60);
      if (fid) { var f = trouver(db.fichiers, fid); if (!f || f.projet_id !== t.projet_id) erreur('Fichier introuvable.'); t.fichier_id = fid; }
      t.resultat = texte(d.resultat, 3000) || t.resultat;
      t.statut = droit === 'admin' && d.valider ? 'Validée' : 'Terminée';
      t.date_fin = maintenant(); t.maj = t.date_fin;
      noter(db, t.projet_id, me.nom, 'Étape terminée', 'Tâche ' + (t.statut === 'Validée' ? 'validée' : 'terminée') + ' : ' + t.titre + '.');
      toucher(db, t.projet_id);
      return { changes: ['taches', 'journal', 'projets'] };
    },

    nouvelleVersionArticle: function (db, me, d) {
      exigerAdmin(me);
      if (!trouver(db.projets, d.projet_id)) erreur('Projet introuvable.');
      var secs = sectionsDepuis(d.sections);
      if (!secs.length) erreur("L'article est vide.");
      var v = derniereVersion(db, d.projet_id) + 1, date = maintenant();
      secs.forEach(function (s, i) {
        db.article.push({ id: nouvelId('a'), projet_id: d.projet_id, version: String(v), ordre: String(i + 1),
          section: s.section, texte: s.texte, date: date, auteur: me.nom, note: i === 0 ? texte(d.note, 300) : '' });
      });
      noter(db, d.projet_id, me.nom, 'Modification', 'Article : version ' + v + (d.note ? ' (' + texte(d.note, 120) + ')' : '') + '.');
      toucher(db, d.projet_id);
      return { changes: ['article', 'journal', 'projets'], id: String(v) };
    },

    commenter: function (db, me, d) {
      exiger(db, me, d.projet_id, 'relecteur');
      var t = texte(d.texte, 3000); if (!t) erreur('Le commentaire est vide.');
      var a = d.article_id ? trouver(db.article, d.article_id) : null;
      if (d.article_id && (!a || a.projet_id !== d.projet_id)) erreur('Section introuvable.');
      db.commentaires.push({ id: nouvelId('k'), projet_id: d.projet_id, version: a ? a.version : texte(d.version, 6),
        article_id: a ? a.id : '', extrait: texte(d.extrait, 600), texte: t, auteur: me.nom, auteur_id: me.id,
        date: maintenant(), statut: estAdmin(me) ? 'Accepté' : 'En attente', reponse: '' });
      return { changes: ['commentaires'] };
    },
    statutCommentaire: function (db, me, d) {
      exigerAdmin(me);
      var k = trouver(db.commentaires, d.id); if (!k) erreur('Commentaire introuvable.');
      k.statut = dans(LISTES.statutsCommentaire, d.statut, k.statut);
      if (d.reponse !== undefined) k.reponse = texte(d.reponse, 2000);
      return { changes: ['commentaires'] };
    },

    demander: function (db, me, d) {
      var type = dans(LISTES.typesDemande, d.type, 'Question');
      var admin = estAdmin(me);
      if (['Analyse', 'Régénération article', 'Revue de littérature'].indexOf(type) >= 0 && !admin) erreur('Réservé à la coordinatrice.');
      exiger(db, me, d.projet_id, type === 'Relecture de thèse' ? 'contributeur' : 'relecteur');
      var t = texte(d.texte, 4000), lien = texte(d.lien, 1000);
      if (!t && !lien) erreur('Le message est vide.');
      db.demandes.push({ id: nouvelId('q'), projet_id: d.projet_id, type: type, auteur: me.nom, auteur_id: me.id, texte: t, lien: lien,
        statut: 'Ouverte', reponse: '', date: maintenant(), date_reponse: '' });
      var changes = ['demandes'];
      if (type === 'Relecture de thèse') { noter(db, d.projet_id, me.nom, 'Proposition', 'Relecture du manuscrit de thèse demandée.'); changes.push('journal'); }
      return { changes: changes };
    },
    repondreDemande: function (db, me, d) {
      exigerAdmin(me);
      var q = trouver(db.demandes, d.id); if (!q) erreur('Demande introuvable.');
      q.statut = dans(LISTES.statutsDemande, d.statut, q.statut);
      if (d.reponse !== undefined && d.reponse !== null) { q.reponse = texte(d.reponse, 8000); q.date_reponse = maintenant(); }
      return { changes: ['demandes'] };
    },

    ajouterJournal: function (db, me, d) {
      var droit = exiger(db, me, d.projet_id, 'contributeur');
      var t = texte(d.texte, 3000);
      if (!t) erreur('Le texte est vide.');
      var type = dans(LISTES.typesJournal, d.type, 'Remarque');
      if (droit !== 'admin' && (type === 'Décision' || type === 'Étape terminée' || type === 'Modification')) type = 'Proposition';
      noter(db, d.projet_id, me.nom, type, t);
      toucher(db, d.projet_id);
      return { changes: ['journal', 'projets'] };
    },

    ajouterIdee: function (db, me, d) {
      exiger(db, me, d.projet_id, 'relecteur');
      var t = texte(d.texte, 2000);
      if (!t) erreur("L'idée est vide.");
      var p = trouver(db.projets, d.projet_id);
      var statut = (estAdmin(me) && d.statut === 'À partager' && p && oui(p.commun_thomas)) ? 'À partager' : 'Idée';
      db.idees.push({ id: nouvelId('i'), projet_id: d.projet_id, date: maintenant(), auteur: me.nom, texte: t, statut: statut, partagee_le: '' });
      return { changes: ['idees'] };
    },

    statutIdee: function (db, me, d) {
      exigerAdmin(me);
      var i = trouver(db.idees, d.id);
      if (!i) erreur('Idée introuvable.');
      if (LISTES.statutsIdee.indexOf(d.statut) < 0) erreur('Statut inconnu.');
      if (d.statut === 'À partager') {
        var p = trouver(db.projets, i.projet_id);
        if (!p || !oui(p.commun_thomas)) erreur("Ce projet n'est pas commun avec Thomas : rien n'est partagé avec Benoît.");
      }
      i.statut = d.statut;
      if (d.statut === 'Partagée' && !i.partagee_le) i.partagee_le = maintenant();
      return { changes: ['idees'] };
    },

    deposer: function (db, me, d) {
      exiger(db, me, d.projet_id, 'contributeur');
      if (!this._stockage) erreur('Dépôt de fichiers indisponible.');
      var nom = texte(d.nom, 200) || 'fichier', mime = texte(d.mime, 100) || 'application/octet-stream';
      var b64 = String(d.base64 || '');
      if (!b64) erreur('Fichier vide.');
      if (b64.length > 14000000) erreur('Fichier trop lourd (10 Mo au maximum).');
      var driveId = this._stockage.enregistrer(nom, mime, b64, d.projet_id);
      var f = { id: nouvelId('f'), projet_id: d.projet_id, nom: nom, mime: mime, drive_id: driveId,
        taille: String(Math.round(b64.length * 0.75)), auteur: me.nom, date: maintenant() };
      db.fichiers.push(f);
      return { changes: ['fichiers'], id: f.id };
    },
    lireFichier: function (db, me, d) {
      var f = trouver(db.fichiers, d.id); if (!f) erreur('Fichier introuvable.');
      exiger(db, me, f.projet_id, 'lecture');
      if (!this._stockage) erreur('Lecture de fichiers indisponible.');
      return { changes: [], brut: { nom: f.nom, mime: f.mime, base64: this._stockage.lire(f.drive_id) } };
    },

    enregistrerParticipant: function (db, me, d) {
      exigerAdmin(me);
      var nom = texte(d.nom, 120);
      if (!nom) erreur('Il faut un nom.');
      var p = d.id ? trouver(db.participants, d.id) : null;
      var code = null;
      if (!p) {
        p = { id: nouvelId('u'), role: 'participant', actif: 'oui' };
        db.participants.push(p);
        code = genererCode(); p.code_hash = this._hash(code);
      }
      p.nom = nom;
      p.email = texte(d.email, 200);
      if (p.id !== me.id) p.actif = (d.actif === undefined || oui(d.actif)) ? 'oui' : 'non';
      if (d.nouveauCode && p.id !== me.id) { code = genererCode(); p.code_hash = this._hash(code); }
      var changes = ['participants'];
      if (d.auteur_id) {
        var a = trouver(db.auteurs, d.auteur_id);
        if (a) { a.participant_id = p.id; changes.push('auteurs'); }
      }
      return { changes: changes, id: p.id, code: code };
    },

    definirAcces: function (db, me, d) {
      exigerAdmin(me);
      if (!trouver(db.participants, d.participant_id)) erreur('Participant introuvable.');
      if (!trouver(db.projets, d.projet_id)) erreur('Projet introuvable.');
      db.acces = db.acces.filter(function (a) { return !(a.participant_id === d.participant_id && a.projet_id === d.projet_id); });
      if (LISTES.droits.indexOf(d.droit) >= 0) db.acces.push({ participant_id: d.participant_id, projet_id: d.projet_id, droit: d.droit });
      return { changes: ['acces'] };
    }
  };

  function traiter(db, req, hash, stockage) {
    try {
      Object.keys(TABLES).forEach(function (t) { if (!db[t]) db[t] = []; });
      var me = identifier(db, req.code, hash);
      var fn = ACTIONS[req.action];
      if (!fn) erreur('Action inconnue.');
      var r = fn.call({ _hash: hash, _stockage: stockage }, db, me, req.donnees || {});
      if (r.brut) return { reponse: { ok: true, fichier: r.brut }, changes: [] };
      var rep = { ok: true, etat: etat(db, me) };
      if (r.code) rep.code = r.code;
      if (r.id) rep.id = r.id;
      return { reponse: rep, changes: r.changes || [] };
    } catch (e) {
      return { reponse: { ok: false, erreur: e.utilisateur ? e.message : 'Erreur interne : ' + e.message }, changes: [] };
    }
  }

  return { TABLES: TABLES, LISTES: LISTES, traiter: traiter, genererCode: genererCode, pointsSigaps: pointsSigaps };
})();

if (typeof module !== 'undefined') module.exports = ProActifCore;

/*
 * PRO-actif — serveur Google Apps Script.
 * À coller dans Extensions > Apps Script du Google Sheet « PRO-actif — données »,
 * avec le fichier core.gs (copie de core.js).
 *
 * Première fois : exécuter initialiser() une fois ; le code coordinatrice s'affiche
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

// Fichiers déposés (figures, documents) : dossier privé « PRO-actif — fichiers » du Drive de la coordinatrice.
function dossier_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('DOSSIER');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  var d = DriveApp.createFolder('PRO-actif — fichiers');
  props.setProperty('DOSSIER', d.getId());
  return d;
}
var STOCKAGE_ = {
  enregistrer: function (nom, mime, base64, projetId) {
    var blob = Utilities.newBlob(Utilities.base64Decode(base64), mime, nom);
    var f = dossier_().createFile(blob);
    f.setDescription('PRO-actif · ' + projetId);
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
    var r = ProActifCore.traiter(db, req, hash_, STOCKAGE_);
    if (r.changes.length) ecrire_(db, r.changes);
    return repondre_(r.reponse);
  } finally {
    verrou.releaseLock();
  }
}

function doGet() {
  return repondre_({ ok: true, service: 'PRO-actif' });
}

/** À exécuter une fois après une mise à jour : crée les onglets manquants et autorise le Drive (sans changer de code). */
function mettreAJour() {
  var db = lire_();
  ecrire_(db, Object.keys(ProActifCore.TABLES));
  dossier_();
  Logger.log('Onglets à jour, dossier de fichiers prêt.');
}

/** À exécuter une seule fois : crée les onglets et le compte coordinatrice. */
function initialiser() {
  var db = lire_();
  var tables = Object.keys(ProActifCore.TABLES);
  var admin = db.participants.filter(function (p) { return p.role === 'admin'; })[0];
  var code = ProActifCore.genererCode();
  if (!admin) {
    admin = { id: 'u-mp', nom: 'Marie-Pauline Talabard', email: '', role: 'admin', actif: 'oui' };
    db.participants.push(admin);
  }
  admin.code_hash = hash_(code);
  ecrire_(db, tables);
  dossier_();
  Logger.log('Code coordinatrice (à garder, il ne sera plus affiché) : ' + code);
}
