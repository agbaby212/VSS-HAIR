import type { Product } from "../shared";

export type SitePhoto = { src?: string; alt: string; width: number; height: number };

const photo = (alt: string, size: number, src?: string): SitePhoto => ({ src, alt, width: size, height: size });

// Static photos are stored in client/public/images and served from /images.
export const photos = {
  hero: {
    main: photo("Three body-wave hair bundles", 800, "/images/body-wave-bundle.jpg"),
    detail: photo("A lace frontal with straight hair", 600, "/images/cat-frontals-closures.jpg"),
    wig: photo("A burgundy wig on a mannequin", 600, "/images/cat-wigs.jpg"),
  },
  // Category circles sit next to a text label, so their alt is empty (the label already names the link).
  // A screen reader would otherwise say the same thing twice.
  categories: {
    bundles: photo("", 400, "/images/cat-bundles.jpg"),
    frontals_closures: photo("", 400, "/images/cat-frontals-closures.jpg"),
    wigs: photo("", 400, "/images/cat-wigs.jpg"),
    extensions: photo("", 400, "/images/cat-extensions.jpg"),
    hair_care: photo("", 400, "/images/cat-hair-care.jpg"),
  } satisfies Record<Product["category"], SitePhoto>,
  bridalBand: photo("A bride in her finished wedding look", 800),
    about: photo("The owner of VSS Hair", 600),
} as const;