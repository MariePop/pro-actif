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
