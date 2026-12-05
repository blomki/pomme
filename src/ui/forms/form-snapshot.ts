/**
 * Empreinte d'un formulaire (ADR 0063) : une chaîne qui ne dépend que des valeurs saisies. Deux
 * états qui affichent la même chose ont la même empreinte, même si les clés d'un objet ne sont
 * pas dans le même ordre ou si un ensemble (`Set`) a été rempli dans un autre ordre. On compare
 * l'empreinte actuelle à celle du dernier enregistrement pour savoir s'il reste quelque chose à
 * enregistrer.
 */
export function formSnapshot(value: unknown): string {
  return JSON.stringify(normalize(value));
}

function normalize(value: unknown): unknown {
  if (value instanceof Date) return value.toISOString();
  if (value instanceof Set) {
    return [...value].map(normalize).sort((a, b) => compare(JSON.stringify(a), JSON.stringify(b)));
  }
  if (value instanceof Map) {
    return normalize(Object.fromEntries([...value].map(([k, v]) => [String(k), v])));
  }
  if (Array.isArray(value)) return value.map(normalize);
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.keys(value)
        .sort(compare)
        .map((key) => [key, normalize((value as Record<string, unknown>)[key])]),
    );
  }
  // `undefined` disparaît de JSON.stringify dans un objet : on le confond avec « absent ».
  return value;
}

const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
