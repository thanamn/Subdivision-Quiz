import type { SubdivisionFeature } from "../domain/types";
import { normalizeGuess } from "./normalization";

export function buildNameIndex(features: SubdivisionFeature[]) {
  const index = new Map<string, SubdivisionFeature[]>();

  for (const feature of features) {
    const usesTypedPolicy = Boolean(feature.properties.nameCandidates?.length);
    // `aliases` also carries the displayed name and explicit editorial aliases,
    // which must remain playable for canonical records too. Guard those against
    // stored codes; typed canonical candidates carry their own review.
    const aliasCandidates = feature.properties.aliases.map((value) => ({
      value,
      acceptedAsAnswer: true,
      guardCodes: true,
    }));
    const candidates = usesTypedPolicy
      ? [
          ...(feature.properties.nameCandidates || []).map((candidate) => ({
            ...candidate,
            guardCodes: false,
          })),
          ...aliasCandidates,
        ]
      : aliasCandidates;

    for (const candidate of candidates) {
      if (!candidate.acceptedAsAnswer) {
        continue;
      }

      const alias = candidate.value;
      if (candidate.guardCodes && isPostalOrCodeAlias(feature, alias)) {
        continue;
      }

      const normalized = normalizeGuess(alias);
      if (!normalized) {
        continue;
      }

      // Two accepted names that normalize alike must not list one feature twice,
      // or typing it would look like an ambiguous answer.
      const matches = index.get(normalized) || [];
      if (!matches.includes(feature)) {
        matches.push(feature);
      }
      index.set(normalized, matches);
    }
  }

  return index;
}

function boundedDistance(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) {
    return max + 1;
  }

  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let row = 1; row <= a.length; row += 1) {
    const current = [row];
    let rowMinimum = row;
    for (let column = 1; column <= b.length; column += 1) {
      const cost = a[row - 1] === b[column - 1] ? 0 : 1;
      const value = Math.min(
        previous[column] + 1,
        current[column - 1] + 1,
        previous[column - 1] + cost,
      );
      current[column] = value;
      rowMinimum = Math.min(rowMinimum, value);
    }
    if (rowMinimum > max) {
      return max + 1;
    }
    previous = current;
  }

  return previous[b.length];
}

/** Close accepted names for a miss, used for "Did you mean …?". */
export function nearestAcceptedNames(
  index: Map<string, SubdivisionFeature[]>,
  query: string,
  limit = 2,
) {
  const normalized = normalizeGuess(query);
  if (normalized.length < 3) {
    return [];
  }

  const maxDistance = normalized.length <= 4 ? 1 : 2;
  const matches: Array<{ distance: number; name: string }> = [];
  const seen = new Set<string>();

  for (const [key, features] of index) {
    if (Math.abs(key.length - normalized.length) > maxDistance) {
      continue;
    }
    const distance = boundedDistance(normalized, key, maxDistance);
    if (distance > maxDistance) {
      continue;
    }
    for (const feature of features) {
      const name = feature.properties.name;
      if (!seen.has(name)) {
        seen.add(name);
        matches.push({ distance, name });
      }
    }
  }

  return matches
    .sort((a, b) => a.distance - b.distance || a.name.length - b.name.length)
    .slice(0, limit)
    .map((match) => match.name);
}

/**
 * True when `normalizedQuery` exactly matches a not-yet-found subdivision but a
 * longer accepted name starting with it would add a different, unfound one.
 * Auto-accepting while typing would then steal the keystrokes, for example
 * "Mon" (Mon State) while the player is still typing "Monaghan".
 */
export function hasCompetingLongerName(
  index: Map<string, SubdivisionFeature[]>,
  normalizedQuery: string,
  guessed: Set<string>,
) {
  const exactUnseen = (index.get(normalizedQuery) || []).filter(
    (feature) => !guessed.has(feature.properties.id),
  );
  if (!exactUnseen.length) {
    return false;
  }

  const exactIds = new Set(exactUnseen.map((feature) => feature.properties.id));
  for (const [key, features] of index) {
    if (key.length <= normalizedQuery.length || !key.startsWith(normalizedQuery)) {
      continue;
    }

    if (
      features.some(
        (feature) =>
          !guessed.has(feature.properties.id) && !exactIds.has(feature.properties.id),
      )
    ) {
      return true;
    }
  }

  return false;
}

function compactNormalizedCode(value?: string) {
  return normalizeGuess(value || "").replace(/\s+/g, "");
}

function codeTail(value?: string) {
  const parts = value?.split("-");
  return parts && parts.length > 1 ? parts[parts.length - 1] : undefined;
}

function isPostalOrCodeAlias(feature: SubdivisionFeature, alias: string) {
  const compact = compactNormalizedCode(alias);
  const primary = compactNormalizedCode(feature.properties.name);

  if (!compact || compact === primary) {
    return false;
  }

  const codeAliases = [
    feature.properties.postal,
    feature.properties.code,
    codeTail(feature.properties.code),
    feature.properties.countryCode,
    feature.properties.countryIso2,
  ]
    .map(compactNormalizedCode)
    .filter(Boolean);

  if (codeAliases.includes(compact)) {
    return true;
  }

  return isUsStateAbbreviationAlias(feature, alias);
}

function isUsStateAbbreviationAlias(feature: SubdivisionFeature, alias: string) {
  if (feature.properties.countryCode !== "USA") {
    return false;
  }

  const trimmed = alias.trim();
  const compact = compactNormalizedCode(trimmed);
  const postal = compactNormalizedCode(feature.properties.postal);
  const primary = compactNormalizedCode(feature.properties.name);

  if (!compact || compact === primary) {
    return false;
  }

  if (postal && compact === postal) {
    return true;
  }

  if (/^[A-Z]{2}$/.test(trimmed)) {
    return true;
  }

  return (
    trimmed.split(/\s+/).length === 1 &&
    trimmed.endsWith(".") &&
    compact.length < primary.length
  );
}
