// pnpm db:seed — charge le jeu de données fictif (efface d'abord les données existantes).
// SEED_EMAIL_ALIAS (pré-production seulement) : adresses fictives redirigées vers une boîte de
// test (fiche #157, voir docs/deploiement.md).
import { createDatabase } from "../client";
import { assertSeedAllowed, seedDatabase } from "../seed";

import { requireEnv, runScript } from "./env";

runScript(async () => {
  const url = requireEnv("DATABASE_MIGRATION_URL");
  assertSeedAllowed(url, process.env);
  const db = createDatabase(url);
  try {
    const emailAlias = process.env.SEED_EMAIL_ALIAS;
    const summary = await seedDatabase(db, requireEnv("BETTER_AUTH_SECRET"), { emailAlias });
    console.log(
      `Jeu de données chargé : ${summary.amaps} AMAP, ${summary.users} utilisateurs, ` +
        `${summary.roles} rôles${emailAlias?.trim() ? ", emails fictifs redirigés vers l'alias" : ""}.`,
    );
  } finally {
    await db.$client.end();
  }
});
