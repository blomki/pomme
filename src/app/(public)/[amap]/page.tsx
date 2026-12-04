import type { Metadata } from "next";

import { getDatabase } from "@/db/client";
import { withAmapContext } from "@/db/context";
import { getPublicHome } from "@/server/pages";
import { getPublicViewer } from "@/server/public-viewer";
import { DEFAULT_HOME_SECTIONS } from "@/domain/home-sections";
import { PublicHomeView } from "@/ui/pages/PublicHomeView";

import { requireAmap } from "../../_components/AmapThemeBoundary";
import { loadPublicPage, pageMetadata } from "../../_components/public-pages";

type Props = { params: Promise<{ amap: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const amap = await requireAmap((await params).amap);
  const found = await loadPublicPage(amap.id, []);
  return found.status === "found" ? pageMetadata(amap, found.page) : { title: amap.name };
}

// Accueil du site public d'une AMAP ([domaine]/<amap>, story H2) : ses sections (fiche #174),
// remplies par l'admin (bandeau) ou automatiquement (billet, distribution, producteurs).
export default async function AmapPublicPage({ params }: Props) {
  const { amap: slug } = await params;
  const amap = await requireAmap(slug);
  const found = await loadPublicPage(amap.id, []);
  const [home, viewer] = await Promise.all([
    withAmapContext(getDatabase(), { amapId: amap.id, userId: null }, (tx) =>
      getPublicHome(tx, amap.id),
    ),
    getPublicViewer(amap.slug),
  ]);
  return (
    <PublicHomeView
      amap={{ slug: amap.slug, name: amap.name }}
      summary={found.status === "found" ? found.page.summary : ""}
      sections={found.status === "found" ? found.page.homeSections : DEFAULT_HOME_SECTIONS}
      home={home}
      signedIn={viewer !== null}
    />
  );
}
