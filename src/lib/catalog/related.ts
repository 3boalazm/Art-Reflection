import { TAG_TYPES, tagSlugsOf, type ListedArtwork, type TagType } from "./types";

/**
 * "More like this" by rule, not by guess (06 §14): works that share the
 * most tags with the one being viewed. A shared mood or colour says more
 * about whether two works sit well together than a shared room does.
 */
const WEIGHT: Record<TagType, number> = { mood: 3, color: 3, style: 2, subject: 2, room: 1 };

export function relatedArtworks(artwork: ListedArtwork, catalog: ListedArtwork[], limit: number): ListedArtwork[] {
  return catalog
    .filter((candidate) => candidate.slug !== artwork.slug)
    .map((candidate) => {
      let score = 0;
      for (const type of TAG_TYPES) {
        const mine = tagSlugsOf(artwork, type);
        score += tagSlugsOf(candidate, type).filter((slug) => mine.includes(slug)).length * WEIGHT[type];
      }
      return { candidate, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.candidate.curatorRank - b.candidate.curatorRank)
    .slice(0, limit)
    .map((entry) => entry.candidate);
}
