/**
 * L'adresse d'un diagnostic ne se change plus une fois posée.
 *
 * Un diagnostic est compté pour un bâtiment (lib/licence.ts) : s'il pouvait
 * changer d'adresse, un seul servirait à tous les bâtiments. Pour la changer,
 * on écrit au support, qui le fait depuis l'administration (routes/admin.ts).
 *
 * Ce qui reste permis sans le support : compléter ce qui est vide (un dossier
 * né d'un dépôt de plans attend son adresse du cartouche), et corriger la
 * casse, un accent ou une espace.
 */

export const CHAMPS_ADRESSE = ["address", "postalCode", "city", "canton"] as const;
export type ChampAdresse = (typeof CHAMPS_ADRESSE)[number];

export type AdresseDuDossier = Partial<Record<ChampAdresse, string | null | undefined>>;

/** Le texte tel qu'on le compare : sans accents, sans casse, sans ponctuation. */
function normaliser(v: string | null | undefined): string {
  return (v ?? "")
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Les champs de l'adresse qu'une modification changerait alors qu'ils sont
 * verrouillés. Vide : la modification peut passer.
 *
 * Un champ absent de la demande n'est pas touché. Tant que la rue est vide,
 * tout se complète (canton compris : posé d'office à la création, il n'était
 * qu'une supposition) ; ensuite, seul un champ encore vide se remplit.
 */
export function champsVerrouillesTouches(avant: AdresseDuDossier, demande: AdresseDuDossier): ChampAdresse[] {
  const sansRue = normaliser(avant.address) === "";
  return CHAMPS_ADRESSE.filter((champ) => {
    if (demande[champ] === undefined) return false;
    if (normaliser(demande[champ]) === normaliser(avant[champ])) return false;
    if (sansRue) return false;
    return normaliser(avant[champ]) !== "";
  });
}

export const MESSAGE_ADRESSE_VERROUILLEE =
  "L'adresse d'un diagnostic ne se modifie plus après sa création. Pour la changer, contactez le support.";
