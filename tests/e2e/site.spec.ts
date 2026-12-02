import { expect, test } from "@playwright/test";

import { expectNoSeriousA11yViolations } from "./helpers/accessibility";

// Site public d'une AMAP (story H2), sans compte, avec les pages du jeu de données : accueil,
// blog (un billet publié, un brouillon), mentions légales.

test("un visiteur parcourt le site public au clavier : accueil, blog, billet, mentions légales", async ({
  page,
}) => {
  await page.goto("/hommesdeterre");
  await expect(
    page.getByRole("heading", { level: 1, name: "AMAP de démonstration de Cambremer" }),
  ).toBeVisible();
  // Sections de l'accueil (H5) : bandeau (titre par défaut : le nom de l'AMAP ; sous-titre : le
  // résumé), billet mis en avant, prochaine distribution en calendrier, producteurs.
  await expect(
    page.getByText("Des paniers de saison chaque semaine, en direct de nos producteurs."),
  ).toBeVisible();
  const post = page.getByRole("region", { name: "Le billet de blog" });
  await expect(post.getByRole("heading", { name: "Visite à la ferme d'essai" })).toBeVisible();
  await expect(post.getByRole("link", { name: /^Lire la suite/ })).toHaveAttribute(
    "href",
    "/hommesdeterre/blog/visite-ferme-essai",
  );
  const calendar = page.getByRole("region", { name: "Prochaine distribution" });
  await expect(calendar.getByText(/^\d{2}\/\d{2}$/)).toBeVisible();
  await expect(calendar.getByRole("link", { name: "Rejoindre l'AMAP" })).toBeVisible();
  const producers = page.getByRole("region", { name: "Les producteurs" });
  await expect(producers.getByRole("listitem").first()).toBeVisible();
  await expect(producers.getByText(/^Distance : \d+ km$/).first()).toBeVisible();
  // Ordinateur et téléphone (projets chromium et webkit-mobile) : mêmes sections.
  await expectNoSeriousA11yViolations(page);

  // En-tête (H6) : bouton « Connexion » ; sur téléphone, menu et connexion sont dans le tiroir
  // ouvert par le bouton « Menu ».
  const openMenu = page.getByRole("button", { name: "Menu", exact: true });
  const isPhone = await openMenu.isVisible();
  const showMenu = async () => {
    if (!isPhone) return;
    await openMenu.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: "Fermer le menu" })).toBeVisible();
  };
  await showMenu();
  await expect(page.getByRole("link", { name: "Connexion" })).toHaveAttribute("href", "/connexion");
  if (isPhone) await expectNoSeriousA11yViolations(page);

  // Le menu du site, au clavier.
  const menu = page.getByRole("navigation", { name: "Menu du site" });
  await menu.getByRole("link", { name: "Le blog" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/hommesdeterre\/blog$/);
  await expect(page.getByRole("heading", { level: 1, name: "Le blog" })).toBeVisible();
  await showMenu();
  await expect(menu.getByRole("link", { name: "Le blog" })).toHaveAttribute("aria-current", "page");
  if (isPhone) await page.keyboard.press("Escape");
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

test("un visiteur demande à adhérer au clavier (B2)", async ({ page }) => {
  const token = Date.now().toString(36);
  await page.goto("/hommesdeterre");
  await page.getByRole("link", { name: "Rejoindre l'AMAP" }).focus();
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
