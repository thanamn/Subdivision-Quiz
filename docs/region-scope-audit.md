# Region Scope Audit

## Policy

Region quizzes use geographic location for clearly detached overseas
subdivisions. Country quizzes continue to use sovereignty, so moving Hawaii to
Polynesia does not remove it from the United States quiz.

Country-level region metadata remains the fallback. A subdivision override is
used only when the unit is physically detached and belongs unambiguously to a
different broad region. This avoids turning every disputed continental border
into an implicit coordinate rule.

## Corrected Memberships

- Hawaii: North America to Polynesia.
- United States Minor Outlying Islands: Navassa to the Caribbean; Pacific units
  to Micronesia or Polynesia.
- French Guiana: Western Europe to South America.
- Guadeloupe and Martinique: Western Europe to the Caribbean.
- Reunion and Mayotte: Western Europe to Eastern Africa.
- Bonaire, Saba, and Sint Eustatius: Western Europe to the Caribbean.
- San Andres: South America to the Caribbean.
- Ceuta, Melilla, and the Canary Islands: Southern Europe to Northern Africa.
- Tokelau: Australia and New Zealand to Polynesia.
- Scattered Islands in the Indian Ocean: Antarctic to Eastern Africa.
- Bouvet, Macquarie, and New Zealand's named subantarctic islands: Antarctic.

## Antarctic Rendering

Mercator cannot represent a polygon touching the South Pole cleanly. Antarctic
region scope and the Antarctica country scope therefore use a south-polar
azimuthal equal-area projection. The region retains mainland Antarctica and
the explicitly subantarctic islands, while the tropical Scattered Islands are
grouped with Eastern Africa.

## Deliberately Deferred

The following cases need an explicit product decision because geographic,
political, and common quiz conventions disagree:

- Russia split between Europe and Northern Asia.
- European Turkey, western Kazakhstan, and Egypt's Sinai subdivisions.
- The Azores and Madeira as Europe versus geographic Macaronesia.
- Andaman and Nicobar as South Asia versus Southeast Asia.
- Galapagos as South America versus a separate eastern Pacific treatment.

Until that decision is made, these retain the source country's conventional
region. Remote islands can still use map locators without changing membership.
