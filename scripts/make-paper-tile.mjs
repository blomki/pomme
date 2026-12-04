// Fabrique la tuile de papier du fond des pages (fiche #185, ADR 0057).
//
// Source : photo de papier aquarelle de kiwihug sur Unsplash (kiwihug-zGZYQQVmXw0, 3247 × 4599 px),
// pas versionnée (1,4 Mo) : la télécharger, puis
//   node scripts/make-paper-tile.mjs chemin/vers/la-photo.jpg
// La tuile est écrite dans public/textures/papier.webp.
//
// Pourquoi tant d'étapes ? Répétée telle quelle, la photo montrerait des coutures (ses bords ne
// se raccordent pas) et ses variations de lumière (vignetage). On ne garde donc que le grain :
//  1. un carré homogène de la photo, en niveaux de gris, réduit de moitié (grain plus fin) ;
//  2. on retire les variations lentes de lumière : image moins sa version très floue ;
//  3. raccord sans couture, en deux passes (largeur puis hauteur) : on mélange l'image avec
//     elle-même décalée d'une demi-tuile. Au bord, on montre la copie décalée (dont les bords
//     viennent du milieu de la photo, donc se raccordent) ; au centre, l'original (qui cache la
//     couture de la copie). Le mélange de deux grains les adoucit : on recompense l'écart type ;
//  4. le grain est centré sur le gris moyen (128) : le fond l'applique en « hard-light »
//     (lumière crue), où 128 ne change rien, plus sombre assombrit et plus clair éclaircit. Une
//     seule tuile marche ainsi en clair comme en sombre, avec la couleur du thème de l'AMAP.
import sharp from "sharp";

const [, , input, output = "public/textures/papier.webp"] = process.argv;
if (!input) {
  console.error("Usage : node scripts/make-paper-tile.mjs photo.jpg [sortie.webp]");
  process.exit(1);
}

/** Côté de la tuile, en pixels. 512 : assez grand pour que la répétition ne se voie pas. */
const SIZE = 512;
/** Carré pris dans la photo (en haut à droite, la zone la plus régulière), avant réduction. */
const CROP = { left: 1900, top: 500, width: SIZE * 2, height: SIZE * 2 };
/** Rayon du flou qui mesure les variations lentes de lumière, retirées ensuite. */
const LIGHT_SIGMA = 24;
/** Écart type du grain dans la tuile, en niveaux de gris autour de 128. */
const GRAIN_STD = Number(process.env.GRAIN_STD ?? 2.2);

const grey = async (image) => Float64Array.from(await image.greyscale().raw().toBuffer());

const photo = sharp(input).extract(CROP).resize(SIZE, SIZE, { kernel: "lanczos3" });
const pixels = await grey(photo.clone());
const blurred = await grey(
  sharp(await photo.clone().greyscale().raw().toBuffer(), {
    raw: { width: SIZE, height: SIZE, channels: 1 },
  }).blur(LIGHT_SIGMA),
);
// 2. Le grain seul, autour de zéro.
let grain = pixels.map((value, i) => value - (blurred.at(i) ?? value));

const std = (values) => {
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length);
};

// 3. Raccord : poids 1 partout, sauf sur une bande de BAND pixels le long du bord où il descend
// doucement à 0. La copie décalée n'apparaît que là : une bande large répéterait chaque motif
// deux fois par tuile, et la répétition se verrait.
const BAND = 72;
const weight = (k) => {
  const t = Math.min(1, (Math.min(k, SIZE - 1 - k) + 0.5) / BAND);
  return t * t * (3 - 2 * t);
};
const half = SIZE / 2;
const blendShifted = (values, horizontal) => {
  const out = new Float64Array(values.length);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const w = weight(horizontal ? x : y);
      const shifted = horizontal
        ? values[y * SIZE + ((x + half) % SIZE)]
        : values[((y + half) % SIZE) * SIZE + x];
      // Deux grains indépendants mélangés par w et 1 - w : on divise par la norme des poids
      // pour garder le même contraste partout (sinon une croix plus douce se verrait).
      out[y * SIZE + x] =
        (w * values[y * SIZE + x] + (1 - w) * shifted) / Math.sqrt(w * w + (1 - w) * (1 - w));
    }
  }
  return out;
};
grain = blendShifted(blendShifted(grain, true), false);

// 4. Centré sur 128, à l'écart type voulu. Les points isolés (poussières de la photo) sont
// écrêtés : revenant à la même place à chaque tuile, ils trahiraient la répétition.
const spread = std(grain);
grain = grain.map((value) => Math.max(-2 * spread, Math.min(2 * spread, value)));
const scale = GRAIN_STD / std(grain);
const tile = Buffer.from(
  grain.map((value) => Math.max(0, Math.min(255, Math.round(128 + value * scale)))),
);
const info = await sharp(tile, { raw: { width: SIZE, height: SIZE, channels: 1 } })
  // Qualité 95 : le grain garde son contraste (à 70, la compression l'effaçait presque) et la
  // tuile pèse environ 30 ko ; sans perte, elle en pèserait le triple.
  .webp({ quality: 95, effort: 6 })
  .toFile(output);
console.log(`${output} : ${SIZE} × ${SIZE} px, ${Math.round(info.size / 1024)} ko`);
