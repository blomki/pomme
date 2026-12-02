import type { Metadata } from "next";

import { getDatabase } from "@/db/client";
import { withAmapContext } from "@/db/context";
import { DEFAULT_HOME_SECTIONS } from "@/domain/home-sections";
import { richTextPlain } from "@/domain/pages";
import { getPublicHome } from "@/server/pages";
import { PublicHome } from "@/ui/pages/PublicHome";

import { requireAmap } from "../../_components/AmapThemeBoundary";
import { loadPublicPage, pageMetadata } from "../../_components/public-pages";

type Props = { params: Promise<{ amap: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const amap = await requireAmap((await params).amap);
  const found = await loadPublicPage(amap.id, []);
  return found.status === "found" ? pageMetadata(amap, found.page) : { title: amap.name };
}

// Accueil du site public d'une AMAP ([domaine]/<amap>, stories H2 et H5) : les sections de la
// page d'accueil (bandeau, billet, prochaine distribution, producteurs), dans l'ordre fixé par
// l'application. Accueil pas encore publié : les sections par défaut.
export default async function AmapPublicPage({ params }: Props) {
  const { amap: slug } = await params;
  const amap = await requireAmap(slug);
  const found = await loadPublicPage(amap.id, []);
  const home = await withAmapContext(getDatabase(), { amapId: amap.id, userId: null }, (tx) =>
    getPublicHome(tx, amap.id),
  );
  const page = found.status === "found" ? found.page : null;
  return (
    <PublicHome
      amap={{ slug: amap.slug, name: amap.name }}
      summary={page?.summary ?? ""}
      text={page ? richTextPlain(page.body) : ""}
      sections={page?.homeSections ?? DEFAULT_HOME_SECTIONS}
      home={home}
    />
  );
}
