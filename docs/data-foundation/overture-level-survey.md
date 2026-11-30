# Overture first-level survey (2026-11-08)

Compares every list the app still serves from Natural Earth with what Overture 2026-10-21.0
calls the country's first level (`region`, admin level 1). Counts only: a matching count does not
prove the units are the same, and a difference is not proof of an error. Generated from a single
aggregate query; the probe is not retained because the release expires.

- 104 lists have the same count as Overture's first level.
- 45 differ by up to 10% (often a real recent change).
- 28 differ by more, either a stale list or a level disagreement.
- 41 territories have no first-level region in Overture (the territory itself is one dependency).
- 17 special codes have no ISO country code in the reference data.

## Differ by more than 10%

| Code | Country | App | Overture L1 | Overture county L2 |
| --- | --- | ---: | ---: | ---: |
| BEL | Belgium | 11 | 3 | 10 |
| BFA | Burkina Faso | 45 | 13 | 45 |
| CIV | Ivory Coast | 19 | 14 | 31 |
| COD | DR Congo | 11 | 26 | 189 |
| DZA | Algeria | 48 | 69 | 548 |
| ESP | Spain | 52 | 20 | 50 |
| ETH | Ethiopia | 11 | 14 | 74 |
| FRA | France | 101 | 13 | 97 |
| GBR | United Kingdom | 232 | 4 | 216 |
| GHA | Ghana | 10 | 16 | 261 |
| GIN | Guinea | 34 | 8 | 34 |
| IRL | Ireland | 34 | 26 | 0 |
| ITA | Italy | 110 | 20 | 109 |
| KEN | Kenya | 8 | 48 | 297 |
| KNA | Saint Kitts and Nevis | 14 | 2 | 14 |
| LBN | Lebanon | 6 | 9 | 25 |
| LKA | Sri Lanka | 25 | 9 | 25 |
| LUX | Luxembourg | 3 | 12 | 100 |
| MAR | Morocco | 16 | 13 | 75 |
| MHL | Marshall Islands | 2 | 24 | 0 |
| MLI | Mali | 9 | 20 | 49 |
| MNE | Montenegro | 21 | 25 | 0 |
| MWI | Malawi | 28 | 3 | 82 |
| NLD | Netherlands | 15 | 12 | 342 |
| NRU | Nauru | 14 | 8 | 14 |
| SOM | Somalia | 13 | 19 | 89 |
| SRB | Serbia | 25 | 2 | 25 |
| TUV | Tuvalu | 1 | 8 | 34 |

## Differ by up to 10%

| Code | Country | App | Overture L1 |
| --- | --- | ---: | ---: |
| AGO | Angola | 18 | 19 |
| ARE | United Arab Emirates | 9 | 7 |
| AZE | Azerbaijan | 78 | 80 |
| BDI | Burundi | 17 | 18 |
| BGD | Bangladesh | 7 | 8 |
| BHR | Bahrain | 5 | 4 |
| BHS | Bahamas | 30 | 33 |
| BWA | Botswana | 15 | 16 |
| CYP | Cyprus | 5 | 6 |
| EGY | Egypt | 27 | 28 |
| GMB | Gambia | 6 | 7 |
| GNQ | Equatorial Guinea | 7 | 8 |
| IND | India | 36 | 37 |
| IRQ | Iraq | 18 | 19 |
| ISL | Iceland | 9 | 8 |
| KGZ | Kyrgyzstan | 8 | 9 |
| KHM | Cambodia | 24 | 25 |
| KIR | Kiribati | 1 | 3 |
| KOR | South Korea | 17 | 16 |
| LAO | Laos | 17 | 18 |
| LBY | Libya | 22 | 23 |
| LCA | Saint Lucia | 11 | 10 |
| MDG | Madagascar | 22 | 24 |
| MRT | Mauritania | 13 | 15 |
| NAM | Namibia | 13 | 14 |
| PAK | Pakistan | 8 | 7 |
| PAN | Panama | 12 | 14 |
| PER | Peru | 26 | 25 |
| PNG | Papua New Guinea | 20 | 22 |
| PRK | North Korea | 11 | 13 |
| QAT | Qatar | 7 | 8 |
| RUS | Russia | 85 | 83 |
| SDN | Sudan | 17 | 18 |
| SLE | Sierra Leone | 4 | 5 |
| STP | São Tomé and Príncipe | 2 | 1 |
| SYC | Seychelles | 26 | 27 |
| TCD | Chad | 22 | 23 |
| TKM | Turkmenistan | 5 | 6 |
| TLS | Timor-Leste | 13 | 14 |
| TTO | Trinidad and Tobago | 16 | 15 |
| TUN | Tunisia | 23 | 24 |
| TWN | Taiwan | 21 | 22 |
| TZA | Tanzania | 30 | 31 |
| UKR | Ukraine | 25 | 27 |
| YEM | Yemen | 21 | 22 |

## Territories without a first-level region

| Code | Territory | App | Overture region L2 | Overture county L2 |
| --- | --- | ---: | ---: | ---: |
| ABW | Aruba | 1 | 0 | 0 |
| AIA | Anguilla | 14 | 0 | 0 |
| ASM | American Samoa | 5 | 5 | 0 |
| ATA | Antarctica | 1 | 0 | 0 |
| ATF | French Southern and Antarctic Lands | 4 | 0 | 0 |
| BLM | Saint Barthélemy | 1 | 0 | 0 |
| BMU | Bermuda | 11 | 11 | 0 |
| COK | Cook Islands | 11 | 11 | 0 |
| CUW | Curaçao | 1 | 0 | 0 |
| CYM | Cayman Islands | 1 | 6 | 0 |
| FLK | Falkland Islands | 1 | 0 | 0 |
| FRO | Faroe Islands | 1 | 6 | 0 |
| GGY | Guernsey | 1 | 3 | 0 |
| GIB | Gibraltar | 1 | 0 | 0 |
| GRL | Greenland | 6 | 6 | 0 |
| GUM | Guam | 1 | 19 | 0 |
| HKG | Hong Kong | 18 | 19 | 0 |
| HMD | Heard Island and McDonald Islands | 1 | 0 | 0 |
| IMN | Isle of Man | 1 | 24 | 0 |
| IOT | British Indian Ocean Territory | 1 | 0 | 0 |
| JEY | Jersey | 1 | 12 | 0 |
| MAC | Macau | 1 | 8 | 0 |
| MAF | Saint Martin | 1 | 0 | 0 |
| MNP | Northern Mariana Islands | 4 | 4 | 0 |
| MSR | Montserrat | 3 | 3 | 0 |
| NCL | New Caledonia | 3 | 3 | 0 |
| NFK | Norfolk Island | 1 | 0 | 0 |
| NIU | Niue | 1 | 0 | 0 |
| PCN | Pitcairn Islands | 1 | 0 | 0 |
| PRI | Puerto Rico | 1 | 78 | 0 |
| PYF | French Polynesia | 5 | 5 | 0 |
| SGS | South Georgia | 1 | 2 | 0 |
| SHN | Saint Helena, Ascension and Tristan da Cunha | 3 | 3 | 0 |
| SPM | Saint Pierre and Miquelon | 2 | 0 | 0 |
| SXM | Sint Maarten | 1 | 0 | 0 |
| TCA | Turks and Caicos Islands | 6 | 6 | 0 |
| UMI | United States Minor Outlying Islands | 8 | 9 | 0 |
| VAT | Vatican City | 1 | 0 | 0 |
| VGB | British Virgin Islands | 1 | 5 | 0 |
| VIR | United States Virgin Islands | 3 | 2 | 0 |
| WLF | Wallis and Futuna | 3 | 3 | 0 |

## Special codes

ALD (Aland, 11), ATC (Ashmore and Cartier Islands, 1), CLP (Clipperton Island, 1), CSI (Coral Sea Islands, 1), CYN (Northern Cyprus, 1), ESB (Dhekelia Sovereign Base Area, 1), IOA (Indian Ocean Territories, 2), KAB (Baikonur, 1), KAS (Siachen Glacier, 1), KOS (Kosovo, 30), PGA (Spratly Islands, 1), PSX (Palestine, 2), SAH (Western Sahara, 1), SDS (South Sudan, 10), SOL (Somaliland, 1), USG (Guantanamo Bay Naval Base, 1), WSB (Akrotiri Sovereign Base Area, 1)

## Same count as Overture

AFG, ALB, AND, ARG, ARM, ATG, AUS, AUT, BEN, BGR, BLR, BLZ, BOL, BRA, BRB, BRN, BTN, CAF, CAN, CHE, CHL, CHN, CMR, COG, COL, COM, CPV, CRI, CUB, CZE, DEU, DJI, DMA, DNK, DOM, ECU, ERI, EST, FIN, FJI, FSM, GAB, GEO, GNB, GRC, GRD, GTM, GUY, HND, HRV, HTI, IRN, ISR, JAM, JOR, JPN, KWT, LBR, LIE, LSO, LTU, MCO, MDV, MEX, MLT, MNG, MOZ, MYS, NER, NGA, NIC, OMN, PLW, POL, PRT, PRY, ROU, RWA, SAU, SEN, SGP, SLB, SLV, SMR, SUR, SVK, SWE, SWZ, SYR, TGO, THA, TJK, TON, TUR, URY, USA, UZB, VCT, VEN, VUT, WSM, ZAF, ZMB, ZWE
