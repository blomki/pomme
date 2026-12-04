import { symmetricEncrypt } from "better-auth/crypto";
import { inArray } from "drizzle-orm";

import type { Database } from "../client";
import {
  adminTask,
  amap,
  amapProducer,
  amapRole,
  catalog,
  catalogItem,
  catalogItemAvailability,
  auditLog,
  cheque,
  credit,
  distribution,
  emailCampaign,
  household,
  householdInvitation,
  householdMember,
  joinRequest,
  membership,
  notificationLog,
  order,
  orderLine,
  orderPeriod,
  dutyPlan,
  dutyHistory,
  dutySlot,
  dutyResponse,
  unavailability,
  page,
  pageRedirect,
  producer,
  producerUser,
  product,
  referentAssignment,
  report,
  twoFactor,
  user,
} from "../schema";
import { uuidv7 } from "../uuid";

import { buildSeedData, DEMO_BACKUP_CODES, DEMO_TOTP_SECRET } from "./data";
import { aliasSeedEmails } from "./email-alias";

/**
 * Refuse de charger le jeu de données ailleurs que sur un poste de développement ou sur la
 * pré-production : le chargement commence par TOUT effacer.
 *
 * POMME_ENVIRONMENT dit quelle application on est (« production » ou « preprod », réglée chez
 * Clever Cloud). NODE_ENV ne suffit pas : la pré-production tourne elle aussi en
 * NODE_ENV=production (fiche #157). Refus par défaut : en NODE_ENV=production, seule une
 * application qui se déclare « preprod » peut charger le jeu de données.
 */
export function assertSeedAllowed(databaseUrl: string, env: Record<string, string | undefined>) {
  if (env.POMME_ENVIRONMENT === "production") {
    throw new Error("Chargement du jeu de données interdit en production.");
  }
  if (env.NODE_ENV === "production" && env.POMME_ENVIRONMENT !== "preprod") {
    throw new Error(
      "Chargement du jeu de données interdit en production (POMME_ENVIRONMENT=preprod requis).",
    );
  }
  const host = new URL(databaseUrl).hostname;
  const isLocal = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(host);
  if (!isLocal && env.SEED_ALLOW_REMOTE !== "1") {
    throw new Error(
      `Base distante (${host}) : chargement refusé. ` +
        "Mettre SEED_ALLOW_REMOTE=1 seulement pour une base jetable (prévisualisation).",
    );
  }
}

/**
 * Efface les données puis charge le jeu fictif, en une seule transaction (tout ou rien).
 * Se connecte avec le rôle propriétaire : la RLS ne s'applique pas, ce qui permet d'écrire
 * dans toutes les AMAP.
 *
 * `authSecret` (BETTER_AUTH_SECRET) : chiffre le secret de l'application d'authentification
 * des comptes de démonstration, comme le ferait Better Auth.
 */
export async function seedDatabase(
  db: Database,
  authSecret: string,
  options: { emailAlias?: string } = {},
) {
  // Pré-production : adresses fictives redirigées vers la boîte de test (fiche #157).
  const data = aliasSeedEmails(buildSeedData(), options.emailAlias);
  const secret = await symmetricEncrypt({ key: authSecret, data: DEMO_TOTP_SECRET });
  const backupCodes = await symmetricEncrypt({
    key: authSecret,
    data: JSON.stringify(DEMO_BACKUP_CODES),
  });
  await db.transaction(async (tx) => {
    // Ordre inverse des dépendances (clés étrangères). Effacer les comptes efface aussi leurs
    // sessions, passkeys et applications d'authentification (ON DELETE CASCADE).
    await tx.delete(auditLog);
    await tx.delete(adminTask);
    await tx.delete(pageRedirect);
    await tx.delete(page);
    await tx.delete(joinRequest);
    await tx.delete(notificationLog);
    // Après les emails (qui y renvoient) : historique des envois groupés (H1).
    await tx.delete(emailCampaign);
    await tx.delete(credit);
    await tx.delete(report);
    await tx.delete(cheque);
    await tx.delete(orderLine);
    await tx.delete(order);
    await tx.delete(orderPeriod);
    await tx.delete(dutySlot);
    await tx.delete(dutyHistory);
    await tx.delete(unavailability);
    await tx.delete(dutyResponse);
    await tx.delete(dutyPlan);
    await tx.delete(catalogItemAvailability);
    await tx.delete(catalogItem);
    await tx.delete(catalog);
    await tx.delete(product);
    await tx.delete(distribution);
    await tx.delete(producerUser);
    await tx.delete(referentAssignment);
    await tx.delete(amapProducer);
    await tx.delete(producer);
    await tx.delete(membership);
    // Invitations dans un foyer (A3), avant les foyers.
    await tx.delete(householdInvitation);
    await tx.delete(householdMember);
    await tx.delete(household);
    await tx.delete(amapRole);
    await tx.delete(amap);
    await tx.delete(user);

    await tx.insert(user).values(data.users);
    await tx.insert(amap).values(data.amaps);
    await tx.insert(amapRole).values(data.roles);
    await tx.insert(household).values(data.households);
    // Référents et admins dispensés de permanences, comme le fait la reprise de la migration pour
    // les données réelles (fiche #194).
    await tx.insert(householdMember).values(
      data.householdMembers.map((m) => ({
        ...m,
        dutyExempt: data.roles.some(
          (r) =>
            r.userId === m.userId &&
            r.amapId === m.amapId &&
            (r.role === "admin" || r.role === "referent"),
        ),
      })),
    );
    await tx.insert(producer).values(data.producers);
    await tx.insert(amapProducer).values(data.amapProducers);
    await tx.insert(referentAssignment).values(data.referentAssignments);
    await tx.insert(producerUser).values(data.producerUsers);
    await tx.insert(distribution).values(data.distributions);
    await tx.insert(product).values(data.products);
    await tx.insert(catalog).values(data.catalogs);
    await tx.insert(catalogItem).values(data.catalogItems);
    await tx.insert(catalogItemAvailability).values(data.availabilities);
    await tx.insert(orderPeriod).values(data.orderPeriods);
    await tx.insert(order).values(data.orders);
    await tx.insert(orderLine).values(data.orderLines);
    await tx.insert(cheque).values(data.cheques);
    await tx.insert(membership).values(data.memberships);
    if (data.dutyPlans.length > 0) {
      await tx.insert(dutyPlan).values(data.dutyPlans);
      await tx.insert(dutyResponse).values(data.dutyResponses);
      if (data.unavailabilities.length > 0)
        await tx.insert(unavailability).values(data.unavailabilities);
      if (data.dutySlots.length > 0) await tx.insert(dutySlot).values(data.dutySlots);
      if (data.dutyHistories.length > 0) await tx.insert(dutyHistory).values(data.dutyHistories);
    }
    await tx.insert(page).values(data.pages);
    if (data.joinRequests.length > 0) await tx.insert(joinRequest).values(data.joinRequests);
    if (data.totpUserIds.length > 0) {
      await tx
        .insert(twoFactor)
        .values(data.totpUserIds.map((userId) => ({ id: uuidv7(), userId, secret, backupCodes })));
      await tx
        .update(user)
        .set({ twoFactorEnabled: true })
        .where(inArray(user.id, data.totpUserIds));
    }
  });
  return {
    amaps: data.amaps.length,
    users: data.users.length,
    roles: data.roles.length,
    households: data.households.length,
    producers: data.producers.length,
  };
}
