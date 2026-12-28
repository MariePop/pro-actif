/* CAP-Recherche — graphiques (HTML/SVG légers, sans bibliothèque). */
PA.G = (function () {
  'use strict';
  var esc = PA.esc;
  var MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

  // Infobulle : tout élément porteur de data-info="ligne 1|ligne 2" en affiche une.
  document.addEventListener('pointermove', function (ev) {
    var el = ev.target.closest && ev.target.closest('[data-info]');
    PA.infobulle(ev, el ? el.getAttribute('data-info').split('|') : null);
  });
  document.addEventListener('focusin', function (ev) {
    var el = ev.target.closest && ev.target.closest('[data-info]');
    if (!el) return;
    var r = el.getBoundingClientRect();
    PA.infobulle({ clientX: r.right, clientY: r.bottom }, el.getAttribute('data-info').split('|'));
  });
  document.addEventListener('focusout', function () { PA.infobulle(null, null); });
  function info(lignes) { return ' data-info="' + esc(lignes.filter(Boolean).join('|')) + '" tabindex="0"'; }

  // Étapes du projet (avancement)
  function etapes(p) {
    var i = PA.rangEtape(p.statut), refus = p.statut === 'Refusé — à resoumettre', pause = p.statut === 'En pause';
    return '<ol class="etapes' + (pause ? ' en-pause' : '') + '">' + PA.ETAPES.map(function (e, k) {
      var cls = k < i ? 'fait' : k === i ? (refus ? 'actuel refus' : 'actuel') : '';
      var nom = k === i && refus ? 'Refusé, à resoumettre' : e;
      return '<li class="' + cls + '"' + info([nom, k < i ? 'Étape passée' : k === i ? 'Étape actuelle' : 'À venir']) + '><span class="pastille"></span><span class="nom">' + esc(nom) + '</span></li>';
    }).join('') + '</ol>' + (pause ? '<p class="muted petit">Projet en pause.</p>' : '');
  }

  // Barres horizontales simples (une seule série)
  function barresH(donnees, opts) {
    opts = opts || {};
    var max = Math.max.apply(null, donnees.map(function (d) { return d.valeur; }).concat([1]));
    return '<div class="barres-h">' + donnees.map(function (d) {
      return '<div class="bh-ligne"' + (d.filtre ? ' data-filtre-etape="' + esc(d.filtre) + '"' : '') + info([d.nom, d.valeur + ' ' + (opts.unite || ''), d.detail]) + '>' +
        '<span class="bh-nom">' + esc(d.nom) + '</span>' +
        '<span class="bh-piste"><span class="bh-barre" style="width:' + (d.valeur ? Math.max(2, d.valeur / max * 100) : 0) + '%"></span></span>' +
        '<span class="bh-val">' + d.valeur + '</span></div>';
    }).join('') + '</div>';
  }

  // Barres verticales par année
  function barresV(donnees, opts) {
    opts = opts || {};
    var max = Math.max.apply(null, donnees.map(function (d) { return d.valeur; }).concat([1]));
    return '<div class="barres-v">' + donnees.map(function (d) {
      return '<div class="bv-col"' + info([d.nom, d.valeur + ' ' + (opts.unite || ''), d.detail]) + '>' +
        '<span class="bv-val">' + (d.valeur || '') + '</span>' +
        '<span class="bv-barre" style="height:' + (d.valeur ? Math.max(2, d.valeur / max * 100) : 0) + '%"></span>' +
        '<span class="bv-nom">' + esc(d.nom) + '</span></div>';
    }).join('') + '</div>';
  }

  function etatEcheance(date) {
    var j = PA.joursAvant(date);
    if (j === null) return 'neutre';
    return j < 0 ? 'retard' : j <= 30 ? 'proche' : 'loin';
  }
  var LIB_ETAT = { retard: 'Dépassée', proche: 'Dans moins de 30 jours', loin: 'Plus tard', neutre: '' };

  // Frise de plusieurs projets : une ligne par projet, échéances et soumissions sur le temps.
  function frise(lignes, debut, fin) {
    var t0 = debut.getTime(), t1 = fin.getTime();
    function x(d) { return Math.min(100, Math.max(0, (PA.enDate(d).getTime() - t0) / (t1 - t0) * 100)); }
    var ticks = '', d = new Date(debut.getFullYear(), debut.getMonth() + 1, 1);
    while (d < fin) {
      var px = (d.getTime() - t0) / (t1 - t0) * 100;
      ticks += '<span class="fr-tick" style="left:' + px + '%">' + MOIS[d.getMonth()] + (d.getMonth() === 0 ? ' ' + d.getFullYear() : '') + '</span>';
      d = new Date(d.getFullYear(), d.getMonth() + 1, 1);
    }
    var auj = (Date.now() - t0) / (t1 - t0) * 100;
    var h = '<div class="frise">' +
      '<div class="fr-ligne fr-axe"><span class="fr-nom"></span><span class="fr-piste">' + ticks + '<span class="fr-auj" style="left:' + auj + '%"><span>Aujourd’hui</span></span></span></div>';
    lignes.forEach(function (l) {
      var marques = l.marqueurs.map(function (m) {
        var hors = PA.enDate(m.date).getTime() < t0 ? ' hors-avant' : PA.enDate(m.date).getTime() > t1 ? ' hors-apres' : '';
        return '<span class="fr-m ' + m.genre + ' ' + (m.etat || '') + hors + '" style="left:' + x(m.date) + '%"' +
          info([m.libelle, PA.dateCourte(m.date, true) + (m.genre === 'echeance' ? ' · ' + PA.delai(m.date) : ''), m.detail]) + '></span>';
      }).join('');
      h += '<div class="fr-ligne" data-projet="' + esc(l.id) + '">' +
        '<span class="fr-nom"><span class="fr-titre">' + esc(l.nom) + '</span>' +
        '<span class="fr-prog"' + info([l.nom, l.statut, Math.round(l.progres * 100) + ' % des étapes']) + '><span style="width:' + Math.round(l.progres * 100) + '%"></span></span>' +
        (l.alerte ? '<span class="fr-alerte">' + esc(l.alerte) + '</span>' : '') + '</span>' +
        '<span class="fr-piste"><span class="fr-grille" style="left:' + auj + '%"></span>' + marques + '</span></div>';
    });
    h += '</div>' +
      '<div class="legende"><span><i class="fr-m echeance retard"></i>Échéance dépassée</span><span><i class="fr-m echeance proche"></i>Échéance &lt; 30 j</span>' +
      '<span><i class="fr-m echeance loin"></i>Échéance plus lointaine</span><span><i class="fr-m soumission"></i>Soumission / décision</span>' +
      '<span><i class="fr-m journal"></i>Activité (journal)</span><span><i class="auj"></i>Aujourd’hui</span></div>';
    return h;
  }

  // Lit un tableau collé depuis Excel (tabulations), CSV (; ou ,).
  function lireTableau(txt) {
    var lignes = String(txt || '').trim().split(/\r?\n/).filter(function (l) { return l.trim(); });
    if (!lignes.length) return [];
    var sep = lignes[0].indexOf('\t') >= 0 ? '\t' : (lignes[0].split(';').length > lignes[0].split(',').length ? ';' : ',');
    return lignes.map(function (l) { return l.split(sep).map(function (c) { return c.trim().replace(/^"|"$/g, ''); }); });
  }
  function tableauHtml(txt) {
    var t = lireTableau(txt);
    if (!t.length) return '<p class="muted petit">Tableau vide.</p>';
    return '<div class="defile"><table class="tableau donnees"><thead><tr>' + t[0].map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') +
      '</tr></thead><tbody>' + t.slice(1).map(function (l) {
        return '<tr>' + l.map(function (c, i) { return '<td' + (i && /^[-+]?[\d\s.,%]+$/.test(c) ? ' class="num"' : '') + '>' + esc(c) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>';
  }
  function num(c) { var n = parseFloat(String(c).replace(/\s/g, '').replace(',', '.').replace('%', '')); return isNaN(n) ? null : n; }

  // Graphe de données (1re colonne = catégories / abscisses, colonnes suivantes = séries)
  function grapheDonnees(txt, format) {
    var t = lireTableau(txt);
    if (t.length < 2 || t[0].length < 2) return '<p class="muted petit">Il faut au moins un en-tête et une ligne de données.</p>';
    var series = t[0].slice(1).slice(0, 6), cats = t.slice(1).map(function (l) { return l[0]; });
    var vals = series.map(function (s, j) { return t.slice(1).map(function (l) { return num(l[j + 1]); }); });
    var tout = [].concat.apply([], vals).filter(function (v) { return v !== null; });
    if (!tout.length) return '<p class="muted petit">Aucune valeur numérique.</p>';
    var max = Math.max.apply(null, tout.concat([0])), min = Math.min.apply(null, tout.concat([0]));
    var W = 640, H = 300, g = 44, b = 40, hPlot = H - b - 16, wPlot = W - g - 12;
    function y(v) { return 16 + (max - v) / ((max - min) || 1) * hPlot; }
    var grilleY = '', pas = (max - min) / 4;
    for (var k = 0; k <= 4; k++) {
      var v = min + pas * k, yy = y(v);
      grilleY += '<line x1="' + g + '" x2="' + (W - 12) + '" y1="' + yy + '" y2="' + yy + '" class="g-grille"/>' +
        '<text x="' + (g - 6) + '" y="' + (yy + 4) + '" class="g-axe" text-anchor="end">' + (Math.round(v * 100) / 100) + '</text>';
    }
    var largeurCat = wPlot / cats.length, marques = '';
    if (format === 'lignes') {
      vals.forEach(function (serie, j) {
        var pts = serie.map(function (v, i) { return v === null ? null : [g + largeurCat * (i + 0.5), y(v)]; });
        var d = pts.filter(Boolean).map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
        marques += '<path d="' + d + '" class="g-ligne s' + (j + 1) + '"/>';
        pts.forEach(function (p, i) {
          if (p) marques += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="4.5" class="g-point s' + (j + 1) + '"' + info([cats[i], series[j] + ' : ' + serie[i]]) + '/>';
        });
      });
    } else {
      var lb = Math.min(36, (largeurCat - 8) / series.length);
      vals.forEach(function (serie, j) {
        serie.forEach(function (v, i) {
          if (v === null) return;
          var x0 = g + largeurCat * i + (largeurCat - lb * series.length) / 2 + j * lb;
          var y0 = y(Math.max(v, 0)), y1 = y(Math.min(v, 0));
          marques += '<rect x="' + (x0 + 1) + '" y="' + y0 + '" width="' + Math.max(1, lb - 2) + '" height="' + Math.max(1, y1 - y0) + '" rx="3" class="g-barre s' + (j + 1) + '"' + info([cats[i], series[j] + ' : ' + v]) + '/>';
        });
      });
    }
    var etiquettes = cats.map(function (c, i) {
      return '<text x="' + (g + largeurCat * (i + 0.5)) + '" y="' + (H - b + 18) + '" class="g-axe" text-anchor="middle">' + esc(String(c).slice(0, 14)) + '</text>';
    }).join('');
    var legende = series.length > 1 ? '<div class="legende">' + series.map(function (s, j) { return '<span><i class="carre s' + (j + 1) + '"></i>' + esc(s) + '</span>'; }).join('') + '</div>' : '';
    return '<svg class="graphe" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(series.join(', ')) + '">' + grilleY +
      '<line x1="' + g + '" x2="' + (W - 12) + '" y1="' + y(0) + '" y2="' + y(0) + '" class="g-base"/>' + marques + etiquettes + '</svg>' + legende;
  }

  return { etapes: etapes, barresH: barresH, barresV: barresV, frise: frise, etatEcheance: etatEcheance, LIB_ETAT: LIB_ETAT,
    lireTableau: lireTableau, tableauHtml: tableauHtml, grapheDonnees: grapheDonnees, info: info };
})();
