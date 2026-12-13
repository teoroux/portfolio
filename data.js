// ============================================================
//  CONTENU DU PORTFOLIO
//  Ajouter un projet : copier un bloc { ... } et changer les champs.
//  - id     : nom court sans espace ni accent (adresse de la page)
//  - cat    : "Vidéo", "Photo", "Design" ou "Autre"
//  - date   : "AAAA-MM" (tri : le plus récent en premier)
//  - client : pour qui
//  - court  : la phrase sous la miniature
//  - texte  : paragraphes de la page du projet
//  - videos : [["identifiant YouTube", "titre"], ...]
//  - images : ["images/mon-projet-1.jpg", ...] (galerie ; la 1re sert de miniature)
//  - miniature : (facultatif) image précise pour la vignette
//  - mot    : mot affiché en attendant une image
// ============================================================
const CATEGORIES = ["Vidéo", "Photo", "Design", "Autre"];

const PROJETS = [
  {
    id: "amerique-du-sud",
    titre: "Amérique du Sud",
    cat: "Photo",
    date: "2026-03",
    client: "Projet personnel",
    court: "Un mois et demi de voyage au Pérou, au Brésil et au Costa Rica.",
    texte: [
      "Un court extrait du reportage photo réalisé pendant un mois et demi de voyage en Amérique du Sud : Pérou, Brésil et Costa Rica.",
      "Une sélection par pays. Faites défiler chaque série sur le côté pour voir les autres photos."
    ],
    videos: [],
    miniature: "images/amerique-du-sud/miniature.jpg",
    images: [],
    pays: [
      { nom: "Pérou", photos: [["images/amerique-du-sud/perou/01.jpg", 1600, 928], ["images/amerique-du-sud/perou/02.jpg", 1600, 915], ["images/amerique-du-sud/perou/03.jpg", 1600, 947], ["images/amerique-du-sud/perou/04.jpg", 1108, 1600], ["images/amerique-du-sud/perou/05.jpg", 1289, 1600], ["images/amerique-du-sud/perou/06.jpg", 1173, 1600], ["images/amerique-du-sud/perou/07.jpg", 1295, 1600], ["images/amerique-du-sud/perou/08.jpg", 920, 1600], ["images/amerique-du-sud/perou/09.jpg", 1066, 1600], ["images/amerique-du-sud/perou/10.jpg", 1298, 1600]] },
      { nom: "Brésil", photos: [["images/amerique-du-sud/bresil/01.jpg", 920, 1600], ["images/amerique-du-sud/bresil/02.jpg", 1012, 1600], ["images/amerique-du-sud/bresil/03.jpg", 1600, 913], ["images/amerique-du-sud/bresil/04.jpg", 975, 1600], ["images/amerique-du-sud/bresil/05.jpg", 1600, 920], ["images/amerique-du-sud/bresil/06.jpg", 1600, 1028], ["images/amerique-du-sud/bresil/07.jpg", 1600, 926], ["images/amerique-du-sud/bresil/08.jpg", 1600, 797], ["images/amerique-du-sud/bresil/09.jpg", 1364, 1600], ["images/amerique-du-sud/bresil/10.jpg", 1600, 1289]] },
      { nom: "Costa Rica", photos: [["images/amerique-du-sud/costa-rica/01.jpg", 1292, 1600], ["images/amerique-du-sud/costa-rica/02.jpg", 945, 1600], ["images/amerique-du-sud/costa-rica/03.jpg", 1600, 920], ["images/amerique-du-sud/costa-rica/04.jpg", 1600, 934], ["images/amerique-du-sud/costa-rica/05.jpg", 913, 1600], ["images/amerique-du-sud/costa-rica/06.jpg", 1600, 920], ["images/amerique-du-sud/costa-rica/07.jpg", 1600, 887], ["images/amerique-du-sud/costa-rica/08.jpg", 1600, 789], ["images/amerique-du-sud/costa-rica/09.jpg", 1600, 913], ["images/amerique-du-sud/costa-rica/10.jpg", 1600, 913]] }
    ]
  },
  {
    id: "photobooth",
    titre: "Photobooth",
    cat: "Autre",
    date: "2026-12",
    client: "Projet personnel",
    court: "Création d'un photobooth.",
    texte: ["Création d'un photobooth. Photos et description complète à venir."],
    videos: [], images: [], mot: "Photobooth"
  },
  {
    id: "stade-poitevin",
    titre: "Ambitions d'un club centenaire",
    cat: "Vidéo",
    date: "2023-11",
    client: "Stade Poitevin FC",
    court: "Documentaire sur l'histoire du Stade Poitevin.",
    texte: [
      "Un documentaire sur le Stade Poitevin, des années 90 à aujourd'hui : son parcours en Coupe de France, sa victoire face à l'AS Monaco, sa formation et ses ambitions.",
      "Livré avec trois teasers et une campagne d'affichage dans Poitiers."
    ],
    videos: [["1-j3IhDQ3hI", "Ambitions d'un club centenaire"]],
    images: []
  },
  {
    id: "vendanges-2023",
    titre: "Vendanges 2023",
    cat: "Photo",
    date: "2023-10",
    client: "Domaine Ampelidæ",
    court: "Reportage photo des vendanges au domaine Ampelidæ.",
    texte: [
      "Reportage sur les vendanges, d'août à octobre, au domaine Ampelidæ.",
      "Plus de 500 photos livrées pour les réseaux sociaux, la presse et le site web."
    ],
    videos: [], images: [], mot: "Vendanges"
  },
  {
    id: "salon-tatouage",
    titre: "Le Créateur",
    cat: "Vidéo",
    date: "2023-09",
    client: "Joseph Bottreau, tatoueur",
    court: "Clip pour un salon de tatouage.",
    texte: [
      "Une vidéo de rentrée pour le tatoueur Joseph Bottreau, en totale liberté créative : son salon installé en pleine nature, des ralentis, de l'IA et des textes d'Albert Camus."
    ],
    videos: [["yF5LWyvgkcM", "Le Créateur"]],
    images: []
  },
  {
    id: "ampelidae-videos",
    titre: "Vidéos Ampelidæ",
    cat: "Vidéo",
    date: "2023-06",
    client: "Domaine Ampelidæ",
    court: "Présentations, reels et interviews pour un domaine viticole.",
    texte: [
      "Une série de vidéos pour le domaine Ampelidæ : présentation de l'entreprise, reels Instagram et interviews de l'équipe."
    ],
    videos: [["tBHkcnOSIU8", "Métier Ampelidæ"], ["xQliIbBVLmg", "Vendanges manuelles"], ["wU11AMwSSfs", "Vendange"], ["Ege4_cYBYqk", "Chaîne de production"], ["_RQZ6-Ux4lg", "Château"]],
    images: []
  },
  {
    id: "fc-nevada",
    titre: "FC Nevada",
    cat: "Design",
    date: "2023-04",
    client: "FC Nevada, club de futsal",
    court: "Collection de sweats pour un club de futsal.",
    texte: [
      "Le FC Nevada est un club de futsal fondé entre amis, inspiré de la Renault Nevada.",
      "Je dessine ses sweats. La collection « Nevada Park » s'est vendue à près de 50 exemplaires et a financé un match de la saison."
    ],
    videos: [], images: [], mot: "Nevada"
  },
  {
    id: "gymnastique-futuroscope",
    titre: "Gymnastique rythmique",
    cat: "Photo",
    date: "2023-03",
    client: "Arena Futuroscope",
    court: "Shooting d'une compétition à l'Arena Futuroscope.",
    texte: ["Photos d'une compétition de gymnastique rythmique à l'Arena du Futuroscope."],
    videos: [], images: [], mot: "GR"
  },
  {
    id: "charte-ampelidae",
    titre: "Charte graphique Ampelidæ",
    cat: "Design",
    date: "2022-11",
    client: "Domaine Ampelidæ",
    court: "Affiches, étiquettes et dépliant pour un domaine viticole.",
    texte: [
      "Affiches des portes ouvertes du domaine, pour l'affichage, les cavistes et les réseaux sociaux.",
      "Étiquette de la gamme « Monsieur Pépin » : le chien du domaine dessiné en une ligne, avec un nœud papillon de couleur par cépage.",
      "Dépliant pour le lancement des visites guidées."
    ],
    videos: [], images: [], mot: "Ampelidæ"
  },
  {
    id: "football-jaunay",
    titre: "US Jaunay-Clan",
    cat: "Photo",
    date: "2022-12",
    client: "US Jaunay-Clan (USJM)",
    court: "Photos officielles d'un match pour le club et ses sponsors.",
    texte: [
      "Photos officielles d'un match de l'US Jaunay-Clan, juste avant la trêve hivernale, pour les réseaux sociaux du club et ses sponsors."
    ],
    videos: [], images: [], mot: "USJM"
  },
  {
    id: "logo-coussay",
    titre: "Logo du club de Coussay",
    cat: "Design",
    date: "2020-08",
    client: "Club de Coussay-en-Mirebeau",
    court: "Nouveau logo pour un club de foot, autour de son château.",
    texte: [
      "Refonte du logo de 1993 du club de Coussay-en-Mirebeau : la tour du château dans un blason rond et simple, avec le nom de la ville et l'année de fondation.",
      "Deux versions, rouge et blanche, utilisées sur les sweats, les maillots d'entraînement et le maillot de match."
    ],
    videos: [], images: [], mot: "Coussay"
  }
];

// ---- Outils partagés ----
PROJETS.sort((a, b) => b.date.localeCompare(a.date));
const MOIS = ["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];
const annee = p => p.date.slice(0, 4);
const miniature = p => p.miniature || (p.images.length ? p.images[0]
  : p.videos.length ? `https://i.ytimg.com/vi/${p.videos[0][0]}/hqdefault.jpg` : null);
const visuel = (p, lazy = true) => {
  const src = miniature(p);
  return src
    ? `<img src="${src}" alt="" ${lazy ? 'loading="lazy"' : ''}>`
    : `<span class="mot">${p.mot}</span>`;
};
