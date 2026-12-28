// Mode démo : données fictives, gardées en mémoire dans l'onglet seulement. Les mails ne partent pas.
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
  var AFF_X = 'Service d’imagerie ostéo-articulaire, hôpital X, Paris', AFF_Y = 'Service de rhumatologie, hôpital Y';
  var db = {
    projets: [
      { id: 'p-a', titre: 'Étude A : IA et radiographies', titre_long: 'Performance d’un outil d’IA pour la détection des fractures en radiographie : étude rétrospective monocentrique (exemple)', type: 'Étude originale', statut: 'Démarches éthiques', etape: 'Formulaire du comité prêt, à relire', description: 'Projet fictif pour la démonstration.', porteur: 'MPT', commun_thomas: 'oui', aveugle: 'oui', liens: 'Dossier Drive | https://example.org/drive', synthese: '', epingle: 'oui', ordre: '1', maj: t(1),
        protocole_resume: '', protocole_lien: 'https://example.org/protocole-a', protocole_statut: 'Brouillon', protocole_version: '', protocole_valide_le: '', protocole_valide_par: '', poster_choix: '', poster_format_type: '', poster_congres: '', poster_format: '', revue_choisie: '', article_dossier: '' },
      { id: 'p-b', titre: 'Thèse B : mesure automatique', titre_long: 'Mesure automatique de la hauteur patellaire : concordance avec la mesure manuelle (exemple)', type: 'Thèse / mémoire', statut: 'En révision', etape: 'Réponse aux reviewers en cours', description: 'Autre projet fictif, indépendant du premier.\n\n- Objectif : concordance IA / lecteurs\n- 150 genoux', porteur: 'Interne B', commun_thomas: 'non', aveugle: 'non', liens: '', synthese: 'Les mesures automatiques montrent une bonne concordance dans la littérature.\n\n- Peu d’études en conditions réelles\n- Variabilité inter-lecteurs élevée pour l’indice de Caton-Deschamps', epingle: 'non', ordre: '2', maj: t(2),
        protocole_resume: '## Objectif\nÉvaluer la concordance entre la mesure automatique de la hauteur patellaire et la mesure manuelle de trois lecteurs.\n\n## Population\n- 150 radiographies de genou de profil, adultes\n- Exclusion : prothèse, fracture récente\n\n## Critère principal\nCoefficient de corrélation intraclasse (CCI) entre l’IA et chaque lecteur.\n\n## Analyse statistique\n- CCI (modèle à deux facteurs, accord absolu)\n- Bland-Altman\n- Seuil de significativité 5 %', protocole_lien: 'https://example.org/protocole-b', protocole_statut: 'Validé', protocole_version: '2', protocole_valide_le: j(-200), protocole_valide_par: 'MPT',
        poster_choix: 'oui', poster_format_type: 'Congrès', poster_congres: 'Congrès Z 2026', poster_format: 'EPOS numérique, 16:9, 10 diapositives au plus', revue_choisie: 'c2', article_dossier: 'https://example.org/soumission-b' },
      { id: 'p-c', titre: 'Revue C : tumeurs osseuses', type: 'Revue sur commande', statut: 'Rédaction', etape: 'Plan validé', description: '', porteur: 'MPT', commun_thomas: 'non', aveugle: 'non', liens: '', synthese: '', epingle: 'non', ordre: '3', maj: t(70), protocole_statut: 'Brouillon' },
      { id: 'p-d', titre: 'Étude D : publiée', type: 'Étude originale', statut: 'Publié', etape: 'Publié en 2025', description: '', porteur: 'MPT', commun_thomas: 'non', aveugle: 'non', liens: '', synthese: '', epingle: 'non', ordre: '4', maj: t(200), protocole_statut: 'Validé' }
    ],
    participants: [
      { id: 'u-mp', nom: 'MPT', email: 'mpt@example.org', role: 'admin', code_hash: h('MPT-DEMO'), actif: 'oui' },
      { id: 'u-b', nom: 'Interne B (démo)', email: 'interne.b@example.org', role: 'participant', code_hash: h('INTERNE-DEMO'), actif: 'oui' },
      { id: 'u-i', nom: 'Investigatrice I (démo)', email: 'invest.i@example.org', role: 'participant', code_hash: h('INVEST-DEMO'), actif: 'oui' }
    ],
    acces: [],
    contacts: [
      { id: 'ct1', nom: 'Interne B (démo)', email: 'interne.b@example.org', affiliation: AFF_X, participant_id: 'u-b', maj: t(30) },
      { id: 'ct2', nom: 'Co-auteur D', email: 'coauteur.d@example.org', affiliation: AFF_Y, participant_id: '', maj: t(30) },
      { id: 'ct3', nom: 'Investigatrice I (démo)', email: 'invest.i@example.org', affiliation: AFF_X, participant_id: 'u-i', maj: t(30) },
      { id: 'ct4', nom: 'Collaborateur T', email: 'collab.t@example.org', affiliation: AFF_X, participant_id: '', maj: t(30) },
      { id: 'ct5', nom: 'Marie-Pauline Talabard', email: 'mpt@example.org', affiliation: AFF_X, participant_id: 'u-mp', maj: t(30) }
    ],
    auteurs: [
      { id: 'au1', projet_id: 'p-b', ordre: '1', nom: 'Interne B (démo)', affiliation: AFF_X, role: 'Collaborateur', participant_id: 'u-b', email: 'interne.b@example.org', auteur: 'oui', contact_id: 'ct1' },
      { id: 'au2', projet_id: 'p-b', ordre: '2', nom: 'Co-auteur D', affiliation: AFF_Y, role: 'Co-auteur', participant_id: '', email: 'coauteur.d@example.org', auteur: 'oui', contact_id: 'ct2' },
      { id: 'au3', projet_id: 'p-b', ordre: '3', nom: 'Investigatrice I (démo)', affiliation: AFF_X, role: 'Investigateur secondaire', participant_id: 'u-i', email: 'invest.i@example.org', auteur: 'oui', contact_id: 'ct3' },
      { id: 'au4', projet_id: 'p-b', ordre: '4', nom: 'Marie-Pauline Talabard', affiliation: AFF_X, role: 'Investigateur principal', participant_id: 'u-mp', email: 'mpt@example.org', auteur: 'oui', contact_id: 'ct5' },
      { id: 'au5', projet_id: 'p-a', ordre: '1', nom: 'Marie-Pauline Talabard', affiliation: AFF_X, role: 'Investigateur principal', participant_id: 'u-mp', email: 'mpt@example.org', auteur: 'oui', contact_id: 'ct5' },
      { id: 'au6', projet_id: 'p-a', ordre: '2', nom: 'Collaborateur T', affiliation: AFF_X, role: 'Collaborateur', participant_id: '', email: 'collab.t@example.org', auteur: 'oui', contact_id: 'ct4' }
    ],
    documents: [
      { id: 'd1', projet_id: 'p-b', categorie: 'Manuscrit', titre: 'Manuscrit R1 (modifications suivies)', lien: 'https://example.org/manuscrit-r1', version: 'R1', date: j(-3), fichier_id: '', ajoute_par: 'u-mp', statut: 'Prêt' },
      { id: 'd2', projet_id: 'p-b', categorie: 'Réponse aux reviewers', titre: 'Réponse point par point', lien: 'https://example.org/reponse', version: 'R1', date: j(-3), fichier_id: '', ajoute_par: 'u-mp', statut: 'Brouillon' },
      { id: 'd3', projet_id: 'p-b', categorie: 'Figures', titre: 'Figures 1 à 3 (TIFF 300 dpi)', lien: 'https://example.org/figures', version: 'R1', date: j(-4), fichier_id: '', ajoute_par: 'u-mp', statut: 'Prêt' },
      { id: 'd4', projet_id: 'p-b', categorie: 'Poster', titre: 'Poster v1', lien: 'https://example.org/poster-v1', version: 'v1', date: j(-60), fichier_id: '', ajoute_par: 'u-mp', statut: 'Prêt' },
      { id: 'd5', projet_id: 'p-b', categorie: 'Poster', titre: 'Poster v2 (après remarques)', lien: 'https://example.org/poster-v2', version: 'v2', date: j(-50), fichier_id: '', ajoute_par: 'u-mp', statut: 'Prêt' },
      { id: 'd6', projet_id: 'p-b', categorie: 'Reviews', titre: 'Commentaires des reviewers', lien: 'https://example.org/reviews', version: '', date: j(-30), fichier_id: '', ajoute_par: 'u-mp', statut: 'Prêt' }
    ],
    soumissions: [
      { id: 's1', projet_id: 'p-b', revue: 'Revue Alpha', impact: '4.7', reference: 'ALP-00123', date_soumission: j(-150), decision: 'Refus après review', date_decision: j(-100), notes: '2 reviewers.', date_limite: '' },
      { id: 's2', projet_id: 'p-b', revue: 'Revue Beta', impact: '3.3', reference: 'BET-0456', date_soumission: j(-80), decision: 'Révision majeure', date_decision: j(-30), notes: '', date_limite: j(12) }
    ],
    cibles: [
      { id: 'c1', projet_id: 'p-b', rang: '1', revue: 'Revue Alpha', impact: '4.7', quartile: 'Q1', scope: 'Imagerie générale, articles originaux', notes: '', statut: 'Tentée', source: 'Zita', justification: 'Plus fort impact parmi les revues qui publient des études de concordance en IA ostéo-articulaire.' },
      { id: 'c2', projet_id: 'p-b', rang: '2', revue: 'Revue Beta', impact: '3.3', quartile: 'Q2', scope: 'Radiologie, IA', notes: '', statut: 'Choisie', source: 'Zita', justification: 'A publié 3 études proches en 2025 ; délai de première décision court.' },
      { id: 'c3', projet_id: 'p-b', rang: '3', revue: 'Revue Gamma', impact: '2.1', quartile: 'Q3', scope: 'Ostéo-articulaire', notes: 'Si refus', statut: 'Proposée', source: 'Manuel', justification: '' }
    ],
    echeances: [
      { id: 'e1', projet_id: 'p-b', evenement: 'Rendre la révision : Revue Beta', nature: 'Révision', date: j(12), statut: 'À faire', notes: 'Ajoutée automatiquement à la décision révision majeure.', source: 'Zita', lien: '', dernier_rappel: '' },
      { id: 'e2', projet_id: 'p-a', evenement: 'Envoi au comité', nature: 'Comité / éthique', date: j(4), statut: 'À faire', notes: '', source: 'Manuel', lien: '', dernier_rappel: '' },
      { id: 'e3', projet_id: 'p-c', evenement: 'Rendre la revue', nature: 'Manuscrit', date: j(-5), statut: 'À faire', notes: '', source: 'Mail', lien: '', dernier_rappel: '' },
      { id: 'e4', projet_id: '', evenement: 'Congrès Z : abstracts', nature: 'Abstract', date: j(35), statut: 'À faire', notes: 'Date à vérifier', source: 'Congrès', lien: '', dernier_rappel: '' }
    ],
    journal: [
      { id: 'j1', projet_id: 'p-a', date: t(3), auteur: 'MPT', type: 'Étape terminée', texte: 'Protocole V1 terminé.' },
      { id: 'j2', projet_id: 'p-b', date: t(200), auteur: 'MPT', type: 'Décision', texte: 'Protocole validé.' }
    ],
    idees: [],
    taches: [
      { id: 't1', projet_id: 'p-b', participant_id: 'u-b', titre: 'Refaire la figure 2 en 300 dpi', details: 'Format de la revue : 2 colonnes, TIFF.', echeance: j(6), statut: 'À faire', resultat: '', fichier_id: '', date_fin: '', maj: t(2), categorie: 'Rédaction', aide: '', dernier_rappel: '', attribuee_par: 'u-mp' },
      { id: 't2', projet_id: 'p-b', participant_id: 'u-b', titre: 'Compléter le tableau de recueil', details: '', echeance: j(-90), statut: 'Validée', resultat: 'Fait, voir le Drive.', fichier_id: '', date_fin: t(90), maj: t(90), categorie: 'Recueil / traitement des données', aide: '', dernier_rappel: '', attribuee_par: 'u-mp' },
      { id: 't3', projet_id: 'p-b', participant_id: 'u-b', titre: 'Répondre au point 3 du reviewer 2', details: 'Ajouter l’analyse par sous-groupe d’âge.', echeance: j(8), statut: 'Terminée', resultat: 'Paragraphe ajouté dans la réponse.', fichier_id: '', date_fin: t(1), maj: t(1), categorie: 'Rédaction', aide: '', dernier_rappel: '', attribuee_par: 'u-mp' }
    ],
    biblio: [
      { id: 'b1', projet_id: 'p-b', pmid: '', doi: '', titre: 'Étude de référence sur la hauteur patellaire (exemple)', auteurs: 'Auteur A, Auteur B, Auteur C, Auteur D', revue: 'Revue Alpha', annee: '2023', note: 'Méthode de référence.', inclus: 'oui', mien: 'non', ajoute_par: 'u-mp', date: t(10), impact: '4.7', source: 'Zita' },
      { id: 'b2', projet_id: 'p-b', pmid: '', doi: '', titre: 'Article du service sur la mesure automatique (exemple)', auteurs: 'Talabard MP, Auteur E', revue: 'Revue Gamma', annee: '2024', note: 'Même outil, autre articulation.', inclus: 'oui', mien: 'oui', ajoute_par: 'u-mp', date: t(10), impact: '2.1', source: 'Zita' },
      { id: 'b3', projet_id: 'p-b', pmid: '', doi: '', titre: 'Article ajouté à la main (exemple)', auteurs: 'Auteur F', revue: 'Revue Beta', annee: '2021', note: '', inclus: 'oui', mien: 'non', ajoute_par: 'u-b', date: t(4), impact: '', source: 'Manuel' }
    ],
    resultats: [
      { id: 'r1', projet_id: 'p-b', type: 'Tableau', titre: 'Tableau 1 : population', legende: 'Données fictives.', contenu: 'Variable\tGroupe A\tGroupe B\nÂge moyen\t54\t57\nFemmes (%)\t48\t51\nGenoux\t75\t75', format: 'barres', fichier_id: '', ordre: '1', maj: t(3) },
      { id: 'r2', projet_id: 'p-b', type: 'Graphe', titre: 'Concordance par lecteur', legende: 'CCI (fictif).', contenu: 'Lecteur\tIA\tManuel\nJunior\t0.91\t0.78\nSénior\t0.93\t0.88\nExpert\t0.94\t0.92', format: 'barres', fichier_id: '', ordre: '2', maj: t(3) },
      { id: 'r3', projet_id: 'p-b', type: 'Figure', titre: 'Figure 1', legende: 'Exemple de figure.', contenu: '', format: 'barres', fichier_id: 'f1', ordre: '3', maj: t(3) }
    ],
    fichiers: [
      { id: 'f1', projet_id: 'p-b', nom: 'figure1.svg', mime: 'image/svg+xml', drive_id: 'drv-1', taille: '1000', auteur: 'MPT', date: t(3), objet_id: '' },
      { id: 'f2', projet_id: 'p-b', nom: 'figure2.svg', mime: 'image/svg+xml', drive_id: 'drv-2', taille: '1000', auteur: 'Interne B (démo)', date: t(1), objet_id: 't3' }
    ],
    amendements: [
      { id: 'am1', projet_id: 'p-b', numero: '1', date: j(-150), motif: 'Ajout d’un troisième lecteur', resume: 'Un lecteur expert est ajouté pour l’analyse de concordance.', lien: 'https://example.org/amendement-1', statut: 'Validé', valide_le: j(-150), valide_par: 'MPT' }
    ],
    envois: [
      { id: 'en1', projet_id: 'p-b', type: 'Relecture', date: t(95), auteur: 'MPT', destinataires: 'Interne B (démo), Co-auteur D, Investigatrice I (démo)', lien: 'https://example.org/soumission-b', date_limite: j(-85), message: '' }
    ],
    article: [], commentaires: [],
    demandes: [
      { id: 'q1', projet_id: 'p-b', type: 'Zita', auteur: 'Interne B (démo)', auteur_id: 'u-b', texte: 'Quel test pour comparer deux CCI ?', lien: '', statut: 'Traitée', reponse: 'Un test de comparaison de CCI (par bootstrap, par exemple), comme le prévoit le protocole. À valider avec MPT.', date: t(3), date_reponse: t(2), tache_id: '', notifie: 'oui' },
      { id: 'q2', projet_id: 'p-b', type: 'Revue de littérature', auteur: 'MPT', auteur_id: 'u-mp', texte: 'Revue de littérature à partir du protocole validé.', lien: '', statut: 'Traitée', reponse: 'Synthèse et 2 articles ajoutés.', date: t(199), date_reponse: t(198), tache_id: '', notifie: 'oui' }
    ],
    publications: [
      { id: 'pub1', pmid: '', doi: '', titre: 'Publication fictive 1', auteurs: 'Talabard MP, Auteur A', revue: 'Revue Alpha', annee: '2025', type_pub: 'Article', rang: '1', nb_auteurs: '2', categorie: 'B', points: '24', source: 'Manuel', note: '' },
      { id: 'pub2', pmid: '', doi: '', titre: 'Publication fictive 2', auteurs: 'Auteur A, Auteur B, Talabard MP', revue: 'Revue Beta', annee: '2026', type_pub: 'Revue', rang: '3', nb_auteurs: '3', categorie: 'C', points: '16', source: 'Manuel', note: '' }
    ]
  };
  return {
    appeler: function (req) {
      var r = ProActifCore.traiter(db, req, h, stockage, location.origin + location.pathname);
      return Promise.resolve(JSON.parse(JSON.stringify(r.reponse)));
    }
  };
})();
