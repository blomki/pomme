import { eq } from "drizzle-orm";
import { cache } from "react";

import { getDatabase, type Database } from "@/db/client";
import { withAmapContext } from "@/db/context";
import { user } from "@/db/schema";
import { abbreviatedName, fullName } from "@/domain/person-name";
import { publicSiteSpacePath } from "@/domain/spaces";

import { getCurrentSession } from "./auth/session";
import { listMySpaces } from "./spaces";

/** La personne connectée qui visite le site public d'une AMAP (fiche #185). */
export type PublicViewer = {
  /** « Camille D. », sur le bouton en haut à droite. */
  shortName: string;
  /** « Camille Durand », pour les lecteurs d'écran. */
  fullName: string;
  /** Son espace : famille de cette AMAP, sinon son espace habituel. */
  href: string;
};

/**
 * Qui regarde le site public de l'AMAP `amapSlug` : null sans connexion.
 * `cache` : le gabarit (bouton du haut) et l'accueil (pancarte) la demandent dans la même
 * requête ; une seule lecture de la session et de la base.
 */
export const getPublicViewer = cache(async (amapSlug: string): Promise<PublicViewer | null> => {
  const session = await getCurrentSession();
  return session ? readPublicViewer(session.user.id, amapSlug) : null;
});

/** Nom et espace d'un compte, lus avec ses propres droits (il ne voit que sa ligne). */
export async function readPublicViewer(
  userId: string,
  amapSlug: string,
  db: Database = getDatabase(),
): Promise<PublicViewer | null> {
  const [account, { amapSpaces, isProducer }] = await Promise.all([
    withAmapContext(db, { amapId: null, userId }, async (tx) => {
      const [row] = await tx
        .select({
          firstName: user.firstName,
          lastName: user.lastName,
          preferredSpace: user.preferredSpace,
          isPlatformAdmin: user.isPlatformAdmin,
        })
        .from(user)
        .where(eq(user.id, userId));
      return row;
    }),
    listMySpaces(userId, db),
  ]);
  if (!account) return null;
  return {
    shortName: abbreviatedName(account.firstName, account.lastName),
    fullName: fullName(account.firstName, account.lastName),
    href: publicSiteSpacePath(
      amapSlug,
      amapSpaces,
      { isPlatformAdmin: account.isPlatformAdmin, isProducer },
      account.preferredSpace,
    ),
  };
}
