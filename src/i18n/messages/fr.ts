// Messages de l’interface en français. Typographie : espace insécable (U+00A0) avant « : »,
// espace fine insécable (U+202F) avant « ; ! ? », apostrophe typographique (’).
import type { Messages } from './en';

export const fr: Messages = {
  app: {
    name: 'AgriNexus',
    subtitle: 'Explorer le potentiel des données FAOSTAT',
  },
  shell: {
    noRelease: 'En construction\u00a0: aucune publication de données n’est encore chargée.',
    officialPrefix: 'Pour les statistiques officielles, consultez',
    officialSuffix: '.',
    officialLinkLabel: 'FAOSTAT',
  },
  language: {
    label: 'Langue',
    names: { en: 'English', fr: 'Français' },
  },
  disclaimer: {
    text: 'AgriNexus est un projet indépendant et open source de {{developer}}. Ce n’est pas un produit officiel de l’Organisation des Nations Unies pour l’alimentation et l’agriculture (FAO) ni des Nations Unies, et il n’est pas approuvé par elles.',
  },
  value: {
    missing: 'Aucune donnée',
    suppressed: 'Supprimé par l’éditeur',
    notApplicable: 'Sans objet',
    censoredNote: 'Publié sous la forme {{raw}}\u00a0: seuil de déclaration, et non valeur exacte',
  },
  units: {
    percentagePoints: 'pt',
  },
};
