// PRO-actif v2 — fichier unique à coller dans Code.gs (généré : core.js + apps-script/Code.gs)
/*
 * PRO-actif — moteur commun (v2).
 * Tourne dans le navigateur (mode démo) et dans Google Apps Script (collé dans Code.gs).
 * Il ne touche ni au réseau ni au stockage : il reçoit les tables, les modifie
 * et dit lesquelles ont changé.
 */
var ProActifCore = (function () {
  var TABLES = {
    projets: ['id', 'titre', 'type', 'statut', 'etape', 'description', 'porteur',
      'commun_thomas', 'aveugle', 'liens', 'maj'],
    participants: ['id', 'nom', 'email', 'role', 'code_hash', 'actif'],
    acces: ['participant_id', 'projet_id', 'droit'],
    auteurs: ['id', 'projet_id', 'ordre', 'nom', 'affiliation', 'role', 'participant_id', 'email'],
    documents: ['id', 'projet_id', 'categorie', 'titre', 'lien', 'version', 'date'],
    soumissions: ['id', 'projet_id', 'revue', 'impact', 'reference', 'date_soumission', 'decision', 'date_decision', 'notes'],
    cibles: ['id', 'projet_id', 'rang', 'revue', 'impact', 'notes', 'statut'],
    echeances: ['id', 'projet_id', 'evenement', 'nature', 'date', 'statut', 'notes'],
    journal: ['id', 'projet_id', 'date', 'auteur', 'type', 'texte'],
    idees: ['id', 'projet_id', 'date', 'auteur', 'texte', 'statut', 'partagee_le']
  };

  var LISTES = {
    types: ['Étude originale', 'Thèse / mémoire', 'Revue sur commande', 'Case report', 'Chapitre / ouvrage', 'Éditorial', 'Autre'],
    statuts: ['Idée', 'Protocole', 'Démarches éthiques', 'Recueil', 'Lecture', 'Analyse', 'Rédaction',
      'Relecture co-auteurs', 'Soumis', 'En révision', 'Refusé — à resoumettre', 'Accepté', 'Publié', 'En pause'],
    typesJournal: ['Étape terminée', 'Modification', 'Remarque', 'Proposition', 'Décision'],
    statutsIdee: ['Idée', 'À partager', 'Partagée', 'Retenue', 'Écartée'],
    droits: ['lecture', 'contributeur'],
    rolesAuteur: ['Premier auteur', 'Co-premier auteur', 'Co-auteur', 'Dernier auteur', 'Auteur correspondant', 'Encadrement'],
    categoriesDoc: ['Protocole', 'Éthique', 'Données (sans patient)', 'Résultats', 'Article', 'Abstract', 'Poster', 'Reviews', 'Réponse aux reviewers', 'Autre'],
    decisions: ['En évaluation', 'Refus sans review', 'Refus après review', 'Révision mineure', 'Révision majeure', 'Révision soumise', 'Accepté', 'Publié', 'Retiré'],
    statutsCible: ['À tenter', 'Tentée', 'Écartée'],
    natures: ['Abstract', 'Poster / EPOS', 'Présentation', 'Manuscrit', 'Révision', 'Comité / éthique', 'Autre'],
    statutsEcheance: ['À faire', 'Fait', 'Abandonné']
  };

  // Tables rattachées à un projet et éditées par la coordinatrice.
  var SOUS_TABLES = { auteurs: 'au', documents: 'd', soumissions: 's', cibles: 'c', echeances: 'e' };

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
    if (niveau === 'contributeur' && d === 'lecture') erreur('Vous avez un accès en lecture seule.');
    if (niveau === 'admin' && d !== 'admin') erreur('Réservé à la coordinatrice.');
    return d;
  }
  function toucher(db, pid) { var p = trouver(db.projets, pid); if (p) p.maj = maintenant(); }
  function noter(db, pid, auteur, type, t) {
    db.journal.push({ id: nouvelId('j'), projet_id: pid, date: maintenant(), auteur: auteur, type: type, texte: t });
  }

  function etat(db, me) {
    var ids = {};
    db.projets.forEach(function (p) { var d = droitSur(db, me, p.id); if (d) ids[p.id] = d; });
    var filtre = function (t) { return db[t].filter(function (r) { return ids[r.projet_id]; }); };
    var res = {
      me: { id: me.id, nom: me.nom, role: me.role },
      projets: db.projets.filter(function (p) { return ids[p.id]; }).map(function (p) {
        var c = {}; for (var k in p) c[k] = p[k]; c.droit = ids[p.id]; return c;
      }),
      auteurs: filtre('auteurs'), documents: filtre('documents'), soumissions: filtre('soumissions'),
      cibles: filtre('cibles'), journal: filtre('journal'), idees: filtre('idees'),
      echeances: db.echeances.filter(function (r) { return ids[r.projet_id] || (estAdmin(me) && !r.projet_id); }),
      listes: LISTES
    };
    if (estAdmin(me)) {
      res.participants = db.participants.map(function (p) {
        return { id: p.id, nom: p.nom, email: p.email, role: p.role, actif: oui(p.actif) };
      });
      res.acces = db.acces.slice();
    } else {
      var noms = {}; db.participants.forEach(function (p) { noms[p.id] = p.nom; });
      res.acces = db.acces.filter(function (a) { return ids[a.projet_id]; });
      res.participants = res.acces.map(function (a) { return a.participant_id; })
        .filter(function (v, i, t) { return t.indexOf(v) === i; })
        .map(function (id) { return { id: id, nom: noms[id] || '?' }; });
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

  // Nettoie une ligne de sous-table selon sa table.
  function nettoyer(table, d) {
    var L = LISTES;
    switch (table) {
      case 'auteurs': return { ordre: String(parseInt(d.ordre, 10) || 99), nom: texte(d.nom, 160), affiliation: texte(d.affiliation, 400),
        role: dans(L.rolesAuteur, d.role, 'Co-auteur'), participant_id: texte(d.participant_id, 60), email: texte(d.email, 200) };
      case 'documents': return { categorie: dans(L.categoriesDoc, d.categorie, 'Autre'), titre: texte(d.titre, 200),
        lien: texte(d.lien, 1000), version: texte(d.version, 40), date: texte(d.date, 10) };
      case 'soumissions': return { revue: texte(d.revue, 200), impact: texte(d.impact, 20), reference: texte(d.reference, 80),
        date_soumission: texte(d.date_soumission, 10), decision: dans(L.decisions, d.decision, 'En évaluation'),
        date_decision: texte(d.date_decision, 10), notes: texte(d.notes, 3000) };
      case 'cibles': return { rang: String(parseInt(d.rang, 10) || 9), revue: texte(d.revue, 200), impact: texte(d.impact, 20),
        notes: texte(d.notes, 1000), statut: dans(L.statutsCible, d.statut, 'À tenter') };
      case 'echeances': return { evenement: texte(d.evenement, 200), nature: dans(L.natures, d.nature, 'Autre'),
        date: texte(d.date, 10), statut: dans(L.statutsEcheance, d.statut, 'À faire'), notes: texte(d.notes, 1000) };
    }
    erreur('Table inconnue.');
  }
  var TITRE_REQUIS = { auteurs: 'nom', documents: 'lien', soumissions: 'revue', cibles: 'revue', echeances: 'evenement' };

  var ACTIONS = {
    etat: function () { return { changes: [] }; },

    enregistrerProjet: function (db, me, d) {
      if (!estAdmin(me)) erreur('Réservé à la coordinatrice.');
      var p = d.id ? trouver(db.projets, d.id) : null;
      if (d.id && !p) erreur('Projet introuvable.');
      var titre = texte(d.titre, 200);
      if (!titre) erreur('Le projet doit avoir un titre.');
      var nouveau = !p;
      if (!p) { p = { id: nouvelId('p') }; db.projets.push(p); }
      var avant = { statut: p.statut, etape: p.etape };
      p.titre = titre;
      p.type = dans(LISTES.types, d.type, 'Étude originale');
      p.statut = dans(LISTES.statuts, d.statut, 'Idée');
      p.etape = texte(d.etape, 500);
      p.description = texte(d.description, 3000);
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

    enregistrer: function (db, me, d) {
      var table = d.table;
      if (!SOUS_TABLES[table]) erreur('Table inconnue.');
      if (!estAdmin(me)) erreur('Réservé à la coordinatrice.');
      var l = d.ligne || {};
      var pid = texte(l.projet_id, 60);
      if (pid && !trouver(db.projets, pid)) erreur('Projet introuvable.');
      if (!pid && table !== 'echeances') erreur('Projet manquant.');
      var propre = nettoyer(table, l);
      if (!propre[TITRE_REQUIS[table]]) erreur('Champ obligatoire manquant.');
      var r = l.id ? trouver(db[table], l.id) : null;
      if (l.id && !r) erreur('Ligne introuvable.');
      var nouveau = !r;
      if (!r) { r = { id: nouvelId(SOUS_TABLES[table]), projet_id: pid }; db[table].push(r); }
      var ancienneDecision = r.decision;
      for (var k in propre) r[k] = propre[k];
      r.projet_id = pid;
      var changes = [table];
      if (pid) { toucher(db, pid); changes.push('projets'); }
      if (table === 'soumissions' && pid && (nouveau || ancienneDecision !== r.decision)) {
        noter(db, pid, me.nom, 'Étape terminée', (nouveau ? 'Soumission : ' : 'Décision : ') + r.revue + ' — ' + r.decision + '.');
        changes.push('journal');
      }
      return { changes: changes, id: r.id };
    },

    supprimer: function (db, me, d) {
      if (!estAdmin(me)) erreur('Réservé à la coordinatrice.');
      var table = d.table;
      if (!SOUS_TABLES[table] && table !== 'journal' && table !== 'idees') erreur('Table inconnue.');
      db[table] = db[table].filter(function (r) { return r.id !== d.id; });
      return { changes: [table] };
    },

    ajouterJournal: function (db, me, d) {
      var droit = exiger(db, me, d.projet_id, 'contributeur');
      var t = texte(d.texte, 3000);
      if (!t) erreur('Le texte est vide.');
      var type = dans(LISTES.typesJournal, d.type, 'Remarque');
      if (droit !== 'admin' && (type === 'Décision' || type === 'Étape terminée')) type = 'Proposition';
      noter(db, d.projet_id, me.nom, type, t);
      toucher(db, d.projet_id);
      return { changes: ['journal', 'projets'] };
    },

    ajouterIdee: function (db, me, d) {
      exiger(db, me, d.projet_id, 'contributeur');
      var t = texte(d.texte, 2000);
      if (!t) erreur("L'idée est vide.");
      var p = trouver(db.projets, d.projet_id);
      var statut = (estAdmin(me) && d.statut === 'À partager' && p && oui(p.commun_thomas)) ? 'À partager' : 'Idée';
      db.idees.push({ id: nouvelId('i'), projet_id: d.projet_id, date: maintenant(), auteur: me.nom, texte: t, statut: statut, partagee_le: '' });
      return { changes: ['idees'] };
    },

    statutIdee: function (db, me, d) {
      if (!estAdmin(me)) erreur('Réservé à la coordinatrice.');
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

    enregistrerParticipant: function (db, me, d) {
      if (!estAdmin(me)) erreur('Réservé à la coordinatrice.');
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
      // Relie l'auteur indiqué à ce participant.
      if (d.auteur_id) {
        var a = trouver(db.auteurs, d.auteur_id);
        if (a) { a.participant_id = p.id; changes.push('auteurs'); }
      }
      return { changes: changes, id: p.id, code: code };
    },

    definirAcces: function (db, me, d) {
      if (!estAdmin(me)) erreur('Réservé à la coordinatrice.');
      if (!trouver(db.participants, d.participant_id)) erreur('Participant introuvable.');
      if (!trouver(db.projets, d.projet_id)) erreur('Projet introuvable.');
      db.acces = db.acces.filter(function (a) { return !(a.participant_id === d.participant_id && a.projet_id === d.projet_id); });
      if (LISTES.droits.indexOf(d.droit) >= 0) db.acces.push({ participant_id: d.participant_id, projet_id: d.projet_id, droit: d.droit });
      return { changes: ['acces'] };
    }
  };

  function traiter(db, req, hash) {
    try {
      Object.keys(TABLES).forEach(function (t) { if (!db[t]) db[t] = []; });
      var me = identifier(db, req.code, hash);
      var fn = ACTIONS[req.action];
      if (!fn) erreur('Action inconnue.');
      var r = fn.call({ _hash: hash }, db, me, req.donnees || {});
      var rep = { ok: true, etat: etat(db, me) };
      if (r.code) rep.code = r.code;
      if (r.id) rep.id = r.id;
      return { reponse: rep, changes: r.changes || [] };
    } catch (e) {
      return { reponse: { ok: false, erreur: e.utilisateur ? e.message : 'Erreur interne : ' + e.message }, changes: [] };
    }
  }

  return { TABLES: TABLES, LISTES: LISTES, traiter: traiter, genererCode: genererCode };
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
    var r = ProActifCore.traiter(db, req, hash_);
    if (r.changes.length) ecrire_(db, r.changes);
    return repondre_(r.reponse);
  } finally {
    verrou.releaseLock();
  }
}

function doGet() {
  return repondre_({ ok: true, service: 'PRO-actif' });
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
  Logger.log('Code coordinatrice (à garder, il ne sera plus affiché) : ' + code);
}
