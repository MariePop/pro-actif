// Mode démo : données fictives, gardées en mémoire dans l'onglet seulement.
window.ProActifDemo = (function () {
  function h(code) { return 'demo:' + String(code).toUpperCase().replace(/\s/g, ''); }
  var j = function (n) { var d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  var t = function (n) { return new Date(Date.now() - 864e5 * n).toISOString(); };
  var db = {
    projets: [
      { id: 'p-a', titre: 'Étude A : IA et radiographies (exemple)', type: 'Étude originale', statut: 'Démarches éthiques', etape: 'Formulaire du comité prêt, à relire', description: 'Projet fictif pour la démonstration.', porteur: 'Coordinatrice', commun_thomas: 'oui', aveugle: 'oui', liens: 'https://example.org/protocole', maj: t(1) },
      { id: 'p-b', titre: 'Thèse B : mesure automatique (exemple)', type: 'Thèse / mémoire', statut: 'En révision', etape: 'Réponse aux reviewers en cours', description: 'Autre projet fictif, indépendant du premier.', porteur: 'Interne B', commun_thomas: 'non', aveugle: 'non', liens: '', maj: t(2) },
      { id: 'p-c', titre: 'Revue C : tumeurs osseuses (commande, exemple)', type: 'Revue sur commande', statut: 'Rédaction', etape: 'Plan validé', description: '', porteur: 'Coordinatrice', commun_thomas: 'non', aveugle: 'non', liens: '', maj: t(5) }
    ],
    participants: [
      { id: 'u-mp', nom: 'Coordinatrice (démo)', email: '', role: 'admin', code_hash: h('COORD-DEMO'), actif: 'oui' },
      { id: 'u-b', nom: 'Interne B (démo)', email: '', role: 'participant', code_hash: h('INVITE-DEMO'), actif: 'oui' }
    ],
    acces: [{ participant_id: 'u-b', projet_id: 'p-b', droit: 'contributeur' }],
    auteurs: [
      { id: 'au1', projet_id: 'p-b', ordre: '1', nom: 'Interne B', affiliation: 'Service d’imagerie, hôpital X', role: 'Premier auteur', participant_id: 'u-b', email: '' },
      { id: 'au2', projet_id: 'p-b', ordre: '2', nom: 'Co-auteur D', affiliation: 'Hôpital Y', role: 'Co-auteur', participant_id: '', email: '' },
      { id: 'au3', projet_id: 'p-b', ordre: '3', nom: 'Coordinatrice', affiliation: 'Service d’imagerie, hôpital X', role: 'Auteur correspondant', participant_id: 'u-mp', email: '' }
    ],
    documents: [
      { id: 'd1', projet_id: 'p-b', categorie: 'Protocole', titre: 'Protocole v2', lien: 'https://example.org/protocole', version: 'v2', date: j(-120) },
      { id: 'd2', projet_id: 'p-b', categorie: 'Article', titre: 'Manuscrit R1', lien: 'https://example.org/article', version: 'R1', date: j(-3) },
      { id: 'd3', projet_id: 'p-b', categorie: 'Reviews', titre: 'Commentaires des reviewers', lien: 'https://example.org/reviews', version: '', date: j(-30) }
    ],
    soumissions: [
      { id: 's1', projet_id: 'p-b', revue: 'Revue Alpha', impact: '4.7', reference: 'ALP-00123', date_soumission: j(-150), decision: 'Refus après review', date_decision: j(-100), notes: '2 reviewers.' },
      { id: 's2', projet_id: 'p-b', revue: 'Revue Beta', impact: '3.3', reference: 'BET-0456', date_soumission: j(-80), decision: 'Révision majeure', date_decision: j(-30), notes: '' }
    ],
    cibles: [
      { id: 'c1', projet_id: 'p-b', rang: '1', revue: 'Revue Alpha', impact: '4.7', notes: '', statut: 'Tentée' },
      { id: 'c2', projet_id: 'p-b', rang: '2', revue: 'Revue Beta', impact: '3.3', notes: '', statut: 'Tentée' },
      { id: 'c3', projet_id: 'p-b', rang: '3', revue: 'Revue Gamma', impact: '2.1', notes: 'Si refus', statut: 'À tenter' }
    ],
    echeances: [
      { id: 'e1', projet_id: 'p-b', evenement: 'Retour de la révision', nature: 'Révision', date: j(12), statut: 'À faire', notes: '' },
      { id: 'e2', projet_id: 'p-a', evenement: 'Envoi au comité', nature: 'Comité / éthique', date: j(4), statut: 'À faire', notes: '' },
      { id: 'e3', projet_id: '', evenement: 'Congrès Z : abstracts', nature: 'Abstract', date: j(35), statut: 'À faire', notes: 'Date à vérifier' }
    ],
    journal: [
      { id: 'j1', projet_id: 'p-a', date: t(3), auteur: 'Coordinatrice (démo)', type: 'Étape terminée', texte: 'Protocole V1 terminé.' },
      { id: 'j2', projet_id: 'p-b', date: t(1), auteur: 'Interne B (démo)', type: 'Proposition', texte: 'Ajouter une figure de synthèse ?' }
    ],
    idees: [
      { id: 'i1', projet_id: 'p-a', date: t(0), auteur: 'Coordinatrice (démo)', texte: 'Ajouter un second lecteur junior.', statut: 'Idée', partagee_le: '' }
    ]
  };
  return {
    appeler: function (req) {
      var r = ProActifCore.traiter(db, req, h);
      return Promise.resolve(JSON.parse(JSON.stringify(r.reponse)));
    }
  };
})();
