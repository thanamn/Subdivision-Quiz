export const DISPLAY_NAME_OVERRIDES: Record<string, string> = {
  "CHL-2692": "Magallanes",
  "CHL-2698": "Santiago Metropolitan",
  "DNK-3419": "Capital Region of Denmark",
  "MEX-2727": "Mexico City",
  "MNP-4940": "Northern Islands",
  "SPM-4866": "Saint-Pierre",
  "SYC-5197": "Outer Islands",
  "SYC-5210": "Grand'Anse Mahé",
  "SYC-5212": "La Digue and Inner Islands",
  "SYC-5213": "English River",
};

// Explicit editorial aliases. These bypass the short-alternate-name filter, so they
// are also how genuine short historical names (Edo, Ezo) stay playable.
export const EXTRA_ALIAS_OVERRIDES: Record<string, string[]> = {
  "CHL-2692": [
    "Magallanes",
    "Magallanes Region",
    "Magallanes y de la Antártica Chilena",
    "Magallanes y Antártica Chilena",
    "Magallanes and Chilean Antarctica",
  ],
  "CHL-2698": [
    "Metropolitana",
    "Metropolitan",
    "Región Metropolitana",
    "Region Metropolitana",
    "Santiago Metropolitan Region",
  ],
  "DNK-3419": ["Capital Region", "Hovedstaden", "Region Hovedstaden"],
  "IOA-1928": ["Cocos Islands", "Keeling Islands", "Cocos Keeling Islands"],
  "JPN-1847": ["Ezo"],
  "JPN-1860": ["Edo"],
  "MEX-2727": ["Distrito Federal", "Ciudad de México", "CDMX", "Mexico D.F."],
  "MNP-4940": ["Northern Islands Municipality"],
  "SYC-5212": ["La Digue"],
  "SYC-5213": ["La Rivière Anglaise"],
};
