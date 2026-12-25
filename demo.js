// Mode démo : données fictives, gardées en mémoire dans l'onglet seulement.
window.ProActifDemo = (function () {
  function h(code) { return 'demo:' + String(code).toUpperCase().replace(/\s/g, ''); }
  var j = function (n) { var d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  var t = function (n) { return new Date(Date.now() - 864e5 * n).toISOString(); };
  function svg64(titre, couleur) {
    var s = '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="420"><rect width="600" height="420" fill="#20242a"/>' +
      '<circle cx="300" cy="210" r="120" fill="' + couleur + '" opacity=".8"/><text x="300" y="400" fill="#fff" font-family="Arial" font-size="26" text-anchor="middle">' + titre + '</text></svg>';
    return btoa(s);
  }
  var fichiersDemo = { 'drv-1': svg64('Figure 1 (exemple)', '#257de0'), 'drv-2': svg64('Figure 2 (exemple)', '#00b894') };
  var stockage = {
    enregistrer: function (nom, mime, b64) { var id = 'drv-' + Math.random().toString(36).slice(2); fichiersDemo[id] = b64; return id; },
    lire: function (id) { return fichiersDemo[id] || ''; }
  };
  var db = {
    projets: [
      { id: 'p-a', titre: 'Étude A : IA et radiographies', titre_long: 'Performance d’un outil d’IA pour la détection des fractures en radiographie : étude rétrospective monocentrique (exemple)', type: 'Étude originale', statut: 'Démarches éthiques', etape: 'Formulaire du comité prêt, à relire', description: 'Projet fictif pour la démonstration.', porteur: 'Coordinatrice', commun_thomas: 'oui', aveugle: 'oui', liens: 'Dossier Drive | https://example.org/drive', synthese: '', epingle: 'oui', ordre: '1', maj: t(1) },
      { id: 'p-b', titre: 'Thèse B : mesure automatique', titre_long: 'Mesure automatique de la hauteur patellaire : concordance avec la mesure manuelle (exemple)', type: 'Thèse / mémoire', statut: 'En révision', etape: 'Réponse aux reviewers en cours', description: 'Autre projet fictif, indépendant du premier.\n\n- Objectif : concordance IA / lecteurs\n- 150 genoux', porteur: 'Interne B', commun_thomas: 'non', aveugle: 'non', liens: '', synthese: 'Les mesures automatiques montrent une bonne concordance dans la littérature.\n\n- Peu d’études en conditions réelles\n- Variabilité inter-lecteurs élevée pour l’indice de Caton-Deschamps', epingle: 'non', ordre: '2', maj: t(2) },
      { id: 'p-c', titre: 'Revue C : tumeurs osseuses', type: 'Revue sur commande', statut: 'Rédaction', etape: 'Plan validé', description: '', porteur: 'Coordinatrice', commun_thomas: 'non', aveugle: 'non', liens: '', synthese: '', epingle: 'non', ordre: '3', maj: t(70) },
      { id: 'p-d', titre: 'Étude D : publiée', type: 'Étude originale', statut: 'Publié', etape: 'Publié en 2025', description: '', porteur: 'Coordinatrice', commun_thomas: 'non', aveugle: 'non', liens: '', synthese: '', epingle: 'non', ordre: '4', maj: t(200) }
    ],
    participants: [
      { id: 'u-mp', nom: 'Coordinatrice (démo)', email: '', role: 'admin', code_hash: h('COORD-DEMO'), actif: 'oui' },
      { id: 'u-b', nom: 'Interne B (démo)', email: '', role: 'participant', code_hash: h('INTERNE-DEMO'), actif: 'oui' }
    ],
    acces: [{ participant_id: 'u-b', projet_id: 'p-b', droit: 'contributeur' }],
    auteurs: [
      { id: 'au1', projet_id: 'p-b', ordre: '1', nom: 'Interne B', affiliation: 'Service d’imagerie, hôpital X', role: 'Premier auteur', participant_id: 'u-b', email: '' },
      { id: 'au2', projet_id: 'p-b', ordre: '2', nom: 'Co-auteur D', affiliation: 'Hôpital Y', role: 'Co-auteur', participant_id: '', email: '' },
      { id: 'au3', projet_id: 'p-b', ordre: '3', nom: 'Coordinatrice', affiliation: 'Service d’imagerie, hôpital X', role: 'Auteur correspondant', participant_id: 'u-mp', email: '' }
    ],
    documents: [
      { id: 'd1', projet_id: 'p-b', categorie: 'Protocole', titre: 'Protocole v2', lien: 'https://example.org/protocole', version: 'v2', date: j(-120), fichier_id: '', ajoute_par: 'u-mp' },
      { id: 'd2', projet_id: 'p-b', categorie: 'Reviews', titre: 'Commentaires des reviewers', lien: 'https://example.org/reviews', version: '', date: j(-30), fichier_id: '', ajoute_par: 'u-mp' }
    ],
    soumissions: [
      { id: 's1', projet_id: 'p-b', revue: 'Revue Alpha', impact: '4.7', reference: 'ALP-00123', date_soumission: j(-150), decision: 'Refus après review', date_decision: j(-100), notes: '2 reviewers.' },
      { id: 's2', projet_id: 'p-b', revue: 'Revue Beta', impact: '3.3', reference: 'BET-0456', date_soumission: j(-80), decision: 'Révision majeure', date_decision: j(-30), notes: '' }
    ],
    cibles: [
      { id: 'c1', projet_id: 'p-b', rang: '1', revue: 'Revue Alpha', impact: '4.7', scope: 'Imagerie générale, articles originaux', notes: '', statut: 'Tentée' },
      { id: 'c2', projet_id: 'p-b', rang: '2', revue: 'Revue Beta', impact: '3.3', scope: 'Radiologie, IA', notes: '', statut: 'Tentée' },
      { id: 'c3', projet_id: 'p-b', rang: '3', revue: 'Revue Gamma', impact: '2.1', scope: 'Ostéo-articulaire', notes: 'Si refus', statut: 'À tenter' }
    ],
    echeances: [
      { id: 'e1', projet_id: 'p-b', evenement: 'Retour de la révision', nature: 'Révision', date: j(12), statut: 'À faire', notes: '', source: 'Mail', lien: '' },
      { id: 'e2', projet_id: 'p-a', evenement: 'Envoi au comité', nature: 'Comité / éthique', date: j(4), statut: 'À faire', notes: '', source: 'Manuel', lien: '' },
      { id: 'e3', projet_id: 'p-c', evenement: 'Rendre la revue', nature: 'Manuscrit', date: j(-5), statut: 'À faire', notes: '', source: 'Mail', lien: '' },
      { id: 'e4', projet_id: '', evenement: 'Congrès Z : abstracts', nature: 'Abstract', date: j(35), statut: 'À faire', notes: 'Date à vérifier', source: 'Congrès', lien: '' }
    ],
    journal: [
      { id: 'j1', projet_id: 'p-a', date: t(3), auteur: 'Coordinatrice (démo)', type: 'Étape terminée', texte: 'Protocole V1 terminé.' },
      { id: 'j2', projet_id: 'p-b', date: t(1), auteur: 'Interne B (démo)', type: 'Proposition', texte: 'Ajouter une figure de synthèse ?' }
    ],
    idees: [{ id: 'i1', projet_id: 'p-a', date: t(0), auteur: 'Coordinatrice (démo)', texte: 'Ajouter un second lecteur junior.', statut: 'Idée', partagee_le: '' }],
    taches: [
      { id: 't1', projet_id: 'p-b', participant_id: 'u-b', titre: 'Refaire la figure 2 en 300 dpi', details: 'Format Springer, 2 colonnes.', echeance: j(6), statut: 'À faire', resultat: '', fichier_id: '', date_fin: '', maj: t(2) },
      { id: 't2', projet_id: 'p-b', participant_id: 'u-b', titre: 'Compléter le tableau 1', details: '', echeance: j(-3), statut: 'Terminée', resultat: 'Fait, voir le Drive.', fichier_id: '', date_fin: t(1), maj: t(1) }
    ],
    biblio: [
      { id: 'b1', projet_id: 'p-b', pmid: '', doi: '', titre: 'Étude de référence sur la hauteur patellaire (exemple)', auteurs: 'Auteur A, Auteur B, Auteur C, Auteur D', revue: 'Revue Alpha', annee: '2023', note: 'Méthode de référence.', inclus: 'oui', mien: 'non', ajoute_par: 'u-mp', date: t(10) },
      { id: 'b2', projet_id: 'p-b', pmid: '', doi: '', titre: 'Article à trier (exemple)', auteurs: 'Auteur E', revue: 'Revue Gamma', annee: '2021', note: '', inclus: 'non', mien: 'non', ajoute_par: 'u-b', date: t(4) }
    ],
    resultats: [
      { id: 'r1', projet_id: 'p-b', type: 'Tableau', titre: 'Tableau 1 : population', legende: 'Données fictives.', contenu: 'Variable\tGroupe A\tGroupe B\nÂge moyen\t54\t57\nFemmes (%)\t48\t51\nGenoux\t75\t75', format: 'barres', fichier_id: '', ordre: '1', maj: t(3) },
      { id: 'r2', projet_id: 'p-b', type: 'Graphe', titre: 'Concordance par lecteur', legende: 'CCI (fictif).', contenu: 'Lecteur\tIA\tManuel\nJunior\t0.91\t0.78\nSénior\t0.93\t0.88\nExpert\t0.94\t0.92', format: 'barres', fichier_id: '', ordre: '2', maj: t(3) },
      { id: 'r3', projet_id: 'p-b', type: 'Figure', titre: 'Figure 1', legende: 'Exemple de figure.', contenu: '', format: 'barres', fichier_id: 'f1', ordre: '3', maj: t(3) },
      { id: 'r4', projet_id: 'p-b', type: 'Figure', titre: 'Figure 2', legende: '', contenu: '', format: 'barres', fichier_id: 'f2', ordre: '4', maj: t(3) }
    ],
    fichiers: [
      { id: 'f1', projet_id: 'p-b', nom: 'figure1.svg', mime: 'image/svg+xml', drive_id: 'drv-1', taille: '1000', auteur: 'Coordinatrice (démo)', date: t(3) },
      { id: 'f2', projet_id: 'p-b', nom: 'figure2.svg', mime: 'image/svg+xml', drive_id: 'drv-2', taille: '1000', auteur: 'Coordinatrice (démo)', date: t(3) }
    ],
    article: [
      { id: 'a1', projet_id: 'p-b', version: '1', ordre: '1', section: 'Introduction', texte: 'La hauteur patellaire est mesurée de façon variable selon les lecteurs.\n\nNous avons évalué un outil de mesure automatique.', date: t(40), auteur: 'Coordinatrice (démo)', note: 'Premier jet' },
      { id: 'a2', projet_id: 'p-b', version: '1', ordre: '2', section: 'Results', texte: 'La concordance était bonne.', date: t(40), auteur: 'Coordinatrice (démo)', note: '' },
      { id: 'a3', projet_id: 'p-b', version: '2', ordre: '1', section: 'Introduction', texte: 'La hauteur patellaire est mesurée de façon très variable selon les lecteurs et les indices utilisés.\n\nNous avons évalué un outil de mesure automatique en pratique courante.', date: t(5), auteur: 'Coordinatrice (démo)', note: 'Après relecture' },
      { id: 'a4', projet_id: 'p-b', version: '2', ordre: '2', section: 'Results', texte: 'La concordance entre l’IA et les lecteurs était excellente (CCI 0,93).', date: t(5), auteur: 'Coordinatrice (démo)', note: '' }
    ],
    commentaires: [
      { id: 'k1', projet_id: 'p-b', version: '2', article_id: 'a3', extrait: 'en pratique courante', texte: 'Préciser le nombre de centres.', auteur: 'Interne B (démo)', auteur_id: 'u-b', date: t(2), statut: 'En attente', reponse: '' }
    ],
    demandes: [
      { id: 'q1', projet_id: 'p-b', type: 'Zita', auteur: 'Interne B (démo)', auteur_id: 'u-b', texte: 'Quel test pour comparer deux CCI ?', lien: '', statut: 'Traitée', reponse: 'Un test de comparaison de CCI (par bootstrap, par exemple). À valider avec la coordinatrice.', date: t(3), date_reponse: t(2) }
    ],
    publications: [
      { id: 'pub1', pmid: '', doi: '', titre: 'Publication fictive 1', auteurs: 'Coordinatrice D, Auteur A', revue: 'Revue Alpha', annee: '2025', type_pub: 'Article', rang: '1', nb_auteurs: '2', categorie: 'B', points: '24', source: 'Manuel', note: '' },
      { id: 'pub2', pmid: '', doi: '', titre: 'Publication fictive 2', auteurs: 'Auteur A, Auteur B, Coordinatrice D', revue: 'Revue Beta', annee: '2026', type_pub: 'Revue', rang: '3', nb_auteurs: '3', categorie: 'C', points: '16', source: 'Manuel', note: '' },
      { id: 'pub3', pmid: '', doi: '', titre: 'Publication fictive 3', auteurs: 'Auteur E, Coordinatrice D, Auteur F, Auteur G', revue: 'Revue Gamma', annee: '2026', type_pub: 'Lettre', rang: '2', nb_auteurs: '4', categorie: '', points: '', source: 'Manuel', note: '' }
    ]
  };
  return {
    appeler: function (req) {
      var r = ProActifCore.traiter(db, req, h, stockage);
      return Promise.resolve(JSON.parse(JSON.stringify(r.reponse)));
    }
  };
})();
