// PRO-actif — fichier unique à coller dans Code.gs (généré : core.js + apps-script/Code.gs)
/*
 * PRO-actif — moteur commun.
 * Le même fichier tourne dans le navigateur (mode démo) et dans Google Apps Script
 * (copié tel quel dans le projet Apps Script, fichier « core.gs »).
 * Il ne touche ni au réseau ni au stockage : il reçoit les tables, les modifie
 * et dit lesquelles ont changé.
 */
var ProActifCore = (function () {
  var TABLES = {
    projets: ['id', 'titre', 'statut', 'etape', 'echeance', 'echeance_libelle', 'description',
      'porteur', 'commun_thomas', 'aveugle', 'liens', 'maj'],
    participants: ['id', 'nom', 'email', 'role', 'code_hash', 'actif'],
    acces: ['participant_id', 'projet_id', 'droit'],
    journal: ['id', 'projet_id', 'date', 'auteur', 'type', 'texte'],
    idees: ['id', 'projet_id', 'date', 'auteur', 'texte', 'statut', 'partagee_le']
  };

  var STATUTS_PROJET = ['Idée', 'En préparation', 'Démarches éthiques', 'Recueil en cours',
    'Lecture en cours', 'Analyse', 'Rédaction', 'Soumis', 'En révision', 'Accepté', 'Publié', 'En pause'];
  var TYPES_JOURNAL = ['Étape terminée', 'Modification', 'Remarque', 'Proposition', 'Décision'];
  var STATUTS_IDEE = ['Idée', 'À partager', 'Partagée', 'Retenue', 'Écartée'];
  var DROITS = ['lecture', 'contributeur'];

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

  function etat(db, me) {
    var visibles = db.projets.filter(function (p) { return !!droitSur(db, me, p.id); });
    var ids = {};
    visibles.forEach(function (p) { ids[p.id] = droitSur(db, me, p.id); });
    var res = {
      me: { id: me.id, nom: me.nom, role: me.role },
      projets: visibles.map(function (p) {
        var c = {}; for (var k in p) c[k] = p[k];
        c.droit = ids[p.id];
        return c;
      }),
      journal: db.journal.filter(function (j) { return ids[j.projet_id]; }),
      idees: db.idees.filter(function (j) { return ids[j.projet_id]; }),
      listes: { statuts: STATUTS_PROJET, types: TYPES_JOURNAL, statutsIdee: STATUTS_IDEE, droits: DROITS }
    };
    if (estAdmin(me)) {
      res.participants = db.participants.map(function (p) {
        return { id: p.id, nom: p.nom, email: p.email, role: p.role, actif: oui(p.actif) };
      });
      res.acces = db.acces.slice();
    } else {
      // Un participant voit qui d'autre suit ses projets (noms seulement).
      var noms = {};
      db.participants.forEach(function (p) { noms[p.id] = p.nom; });
      res.acces = db.acces.filter(function (a) { return ids[a.projet_id]; });
      res.participants = res.acces.map(function (a) { return a.participant_id; })
        .filter(function (v, i, t) { return t.indexOf(v) === i; })
        .map(function (id) { return { id: id, nom: noms[id] || '?' }; });
    }
    return res;
  }

  function genererCode() {
    var alpha = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    var s = '';
    for (var i = 0; i < 12; i++) {
      s += alpha.charAt(Math.floor(Math.random() * alpha.length));
      if (i === 3 || i === 7) s += '-';
    }
    return s;
  }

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
      p.statut = STATUTS_PROJET.indexOf(d.statut) >= 0 ? d.statut : 'Idée';
      p.etape = texte(d.etape, 500);
      p.echeance = texte(d.echeance, 10);
      p.echeance_libelle = texte(d.echeance_libelle, 200);
      p.description = texte(d.description, 3000);
      p.porteur = texte(d.porteur, 200);
      p.commun_thomas = oui(d.commun_thomas) ? 'oui' : 'non';
      p.aveugle = oui(d.aveugle) ? 'oui' : 'non';
      p.liens = texte(d.liens, 3000);
      p.maj = maintenant();
      var changes = ['projets'];
      var resume = nouveau ? 'Projet créé.' : null;
      if (!nouveau && avant.statut !== p.statut) resume = 'Statut : ' + (avant.statut || '—') + ' → ' + p.statut + '.';
      if (!nouveau && avant.etape !== p.etape && p.etape) resume = (resume ? resume + ' ' : '') + 'Étape : ' + p.etape;
      if (resume) {
        db.journal.push({ id: nouvelId('j'), projet_id: p.id, date: maintenant(), auteur: me.nom, type: 'Modification', texte: resume });
        changes.push('journal');
      }
      return { changes: changes, id: p.id };
    },

    supprimerProjet: function (db, me, d) {
      if (!estAdmin(me)) erreur('Réservé à la coordinatrice.');
      var p = trouver(db.projets, d.id);
      if (!p) erreur('Projet introuvable.');
      p.statut = 'En pause';
      p.maj = maintenant();
      return { changes: ['projets'] };
    },

    ajouterJournal: function (db, me, d) {
      var droit = exiger(db, me, d.projet_id, 'contributeur');
      var t = texte(d.texte, 3000);
      if (!t) erreur('Le texte est vide.');
      var type = TYPES_JOURNAL.indexOf(d.type) >= 0 ? d.type : 'Remarque';
      // Seule la coordinatrice note une décision ou une étape terminée.
      if (droit !== 'admin' && (type === 'Décision' || type === 'Étape terminée')) type = 'Proposition';
      db.journal.push({ id: nouvelId('j'), projet_id: d.projet_id, date: maintenant(), auteur: me.nom, type: type, texte: t });
      var p = trouver(db.projets, d.projet_id); if (p) p.maj = maintenant();
      return { changes: ['journal', 'projets'] };
    },

    supprimerJournal: function (db, me, d) {
      if (!estAdmin(me)) erreur('Réservé à la coordinatrice.');
      db.journal = db.journal.filter(function (j) { return j.id !== d.id; });
      return { changes: ['journal'] };
    },

    ajouterIdee: function (db, me, d) {
      exiger(db, me, d.projet_id, 'contributeur');
      var t = texte(d.texte, 2000);
      if (!t) erreur("L'idée est vide.");
      var statut = (estAdmin(me) && d.statut === 'À partager') ? 'À partager' : 'Idée';
      db.idees.push({ id: nouvelId('i'), projet_id: d.projet_id, date: maintenant(), auteur: me.nom, texte: t, statut: statut, partagee_le: '' });
      return { changes: ['idees'] };
    },

    statutIdee: function (db, me, d) {
      if (!estAdmin(me)) erreur('Réservé à la coordinatrice.');
      var i = trouver(db.idees, d.id);
      if (!i) erreur('Idée introuvable.');
      if (STATUTS_IDEE.indexOf(d.statut) < 0) erreur('Statut inconnu.');
      if (d.statut === 'À partager') {
        var p = trouver(db.projets, i.projet_id);
        if (!p || !oui(p.commun_thomas)) erreur("Ce projet n'est pas marqué comme commun avec Thomas : rien n'est partagé avec Benoît.");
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
        code = genererCode();
        p.code_hash = this._hash(code);
      }
      p.nom = nom;
      p.email = texte(d.email, 200);
      if (p.id !== me.id) p.actif = (d.actif === undefined || oui(d.actif)) ? 'oui' : 'non';
      if (d.nouveauCode && p.id !== me.id) { code = genererCode(); p.code_hash = this._hash(code); }
      return { changes: ['participants'], id: p.id, code: code };
    },

    definirAcces: function (db, me, d) {
      if (!estAdmin(me)) erreur('Réservé à la coordinatrice.');
      if (!trouver(db.participants, d.participant_id)) erreur('Participant introuvable.');
      if (!trouver(db.projets, d.projet_id)) erreur('Projet introuvable.');
      db.acces = db.acces.filter(function (a) { return !(a.participant_id === d.participant_id && a.projet_id === d.projet_id); });
      if (DROITS.indexOf(d.droit) >= 0) db.acces.push({ participant_id: d.participant_id, projet_id: d.projet_id, droit: d.droit });
      return { changes: ['acces'] };
    }
  };

  /**
   * Traite une requête.
   * @param db    {projets, participants, acces, journal, idees} (listes d'objets)
   * @param req   {code, action, donnees}
   * @param hash  fonction(code) -> empreinte
   * @return {reponse, changes}
   */
  function traiter(db, req, hash) {
    try {
      var me = identifier(db, req.code, hash);
      var fn = ACTIONS[req.action];
      if (!fn) erreur('Action inconnue.');
      var ctx = { _hash: hash };
      var r = fn.call(ctx, db, me, req.donnees || {});
      var rep = { ok: true, etat: etat(db, me) };
      if (r.code) rep.code = r.code;
      if (r.id) rep.id = r.id;
      return { reponse: rep, changes: r.changes || [] };
    } catch (e) {
      return { reponse: { ok: false, erreur: e.utilisateur ? e.message : 'Erreur interne : ' + e.message }, changes: [] };
    }
  }

  return { TABLES: TABLES, traiter: traiter, genererCode: genererCode };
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
