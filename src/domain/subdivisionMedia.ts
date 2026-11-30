import type {
  SubdivisionFeature,
  SubdivisionMedia,
  SubdivisionMediaLookup,
} from "./types";
import { wikidataIdForFeature } from "./identifiers";

export function mediaForFeature(
  feature: SubdivisionFeature | undefined,
  lookup: SubdivisionMediaLookup,
): SubdivisionMedia | undefined {
  const qid = wikidataIdForFeature(feature);
  return qid ? lookup[qid] : undefined;
}

export function mediaKindLabel(media: SubdivisionMedia) {
  return media.kind === "flag" ? "Flag" : "Emblem";
}
