/**
 * Réseaux sociaux d'une AMAP (fiche #175, ADR 0055) : une adresse facultative par réseau,
 * affichée en icône dans le pied de page du site public.
 *
 * Pourquoi contrôler le domaine : l'icône Facebook doit mener à Facebook. Une faute de frappe
 * (ou un lien piégé) vers un autre site serait trompeuse pour les visiteurs.
 */

export const SOCIAL_NETWORKS = ["facebook", "instagram", "youtube"] as const;
export type SocialNetwork = (typeof SOCIAL_NETWORKS)[number];

/** Adresse par réseau ; un réseau absent n'a pas d'icône. */
export type SocialLinks = Partial<Record<SocialNetwork, string>>;

/** Domaines permis par réseau (sous-domaines compris : www., m., fr-fr.…). */
const DOMAINS: Record<SocialNetwork, readonly string[]> = {
  facebook: ["facebook.com", "fb.com", "fb.me"],
  instagram: ["instagram.com"],
  youtube: ["youtube.com", "youtu.be"],
};

const MAX_URL_LENGTH = 300;

export type SocialLinkProblem = { field: SocialNetwork; problem: "invalid" };

/**
 * Vérifie une adresse : `https://`, sur un domaine du réseau, 300 caractères au plus.
 *
 * @example isSocialLink("facebook", "https://www.facebook.com/amap") // true
 * @example isSocialLink("facebook", "https://facebook.com.exemple.org") // false
 */
export function isSocialLink(network: SocialNetwork, value: string): boolean {
  if (value.length > MAX_URL_LENGTH) return false;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return false;
  const host = url.hostname.toLowerCase();
  return DOMAINS[network].some((domain) => host === domain || host.endsWith(`.${domain}`));
}

/**
 * Contrôle et prépare les adresses saisies : espaces retirés, champ vide = pas de réseau.
 * Renvoie les adresses à enregistrer, ou les champs à corriger.
 */
export function checkSocialLinks(input: Partial<Record<SocialNetwork, string>>): {
  links: SocialLinks;
  problems: SocialLinkProblem[];
} {
  const links: SocialLinks = {};
  const problems: SocialLinkProblem[] = [];
  for (const network of SOCIAL_NETWORKS) {
    const value = (input[network] ?? "").trim();
    if (value === "") continue;
    if (isSocialLink(network, value)) links[network] = value;
    else problems.push({ field: network, problem: "invalid" });
  }
  return { links, problems };
}

/**
 * Réseaux à afficher, dans l'ordre, d'après la colonne enregistrée : une adresse qui ne passe
 * plus le contrôle (donnée ancienne ou modifiée à la main) n'est pas affichée.
 */
export function visibleSocialLinks(
  stored: unknown,
): Array<{ network: SocialNetwork; url: string }> {
  if (typeof stored !== "object" || stored === null) return [];
  const raw = stored as Record<string, unknown>;
  return SOCIAL_NETWORKS.flatMap((network) => {
    const url = raw[network];
    return typeof url === "string" && isSocialLink(network, url) ? [{ network, url }] : [];
  });
}
