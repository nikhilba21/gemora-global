import type React from "react";

/**
 * Resilient image loading fallback rotating among verified local jewelry assets
 * to guarantee that no blog post ever displays a broken image.
 */
export function handleImageError(e: React.SyntheticEvent<HTMLImageElement, Event>) {
  const fallbacks = [
    "/assets/blog/jewellery-export-india.png",
    "/assets/blog/jaipur-manufacturing-hub.png",
    "/assets/blog/usa-jewellery-export.png",
    "/assets/blog/jewellery-trends-2026.png",
  ];
  const currentSrc = e.currentTarget.src;
  const filtered = fallbacks.filter((f) => !currentSrc.includes(f));
  const fallback =
    filtered[Math.floor(Math.random() * filtered.length)] || fallbacks[0];
  e.currentTarget.src = fallback;
}

/**
 * Deterministically retrieves a highly relevant, high-resolution, non-broken
 * jewellery image based on the post category, title, or tags.
 * Kept standalone (without importing blogStore) so non-blog pages stay lightweight.
 */
export function getSafeBlogImage(
  post: { id: number; slug: string; title: string; category?: string } | undefined,
): string {
  if (!post) {
    return "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=800&q=80";
  }

  const images = {
    kundan: [
      "https://images.unsplash.com/photo-1603561591411-07134e71a2a9?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1599643477877-530eb83abc8e?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1617038260897-41a1f14a8ca0?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1685954625078-4db81d6cd202?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1630019852942-f89202989a59?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1635767798638-3e25273a8236?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1627225924765-552d49cf47ad?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1626497746470-20ed6792330a?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1601121141461-9d6647bca1ed?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1573408301185-9146fe634ad0?auto=format&fit=crop&w=800&q=80",
    ],
    oxidised: [
      "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1602751584552-8ba73aad10e1?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1506630448388-4e683c67ddb0?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1601121141461-9d6647bca1ed?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1543294001-f7cbfe92237e?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1617038220319-276d3cfab638?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1598560917505-59a3ad559071?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1611085583191-a3b1a30a8a3a?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1631557920190-706797f1f964?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1633114128174-2f8aa4967942?auto=format&fit=crop&w=800&q=80",
    ],
    diamond: [
      "https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1629190209673-f938f2a6409b?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1611085583191-a3b1a30a8a3a?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1635200845348-18e539958a5e?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1637416067365-2b5d7e8fe839?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1638805981949-666874284587?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1642104704074-93d264f724cd?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1644917992765-a8a2a2223a8a?auto=format&fit=crop&w=800&q=80",
    ],
    general: [
      "https://images.unsplash.com/photo-1588444839799-eb0c99e538c5?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1598560917505-59a3ad559071?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1635200845348-18e539958a5e?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1603561591411-07134e71a2a9?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1629190209673-f938f2a6409b?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1617038260897-41a1f14a8ca0?auto=format&fit=crop&w=800&q=80",
    ],
  };

  const titleLower = post.title.toLowerCase();
  const categoryLower = (post.category || "").toLowerCase();

  let chosenList = images.general;

  if (
    titleLower.includes("kundan") ||
    titleLower.includes("bridal") ||
    titleLower.includes("wedding") ||
    titleLower.includes("temple") ||
    titleLower.includes("meenakari") ||
    titleLower.includes("traditional") ||
    categoryLower.includes("bridal")
  ) {
    chosenList = images.kundan;
  } else if (
    titleLower.includes("oxidised") ||
    titleLower.includes("oxidized") ||
    titleLower.includes("silver") ||
    titleLower.includes("jhumka") ||
    titleLower.includes("boho") ||
    titleLower.includes("antique")
  ) {
    chosenList = images.oxidised;
  } else if (
    titleLower.includes("american diamond") ||
    titleLower.includes("ad") ||
    titleLower.includes("cz") ||
    titleLower.includes("minimalist") ||
    titleLower.includes("diamond") ||
    categoryLower.includes("materials")
  ) {
    chosenList = images.diamond;
  }

  const key = post.slug || post.title;
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = key.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % chosenList.length;

  return chosenList[index];
}
