export const GALLERY_CATEGORIES = [
  { value: "before_after", label: "Before and after" },
  { value: "bridal", label: "Bridal looks" },
  { value: "braids", label: "Braids" },
  { value: "nails", label: "Nails" },
] as const;

export type GalleryCategory = (typeof GALLERY_CATEGORIES)[number]["value"];

export type GalleryPhoto = { src?: string; alt: string };

// A "before and after" look has both photos. Every other look has just one
export type GalleryItem = {
  id: string;
  category: GalleryCategory;
  title: string;
  photo: GalleryPhoto; // for a before and after look, this is the AFTER
  before?: GalleryPhoto;
};

// Anything that is not one of ours (a mistyped address) becomes "show everything"
export function parseGalleryCategory(value: string | null): GalleryCategory | undefined {
  return GALLERY_CATEGORIES.find((category) => category.value === value)?.value;
}

export function filterGallery(items: GalleryItem[], category: GalleryCategory | undefined): GalleryItem[] {
  return category ? items.filter((item) => item.category === category) : items;
}

export function filterGalleryWithPhotos(items: GalleryItem[]): GalleryItem[] {
  return items.filter((item) => {
    if (!item.photo.src) return false;
    return !item.before || Boolean(item.before.src && item.before.src !== item.photo.src);
  });
}

type LookMedia = { src?: string; beforeSrc?: string };

function look(
  id: string,
  category: GalleryCategory,
  title: string,
  pair = false,
  media: LookMedia = {},
): GalleryItem {
  return {
    id,
    category,
    title,
    photo: { src: media.src, alt: pair ? `${title}, after` : title },
    ...(pair ? { before: { src: media.beforeSrc, alt: `${title}, before` } } : {}),
  };
}

const GALLERY_MEDIA: Record<string, LookMedia> = {
  "ba-silk-press": {
    beforeSrc: "https://i.pinimg.com/736x/84/6e/3c/846e3c71b0c3fd996b101ac474357ee0.jpg",
    src: "https://i.pinimg.com/736x/84/6e/3c/846e3c71b0c3fd996b101ac474357ee0.jpg",
  },
  "ba-wig-install": {
    beforeSrc: "https://i.pinimg.com/736x/60/c4/61/60c4616fae2a0d41310fc3bcb6d76c1e.jpg",
    src: "https://i.pinimg.com/736x/60/c4/61/60c4616fae2a0d41310fc3bcb6d76c1e.jpg",
  },
  "ba-knotless": {
    beforeSrc: "https://i.pinimg.com/1200x/be/77/fe/be77fe7c9fc02afd117a900e557b688a.jpg",
    src: "https://i.pinimg.com/1200x/be/77/fe/be77fe7c9fc02afd117a900e557b688a.jpg",
  },
  "bridal-makeup": { src: "https://i.pinimg.com/736x/38/4e/8b/384e8b3aa019ab891d66d92ad34bebe7.jpg" },
  "bridal-hair": { src: "https://i.pinimg.com/736x/15/dd/05/15dd0514051e9e2c6301584a1f96828e.jpg" },
  "bridal-party": { src: "https://i.pinimg.com/736x/16/35/aa/1635aaeb7f1ed9cfae24b3536164639d.jpg" },
  "braids-knotless": { src: "https://i.pinimg.com/1200x/b6/92/06/b69206e4d83cdae4095ca906044ecc0e.jpg" },
  "braids-box": { src: "https://i.pinimg.com/1200x/19/41/ea/1941ea0bd0db5b36a9bf8ac21e9152f6.jpg" },
  "braids-cornrows": { src: "https://i.pinimg.com/736x/02/f2/a6/02f2a6c576ba415bfeece104f6d551c1.jpg" },
  "nails-manicure": { src: "https://i.pinimg.com/1200x/c9/57/f0/c957f0e1917e1446b532ffdfe9fcaf37.jpg" },
  "nails-pedicure": { src: "https://i.pinimg.com/736x/34/e1/9a/34e19a96f9cbce7223b9adee1cdaa69a.jpg" },
  "nails-art": { src: "/images/nails-acrylics.jpg" },
};

const galleryLook = (id: string, category: GalleryCategory, title: string, pair = false) =>
  look(id, category, title, pair, GALLERY_MEDIA[id] ?? {});

export const GALLERY_ITEMS: GalleryItem[] = [
  galleryLook("ba-silk-press", "before_after", "Silk press", true),
  galleryLook("ba-wig-install", "before_after", "Wig install", true),
  galleryLook("ba-knotless", "before_after", "Knotless braids", true),
  galleryLook("bridal-makeup", "bridal", "Bridal makeup"),
  galleryLook("bridal-hair", "bridal", "Bridal hair styling"),
  galleryLook("bridal-party", "bridal", "Bridesmaids"),
  galleryLook("braids-knotless", "braids", "Knotless braids"),
  galleryLook("braids-box", "braids", "Box braids"),
  galleryLook("braids-cornrows", "braids", "Cornrows"),
  galleryLook("nails-manicure", "nails", "Manicure"),
  galleryLook("nails-pedicure", "nails", "Pedicure"),
  galleryLook("nails-art", "nails", "Nail art"),
];