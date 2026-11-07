import { normalizeGuess } from "./normalization";

const ENGLISH_TYPE_WORDS = new Set([
  "administrative",
  "area",
  "autonomous",
  "canton",
  "city",
  "county",
  "department",
  "district",
  "federal",
  "governorate",
  "municipality",
  "of",
  "prefecture",
  "province",
  "region",
  "republic",
  "special",
  "state",
  "territory",
]);

export function splitAliases(value?: string) {
  if (!value) {
    return [];
  }

  return value
    .split(/[|;]/g)
    .map((part) => part.trim())
    .filter(Boolean);
}

export function compactAliases(values: Array<string | undefined>) {
  const aliases = new Map<string, string>();

  for (const value of values) {
    for (const candidate of splitAliases(value)) {
      const normalized = normalizeGuess(candidate);
      if (normalized && !aliases.has(normalized)) {
        aliases.set(normalized, candidate);
      }
    }
  }

  return [...aliases.values()];
}

const LATIN_NAME_PATTERN = /^[\p{Script=Latin}\p{Number}\p{Mark}\s.'’-]+$/u;
const MAX_SHORT_ALTERNATE_LETTERS = 3;
const MAX_CODE_LIKE_LETTERS = 4;

function latinLetters(value: string) {
  return value.replace(/[^\p{Letter}]/gu, "");
}

/**
 * Latin initialisms and stored codes such as "NTT", "RM", "XIV" or "K.P." are
 * how data sources abbreviate a place, not what it is called, so they are never
 * accepted as an answer unless an editorial override says so.
 */
export function isCodeLikeAbbreviation(value: string) {
  const trimmed = value.trim();
  if (!trimmed || !LATIN_NAME_PATTERN.test(trimmed)) {
    return false;
  }

  const letters = latinLetters(trimmed);
  return (
    letters.length > 0 &&
    letters.length <= MAX_CODE_LIKE_LETTERS &&
    letters === letters.toUpperCase() &&
    letters !== letters.toLowerCase()
  );
}

/**
 * Admits noisy alternate names (Natural Earth `name_alt` / `gn_name`).
 * Short places such as Ain, Oyo or Edo stay playable through their primary name,
 * but a very short Latin alternate is only trusted when a second source field
 * repeats it. Non-Latin scripts and longer names pass through untouched.
 */
export function filterAlternateNames(
  values: Array<string | undefined>,
  {
    corroboratingValues,
    primaryName,
  }: {
    corroboratingValues: Array<string | undefined>;
    primaryName: string;
  },
) {
  const primaryNormalized = normalizeGuess(primaryName);
  const primaryWithoutTypes = removeEnglishTypeWords(primaryName);
  const corroborated = new Set(
    corroboratingValues
      .flatMap((value) => splitAliases(value))
      .map(normalizeGuess)
      .filter(Boolean),
  );
  const admitted: string[] = [];

  for (const value of values) {
    for (const candidate of splitAliases(value)) {
      const normalized = normalizeGuess(candidate);
      if (!normalized) {
        continue;
      }

      if (normalized === primaryNormalized || normalized === primaryWithoutTypes) {
        admitted.push(candidate);
        continue;
      }

      if (isCodeLikeAbbreviation(candidate)) {
        continue;
      }

      if (LATIN_NAME_PATTERN.test(candidate)) {
        const letters = normalized.replace(/\s/g, "").length;
        if (
          letters <= 1 ||
          (letters <= MAX_SHORT_ALTERNATE_LETTERS && !corroborated.has(normalized))
        ) {
          continue;
        }
      }

      admitted.push(candidate);
    }
  }

  return admitted;
}

export function removeEnglishTypeWords(value: string) {
  return normalizeGuess(value)
    .split(" ")
    .filter((word) => !ENGLISH_TYPE_WORDS.has(word))
    .join(" ");
}
