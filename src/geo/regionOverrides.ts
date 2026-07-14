type RegionAssignment = {
  region: string;
  subregion: string;
};

const CARIBBEAN: RegionAssignment = { region: "Americas", subregion: "Caribbean" };
const EASTERN_AFRICA: RegionAssignment = { region: "Africa", subregion: "Eastern Africa" };
const NORTHERN_AFRICA: RegionAssignment = { region: "Africa", subregion: "Northern Africa" };
const SOUTH_AMERICA: RegionAssignment = { region: "Americas", subregion: "South America" };
const MICRONESIA: RegionAssignment = { region: "Oceania", subregion: "Micronesia" };
const POLYNESIA: RegionAssignment = { region: "Oceania", subregion: "Polynesia" };
const ANTARCTIC: RegionAssignment = { region: "Antarctic", subregion: "Other" };

// Region quizzes are location-first for clearly detached overseas units. Country
// quizzes still use sovereignty, so these overrides only affect regional scopes.
const SUBDIVISION_REGION_OVERRIDES: Record<string, RegionAssignment> = {
  "ATF-5919": EASTERN_AFRICA,
  "AUS+00?": ANTARCTIC,
  "BVT+00?": ANTARCTIC,
  "COL-1342": CARIBBEAN,
  "ESP-5815": NORTHERN_AFRICA,
  "ESP-5829": NORTHERN_AFRICA,
  "ESP-5835": NORTHERN_AFRICA,
  "ESP-5842": NORTHERN_AFRICA,
  "FRA-1442": CARIBBEAN,
  "FRA-2000": SOUTH_AMERICA,
  "FRA-4601": EASTERN_AFRICA,
  "FRA-4602": EASTERN_AFRICA,
  "FRA-4603": CARIBBEAN,
  "NLD-5147": CARIBBEAN,
  "NLD-5148": CARIBBEAN,
  "NLD-5149": CARIBBEAN,
  "NZL-5472": POLYNESIA,
  "NZL-5477": ANTARCTIC,
  "NZL-5478": ANTARCTIC,
  "NZL-5479": ANTARCTIC,
  "NZL-5480": ANTARCTIC,
  "UMI-5171": MICRONESIA,
  "UMI-5172": MICRONESIA,
  "UMI-5173": POLYNESIA,
  "UMI-5174": POLYNESIA,
  "UMI-5176": MICRONESIA,
  "UMI-5177": CARIBBEAN,
  "UMI-5178": POLYNESIA,
  "UMI-5179": MICRONESIA,
  "USA-3517": POLYNESIA,
};

export function regionAssignmentForSubdivision(
  subdivisionId: string,
  fallback: RegionAssignment,
) {
  return SUBDIVISION_REGION_OVERRIDES[subdivisionId] || fallback;
}
