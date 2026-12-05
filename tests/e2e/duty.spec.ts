import { expect, test } from "@playwright/test";

import { expectNoSeriousA11yViolations } from "./helpers/accessibility";
import { ADMIN_DEMO, signInByEmail, signInWithSecondFactor } from "./helpers/auth";

// Indisponibilités du trimestre (story G1), avec le jeu de données (pnpm db:seed) : la période
// de réponse du prochain trimestre est ouverte dans la première AMAP ; 8 amapiens ont répondu,
// pas les comptes de démonstration. Le test peut tourner plusieurs fois sur la même base : la
// réponse de amapien.demo est alors déjà enregistrée.
const FAMILY = "amapien.demo@example.org";

test.describe("Mes disponibilités (téléphone)", () => {
  test.skip(({ browserName }) => browserName !== "webkit", "écran de téléphone");

  test("un amapien déclare ses indisponibilités au clavier depuis l'accueil (G1)", async ({
    page,
    request,
  }) => {
    await signInByEmail(page, request, FAMILY);
    await page.goto("/hommesdeterre/famille");
    const card = page.getByRole("region", { name: /^Vos disponibilités pour / });
    await expect(card).toBeVisible();
    await card.getByRole("link", { name: /mes disponibilités$/ }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Mes disponibilités" })).toBeVisible();

    // Déjà répondu lors d'un passage précédent : on repasse en modification.
    const edit = page.getByRole("button", { name: "Modifier" });
    if (await edit.isVisible()) await edit.click();

    // Interrupteurs (fiche #154) : tout disponible, puis une seule date indisponible, au clavier.
    const switches = page.getByRole("switch");
    const total = await switches.count();
    expect(total).toBeGreaterThan(0);
    for (let i = 0; i < total; i++) {
      if (!(await switches.nth(i).isChecked())) {
        await switches.nth(i).focus();
        await page.keyboard.press("Space");
      }
    }
    await expect(page.getByText("Indisponible", { exact: true })).toHaveCount(0);
    const first = switches.first();
    await expect(first).toHaveAccessibleName(/^Disponible le \S+ \d+ \S+$/);
    await first.focus();
    await page.keyboard.press("Space");
    await expect(first).not.toBeChecked();
    await expect(page.getByText("Indisponible", { exact: true })).toHaveCount(1);
    await expectNoSeriousA11yViolations(page);
    // Mode sombre aussi.
    await page.emulateMedia({ colorScheme: "dark" });
    await expectNoSeriousA11yViolations(page);
    await page.emulateMedia({ colorScheme: "light" });

    // Même réponse qu'à un passage précédent : rien à enregistrer, bouton inactif (#195).
    const send = page.getByRole("button", { name: /^(Envoyer|Enregistrer)$/ });
    if (await send.isEnabled()) {
      await send.focus();
      await page.keyboard.press("Enter");
      await expect(page.getByRole("button", { name: "Modifier" })).toBeVisible();
    } else {
      await expect(send).toHaveAccessibleDescription("Aucune modification à enregistrer.");
    }
    await expect(page.getByRole("status").getByText(/^Réponse enregistrée\./)).toBeVisible();

    // L'accueil le montre.
    await page.goto("/hommesdeterre/famille");
    await expect(page.getByText("1 indisponibilité déclarée.", { exact: false })).toBeVisible();
  });
});

test.describe("Mes permanences (téléphone)", () => {
  test.skip(({ browserName }) => browserName !== "webkit", "écran de téléphone");

  test("un amapien retrouve ses permanences au clavier depuis l'accueil (#146)", async ({
    page,
    request,
  }) => {
    await signInByEmail(page, request, FAMILY);
    await page.goto("/hommesdeterre/famille");
    // Jeu de données : planning du trimestre en cours envoyé ; la carte montre la prochaine
    // permanence de la personne, ou qu'il n'y en a pas.
    const card = page.getByRole("region", {
      name: /^(Aucune permanence prévue pour vous|\S+ \d+ \S+)$/,
    });
    await expect(card.getByText("Ma prochaine permanence")).toBeVisible();
    await card.getByRole("link", { name: "Mes permanences" }).focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/hommesdeterre\/famille\/permanences$/);
    await expect(page.getByRole("heading", { level: 1, name: "Mes permanences" })).toBeVisible();
    await expectNoSeriousA11yViolations(page);
  });
});

test.describe("Disponibilités du trimestre (ordinateur)", () => {
  test.skip(({ browserName }) => browserName !== "chromium", "écran d'ordinateur");

  test("un admin suit les réponses, filtre et relance une personne au clavier (G1)", async ({
    page,
    request,
  }) => {
    await signInWithSecondFactor(page, request, ADMIN_DEMO);
    await page.goto("/hommesdeterre/admin/permanences");
    await page
      .getByRole("region", { name: "Prochain trimestre" })
      .getByRole("link", { name: "Voir les réponses" })
      .click();
    await expect(
      page.getByRole("heading", { level: 1, name: /^Disponibilités · .* \d{4}$/ }),
    ).toBeVisible();
    await expect(page.getByText(/^\d+ amapiens sur \d+ ont répondu$/).first()).toBeVisible();
    await expectNoSeriousA11yViolations(page);

    const table = page.getByRole("table", { name: "Réponses des amapiens" });
    await page.getByRole("button", { name: /^Sans réponse \(\d+\)$/ }).click();
    await expect(table.getByText("Répondu le", { exact: false })).toHaveCount(0);
    await page.getByRole("button", { name: /^Ont répondu \(\d+\)$/ }).click();
    await expect(table.getByText("Sans réponse")).toHaveCount(0);
    await page.getByRole("button", { name: /^Tous \(\d+\)$/ }).click();

    // Dominique (admin2.demo) est admin, donc dispensé(e) de permanences (#194) : absent des
    // réponses, personne ne le relance.
    await expect(table.getByText("Dominique Démo", { exact: false })).toHaveCount(0);
    // Relance individuelle de Charlie (amapien2.demo, sans rôle ni réponse), au clavier.
    const remind = page.getByRole("button", { name: "Relancer Charlie Démo" });
    await remind.focus();
    await page.keyboard.press("Enter");
    await expect(
      page.getByText(/^(1 relance envoyée\.|Aucun email envoyé \(déjà relancé aujourd'hui\)\.)$/),
    ).toBeVisible();
  });
});

test.describe("Planning des permanences (ordinateur)", () => {
  test.skip(({ browserName }) => browserName !== "chromium", "écran d'ordinateur");

  test("un admin génère le planning, l'ajuste au clavier et prévient les personnes (G2)", async ({
    page,
    request,
  }) => {
    /**
     * Change au clavier la 1re case de la 1re distribution : la vide (touche Début : « — personne
     * — ») si elle est occupée, sinon la remplit (touche Fin, puis Haut tant que la personne est
     * déjà sur la ligne). Le test peut ainsi repasser sur la même base sans l'épuiser.
     */
    const changeASlot = async (table: ReturnType<typeof page.getByRole>) => {
      const row = table.getByRole("row").nth(1).getByRole("combobox");
      const first = row.first();
      await first.focus();
      if ((await first.inputValue()) !== "") {
        await page.keyboard.press("Home");
        await expect(first).toHaveValue("");
        return;
      }
      await page.keyboard.press("End");
      const others = async () => Promise.all([1, 2].map((k) => row.nth(k).inputValue()));
      while ((await others()).includes(await first.inputValue())) {
        await page.keyboard.press("ArrowUp");
      }
      await expect(first).not.toHaveValue("");
    };

    await signInWithSecondFactor(page, request, ADMIN_DEMO);
    await page.goto("/hommesdeterre/admin/permanences");
    const banner = page.getByRole("region", { name: "Prochain trimestre" });
    await expect(banner.getByText(/amapiens sur \d+ ont répondu/)).toBeVisible();
    await banner
      .getByRole("link", { name: /^(Générer le planning|Voir et éditer le planning)$/ })
      .click();
    await expect(page.getByRole("heading", { level: 1, name: /^Permanences · / })).toBeVisible();

    // Prochain trimestre : génération (ou regénération du brouillon), au clavier.
    const generate = page.getByRole("button", { name: /^(Générer le planning|Regénérer)$/ });
    await generate.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByText("Planning généré.")).toBeVisible();
    const table = page.getByRole("table", { name: /^Bénévoles de / });
    await expect(table.getByRole("combobox").first()).toBeVisible();
    await expect(page.getByText(/^Équité : /)).toBeVisible();
    // Les boutons, désactivés pendant la génération, changent de couleur en 250 ms : axe ne
    // doit pas mesurer le contraste au milieu de cette transition.
    const send = page.getByRole("button", { name: "Envoyer le planning aux bénévoles" });
    await expect(send).toBeEnabled();
    await expect.poll(() => send.evaluate((el) => el.getAnimations().length)).toBe(0);
    await expectNoSeriousA11yViolations(page);

    // Une case changée au clavier, puis le brouillon enregistré.
    await changeASlot(table);
    await page.getByRole("button", { name: "Enregistrer le brouillon" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByText("Brouillon enregistré.")).toBeVisible();

    // Trimestre en cours, déjà envoyé : un changement enregistré sans prévenir.
    await page.getByRole("link", { name: "Trimestre en cours" }).click();
    await expect(page.getByText(/^Planning envoyé le /)).toBeVisible();
    const current = page.getByRole("table", { name: /^Bénévoles de / });
    await changeASlot(current);
    await expect(page.getByText("Modifications non enregistrées.")).toBeVisible();
    await page.getByRole("checkbox", { name: "Prévenir les personnes concernées" }).uncheck();
    await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
    await expect(page.getByText("Changements enregistrés sans prévenir.")).toBeVisible();

    // Le bandeau propose de prévenir maintenant.
    const pending = page
      .getByRole("status")
      .filter({ hasText: "Changements enregistrés sans prévenir :" });
    await expect(pending).toBeVisible();
    // Contrôle d'accessibilité sur la page telle qu'on la retrouve (rechargée), pas pendant sa
    // mise à jour sur place après l'enregistrement.
    await page.reload();
    // Page entièrement mise en place (tableau affiché, polices chargées) avant de mesurer.
    await expect(current.getByRole("combobox").first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    // Le navigateur garde la position de défilement : remonté en haut, aucune ligne du tableau
    // n'est à moitié cachée sous la barre du haut (axe la compterait comme cible trop petite).
    await page.evaluate(() => window.scrollTo(0, 0));
    const notifyNow = pending.getByRole("button", { name: "Prévenir maintenant" });
    await expect.poll(() => notifyNow.evaluate((el) => el.getAnimations().length)).toBe(0);
    await expectNoSeriousA11yViolations(page);
    await pending.getByRole("button", { name: "Prévenir maintenant" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByText(/personnes? prévenues?\.$/)).toBeVisible();
    await expect(pending).toBeHidden();
  });
});

test.describe("Éditeur sans les indisponibles (ordinateur)", () => {
  test.skip(({ browserName }) => browserName !== "chromium", "écran d'ordinateur");

  test("la liste d'une place ne propose pas une personne indisponible ce jour-là (#161)", async ({
    page,
    request,
    browser,
  }) => {
    // Sasha (amapien.demo) se déclare indisponible à la première distribution du trimestre
    // seulement, sur téléphone.
    const phone = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await signInByEmail(phone, request, FAMILY);
    await phone.goto("/hommesdeterre/famille/disponibilites");
    // Page prête : soit la réponse est à envoyer, soit elle est déjà enregistrée (« Modifier »).
    const action = phone.getByRole("button", { name: /^(Modifier|Envoyer|Enregistrer)/ });
    await expect(action).toBeVisible();
    if ((await action.textContent()) === "Modifier") await action.click();
    const switches = phone.getByRole("switch");
    const total = await switches.count();
    for (let i = 0; i < total; i++) {
      if ((await switches.nth(i).isChecked()) === (i === 0)) await switches.nth(i).click();
    }
    // Même réponse qu'à un passage précédent : rien à enregistrer, bouton inactif (#195).
    const send = phone.getByRole("button", { name: /^(Envoyer|Enregistrer)/ });
    if (await send.isEnabled()) await send.click();
    await expect(phone.getByRole("status").getByText(/^Réponse enregistrée\./)).toBeVisible();
    await phone.close();

    await signInWithSecondFactor(page, request, ADMIN_DEMO);
    await page.goto("/hommesdeterre/admin/permanences/editeur?trimestre=prochain");
    const generate = page.getByRole("button", { name: /^(Générer le planning|Regénérer)$/ });
    if (await generate.isVisible()) {
      await generate.click();
      await expect(page.getByText("Planning généré.")).toBeVisible();
    }
    const rows = page.getByRole("table", { name: /^Bénévoles de / }).getByRole("row");
    const sasha = /^Sasha Démo \(/;
    /** Pour chaque liste de la ligne : Sasha est-elle proposée, et est-elle la personne placée ? */
    const lists = async (row: number) => {
      const selects = rows.nth(row).getByRole("combobox");
      const result = [];
      for (let i = 0; i < (await selects.count()); i++) {
        const select = selects.nth(i);
        const options = await select.locator("option").allTextContents();
        const chosen = (await select.locator("option:checked").textContent()) ?? "";
        result.push({ offered: options.some((o) => sasha.test(o)), placed: sasha.test(chosen) });
      }
      return result;
    };
    // Première distribution : Sasha n'est proposée nulle part, sauf là où elle était déjà placée.
    for (const list of await lists(1)) expect(list.offered).toBe(list.placed);
    // Deuxième distribution : Sasha est disponible, donc proposée.
    expect((await lists(2)).every((list) => list.offered)).toBe(true);

    // Robin Démo est référent, donc dispensé de permanences (#194) : jamais proposé, sauf sur
    // une place qu'il occupait déjà avant sa dispense.
    const robin = /^Robin Démo \(/;
    const robinLists = await rows
      .nth(1)
      .getByRole("combobox")
      .evaluateAll((selects, pattern) => {
        const re = new RegExp(pattern);
        return (selects as HTMLSelectElement[]).map((s) => ({
          offered: [...s.options].some((o) => re.test(o.text)),
          placed: re.test(s.selectedOptions[0]?.text ?? ""),
        }));
      }, robin.source);
    for (const list of robinLists) expect(list.offered).toBe(list.placed);
    await expectNoSeriousA11yViolations(page);
  });
});

test.describe("Calendrier du mois (ordinateur)", () => {
  test.skip(({ browserName }) => browserName !== "chromium", "écran d'ordinateur");

  test("un admin consulte au clavier les bénévoles du mois et leur nombre de permanences (G3)", async ({
    page,
    request,
  }) => {
    await signInWithSecondFactor(page, request, ADMIN_DEMO);
    await page.goto("/hommesdeterre/admin");
    const menu = page
      .getByRole("navigation", { name: "Navigation administrateur" })
      .getByRole("link", { name: "Distributions" });
    await menu.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { level: 1, name: "Distributions" })).toBeVisible();

    // Jeu de données : planning du trimestre en cours envoyé, période de commande du mois.
    await expect(page.getByText(/^Commandes de \S+ : /)).toBeVisible();
    const list = page.getByRole("region", { name: "Distributions" });
    await expect(list.getByText(/^Bénévoles : .+ \(\d+\)/).first()).toBeVisible();
    await expectNoSeriousA11yViolations(page);

    // Mois suivant, au clavier : décembre a aussi ses bénévoles (même trimestre).
    await page.getByRole("link", { name: "Mois suivant" }).focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/mois=\d{4}-\d{2}$/);
    await expect(list.getByText(/^Bénévoles : .+ \(\d+\)/).first()).toBeVisible();
  });
});
