import type { ReactNode } from "react";

import { visibleSocialLinks } from "@/domain/social-links";
import { getCurrentSession } from "@/server/auth/session";
import { PublicSiteShell } from "@/ui/pages/PublicSiteShell";

import { AmapThemeBoundary, requireAmap } from "../../_components/AmapThemeBoundary";
import { loadPublicSite } from "../../_components/public-pages";

type Props = { children: ReactNode; params: Promise<{ amap: string }> };

// Site public d'une AMAP (stories H2 et H6) : son thème, son en-tête (logo, menu des pages
// publiées cochées « Dans le menu », Connexion ou Mon espace) et son pied de page (réseaux
// sociaux, liens, mentions légales). Rendu côté serveur.
export default async function AmapPublicLayout({ children, params }: Props) {
  const { amap: slug } = await params;
  const amap = await requireAmap(slug);
  const [site, session] = await Promise.all([loadPublicSite(amap.id), getCurrentSession()]);
  return (
    <AmapThemeBoundary slug={slug}>
      <PublicSiteShell
        amap={{ slug: amap.slug, name: amap.name, logoUrl: amap.logoUrl }}
        menu={site.menu}
        legalPath={site.legalPath}
        socialLinks={visibleSocialLinks(amap.socialLinks)}
        signedIn={Boolean(session)}
      >
        {children}
      </PublicSiteShell>
    </AmapThemeBoundary>
  );
}
