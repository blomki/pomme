"use client";

import Box from "@mui/material/Box";
import type { SxProps, Theme } from "@mui/material/styles";
import type { ReactNode } from "react";

import { m3 } from "../theme/create-theme";

/**
 * Petits décors végétaux de l'accueil du site public (fiche #182) : feuilles, pommes de terre,
 * touffe d'herbe sur sa motte. La carotte du bandeau, elle, est l'illustration d'origine, servie
 * telle quelle depuis public/illustrations/carrot.svg (fiche #201, voir PublicHomeView).
 *
 * Pourquoi du SVG écrit à la main plutôt que des images ? Ces décors prennent les couleurs du
 * thème de l'AMAP (rôles M3), en clair comme en sombre, sans fichier à charger, et restent nets à
 * toutes les tailles : les feuilles prennent la couleur secondaire, les pommes de terre la
 * tertiaire. On les mélange (color-mix) avec la couleur du texte pour obtenir les traits, plus
 * sombres, et avec la surface pour les reflets.
 *
 * Tous ces dessins sont décoratifs : aria-hidden, focusable="false", aucun texte ni lien, et
 * pointer-events: none pour ne jamais gêner un clic.
 */

const mix = (a: string, percent: number, b: string) => `color-mix(in srgb, ${a} ${percent}%, ${b})`;

/** Couleurs du dessin, toutes tirées du thème. */
const INK = {
  /** Reflet clair (sur les pommes de terre). */
  highlight: mix(m3("inversePrimary"), 70, m3("surfaceContainerLowest")),
  /** Trait des feuilles d'automne : la couleur primaire assombrie. */
  autumnLine: mix(m3("primary"), 45, m3("onSurface")),
  leaf: mix(m3("secondary"), 85, m3("tertiary")),
  leafLight: mix(m3("secondary"), 55, m3("secondaryContainer")),
  leafLine: mix(m3("secondary"), 40, m3("onSurface")),
  autumn: mix(m3("primary"), 70, m3("tertiary")),
  potato: mix(mix(m3("tertiary"), 40, m3("tertiaryContainer")), 85, m3("primary")),
  potatoLine: mix(m3("tertiary"), 35, m3("onSurface")),
  soil: mix(m3("primary"), 30, m3("onSurface")),
  soilLight: mix(m3("primary"), 45, m3("onSurface")),
};

/** Une feuille en amande, pointe vers la droite, placée par translate/rotate, avec sa nervure. */
function Leaf({
  x,
  y,
  angle,
  length = 26,
  fill = INK.leaf,
  line = INK.leafLine,
}: {
  x: number;
  y: number;
  angle: number;
  length?: number;
  fill?: string;
  line?: string;
}) {
  const w = length * 0.4;
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`}>
      <path
        d={`M0 0 C ${length * 0.25} ${-w}, ${length * 0.75} ${-w}, ${length} 0 C ${length * 0.75} ${w}, ${length * 0.25} ${w}, 0 0 Z`}
        fill={fill}
        stroke={line}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <path d={`M2 0 L ${length * 0.82} 0`} stroke={line} strokeWidth={1} />
    </g>
  );
}

/** Une pomme de terre : un ovale cabossé, deux ou trois « yeux ». */
function Potato({
  x,
  y,
  angle = 0,
  size = 1,
}: {
  x: number;
  y: number;
  angle?: number;
  size?: number;
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle}) scale(${size})`}>
      <path
        d="M-22 -2 C -22 -14, -8 -17, 4 -15 C 17 -13, 24 -6, 22 4 C 20 14, 6 17, -6 15 C -18 13, -22 8, -22 -2 Z"
        fill={INK.potato}
        stroke={INK.potatoLine}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <path
        d="M-13 -8 C -9 -11, -4 -12, 0 -12"
        fill="none"
        stroke={INK.highlight}
        strokeWidth={2.5}
        strokeLinecap="round"
      />
      <circle cx={-8} cy={3} r={1.4} fill={INK.potatoLine} />
      <circle cx={6} cy={-4} r={1.4} fill={INK.potatoLine} />
      <circle cx={10} cy={7} r={1.2} fill={INK.potatoLine} />
    </g>
  );
}

/** Un brin : une tige courbe et ses petites feuilles alternées. */
function Sprig({
  x,
  y,
  angle = 0,
  size = 1,
}: {
  x: number;
  y: number;
  angle?: number;
  size?: number;
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle}) scale(${size})`}>
      <path
        d="M0 0 C 4 -18, 6 -34, 4 -52"
        fill="none"
        stroke={INK.leafLine}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <Leaf x={3} y={-14} angle={-30} length={18} />
      <Leaf x={4} y={-24} angle={-150} length={18} />
      <Leaf x={5} y={-36} angle={-40} length={16} />
      <Leaf x={5} y={-42} angle={-140} length={15} />
      <Leaf x={4} y={-52} angle={-90} length={14} />
    </g>
  );
}

/** Un décor : un SVG décoratif posé en absolu, qui ne prend ni le focus ni les clics. */
function Decor({
  viewBox,
  sx,
  children,
  name,
}: {
  viewBox: string;
  sx: SxProps<Theme>;
  children: ReactNode;
  name: string;
}) {
  return (
    <Box
      aria-hidden="true"
      sx={[
        { position: "absolute", pointerEvents: "none", "& svg": { display: "block" } },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <svg
        viewBox={viewBox}
        width="100%"
        height="100%"
        aria-hidden="true"
        focusable="false"
        data-decor={name}
      >
        {children}
      </svg>
    </Box>
  );
}

/**
 * Décors autour du bandeau : une feuille et une pomme de terre en haut à gauche, deux feuilles en
 * bas à gauche, une pomme de terre et un brin en bas à droite, au pied de la carotte. Ils restent
 * dans les marges du bandeau (jamais sur le texte) ; masqués sur téléphone, où la place manque.
 */
export function HeroDecorations() {
  const hideOnPhone = { display: { xs: "none", sm: "block" } };
  return (
    <>
      <Decor
        name="bandeau-haut-gauche"
        viewBox="0 0 80 90"
        sx={{
          ...hideOnPhone,
          left: { sm: -14, md: -22 },
          top: { sm: -18, md: -22 },
          width: { sm: 56, md: 76 },
          height: { sm: 64, md: 86 },
        }}
      >
        <Leaf x={10} y={70} angle={-70} length={44} />
        <Potato x={52} y={22} angle={-15} size={0.95} />
      </Decor>
      <Decor
        name="bandeau-bas-gauche"
        viewBox="0 0 100 60"
        sx={{
          ...hideOnPhone,
          left: { sm: 12, md: 28 },
          bottom: { sm: -22, md: -28 },
          width: { sm: 72, md: 96 },
          height: { sm: 44, md: 58 },
        }}
      >
        <Leaf x={8} y={40} angle={-30} length={40} fill={INK.autumn} line={INK.autumnLine} />
        <Leaf x={50} y={32} angle={15} length={40} />
      </Decor>
      <Decor
        name="bandeau-bas-droite"
        viewBox="0 0 90 100"
        sx={{
          ...hideOnPhone,
          right: { sm: -12, md: -20 },
          bottom: { sm: -26, md: -34 },
          width: { sm: 62, md: 86 },
          height: { sm: 70, md: 96 },
        }}
      >
        <Sprig x={58} y={70} angle={20} size={1.1} />
        <Potato x={34} y={80} angle={10} size={1.1} />
      </Decor>
    </>
  );
}

/**
 * Décors au pied de l'accueil, juste au-dessus du pied de page : feuilles et pommes de terre à
 * gauche, touffe d'herbe sur sa motte de terre à droite. Ils occupent l'espace entre la dernière
 * section et le pied de page, sans recouvrir de contenu ; masqués sur téléphone.
 */
export function FooterDecorations() {
  const shown = { display: { xs: "none", md: "block" } };
  return (
    <>
      <Decor
        name="pied-gauche"
        viewBox="0 0 120 80"
        sx={{ ...shown, left: -24, bottom: -66, width: 120, height: 80 }}
      >
        <Leaf x={4} y={34} angle={-40} length={36} />
        <Leaf x={52} y={22} angle={-160} length={30} fill={INK.autumn} line={INK.autumnLine} />
        <Potato x={40} y={60} angle={-10} />
        <Potato x={84} y={66} angle={20} size={0.8} />
      </Decor>
      <Decor
        name="pied-droite"
        viewBox="0 0 140 100"
        sx={{ ...shown, right: -24, bottom: -64, width: 140, height: 100 }}
      >
        {/* Motte de terre posée sur le bord du pied de page. */}
        <path
          d="M6 100 C 14 84, 34 78, 54 80 C 72 72, 100 74, 116 84 C 128 88, 136 94, 138 100 Z"
          fill={INK.soil}
          stroke={INK.soilLight}
          strokeWidth={1.5}
        />
        <circle cx={40} cy={90} r={2} fill={INK.soilLight} />
        <circle cx={92} cy={88} r={2.4} fill={INK.soilLight} />
        {/* Brins d'herbe : des pointes fines, de hauteurs et d'inclinaisons variées. */}
        {[
          "M50 82 C 46 60, 40 40, 30 18 C 44 38, 54 58, 58 80 Z",
          "M58 80 C 58 56, 60 30, 66 4 C 66 30, 66 56, 66 80 Z",
          "M66 80 C 70 58, 78 38, 92 20 C 82 42, 76 60, 74 80 Z",
          "M74 80 C 80 64, 90 50, 106 40 C 94 54, 86 66, 82 80 Z",
          "M44 82 C 36 68, 26 58, 12 52 C 26 62, 34 72, 38 84 Z",
        ].map((d, i) => (
          <path
            key={d}
            d={d}
            fill={i % 2 === 0 ? INK.leaf : INK.leafLight}
            stroke={INK.leafLine}
            strokeWidth={1.4}
            strokeLinejoin="round"
          />
        ))}
      </Decor>
    </>
  );
}
