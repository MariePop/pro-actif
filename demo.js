// Mode démo : données fictives, gardées en mémoire dans l'onglet seulement.
window.ProActifDemo = (function () {
  function h(code) { return 'demo:' + String(code).toUpperCase().replace(/\s/g, ''); }
  var j = function (n) { var d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  var db = {
    projets: [
      { id: 'p-a', titre: 'Étude A — IA et radiographies (exemple)', statut: 'Démarches éthiques', etape: 'Formulaire du comité prêt, à relire', echeance: j(9), echeance_libelle: 'Envoi au comité', description: 'Projet fictif pour la démonstration.', porteur: 'Coordinatrice', commun_thomas: 'oui', aveugle: 'oui', liens: 'https://example.org/protocole', maj: new Date().toISOString() },
      { id: 'p-b', titre: 'Thèse B — mesure automatique (exemple)', statut: 'Rédaction', etape: 'Article v2 après relecture', echeance: j(21), echeance_libelle: 'Soumission', description: 'Autre projet fictif, indépendant du premier.', porteur: 'Interne B', commun_thomas: 'non', aveugle: 'non', liens: '', maj: new Date().toISOString() },
      { id: 'p-c', titre: 'Atelier C — simulation (exemple)', statut: 'Idée', etape: 'Choisir un format simple', echeance: '', echeance_libelle: '', description: '', porteur: 'Étudiante C', commun_thomas: 'non', aveugle: 'non', liens: '', maj: new Date().toISOString() }
    ],
    participants: [
      { id: 'u-mp', nom: 'Coordinatrice (démo)', email: '', role: 'admin', code_hash: h('COORD-DEMO'), actif: 'oui' },
      { id: 'u-b', nom: 'Interne B (démo)', email: '', role: 'participant', code_hash: h('INVITE-DEMO'), actif: 'oui' }
    ],
    acces: [{ participant_id: 'u-b', projet_id: 'p-b', droit: 'contributeur' }],
    journal: [
      { id: 'j1', projet_id: 'p-a', date: new Date(Date.now() - 864e5 * 3).toISOString(), auteur: 'Coordinatrice (démo)', type: 'Étape terminée', texte: 'Protocole V1 terminé.' },
      { id: 'j2', projet_id: 'p-b', date: new Date(Date.now() - 864e5).toISOString(), auteur: 'Interne B (démo)', type: 'Proposition', texte: 'Ajouter une figure de synthèse ?' }
    ],
    idees: [
      { id: 'i1', projet_id: 'p-a', date: new Date().toISOString(), auteur: 'Coordinatrice (démo)', texte: 'Ajouter un second lecteur junior.', statut: 'Idée', partagee_le: '' }
    ]
  };
  return {
    appeler: function (req) {
      var r = ProActifCore.traiter(db, req, h);
      return Promise.resolve(JSON.parse(JSON.stringify(r.reponse)));
    }
  };
})();
