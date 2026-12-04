import { BANNER_GROUPS, readBannerVisual, type BannerImages } from "@/domain/banner-images";
import type { BannerSource, ShownBannerVisual } from "@/ui/layout/PageBanner";

import { iconSvg } from "./icons";

/**
 * Visuels des bandeaux d'un espace (admin, référent), prêts à afficher : l'adresse des images, le
 * dessin des icônes (fiche #198). Calculé côté serveur : les pages ne reçoivent que les icônes
 * utilisées, jamais le jeu complet.
 */
export async function bannerSource(amap: {
  bannerImages: BannerImages;
  logoUrl: string | null;
}): Promise<BannerSource> {
  const visuals: BannerSource["visuals"] = {};
  for (const group of BANNER_GROUPS) {
    const visual = readBannerVisual(amap.bannerImages[group]);
    if (!visual) continue;
    let shown: ShownBannerVisual | null = null;
    if (visual.kind === "image") shown = { kind: "image", url: visual.url };
    else {
      const svg = await iconSvg(visual.icon);
      if (svg) shown = { kind: "icon", svg };
    }
    if (shown) visuals[group] = shown;
  }
  return { visuals, logoUrl: amap.logoUrl };
}
