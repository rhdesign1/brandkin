# Brand marks

Logos as vectors for brands whose site gives an app only a small icon (48 to 96 px). Enlarged to a tile, such an icon is
jagged and loses what is inside the logo. `scripts/brand-logos.ts` draws these tiles from here (`MARKS` has the ground,
the colour and the size); every other brand's tile still comes from the icon on its own site. Each file holds the symbol
only, without the name beside it. The logos belong to their brands.

| Taken from | Brands |
| --- | --- |
| The logo on the brand's own site, 2 Jan 2027 | 360Learning, Airwallex, Attio, Broadridge, Buena, Culture Amp, Fin AI, Infisical, Lokalise, Recurly, Slack, Tinybird |
| Simple Icons 16.42.0 (CC0) | Airtable, Asana, Claude for Business (the file `anthropic`), Dataiku, Docker, Fastly, Grammarly, Intercom, Toptal, VEED, Zendesk |
| Drawn over the brand's own icon | Nasdaq, Personio (Simple Icons still has its old logo), Libra by Wolters Kluwer (nine squares) |

Breathe, Drata, Proxify, Sprinto and accessiBe have no vector here: their small icon is smoothed by the script.
