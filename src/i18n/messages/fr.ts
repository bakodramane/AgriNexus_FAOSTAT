// Messages de l’interface en français. Typographie : espace insécable (U+00A0) avant « : »,
// espace fine insécable (U+202F) avant « ; ! ? », apostrophe typographique (’).
import type { Messages } from './en';

export const fr: Messages = {
  app: {
    name: 'AgriNexus',
    subtitle: 'Explorer le potentiel des données FAOSTAT',
  },
  shell: {
    skipToMain: 'Aller au contenu principal',
    navLabel: 'Modules',
    notBuilt: 'Ce module n’est pas encore construit. Aucune donnée n’est affichée d’ici là.',
    noRelease: 'En construction\u00a0: aucune publication de données n’est encore chargée.',
    officialPrefix: 'Pour les statistiques officielles, consultez',
    officialSuffix: '.',
    officialLinkLabel: 'FAOSTAT',
  },
  modules: {
    overview: 'Vue d’ensemble',
    agriculture: 'Agriculture',
    'food-security': 'Sécurité alimentaire',
    trade: 'Commerce',
    climate: 'Climat et environnement',
    compare: 'Comparer',
    profile: 'Profil de pays',
    catalogue: 'Catalogue des données',
    build: 'Construire un indicateur',
  },
  link: {
    ignored: 'Certains paramètres de ce lien n’ont pas été reconnus et ont été ignorés\u00a0: {{keys}}.',
    unsupportedVersion: 'Ce lien a été créé pour une autre version d’AgriNexus\u202f; ses paramètres ont donc été ignorés.',
    tooLong: 'Ce lien est trop long pour être lu\u202f; ses paramètres ont donc été ignorés.',
    dismiss: 'Fermer',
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
