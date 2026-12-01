/**
 * Alias des emails fictifs (fiche #157) : en pré-production, les emails partent pour de vrai
 * (Brevo), et les adresses fictives `@example.org` du jeu de données ne reçoivent rien. Avec la
 * variable SEED_EMAIL_ALIAS (réglée seulement chez Clever Cloud, jamais dans le dépôt), chaque
 * adresse fictive devient une sous-adresse de la boîte de test :
 *
 *   admin.demo@example.org → boite+admin-demo@exemple.test   (alias « boite@exemple.test »)
 *
 * Tous les emails arrivent ainsi dans une seule boîte, triés par compte fictif, sans qu'aucune
 * adresse réelle n'apparaisse dans le code. Sans la variable, rien ne change (local, CI).
 */

const FICTIVE = /^([^@\s]+)@example\.org$/i;
const ALIAS = /^([^@\s+]+)@([^@\s]+\.[^@\s]+)$/;

/** Partie locale et domaine de l'alias, ou null s'il n'a pas la forme d'une adresse email. */
export function parseEmailAlias(alias: string): { local: string; domain: string } | null {
  const match = ALIAS.exec(alias.trim());
  return match ? { local: match[1]!, domain: match[2]!.toLowerCase() } : null;
}

/**
 * Adresse fictive redirigée vers l'alias ; toute autre adresse est rendue telle quelle.
 *
 * @example aliasEmail("alix.exemple@example.org", "boite@exemple.test") // "boite+alix-exemple@exemple.test"
 */
export function aliasEmail(email: string, alias: string): string {
  const fictive = FICTIVE.exec(email);
  const parsed = parseEmailAlias(alias);
  if (!fictive || !parsed) return email;
  const tag = fictive[1]!.toLowerCase().replace(/\./g, "-");
  return `${parsed.local}+${tag}@${parsed.domain}`;
}

/**
 * Applique l'alias à tout le jeu de données : comptes, foyers, comptes producteurs, demandes
 * d'adhésion, coordonnées des producteurs, email de contact des AMAP… Chaque texte qui est
 * exactement une adresse fictive est remplacé ; le reste (identifiants, dates) ne change pas.
 * Sans alias, le jeu de données est rendu tel quel.
 */
export function aliasSeedEmails<T>(data: T, alias: string | undefined): T {
  if (!alias?.trim()) return data;
  if (!parseEmailAlias(alias)) {
    throw new Error(
      "SEED_EMAIL_ALIAS doit être une adresse email (par exemple boite@exemple.test).",
    );
  }
  const walk = (value: unknown): unknown => {
    if (typeof value === "string") return aliasEmail(value, alias);
    if (Array.isArray(value)) return value.map(walk);
    if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
      return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, walk(v)]));
    }
    return value;
  };
  return walk(data) as T;
}
