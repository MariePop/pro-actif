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
