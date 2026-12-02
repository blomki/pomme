/**
 * Réseaux sociaux d'une AMAP (story H6), affichés en icônes dans le pied de page du site public.
 * Trois adresses facultatives, réglées par un admin. Une adresse vide n'affiche pas d'icône.
 *
 * Pourquoi contrôler le domaine : le lien part du site de l'AMAP, sous une icône Facebook ; il
 * doit mener à Facebook, pas ailleurs (faute de frappe, ou lien piégé après un compte piraté).
 */

export const SOCIAL_NETWORKS = ["facebook", "instagram", "youtube"] as const;
export type SocialNetwork = (typeof SOCIAL_NETWORKS)[number];

export type SocialLinks = Partial<Record<SocialNetwork, string>>;

/** Domaines acceptés pour chaque réseau (le domaine lui-même ou un de ses sous-domaines). */
export const SOCIAL_DOMAINS: Record<SocialNetwork, readonly string[]> = {
  facebook: ["facebook.com", "fb.com"],
  instagram: ["instagram.com"],
  youtube: ["youtube.com", "youtu.be"],
};

export const MAX_SOCIAL_LINK_LENGTH = 300;

export type SocialLinkProblem = "not_https" | "wrong_domain" | "too_long" | "invalid";
export type SocialLinksProblem = { field: SocialNetwork; problem: SocialLinkProblem };

/**
 * Vérifie une adresse : `https://`, sans identifiant ni mot de passe, sur un domaine du réseau
 * (« https://www.facebook.com/monamap » pour Facebook). Renvoie null si elle convient.
 */
export function checkSocialLink(network: SocialNetwork, url: string): SocialLinkProblem | null {
  if (url.length > MAX_SOCIAL_LINK_LENGTH) return "too_long";
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return "invalid";
  }
  if (parsed.protocol !== "https:") return "not_https";
  if (parsed.username || parsed.password) return "invalid";
  const host = parsed.hostname.toLowerCase();
  const allowed = SOCIAL_DOMAINS[network].some(
    (domain) => host === domain || host.endsWith(`.${domain}`),
  );
  return allowed ? null : "wrong_domain";
}

/**
 * Adresses envoyées par le formulaire « Réseaux sociaux » : espaces retirés, vides oubliées,
 * chacune contrôlée. Un réseau inconnu est ignoré.
 */
export function parseSocialLinks(
  input: Partial<Record<string, unknown>>,
): { links: SocialLinks } | { problems: SocialLinksProblem[] } {
  const links: SocialLinks = {};
  const problems: SocialLinksProblem[] = [];
  for (const network of SOCIAL_NETWORKS) {
    const raw = input[network];
    const url = typeof raw === "string" ? raw.trim() : "";
    if (url === "") continue;
    const problem = checkSocialLink(network, url);
    if (problem) problems.push({ field: network, problem });
    else links[network] = url;
  }
  return problems.length > 0 ? { problems } : { links };
}

/**
 * Liens à afficher, dans l'ordre des réseaux. Les adresses enregistrées sont relues avec la même
 * règle : une adresse devenue invalide (saisie avant ce contrôle) n'est pas affichée.
 */
export function visibleSocialLinks(
  stored: unknown,
): Array<{ network: SocialNetwork; url: string }> {
  if (typeof stored !== "object" || stored === null) return [];
  const links = stored as Record<string, unknown>;
  return SOCIAL_NETWORKS.flatMap((network) => {
    const url = links[network];
    return typeof url === "string" && url !== "" && checkSocialLink(network, url) === null
      ? [{ network, url }]
      : [];
  });
}
