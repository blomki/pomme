import { expect, test } from "@playwright/test";

import { expectNoSeriousA11yViolations } from "./helpers/accessibility";
import { signInByEmail } from "./helpers/auth";

// Site public d'une AMAP (story H2), sans compte, avec les pages du jeu de données : accueil,
// blog (un billet publié, un brouillon), mentions légales.

test("un visiteur parcourt le site public au clavier : accueil, blog, billet, mentions légales", async ({
  page,
}) => {
  await page.goto("/hommesdeterre");
  await expect(
    page.getByRole("heading", { level: 1, name: "AMAP de démonstration de Cambremer" }),
  ).toBeVisible();
  // Blocs remplis automatiquement.
  await expect(page.getByRole("region", { name: "Prochaine distribution" })).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Les producteurs" }).getByRole("listitem").first(),
  ).toBeVisible();
  await expect(
    page
      .getByRole("region", { name: "Le billet du blog" })
      .getByRole("heading", { name: "Visite à la ferme d'essai" }),
  ).toBeVisible();
  // Carotte et décors (#182) : dessins cachés aux lecteurs d'écran, sans défilement horizontal ;
  // un producteur sans photo montre le visuel par défaut, bien chargé.
  // La carotte d'origine (#201) : une image décorative (alt vide), bien chargée.
  const carrot = page.locator("img[data-decor='carotte']");
  await expect(carrot).toHaveAttribute("alt", "");
  await expect(carrot).toBeVisible();
  expect(await carrot.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(219);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
  const defaultVisual = page
    .getByRole("region", { name: "Les producteurs" })
    .locator("img[src='/illustrations/producteur-par-defaut.webp']")
    .first();
  await expect(defaultVisual).toBeVisible();
  expect(await defaultVisual.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1200);
  // Sans connexion, la pancarte invite à rejoindre l'AMAP (#185).
  await expect(
    page
      .getByRole("region", { name: "Prochaine distribution" })
      .getByRole("link", { name: "Rejoindre l'AMAP" }),
  ).toBeVisible();
  // Fond de papier (#185) : la tuile de grain, posée sur la page, bien chargée.
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundImage)).toContain(
    "/textures/papier.webp",
  );
  expect((await page.request.get("/textures/papier.webp")).status()).toBe(200);
  await expectNoSeriousA11yViolations(page);

  // En-tête : bouton Connexion ; sur téléphone, le menu se replie derrière « Menu ».
  await expect(page.getByRole("banner").getByRole("link", { name: "Connexion" })).toBeVisible();
  const menuButton = page.getByRole("button", { name: "Menu" });
  const openFoldedMenu = async () => {
    if (!(await menuButton.isVisible())) return;
    await expect(menuButton).toHaveAttribute("aria-expanded", "false");
    await menuButton.focus();
    await page.keyboard.press("Enter");
    await expect(menuButton).toHaveAttribute("aria-expanded", "true");
  };
  await openFoldedMenu();

  // Le menu du site, au clavier.
  const menu = page.getByRole("navigation", { name: "Menu du site" });
  await menu.getByRole("link", { name: "Le blog" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/hommesdeterre\/blog$/);
  await expect(page.getByRole("heading", { level: 1, name: "Le blog" })).toBeVisible();
  // Sur téléphone, le menu s'est refermé en changeant de page.
  await openFoldedMenu();
  await expect(menu.getByRole("link", { name: "Le blog" })).toHaveAttribute("aria-current", "page");
  const children = page.getByRole("region", { name: "À lire aussi" });
  await expect(children.getByText("Visite à la ferme d'essai")).toBeVisible();
  // Le brouillon n'apparaît pas.
  await expect(page.getByText("Fête de fin d'année")).toHaveCount(0);
  await expectNoSeriousA11yViolations(page);

  await children.getByRole("link", { name: /Visite à la ferme d'essai/ }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/hommesdeterre\/blog\/visite-ferme-essai$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Visite à la ferme d'essai" }),
  ).toBeVisible();
  await expect(page.getByText(/^Publié le /)).toBeVisible();
  // Balises de partage : titre, description (le résumé) et nom du site.
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    "content",
    "Visite à la ferme d'essai",
  );
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    "Une matinée au champ avec nos producteurs de légumes.",
  );
  await expect(page).toHaveTitle("Visite à la ferme d'essai · AMAP de démonstration de Cambremer");
  await expectNoSeriousA11yViolations(page);

  await page.getByRole("contentinfo").getByRole("link", { name: "Mentions légales" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Mentions légales" })).toBeVisible();

  // Un brouillon n'existe pas pour un visiteur.
  await page.goto("/hommesdeterre/blog/fete-fin-annee");
  await expect(page.getByRole("heading", { name: "Page introuvable" })).toBeVisible();
});

test("un amapien connecté voit son nom en haut du site et va dans son espace (#185)", async ({
  page,
  request,
}) => {
  await signInByEmail(page, request, "amapien.demo@example.org");
  await page.goto("/hommesdeterre");
  const header = page.getByRole("banner");
  await expect(header.getByRole("link", { name: "Connexion" })).toHaveCount(0);
  const mySpace = header.getByRole("link", { name: "Sasha D., mon espace (Sasha Démo)" });
  await expect(mySpace).toHaveText("Sasha D.");
  // Déjà membre : la pancarte n'invite plus à rejoindre l'AMAP.
  const sign = page.getByRole("region", { name: "Prochaine distribution" });
  await expect(sign).toBeVisible();
  await expect(sign.getByRole("link", { name: "Rejoindre l'AMAP" })).toHaveCount(0);
  await expectNoSeriousA11yViolations(page);

  await mySpace.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/hommesdeterre\/famille$/);
});

test("un visiteur demande à adhérer au clavier (B2)", async ({ page }) => {
  const token = Date.now().toString(36);
  await page.goto("/hommesdeterre");
  await page.getByRole("link", { name: "Demander à adhérer" }).first().focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "Nous rejoindre" })).toBeVisible();
  await expectNoSeriousA11yViolations(page);

  // Envoi incomplet : les champs en erreur sont signalés.
  await page.getByRole("button", { name: "Envoyer ma demande" }).focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByText("La demande n'est pas partie. Corrigez les champs signalés."),
  ).toBeVisible();
  await expect(page.getByText("Adresse email non valable.")).toBeVisible();

  await page.getByRole("textbox", { name: "Nom et prénom" }).fill(`Visiteur ${token}`);
  await page.getByRole("textbox", { name: "Adresse email" }).fill(`visiteur.${token}@example.org`);
  await page.getByRole("textbox", { name: "Message (facultatif)" }).fill("Bonjour !");
  await page.getByRole("button", { name: "Envoyer ma demande" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText(/^Merci ! Votre demande est bien arrivée/)).toBeVisible();
  await expectNoSeriousA11yViolations(page);
});
