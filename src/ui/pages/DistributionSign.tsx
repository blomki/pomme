"use client";

import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import type { ReactNode } from "react";

import { m3, SHAPE } from "../theme/create-theme";

/**
 * Couleurs du feuillage et de la tomate : c'est un dessin, comme les illustrations des
 * producteurs, donc des couleurs fixes plutôt que des rôles M3 (une tomate reste rouge, quelle que
 * soit la couleur de l'AMAP). En sombre, des tons plus sourds pour ne pas éblouir.
 * La pancarte, elle (fond, bord, ficelle, clou), suit le thème de l'AMAP : le texte posé dessus
 * garde ainsi le contraste vérifié du thème, en clair comme en sombre.
 */
export const SIGN_ILLUSTRATION = {
  light: {
    leaf: "#a3b07a",
    leafLine: "#5e6a3a",
    seed: "#8a5a3c",
    stem: "#6b4a32",
    tomato: "#e0573e",
    tomatoLight: "#f08a6e",
    tomatoLine: "#9c3324",
  },
  dark: {
    leaf: "#6f7a4f",
    leafLine: "#3c4426",
    seed: "#6a4430",
    stem: "#4e3626",
    tomato: "#a8412f",
    tomatoLight: "#bf604b",
    tomatoLine: "#6e2418",
  },
} as const;

type Palette = Record<keyof (typeof SIGN_ILLUSTRATION)["light"], string>;

/** Les couleurs du dessin, en variables CSS, pour que le mode sombre les remplace d'un coup. */
const paletteVariables = (palette: Palette) =>
  Object.fromEntries(Object.entries(palette).map(([key, value]) => [`--sign-${key}`, value]));
const color = (key: keyof Palette) => `var(--sign-${key})`;

/** Part de la couleur dorée du thème dans le fond de la pancarte (le beige du dessin). */
export const BOARD_TINT = 22;
/** Fond de la pancarte : la surface du thème, teintée de sa couleur dorée. */
const BOARD = `color-mix(in srgb, ${m3("tertiaryContainer")} ${BOARD_TINT}%, ${m3("surfaceContainerLow")})`;
/** Bord et ficelle : la couleur du texte adoucie, un brun dans les thèmes chauds. */
const WOOD = `color-mix(in srgb, ${m3("outline")} 55%, ${m3("tertiary")})`;

/**
 * Une feuille en amande, pointe vers la droite, de longueur `length` : on la place ensuite avec
 * translate/rotate. La nervure centrale donne le côté « dessiné ».
 */
function Leaf({
  x,
  y,
  angle,
  length = 26,
  fill = "leaf",
}: {
  x: number;
  y: number;
  angle: number;
  length?: number;
  fill?: keyof Palette;
}) {
  const w = length * 0.42;
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`}>
      <path
        d={`M0 0 C ${length * 0.25} ${-w}, ${length * 0.75} ${-w}, ${length} 0 C ${length * 0.75} ${w}, ${length * 0.25} ${w}, 0 0 Z`}
        fill={color(fill)}
        stroke={color("leafLine")}
        strokeWidth={1.4}
        strokeLinejoin="round"
      />
      <path d={`M2 0 L ${length * 0.8} 0`} stroke={color("leafLine")} strokeWidth={0.9} />
    </g>
  );
}

/** Branche de gauche et tomate. Le bord droit du dessin passe sous la pancarte. */
function LeftDecor() {
  return (
    <svg viewBox="0 0 120 240" width="100%" height="100%" aria-hidden focusable="false">
      <path
        d="M112 168 C 88 130, 56 92, 14 30"
        fill="none"
        stroke={color("stem")}
        strokeWidth={2.2}
        strokeLinecap="round"
      />
      <Leaf x={24} y={45} angle={-150} />
      <Leaf x={30} y={52} angle={-60} length={24} />
      <Leaf x={44} y={72} angle={-165} length={28} />
      <Leaf x={52} y={82} angle={-75} length={26} />
      <Leaf x={68} y={103} angle={-160} length={28} />
      <Leaf x={76} y={114} angle={-80} length={25} />
      <Leaf x={92} y={136} angle={-170} length={27} />
      <Leaf x={14} y={30} angle={-120} length={22} />
      {/* Tomate : un rond un peu aplati, un reflet, et sa collerette verte. */}
      <g>
        <path
          d="M64 176 C 34 172, 22 196, 26 214 C 30 234, 54 240, 72 236 C 96 230, 106 212, 102 196 C 98 180, 84 174, 64 176 Z"
          fill={color("tomato")}
          stroke={color("tomatoLine")}
          strokeWidth={2}
        />
        <path
          d="M38 196 C 40 188, 46 184, 52 183"
          fill="none"
          stroke={color("tomatoLight")}
          strokeWidth={4}
          strokeLinecap="round"
        />
        <path
          d="M64 180 L 52 170 L 60 172 L 58 160 L 66 170 L 74 162 L 72 172 L 84 170 L 70 180 Z"
          fill={color("leaf")}
          stroke={color("leafLine")}
          strokeWidth={1.4}
          strokeLinejoin="round"
        />
        <path
          d="M66 166 C 66 158, 68 154, 72 152"
          fill="none"
          stroke={color("leafLine")}
          strokeWidth={2}
        />
      </g>
    </svg>
  );
}

/** Deux branches à droite : graines brunes en haut, feuilles vertes en bas. */
function RightDecor() {
  return (
    <svg viewBox="0 0 120 240" width="100%" height="100%" aria-hidden focusable="false">
      <path
        d="M10 130 C 40 100, 60 60, 66 8"
        fill="none"
        stroke={color("stem")}
        strokeWidth={2.2}
        strokeLinecap="round"
      />
      <Leaf x={66} y={10} angle={-80} length={14} fill="seed" />
      <Leaf x={64} y={28} angle={-30} length={14} fill="seed" />
      <Leaf x={62} y={34} angle={-140} length={13} fill="seed" />
      <Leaf x={56} y={56} angle={-20} length={15} fill="seed" />
      <Leaf x={52} y={64} angle={-150} length={14} fill="seed" />
      <Leaf x={44} y={86} angle={-15} length={15} fill="seed" />
      <Leaf x={36} y={96} angle={-145} length={13} fill="seed" />
      <path
        d="M10 228 C 40 210, 74 180, 110 150"
        fill="none"
        stroke={color("stem")}
        strokeWidth={2.2}
        strokeLinecap="round"
      />
      <Leaf x={30} y={215} angle={-70} length={26} />
      <Leaf x={36} y={212} angle={20} length={24} />
      <Leaf x={56} y={196} angle={-75} length={28} />
      <Leaf x={62} y={192} angle={15} length={26} />
      <Leaf x={82} y={173} angle={-70} length={26} />
      <Leaf x={88} y={168} angle={10} length={24} />
      <Leaf x={108} y={152} angle={-40} length={22} />
    </svg>
  );
}

/** Le clou et la ficelle, au-dessus de la pancarte. */
function Hanger() {
  return (
    <svg viewBox="0 0 220 64" width="100%" height="100%" aria-hidden focusable="false">
      <path
        d="M14 64 L 110 12 L 206 64"
        fill="none"
        stroke={WOOD}
        strokeWidth={2.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={110} cy={11} r={9} fill={m3("tertiaryContainer")} stroke={WOOD} strokeWidth={2} />
      <circle cx={107} cy={8} r={2.5} fill={m3("surfaceContainerLowest")} opacity={0.7} />
    </svg>
  );
}

/** Marge de chaque côté de la pancarte, où pousse le feuillage. */
const SIDE = { xs: "36px", sm: "56px" };
/** Hauteur de la ficelle au-dessus de la pancarte. */
const HANGER_HEIGHT = 56;

/**
 * Pancarte suspendue à un clou, entre deux branches de feuillage et une tomate : l'habillage de
 * la section « Prochaine distribution ». Le dessin est décoratif (aria-hidden) ; le contenu
 * (titre, date, bouton) est du vrai HTML posé sur la pancarte, lisible et utilisable au clavier.
 *
 * Pourquoi plusieurs petits SVG plutôt qu'une seule image ? La hauteur de la pancarte dépend de
 * son contenu (un lieu sur deux lignes, un texte « date bientôt annoncée ») : on la dessine en
 * HTML, et le feuillage, la ficelle et la tomate s'accrochent à ses coins sans se déformer.
 */
export function DistributionSign({ children }: { children: ReactNode }) {
  return (
    <Box
      sx={(theme: Theme) => ({
        ...paletteVariables(SIGN_ILLUSTRATION.light),
        ...theme.applyStyles("dark", paletteVariables(SIGN_ILLUSTRATION.dark)),
        position: "relative",
        // Seule sur sa ligne (billet masqué), la pancarte garde une taille de pancarte.
        maxWidth: 560,
        mx: "auto",
        px: SIDE,
        pt: `${HANGER_HEIGHT}px`,
        pb: 1,
      })}
    >
      <Box
        aria-hidden
        sx={{
          position: "absolute",
          top: 0,
          left: "50%",
          transform: "translateX(-50%)",
          width: "min(64%, 240px)",
          height: HANGER_HEIGHT + 2,
          zIndex: 1,
          "& svg": { display: "block" },
        }}
      >
        <Hanger />
      </Box>
      <Box
        aria-hidden
        sx={{
          position: "absolute",
          left: 0,
          bottom: 0,
          width: { xs: 62, sm: 100 },
          height: { xs: 124, sm: 200 },
          "& svg": { display: "block" },
        }}
      >
        <LeftDecor />
      </Box>
      <Box
        aria-hidden
        sx={{
          position: "absolute",
          right: 0,
          bottom: { xs: 24, sm: 32 },
          width: { xs: 62, sm: 100 },
          height: { xs: 124, sm: 200 },
          "& svg": { display: "block" },
        }}
      >
        <RightDecor />
      </Box>
      <Box
        sx={{
          position: "relative",
          zIndex: 1,
          px: { xs: 2, sm: 3 },
          pt: 3,
          pb: 3,
          textAlign: "center",
          color: m3("onSurface"),
          bgcolor: BOARD,
          border: "3px solid",
          borderColor: WOOD,
          borderRadius: SHAPE.medium,
          // Un liseré clair à l'intérieur du bord et une ombre douce : l'épaisseur du bois.
          boxShadow: `inset 0 0 0 3px color-mix(in srgb, ${m3("surfaceContainerLowest")} 60%, transparent), 0 8px 18px -6px color-mix(in srgb, ${m3("shadow")} 35%, transparent)`,
        }}
      >
        {children}
      </Box>
    </Box>
  );
}
