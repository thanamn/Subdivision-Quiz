import {
  TINY_NAVIGATION_GUIDE_LIMIT,
  TINY_NAVIGATION_GUIDE_MIN_SPACING,
} from "./mapConstants";
import type { PathDatum, TinyNavigationGuide } from "./mapTypes";

type NavigationGuideDefinition = {
  id: string;
  label: string;
  memberIds: string[];
};

const REMOTE_ISLAND_GUIDES: NavigationGuideDefinition[] = [
  {
    id: "american-samoa-outliers",
    label: "Explore American Samoa's outlying islands",
    memberIds: ["ASM-4999", "ASM-5000", "ASM-5001"],
  },
  {
    id: "crozet-islands",
    label: "Explore the Crozet Islands",
    memberIds: ["ATF-5917"],
  },
  {
    id: "amsterdam-saint-paul",
    label: "Explore Amsterdam and Saint-Paul Islands",
    memberIds: ["ATF-5918"],
  },
  {
    id: "scattered-indian-ocean-islands",
    label: "Explore the Scattered Islands in the Indian Ocean",
    memberIds: ["ATF-5919"],
  },
  {
    id: "macquarie-island",
    label: "Explore Macquarie Island",
    memberIds: ["AUS+00?"],
  },
  {
    id: "lord-howe-island",
    label: "Explore Lord Howe Island",
    memberIds: ["AUS-2659"],
  },
  {
    id: "bouvet-island",
    label: "Explore Bouvet Island",
    memberIds: ["BVT+00?"],
  },
  {
    id: "rotuma",
    label: "Explore Rotuma",
    memberIds: ["FJI-2658"],
  },
  {
    id: "chuuk",
    label: "Explore Chuuk",
    memberIds: ["FSM-4942"],
  },
  {
    id: "yap",
    label: "Explore Yap",
    memberIds: ["FSM-4943"],
  },
  {
    id: "cocos-keeling-islands",
    label: "Explore the Cocos (Keeling) Islands",
    memberIds: ["IOA-1928"],
  },
  {
    id: "christmas-island",
    label: "Explore Christmas Island",
    memberIds: ["IOA-2652"],
  },
  {
    id: "agalega",
    label: "Explore Agalega",
    memberIds: ["MUS-5180"],
  },
  {
    id: "rodrigues",
    label: "Explore Rodrigues",
    memberIds: ["MUS-5194"],
  },
  {
    id: "dutch-caribbean-islands",
    label: "Explore Saba and Sint Eustatius",
    memberIds: ["NLD-5147", "NLD-5148"],
  },
  {
    id: "chatham-islands",
    label: "Explore the Chatham Islands",
    memberIds: ["NZL-5470"],
  },
  {
    id: "kermadec-islands",
    label: "Explore the Kermadec Islands",
    memberIds: ["NZL-5471"],
  },
  {
    id: "tokelau",
    label: "Explore Tokelau",
    memberIds: ["NZL-5472"],
  },
  {
    id: "three-kings-islands",
    label: "Explore the Three Kings Islands",
    memberIds: ["NZL-5476"],
  },
  {
    id: "new-zealand-subantarctic-islands",
    label: "Explore New Zealand's subantarctic islands",
    memberIds: ["NZL-5477", "NZL-5478", "NZL-5479", "NZL-5480"],
  },
  {
    id: "paracel-islands",
    label: "Explore the Paracel Islands",
    memberIds: ["PFA+00?"],
  },
  {
    id: "austral-islands",
    label: "Explore the Austral Islands",
    memberIds: ["PYF-4966"],
  },
  {
    id: "ascension-island",
    label: "Explore Ascension Island",
    memberIds: ["SHN-4863"],
  },
  {
    id: "tristan-da-cunha",
    label: "Explore Tristan da Cunha",
    memberIds: ["SHN-4865"],
  },
  {
    id: "niuas",
    label: "Explore the Niuas",
    memberIds: ["TON-4947"],
  },
  {
    id: "haapai",
    label: "Explore Ha'apai",
    memberIds: ["TON-4948"],
  },
];

function guideForDefinition(
  definition: NavigationGuideDefinition,
  itemById: ReadonlyMap<string, PathDatum>,
): TinyNavigationGuide | null {
  const items = definition.memberIds
    .map((id) => itemById.get(id))
    .filter(
      (item): item is PathDatum =>
        Boolean(item?.tinyMarker && !item.tinyMarker.alwaysVisible),
    );
  if (!items.length) {
    return null;
  }

  const markers = items.map((item) => item.tinyMarker!);
  return {
    bounds: [
      [Math.min(...items.map((item) => item.bounds[0][0])), Math.min(...items.map((item) => item.bounds[0][1]))],
      [Math.max(...items.map((item) => item.bounds[1][0])), Math.max(...items.map((item) => item.bounds[1][1]))],
    ],
    id: definition.id,
    label: definition.label,
    x: markers.reduce((sum, marker) => sum + marker.x, 0) / markers.length,
    y: markers.reduce((sum, marker) => sum + marker.y, 0) / markers.length,
  };
}

function declutterNavigationGuides(guides: TinyNavigationGuide[]) {
  const visible: TinyNavigationGuide[] = [];

  guides.some((guide) => {
    const overlaps = visible.some(
      (other) =>
        Math.hypot(guide.x - other.x, guide.y - other.y) <
        TINY_NAVIGATION_GUIDE_MIN_SPACING,
    );
    if (!overlaps) {
      visible.push(guide);
    }
    return visible.length >= TINY_NAVIGATION_GUIDE_LIMIT;
  });

  return visible;
}

export function tinyMarkerNavigationGuides(pathData: PathDatum[]) {
  const itemById = new Map(pathData.map((item) => [item.id, item]));
  const guides = REMOTE_ISLAND_GUIDES.map((definition) =>
    guideForDefinition(definition, itemById),
  ).filter((guide): guide is TinyNavigationGuide => Boolean(guide));

  return declutterNavigationGuides(guides);
}
