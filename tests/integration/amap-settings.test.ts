import { and, eq } from "drizzle-orm";
import sharp from "sharp";
import { beforeAll, describe, expect, it } from "vitest";

import { withAmapContext, type AmapContext } from "@/db/context";
import { amap, auditLog } from "@/db/schema";
import {
  getAmapParameters,
  getAmapSettings,
  removeAmapLogo,
  removeBannerImage,
  saveAmapLogo,
  saveAmapParameters,
  saveAmapSettings,
  saveBannerImage,
  saveSocialLinks,
} from "@/server/amap-settings";
import { ForbiddenError, SecondFactorRequiredError } from "@/server/auth/errors";
import type { FileStore } from "@/server/files/storage";

import { startDatabase, type TestDatabase } from "./helpers/database";
import { fixtures } from "./helpers/fixtures";

/** Stockage en mémoire : ce qui a été enregistré, sous quelle clé. */
function memoryStore(): FileStore & { files: Map<string, Uint8Array> } {
  const files = new Map<string, Uint8Array>();
  const base = "https://stockage.example.org/pomme/";
  return {
    files,
    put: async (key, body) => void files.set(key, body),
    delete: async (key) => void files.delete(key),
    publicUrl: (key) => `${base}${key}`,
    keyFromUrl: (url) => (url.startsWith(base) ? url.slice(base.length) : null),
  };
}

const logo = async () =>
  new Blob([
    new Uint8Array(
      await sharp({ create: { width: 1600, height: 1600, channels: 4, background: "#e8722a" } })
        .png()
        .toBuffer(),
    ),
  ]);

const settingsInput = (over: Record<string, unknown> = {}) => ({
  name: "AMAP de Cambremer",
  primary: "#3F6FB5",
  secondary: "#7a5c99",
  tertiary: "#2e8b7a",
  headingFont: "Pattaya",
  contactEmail: "Contact@Example.org",
  ...over,
});

// Réglages de l'AMAP (story A4), avec la vraie base et la RLS.
describe("Réglages de l'AMAP (A4)", () => {
  let db: TestDatabase;
  let amapA: { id: string };
  let amapB: { id: string };
  let admin: { id: string };
  let referent: { id: string };
  const store = memoryStore();

  const as = (userId: string, secondFactorVerified = true, amapId = amapA.id): AmapContext => ({
    amapId,
    userId,
    secondFactorVerified,
  });
  const run = <T>(ctx: AmapContext, fn: Parameters<typeof withAmapContext<T>>[2]) =>
    withAmapContext(db.app, ctx, fn);

  beforeAll(async () => {
    db = await startDatabase();
    const f = fixtures(db.owner);
    amapA = await f.createAmap("amap-a");
    amapB = await f.createAmap("amap-b");
    admin = await f.createUser();
    referent = await f.createUser();
    await f.grantRole(amapA.id, admin.id, "admin");
    await f.grantRole(amapA.id, referent.id, "referent");
  });

  it("lit les réglages, valeurs par défaut comprises", async () => {
    const view = await run(as(admin.id), (tx, c) => getAmapSettings(tx, c));
    expect(view).toMatchObject({
      name: "AMAP amap-a",
      slug: "amap-a",
      logoUrl: null,
      headingFont: "Carlito",
    });
    expect(await run(as(admin.id), (tx, c) => getAmapParameters(tx, c))).toEqual({
      volunteersPerDistribution: 3,
      experiencedThreshold: 6,
      membershipExpiryAlertDays: 30,
      orderReminderDays: 2,
    });
  });

  it("l'admin enregistre nom, thème et contact, journalisés (accès autorisé)", async () => {
    expect(await run(as(admin.id), (tx, c) => saveAmapSettings(tx, c, settingsInput()))).toEqual({
      status: "saved",
    });
    const [row] = await db.owner.select().from(amap).where(eq(amap.id, amapA.id));
    expect(row).toMatchObject({
      name: "AMAP de Cambremer",
      slug: "amap-a", // l'adresse ne change pas
      contactEmail: "contact@example.org",
      theme: {
        primary: "#3f6fb5",
        secondary: "#7a5c99",
        tertiary: "#2e8b7a",
        headingFont: "Pattaya",
      },
    });
    const journal = await db.owner
      .select()
      .from(auditLog)
      .where(and(eq(auditLog.amapId, amapA.id), eq(auditLog.action, "update_settings")));
    expect(journal).toEqual([
      expect.objectContaining({
        actorUserId: admin.id,
        before: expect.objectContaining({ name: "AMAP amap-a" }),
        after: expect.objectContaining({ name: "AMAP de Cambremer" }),
      }),
    ]);
  });

  it("refuse des réglages non valables, sans rien enregistrer", async () => {
    expect(
      await run(as(admin.id), (tx, c) =>
        saveAmapSettings(tx, c, settingsInput({ name: "", primary: "bleu", contactEmail: "x" })),
      ),
    ).toEqual({
      status: "invalid",
      problems: [{ field: "contactEmail", problem: "invalid" }],
    });
    expect(
      await run(as(admin.id), (tx, c) =>
        saveAmapSettings(tx, c, settingsInput({ name: "", primary: "bleu" })),
      ),
    ).toEqual({
      status: "invalid",
      problems: [
        { field: "name", problem: "required" },
        { field: "primary", problem: "color" },
      ],
    });
    const [row] = await db.owner
      .select({ name: amap.name })
      .from(amap)
      .where(eq(amap.id, amapA.id));
    expect(row?.name).toBe("AMAP de Cambremer");
  });

  it("l'admin enregistre quelques paramètres sans toucher aux autres, journalisés (accès autorisé, ADR 0051)", async () => {
    expect(
      await run(as(admin.id), (tx, c) =>
        saveAmapParameters(tx, c, { volunteersPerDistribution: "4", experiencedThreshold: 5 }),
      ),
    ).toEqual({ status: "saved" });
    expect(
      await run(as(admin.id), (tx, c) => saveAmapParameters(tx, c, { orderReminderDays: 0 })),
    ).toEqual({ status: "saved" });
    expect(await run(as(admin.id), (tx, c) => getAmapParameters(tx, c))).toEqual({
      volunteersPerDistribution: 4,
      experiencedThreshold: 5,
      membershipExpiryAlertDays: 30,
      orderReminderDays: 0,
    });
    // Le nom et le thème enregistrés plus haut sont intacts.
    const [row] = await db.owner.select().from(amap).where(eq(amap.id, amapA.id));
    expect(row).toMatchObject({ name: "AMAP de Cambremer", theme: { headingFont: "Pattaya" } });
    const journal = await db.owner
      .select()
      .from(auditLog)
      .where(and(eq(auditLog.amapId, amapA.id), eq(auditLog.action, "update_parameters")));
    expect(journal).toEqual([
      expect.objectContaining({
        actorUserId: admin.id,
        before: { volunteersPerDistribution: 3, experiencedThreshold: 6 },
        after: { volunteersPerDistribution: 4, experiencedThreshold: 5 },
      }),
      expect.objectContaining({
        before: { orderReminderDays: 2 },
        after: { orderReminderDays: 0 },
      }),
    ]);
  });

  it("refuse des paramètres hors bornes, vides, inconnus ou absents, sans rien enregistrer", async () => {
    const save = (input: unknown) => run(as(admin.id), (tx, c) => saveAmapParameters(tx, c, input));
    expect(await save({ volunteersPerDistribution: 0, orderReminderDays: "" })).toEqual({
      status: "invalid",
      problems: [
        { field: "volunteersPerDistribution", problem: "range" },
        { field: "orderReminderDays", problem: "range" },
      ],
    });
    expect(await save({ name: "Piratée" })).toEqual({ status: "invalid", problems: [] });
    expect(await save({})).toEqual({ status: "invalid", problems: [] });
    expect(await save(null)).toEqual({ status: "invalid", problems: [] });
    expect((await run(as(admin.id), (tx, c) => getAmapParameters(tx, c))).orderReminderDays).toBe(
      0,
    );
  });

  it("paramètres : refusés au référent, à l'admin sans deuxième vérification et à l'admin d'une autre AMAP (accès refusé)", async () => {
    const input = { orderReminderDays: 3 };
    await expect(run(as(referent.id), (tx, c) => saveAmapParameters(tx, c, input))).rejects.toThrow(
      ForbiddenError,
    );
    await expect(run(as(referent.id), (tx, c) => getAmapParameters(tx, c))).rejects.toThrow(
      ForbiddenError,
    );
    await expect(
      run(as(admin.id, false), (tx, c) => saveAmapParameters(tx, c, input)),
    ).rejects.toThrow(SecondFactorRequiredError);
    await expect(
      run(as(admin.id, true, amapB.id), (tx, c) => saveAmapParameters(tx, c, input)),
    ).rejects.toThrow(ForbiddenError);
  });

  it("l'admin enregistre les réseaux sociaux, lus par le site public, journalisés (accès autorisé, H6)", async () => {
    const save = (input: Record<string, unknown>) =>
      run(as(admin.id), (tx, c) => saveSocialLinks(tx, c, input));
    expect(
      await save({
        facebook: " https://www.facebook.com/amap.a ",
        instagram: "",
        youtube: "https://youtube.com/@amapa",
      }),
    ).toEqual({ status: "saved" });
    const [row] = await db.owner.select().from(amap).where(eq(amap.id, amapA.id));
    expect(row?.socialLinks).toEqual({
      facebook: "https://www.facebook.com/amap.a",
      youtube: "https://youtube.com/@amapa",
    });
    // Le site public les lit sans compte (la ligne de l'AMAP est publique).
    const [publicRow] = await withAmapContext(db.app, { amapId: amapA.id, userId: null }, (tx) =>
      tx.select({ socialLinks: amap.socialLinks }).from(amap).where(eq(amap.id, amapA.id)),
    );
    expect(publicRow?.socialLinks).toEqual(row?.socialLinks);
    expect((await run(as(admin.id), (tx, c) => getAmapSettings(tx, c))).socialLinks).toEqual({
      facebook: "https://www.facebook.com/amap.a",
      instagram: "",
      youtube: "https://youtube.com/@amapa",
    });

    // Adresse en http ou d'un autre site : refusée, rien ne change.
    expect(
      await save({ facebook: "http://facebook.com/x", instagram: "https://pirate.example/x" }),
    ).toEqual({
      status: "invalid",
      problems: [
        { field: "facebook", problem: "not_https" },
        { field: "instagram", problem: "wrong_domain" },
      ],
    });
    // Une adresse vidée retire l'icône.
    expect(await save({ facebook: "https://facebook.com/amap.a", youtube: "" })).toEqual({
      status: "saved",
    });
    const [after] = await db.owner.select().from(amap).where(eq(amap.id, amapA.id));
    expect(after?.socialLinks).toEqual({ facebook: "https://facebook.com/amap.a" });

    const journal = await db.owner
      .select()
      .from(auditLog)
      .where(and(eq(auditLog.amapId, amapA.id), eq(auditLog.action, "update_social_links")));
    expect(journal).toHaveLength(2);
    expect(journal.at(-1)).toMatchObject({
      actorUserId: admin.id,
      after: { facebook: "https://facebook.com/amap.a" },
    });
  });

  it("réseaux sociaux : refusés au référent, à l'admin sans deuxième vérification et à l'admin d'une autre AMAP (accès refusé, H6)", async () => {
    const input = { facebook: "https://facebook.com/pirate" };
    await expect(run(as(referent.id), (tx, c) => saveSocialLinks(tx, c, input))).rejects.toThrow(
      ForbiddenError,
    );
    await expect(
      run(as(admin.id, false), (tx, c) => saveSocialLinks(tx, c, input)),
    ).rejects.toThrow(SecondFactorRequiredError);
    await expect(
      run(as(admin.id, true, amapB.id), (tx, c) => saveSocialLinks(tx, c, input)),
    ).rejects.toThrow(ForbiddenError);
  });

  it("le logo est ré-encodé, stocké, remplacé puis retiré, journalisé", async () => {
    const file = await logo();
    const first = await run(as(admin.id), (tx, c) => saveAmapLogo(tx, c, { file }, store));
    expect(first).toMatchObject({ status: "saved", previousUrl: null });
    if (first.status !== "saved") return;
    const key = store.keyFromUrl(first.logoUrl)!;
    expect(key).toMatch(/^logos\/.+\.webp$/);
    const meta = await sharp(store.files.get(key)!).metadata();
    expect(meta).toMatchObject({ format: "webp", width: 512, height: 512 });

    const second = await run(as(admin.id), (tx, c) => saveAmapLogo(tx, c, { file }, store));
    expect(second).toMatchObject({ status: "saved", previousUrl: first.logoUrl });

    expect(
      await run(as(admin.id), (tx, c) =>
        saveAmapLogo(tx, c, { file: new Blob(["pas une image"]) }, store),
      ),
    ).toEqual({ status: "not_image" });
    expect(await run(as(admin.id), (tx, c) => saveAmapLogo(tx, c, { file: null }, null))).toEqual({
      status: "unavailable",
    });

    const removed = await run(as(admin.id), (tx, c) => removeAmapLogo(tx, c));
    expect(removed).toMatchObject({ status: "removed" });
    const [row] = await db.owner
      .select({ logoUrl: amap.logoUrl })
      .from(amap)
      .where(eq(amap.id, amapA.id));
    expect(row?.logoUrl).toBeNull();
    const actions = await db.owner
      .select({ action: auditLog.action })
      .from(auditLog)
      .where(eq(auditLog.amapId, amapA.id));
    expect(actions.map((a) => a.action)).toEqual(
      expect.arrayContaining(["update_logo", "update_logo", "remove_logo"]),
    );
  });

  it("les images des bandeaux sont enregistrées par famille, remplacées puis retirées, journalisées (S14)", async () => {
    const file = await logo();
    const first = await run(as(admin.id), (tx, c) =>
      saveBannerImage(tx, c, { group: "households", file }, store),
    );
    expect(first).toMatchObject({ status: "saved", previousUrl: null });
    if (first.status !== "saved") return;
    const key = store.keyFromUrl(first.url)!;
    expect(key).toMatch(/^bandeaux\/.+\.webp$/);
    expect(await sharp(store.files.get(key)!).metadata()).toMatchObject({
      format: "webp",
      width: 512,
    });

    await run(as(admin.id), (tx, c) => saveBannerImage(tx, c, { group: "money", file }, store));
    const second = await run(as(admin.id), (tx, c) =>
      saveBannerImage(tx, c, { group: "households", file }, store),
    );
    expect(second).toMatchObject({ status: "saved", previousUrl: first.url });
    expect(
      await run(as(admin.id), (tx, c) => saveBannerImage(tx, c, { group: "logo", file }, store)),
    ).toEqual({ status: "invalid" });

    const removed = await run(as(admin.id), (tx, c) =>
      removeBannerImage(tx, c, { group: "households" }),
    );
    expect(removed).toMatchObject({ status: "removed" });
    const [row] = await db.owner
      .select({ bannerImages: amap.bannerImages })
      .from(amap)
      .where(eq(amap.id, amapA.id));
    // Seule la famille retirée disparaît ; l'autre reste.
    expect(Object.keys(row!.bannerImages)).toEqual(["money"]);
    expect((await run(as(admin.id), (tx, c) => getAmapSettings(tx, c))).bannerImages).toEqual(
      row!.bannerImages,
    );
    const actions = await db.owner
      .select({ action: auditLog.action })
      .from(auditLog)
      .where(eq(auditLog.amapId, amapA.id));
    expect(actions.map((a) => a.action)).toEqual(
      expect.arrayContaining(["update_banner_image", "remove_banner_image"]),
    );
  });

  it("images des bandeaux : refusées au référent et à l'admin sans deuxième vérification (accès refusé)", async () => {
    const file = await logo();
    await expect(
      run(as(referent.id), (tx, c) => saveBannerImage(tx, c, { group: "money", file }, store)),
    ).rejects.toThrow(ForbiddenError);
    await expect(
      run(as(admin.id, false), (tx, c) => removeBannerImage(tx, c, { group: "money" })),
    ).rejects.toThrow(SecondFactorRequiredError);
  });

  it("refuse le référent, l'admin sans deuxième vérification et l'admin d'une autre AMAP (accès refusé)", async () => {
    await expect(
      run(as(referent.id), (tx, c) => saveAmapSettings(tx, c, settingsInput())),
    ).rejects.toThrow(ForbiddenError);
    await expect(run(as(referent.id), (tx, c) => getAmapSettings(tx, c))).rejects.toThrow(
      ForbiddenError,
    );
    await expect(
      run(as(admin.id, false), (tx, c) => saveAmapSettings(tx, c, settingsInput())),
    ).rejects.toThrow(SecondFactorRequiredError);
    await expect(
      run(as(admin.id, true, amapB.id), (tx, c) => saveAmapSettings(tx, c, settingsInput())),
    ).rejects.toThrow(ForbiddenError);
    // La base refuse de toute façon de modifier une autre AMAP que l'AMAP courante.
    const updated = await run(as(admin.id), (tx) =>
      tx.update(amap).set({ name: "Piratée" }).where(eq(amap.id, amapB.id)).returning(),
    );
    expect(updated).toEqual([]);
  });
});
