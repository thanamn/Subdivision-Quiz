import { byCountryThenName } from "../geo/index";
import type { SubdivisionFeature } from "../domain/types";

export type CountryCompletionSummary = {
  code: string;
  completed: number;
  name: string;
  total: number;
};

export const STANDARD_ANSWER_LIST_LIMIT = 120;
export const LARGE_SCOPE_ANSWER_LIST_LIMIT = 48;
export const LARGE_SCOPE_FEATURE_THRESHOLD = 400;

/**
 * The first `limit` matching features in country-then-name order, found in a
 * single pass without sorting the whole list (World mode has thousands).
 */
export function sortedFeaturePreview(
  features: SubdivisionFeature[],
  shouldInclude: (feature: SubdivisionFeature) => boolean,
  limit: number,
) {
  if (limit <= 0) {
    return [];
  }

  const preview: SubdivisionFeature[] = [];
  let sorted = false;

  features.forEach((feature) => {
    if (!shouldInclude(feature)) {
      return;
    }

    if (preview.length < limit) {
      preview.push(feature);
      return;
    }

    if (!sorted) {
      preview.sort(byCountryThenName);
      sorted = true;
    }

    const lastFeature = preview[preview.length - 1];
    if (byCountryThenName(feature, lastFeature) >= 0) {
      return;
    }

    const insertAt = preview.findIndex(
      (previewFeature) => byCountryThenName(feature, previewFeature) < 0,
    );
    preview.splice(insertAt === -1 ? preview.length : insertAt, 0, feature);
    preview.pop();
  });

  return sorted ? preview : preview.sort(byCountryThenName);
}

export function countryCompletionNotice(countries: CountryCompletionSummary[]) {
  if (!countries.length) {
    return "";
  }

  if (countries.length === 1) {
    const [country] = countries;
    return `${country.name} complete.`;
  }

  const names = countries
    .slice(0, 3)
    .map((country) => country.name)
    .join(", ");
  const remaining = countries.length - 3;

  return remaining > 0
    ? `${countries.length} countries complete: ${names}, and ${remaining} more.`
    : `${countries.length} countries complete: ${names}.`;
}
