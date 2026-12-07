import type { Product } from "../shared";

export type SitePhoto = { src?: string; alt: string; width: number; height: number };

const photo = (alt: string, size: number, src?: string): SitePhoto => ({ src, alt, width: size, height: size });

export const photos = {
  hero: {
    main: photo(
      "Sleek high ponytail hairstyle",
      1200,
      "https://i.pinimg.com/736x/c6/af/f4/c6aff4d6fd4461232ba91b3517e647f1.jpg",
    ),
    detail: photo(
      "Braided hairstyle detail",
      600,
      "https://i.pinimg.com/236x/d6/9c/20/d69c20cddd5693b7073adca10ba324a3.jpg",
    ),
    bridal: photo(
      "Bridal hairstyle with long black waves",
      600,
      "https://i.pinimg.com/1200x/df/16/eb/df16ebe38477c882cf9729cd76d244c2.jpg",
    ),
  },
  // Category circles sit next to a text label, so their alt is empty (the label already names the link).
  // A screen reader would otherwise say the same thing twice.
  categories: {
    bundles: photo("", 400, "https://i.pinimg.com/1200x/cd/47/0f/cd470f623e89ac9115b2f5853635bce7.jpg"),
    frontals_closures: photo("", 400, "https://i.pinimg.com/736x/10/f3/7f/10f37fa6bf39b624745bf76a18b7fd01.jpg"),
    wigs: photo("", 400, "https://i.pinimg.com/736x/ff/3a/3f/ff3a3fdc59ae645f5673a11e47dad7cc.jpg"),
    extensions: photo("", 400, "https://i.pinimg.com/736x/51/9d/d7/519dd7f64baab738edc62227b8074ddd.jpg"),
    hair_care: photo("", 400, "https://i.pinimg.com/1200x/4f/c3/09/4fc30968c23e8dc984984f1eb5fe4f8d.jpg"),
  } satisfies Record<Product["category"], SitePhoto>,
  bridalBand: photo(
    "Bridal hairstyle with long black waves",
    800,
    "https://i.pinimg.com/1200x/df/16/eb/df16ebe38477c882cf9729cd76d244c2.jpg",
  ),
  about: photo(
    "Portrait of the VSS Hair founder",
    600,
    "https://i.pinimg.com/1200x/6d/94/78/6d9478b8b8f8efe89330174a07385cad.jpg",
  ),
} as const;