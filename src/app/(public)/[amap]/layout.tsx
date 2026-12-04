import type { ReactNode } from "react";

import { AmapThemeBoundary, requireAmap } from "../../_components/AmapThemeBoundary";
import { loadPublicSite } from "../../_components/public-pages";
import { getPublicViewer } from "@/server/public-viewer";
import { visibleSocialLinks } from "@/domain/social-links";
import { PublicSiteShell } from "@/ui/pages/PublicSiteShell";

type Props = { children: ReactNode; params: Promise<{ amap: string }> };

// Site public d'une AMAP (story H2) : son thème, son menu (pages publiées cochées « Dans le
// menu »), le lien des mentions légales et ses réseaux sociaux (fiche #175). Rendu côté serveur.
// Connecté : le bouton du haut porte son nom et mène à son espace (fiche #185).
export default async function AmapPublicLayout({ children, params }: Props) {
  const { amap: slug } = await params;
  const amap = await requireAmap(slug);
  const [site, viewer] = await Promise.all([loadPublicSite(amap.id), getPublicViewer(amap.slug)]);
  return (
    <AmapThemeBoundary slug={slug}>
      <PublicSiteShell
        amap={{ slug: amap.slug, name: amap.name, logoUrl: amap.logoUrl }}
        menu={site.menu}
        legalPath={site.legalPath}
        socialLinks={visibleSocialLinks(amap.socialLinks)}
        viewer={viewer}
      >
        {children}
      </PublicSiteShell>
    </AmapThemeBoundary>
  );
}
