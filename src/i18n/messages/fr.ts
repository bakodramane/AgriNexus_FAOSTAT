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
    pinUnavailable: 'Ce lien renvoie à la publication de données {{pinned}}, qui n’est pas disponible. La publication {{loaded}} est affichée à la place\u202f; les valeurs peuvent différer.',
    dismiss: 'Fermer',
  },
  data: {
    loading: 'Chargement de la publication de données…',
    none: 'Aucune publication de données n’est encore disponible\u202f; aucune donnée n’est affichée.',
    staleRelease: 'Une publication de données plus récente n’a pas pu être chargée. La publication {{id}} reste affichée.',
    errors: {
      network: 'Les données n’ont pas pu être téléchargées. Vérifiez votre connexion, puis rechargez la page.',
      http: 'Aucune publication de données n’est encore disponible\u202f; aucune donnée n’est affichée.',
      integrity: 'Un fichier de données ne correspond pas à son empreinte publiée\u202f; il n’a pas été utilisé. Rechargez la page\u202f; si le problème persiste, une nouvelle publication est en cours.',
      invalid: 'Un fichier de données n’a pas pu être lu\u202f; il n’a pas été utilisé.',
      mixed_release: 'Des fichiers de deux publications de données différentes ont été trouvés\u202f; aucun n’a été utilisé. Rechargez la page.',
      unsupported_version: 'Cette publication de données nécessite une version plus récente d’AgriNexus. Rechargez la page.',
      insecure_context: 'Les fichiers de données ne peuvent être vérifiés que par une connexion sécurisée (https)\u202f; aucune donnée n’est affichée.',
      not_in_release: 'Ces données ne font pas partie de la publication chargée.',
      aborted: 'La requête a été annulée.',
    },
    releaseHeading: 'Publication de données',
    releaseLabel: 'Publication',
    builtLabel: 'Construite le',
    countsLabel: 'Contenu',
    counts: '{{series}} séries, {{geographies}} zones géographiques, {{observations}} observations',
    synthetic: 'Cette publication contient des données fictives destinées au développement et aux tests. Ses chiffres ne sont pas des statistiques réelles.',
    sourcesHeading: 'Sources et dates de référence',
    sourceName: '{{name}}\u00a0:',
    sourceEdition: 'édition {{edition}}',
    sourceRetrieved: 'récupérée le {{date}}',
    sourceLicence: 'licence {{licence}}',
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
