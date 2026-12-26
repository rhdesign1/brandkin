# Competition Radar v Adkinu: rešerše a návrh pro vývoj

Podklad pro Clauda, který staví Adkin (dříve Brandkin), B2B generátor reklamních assetů Robina Holešínského.

Datum rešerše: 20. 12. 2026.
Navazuje na: `docs/fastlane-research-for-claude.md` (hlavně sekce 4 o Fastlane Competitor Radar) a aktuální stav repozitáře `rhdesign1/brandkin` na větvi `cursor/brandkin-library-23d4`.

V celém dokumentu jsou oddělená **ověřená fakta** (s odkazy na zdroje) od **doporučení** pro Adkin.

---

## 1. Kontext a rozsah

- **Produkt:** Adkin je B2B generátor reklamních assetů zaměřený hlavně na LinkedIn.
- **První fáze (aktuální rozsah):** generování reklamních assetů. Robin 20. 12. 2026 rozhodl spustit první verzi bez testování a publikování kampaní na LinkedInu a o přístup k LinkedIn Advertising API požádat až později.
- **Kvalita knihovny:** Adkin stojí na ručně kurátorované knihovně reklamních archetypů. Reklamy s HDR efektem do knihovny nepatří (v kódu už existuje detekce v `lib/hdr.ts`).
- **Co už v repozitáři existuje (ověřeno na větvi `cursor/brandkin-library-23d4`):**
  - `lib/generate/types.ts` už má typ `Competitor` (`name`, `domain`, `reason`, `state: "suggested" | "confirmed" | "rejected"`, `origin: "suggested" | "added"`, `libraryAds`) uložený uvnitř `BrandKit.business.competitors` (tabulka `brand_kits`).
  - `lib/generate/competitors.ts` už navrhuje 10 až 12 přímých konkurentů z profilu značky, normalizuje názvy (`nameKey`) a počítá, kolik jejich reklam je v knihovně Adkinu (`countLibraryAds`).
  - `lib/generate/references.ts` už vynucuje čisté pravidlo pro referenční reklamy: model dostává jen strukturu reklamy, nikdy značku, texty, čísla ani obrázek reference, aby je nemohl zkopírovat.
  - `docs/GENERATOR.md` popisuje stávající chat composer v knihovně včetně nastavení referenční reklamy přetažením nebo přes „Create similar“.
  - V `app/` zatím neexistuje žádná route `radar` ani `competitors`.

Cíl této rešerše: navrhnout co nejjednodušší, funkční první verzi sekce **Competition Radar** (`/radar`), kterou může Robin začít stavět v Claudovi, a vyjasnit reálné možnosti získávání dat o LinkedIn reklamách konkurence.

---

## 2. Shrnutí a doporučený přístup pro jednoduché MVP

### Hlavní ověřená zjištění

1. **Oficiální LinkedIn Ad Library API existuje, ale nejde legálně použít v komerčním SaaS.** LinkedIn má veřejný program [LinkedIn Ad Library API](https://www.linkedin.com/ad-library/api), ale přístup vyžaduje schválení a souhlas s [Additional Terms for the LinkedIn Research Tools Program](https://www.linkedin.com/legal/l/research-api-terms). Tyto podmínky v bodě „e“ výslovně zakazují použít nástroj nebo data pro obchodní či komerční účely (*„for business or commercial purposes“*).
2. **LinkedIn ve svých podmínkách zakazuje scraping.** Jak [LinkedIn Ads Agreement](https://www.linkedin.com/legal/sas-terms), tak obecná pravidla LinkedInu zakazují automatizované stahování dat o reklamách bez výslovného písemného souhlasu.
3. **Pro automatické načítání živých LinkedIn reklam existují placená API třetích stran** (např. SearchAPI.io od $40/měs nebo ScrapeCreators od $47 jednorázově za balíček kreditů). Technicky fungují a vrací i EU transparentnostní data (doba běhu, rozsahy zobrazení, cílení), ale pořád stojí na neoficiálním získávání dat z veřejné LinkedIn Ad Library a nesou smluvní/provozní riziko.
4. **Adkin už má základ pro konkurenty v Brand Kitu.** Nemusíš vymýšlet nový model pro výběr konkurentů, stačí navázat na `BrandKit.business.competitors` a `lib/generate/competitors.ts`.

### Rozhodnutí Robina ke zdroji dat

Robin 20. 12. 2026 zvolil **Cestu B**: automatické načítání LinkedIn reklam konkurence přes placené API třetí strany. K riziku vůči podmínkám LinkedInu uvedl, že mu nevadí a že případný ban by dostal poskytovatel. Toto rozhodnutí ber jako platné pro MVP.

**Poskytovatel: Apify.** Robin 20. 12. 2026 uvedl, že Apify už má. Výchozím zdrojem pro automatické načítání LinkedIn reklam je proto Apify. Doporučený výchozí aktér je [alexmorain/linkedin-ad-library-scraper](https://apify.com/alexmorain/linkedin-ad-library-scraper), protože má z nalezených aktérů nejvíc uživatelů, hledá podle firmy, vrací EU data a umí režim jen nových reklam a webhook. Aktér musí jít v adapteru změnit přes konfiguraci, aby šel vyměnit, pokud by přestal fungovat. Přístupový token Apify drž jen na serveru jako proměnnou prostředí, například `APIFY_TOKEN`, a nikdy ho neposílej do prohlížeče.

Doporučuji postavit celé UI, datový model i napojení na Remix tak, aby samotné načítání reklam bylo schované za jeden malý adapter (`lib/radar/provider.ts`). Díky tomu půjde poskytovatele později vyměnit, kdyby přestal data dodávat. Pro srovnání zůstávají popsané obě cesty:

- **Cesta A (nejbezpečnější, nulové ToS riziko, nejrychlejší start):**
  - Radar zobrazuje potvrzené konkurenty uživatele z Brand Kitu.
  - Automaticky ukáže reklamy těchto konkurentů, které už jsou v kurátorované knihovně Adkinu (`ads` + `countLibraryAds`).
  - U každého konkurenta je 1-klik odkaz přímo do veřejné LinkedIn Ad Library s předvyplněným názvem firmy + jednoduchý ruční import reklamy (vložení URL z LinkedIn Ad Library nebo nahrání screenshotu a textu do vlastního Radaru).
  - Výhoda: 100 % čisté vůči podmínkám LinkedInu, žádné náklady na externí API, hotové za zlomek času. Nevýhoda: uživatel nemá plně automatický živý feed nových reklam konkurence.
- **Cesta B (plnohodnotný automatický Radar jako ve Fastlane, ale pro LinkedIn):**
  - Napojit `lib/radar/provider.ts` na **Apify**, které Robin už má, přes aktér pro LinkedIn Ad Library. Jako záložní možnosti zůstávají **SearchAPI.io** ($40/měs za 10 000 volání) a **ScrapeCreators** ($47 jednorázově za 25 000 kreditů, bez měsíčního paušálu).
  - Data vždy ukládat do vlastní tabulky `radar_ads` v Supabase a obnovovat jen 1x týdně (nikdy nevolat externí API při otevření stránky). Sdílet cache stejného konkurenta napříč uživateli.
  - Výhoda: silný „wow efekt“ hned po přidání konkurenta, reálná doba běhu a EU data. Nevýhoda: neoficiální zdroj vůči ToS LinkedInu a závislost na třetí straně.

**Zvolený postup pro Clauda:** postavit datový model, UI `/radar`, výběr konkurentů z Brand Kitu a napojení na Remix a rovnou zapojit automatické načítání přes API třetí strany (Cesta B). Výchozím poskytovatelem je **Apify**, protože ho Robin už má. Výchozí aktér je `alexmorain/linkedin-ad-library-scraper`, popsaný v sekci 3. Záložní možnosti jsou SearchAPI.io, Adyntel, ScrapeCreators, AdLib a RichAPI, popsané v sekci 3. U ScrapeCreators dokumentace LinkedIn endpointu ověřená nebyla. Shody z vlastní knihovny Adkinu, odkaz do LinkedIn Ad Library a ruční import můžou zůstat jako doplněk a záloha, když externí zdroj nevrátí data.

---

## 3. Zdroje dat: přehled, limity, podmínky a ceny

### Přehledová tabulka (ověřená fakta)

| Zdroj | Platforma | Přístup | Co vrací | Hlavní limit / ToS | Cena |
| --- | --- | --- | --- | --- | --- |
| [LinkedIn Ad Library](https://www.linkedin.com/ad-library/) (veřejný web) | LinkedIn | Veřejný prohlížeč, bez API | Náhled, formát, inzerent, plátce; pro EU navíc datumy běhu, rozsahy zobrazení, cílení | Bez API; automatizovaný scraping zakazují podmínky LinkedInu | Zdarma |
| [LinkedIn Ad Library API](https://www.linkedin.com/ad-library/api) (oficiální) | LinkedIn | Gated produkt v Developer Portalu, 3-legged OAuth, `GET https://api.linkedin.com/rest/adLibrary` | Základní info o reklamách + pro EU a Brazílii zobrazení, cílení a dobu běhu; 1 rok od posledního zobrazení | **Zákaz komerčního použití** ([Research Tools Program Terms](https://www.linkedin.com/legal/l/research-api-terms)) | Zdarma |
| [SearchAPI.io](https://www.searchapi.io/docs/linkedin-ad-library-api) (třetí strana) | LinkedIn (+ Meta, Google) | REST API (`linkedin_ad_library` a `linkedin_ad_library_ad_details`) | Seznam reklam podle `advertiser_id`, `advertiser`, `q`, `country`, `time_period`; detail vrací EU datumy, zobrazení, země, cílení | Neoficiální zdroj nad LinkedInem; employer-brand reklamy nejdou v detailu; data zemí mají až 48h zpoždění | Developer $40/měs (10k volání, $4/1k), Production $100/měs (35k, $3/1k), BigData $250/měs (100k) |
| [ScrapeCreators](https://scrapecreators.com/pricing) (třetí strana) | LinkedIn (+ Meta, TikTok aj.) | REST API + MCP | Veřejná data sociálních sítí a ad libraries | Neoficiální zdroj; přesná pole LinkedIn Ad Library endpointu nebyla ověřena (404 na docs URL) | Free 100 kreditů; Freelance $47 jednorázově (25k kreditů, $1,88/1k); Business $497 (500k, $0,99/1k); kredity neexpirují |
| Apify, komunitní aktéry (třetí strana) | LinkedIn | Apify API, plánované běhy, webhooky | Podle aktéra: inzerent, ID a odkaz reklamy, formát, text, headline, obrázek. S detaily navíc CTA, landing page, plátce, data běhu a u EU reklam zobrazení, země a cílení | Neoficiální zdroj; aktéry spravují komunitní vývojáři, takže se liší kvalitou a údržbou | Podle aktéra, viz sekce o Apify níže. Např. [alexmorain/linkedin-ad-library-scraper](https://apify.com/alexmorain/linkedin-ad-library-scraper): $1,00 za 1 000 reklam, $2,00 za 1 000 reklam s detailem |
| Meta Ad Library API (oficiální, pro srovnání) | Meta (FB, IG) | Ověření identity + Meta Developer App, Graph API | Politické reklamy globálně; komerční reklamy jen pokud zasáhly EU nebo UK; drženo cca 1 rok | Komerční reklamy mimo EU/UK chybí; bez engagementu; spend jen u politických; sdílený rate limit (chyba 613) | Zdarma |
| [Google Ads Transparency Center](https://storage.googleapis.com/ads-transparency-center/api-data/README.txt) | Google | Veřejný web + EU DSA hromadný export (GCS/BigQuery) + třetí strany (např. [SearchAPI.io](https://www.searchapi.io/docs/google-ads-transparency-center-api)) | Reklamy podle `domain` nebo `advertiser_id` (`AR...`), formáty, pro EU navíc transparentnostní údaje | Pro B2B display/search doplňkové, ne hlavní kanál Adkinu | Web a DSA export zdarma; SearchAPI v rámci jejich tarifů |

### Detaily ke klíčovým zdrojům

#### LinkedIn Ad Library (veřejná databáze)
Podle [LinkedIn Help (Ad Library)](https://www.linkedin.com/help/linkedin/answer/a1517918) a [LinkedIn Help (Targeting parameters and impressions)](https://www.linkedin.com/help/linkedin/answer/a1632231):
- Obsahuje reklamy zobrazené na LinkedInu po **1. červnu 2023**.
- Reklama zůstává v knihovně **1 rok od posledního zobrazení** a objevuje se krátce po první impresi.
- **Globálně dostupné údaje:** náhled kreativy, formát reklamy, název inzerenta, název plátce („Paid for by“), příznak omezené reklamy (u omezených reklam se náhled ani jméno inzerenta/plátce neukazuje).
- **Dodatečné údaje pro reklamy cílící na EU (kvůli EU DSA):**
  - Datum prvního a posledního zobrazení (umožňuje spočítat délku běhu).
  - Odhadovaný rozsah zobrazení (impressions range) a rozdělení podle zemí.
  - Hlavní parametry cílení a jestli byly použité pro zahrnutí (inclusion), vyloučení (exclusion) nebo obojí: jazyk, pracovní funkce/seniorita/pozice/dovednosti, vzdělání, firma (kategorie, velikost, obor, název, růst aj.), lokalita.
- **Důsledek pro Adkin:** u čistě US-only B2B reklam nebudou k dispozici datumy běhu, imprese ani cílení. UI s tím musí počítat a tato pole zobrazovat jen tehdy, když jsou přítomná.

#### Oficiální LinkedIn Ad Library API
Podle [stránky programu](https://www.linkedin.com/ad-library/api) a rozboru [ZenABM](https://zenabm.com/blog/linkedin-ads-library-api):
- Je to jiný produkt než LinkedIn Marketing/Advertising API (které umí jen vlastní reklamní účty).
- Endpoint je `GET https://api.linkedin.com/rest/adLibrary` (s `q=criteria`, OAuth bearer tokenem a hlavičkou `Linkedin-Version`).
- **Zásadní překážka:** při žádosti o přístup v Developer Portalu je nutné odsouhlasit [Additional Terms for the LinkedIn Research Tools Program](https://www.linkedin.com/legal/l/research-api-terms), kde stojí, že data jsou určena výhradně pro výzkumné projekty a nesmí se použít pro obchodní nebo komerční účely. Pro komerční SaaS jako Adkin proto oficiální API nedoporučuji jako základ produktu.

#### Třetí strany: SearchAPI.io vs. ScrapeCreators
- **SearchAPI.io** ([dokumentace vyhledávání](https://www.searchapi.io/docs/linkedin-ad-library-api), [dokumentace detailu](https://www.searchapi.io/docs/linkedin-ad-library-ad-details-api), [ceník](https://www.searchapi.io/pricing)):
  - Má dva oddělené enginy: `linkedin_ad_library` (seznam reklam, podpora parametru `advertiser_id` až pro 1 000 ID firem najednou, takže se vyhýbá nepřesné shodě podle názvu) a `linkedin_ad_library_ad_details` (vrací `first_shown_date`, `last_shown_date`, `total_impressions`, `impressions_by_country`, `targeting`, `targeting_parameters` pro EU reklamy).
  - Pozor na rozdělení nákladů: seznam je 1 volání (na stránku výsledků), detail každé reklamy je další 1 volání. Proto doporučuji volat detail **jen na vyžádání** (nebo jen pro vybrané reklamy).
  - V tarifu Production ($100/měs) a vyšších uvádí „Legal Protection Guarantee“, v tarifu Developer ($40/měs) tato položka uvedena není.
- **ScrapeCreators** ([ceník](https://scrapecreators.com/pricing)):
  - Velká výhoda pro rané MVP: **pay-as-you-go bez měsíčního paušálu** ($47 za 25 000 kreditů, kredity neexpirují, na test je 100 kreditů zdarma).
  - Dokumentační stránka pro LinkedIn Ad Library při rešerši vrátila 404, takže před implementací je potřeba v dashboardu ověřit přesná vrácená pole a počet kreditů za volání.

#### Apify
Apify má ve svém obchodě několik komunitních aktérů pro LinkedIn Ad Library. Aktér je hotový nástroj, který se spouští přes Apify API, dá se plánovat a jeho výsledek se čte jako JSON.

- [alexmorain/linkedin-ad-library-scraper](https://apify.com/alexmorain/linkedin-ad-library-scraper): stránka uvádí 301 uživatelů celkem a 108 aktivních uživatelů měsíčně, hodnocení 5,0 z jedné recenze. Hledá podle firmy (slug z URL firemní stránky na LinkedInu), klíčového slova nebo URL vyhledávání. Vrací inzerenta, formát, headline, text, kreativu, video a plátce a u EU reklam data běhu, rozsah zobrazení a cílení. Cena je $1,00 za 1 000 reklam při základní ceně, od $0,50 na tarifu Gold, a $2,00 za 1 000 reklam s detailem, na tarifu Gold $1,00. Má režim jen nových reklam, webhook a plánování běhů.
- [aurelix/linkedin-ad-library-scraper](https://apify.com/aurelix/linkedin-ad-library-scraper): hledá podle firmy, klíčového slova nebo odkazu z Ad Library, s filtrem země a data. S detaily vrací celé texty, CTA, landing page, plátce, první a poslední den běhu, zobrazení, rozdělení podle zemí a cílení. Na bezplatném tarifu stojí $0,70 za 1 000 reklam a $1,00 za 1 000 reklam s detaily, na placených tarifech od $0,50 a $0,80. Stránka uvádí jen 1 uživatele. Bezplatný tarif Apify podle stránky obsahuje kredit $5 měsíčně.
- [s_actors/linkedin-ad-library-scraper](https://apify.com/s_actors/linkedin-ad-library-scraper): uvádí $0,89 za 1 000 reklam s detaily a $0,49 za 1 000 reklam jen z karty ve výsledcích.
- [zinin/linkedin-ad-library-scraper](https://apify.com/zinin/linkedin-ad-library-scraper): podle své stránky získává data přes ScrapeCreators REST API, takže nejde o nezávislý zdroj.

Omezení, která uvádí aktér Aurelix: nejsou k dispozici útrata, kliknutí ani engagement, protože je LinkedIn nezveřejňuje. Data běhu, zobrazení a cílení jsou jen u reklam zobrazených v EU. Odkazy na obrázky a videa na CDN LinkedInu mohou vypršet, proto je potřeba náhledy uložit do vlastního úložiště.

**Apify je výchozí zdroj pro Adkin, protože ho Robin už má.** Apify je cenově levné při placení za počet reklam a umí plánované běhy. Nevýhodou je, že aktéry spravují jednotliví komunitní vývojáři. Před výběrem je potřeba konkrétní aktér vyzkoušet na několika B2B firmách a ověřit, jak úplná data vrací.

#### Další API třetích stran
- [Adyntel](https://docs.adyntel.com/ad-libraries/linkedin): endpoint `POST api.adyntel.com/linkedin` vrací LinkedIn reklamy firmy podle domény nebo ID LinkedIn stránky. Podle [ceníku](https://www.adyntel.com/linkedin-ads-scraper/) stojí 5 000 kreditů $44 měsíčně, 25 000 kreditů $179 měsíčně a 50 000 kreditů $321 měsíčně. Jedno volání stojí 1 kredit a na vyzkoušení je 50 kreditů zdarma. Stejné kredity platí i pro Meta a Google.
- [AdLib](https://adlibapi.com/blog/best-ad-library-apis): podle vlastního srovnání pokrývá 12 knihoven reklam včetně LinkedInu, má vlastní historii ukončených reklam a webhooky pro sledování. Tarify API jsou předplacené kredity. AdLib o sobě uvádí, že je nový a zatím nemá SLA.
- [RichAPI](https://richapi.ai/data/ads-data): `POST /linkedin_ad_search` hledá v LinkedIn Ad Library podle inzerenta, klíčového slova, zemí a data za 0,2 kreditu za vrácenou reklamu. `POST /linkedin_ad_details` vrací varianty, zobrazení podle zemí a cílení za 2 kredity za volání. Cenu kreditu v dolarech jsem neověřil.
- [ScrapeCreators](https://scrapecreators.com/blog/ad-library-apis): jeho článek uvádí, že LinkedIn Ad Library API přijímá `company`, `keyword` nebo `companyId` a volitelné filtry země a data. Výsledky mohou obsahovat text a média, inzerenta, typ reklamy, cílení a zobrazení.

Tyto služby jsou stejně jako SearchAPI.io a Apify neoficiální zdroje dat z veřejné LinkedIn Ad Library.

#### Meta Ad Library API (srovnání s Fastlane)
Podle přehledu [Meta Ad Library API Limitations (2026)](https://adlibrary.com/posts/meta-ad-library-api-limitations):
- Fastlane používá pro svůj Radar jen Metu (dává smysl pro jejich B2C publikum).
- Oficiální Meta Ad Library API vrací komerční reklamy jen pro EU a UK (US-only komerční reklamy přes oficiální API nevrací), drží je zhruba 12 měsíců, neobsahuje engagement a útratu ukazuje jen jako rozsahy u politických reklam.
- Pro Adkin může být Meta smysluplný **druhý zdroj až ve Fázi 2**, ne náhrada za LinkedIn v MVP.

#### Jak to dělají ostatní B2B a ad-spy nástroje
- **Foreplay Spyder** ([web](https://www.foreplay.co/spyder)): silný v automatickém ukládání všech reklam vybraných značek do časové osy, extrakci hooků a archivaci landing pages. Primárně ale staví na Metě; Basic tarif ($59/měs) Spyder ani neobsahuje.
- **Sprites** ([srovnání B2B nástrojů](https://www.sprites.ai/best/best-ad-spy-tool-for-b2b-saas)): B2B agent, který čte LinkedIn, Google a Meta reklamy konkurence včetně nabídek a landing pages ($29 až $99/měs v tarifu Build).
- **AdSpyder** ($19 / $69 / $399 měs.) a **Panoramata** ($99 / $179 / $399 měs.): multi-kanálové sledování konkurence s podporou LinkedInu na placených tarifech.
- **Fibbler** ([web](https://www.fibbler.co/)): není to radar kreativ konkurence, ale atribuce vlastních LinkedIn reklam na firmy a revenue.

Společný jmenovatel úspěšných radarů: uživatel si sám drží krátký seznam skutečných konkurentů, hlavní metrika „výkonu“ z veřejných knihoven je **délka běhu reklamy** (reklama, která běží měsíce, inzerentovi pravděpodobně funguje), a u každé reklamy je přímá akce do tvorby nové kreativy.

---

## 4. Co dělá Fastlane Competitor Radar: co převzít a čemu se vyhnout

Na základě přímého průzkumu Fastlane (`docs/fastlane-research-for-claude.md`, sekce 4):

### Co převzít
1. **Strop počtu sledovaných konkurentů.** Fastlane má jasný limit („You watch 12, the most. Remove one on Brand to add another.“). Pro Adkin to udrží čistý feed a hlavně drží pod kontrolou náklady za API synchronizace. Doporučení: např. 5 konkurentů v nižším tarifu, 10 až 12 ve vyšším.
2. **Délka běhu jako hlavní signál na kartě.** Štítek typu „Static · 4 months“ nebo „Video · 36 days“ uživateli okamžitě ukáže, které reklamy konkurence drží v kampani dlouho.
3. **Přímý most z karty reklamy do Remixu.** Jedno tlačítko **Remix** otevře přípravu nové reklamy s náhledem originálu, vysvětlením, že se přebírá jen nápad/layout pro značku uživatele, volitelným polem „Co zachovat nebo změnit“ a cenou před spuštěním.
4. **Týdenní rytmus aktualizací.** Fastlane na placeném tarifu uvádí až 60 reklam na konkurenta a hledání nových jednou týdně. To je pro B2B naprosto dostatečná a nákladově rozumná frekvence.

### Čemu se vyhnout
1. **Automatický výběr konkurentů podle obecných klíčových slov.** Fastlane pro design studio Rough vrátil slabě relevantní značky jako Coursera, Enhancv nebo Mobodevelopers. Adkin by měl vždy vyžadovat potvrzení konkurentů uživatelem (a využít už existující přesnější prompt v `lib/generate/competitors.ts`).
2. **Spoléhání jen na Metu.** Pro B2B SaaS je primární kanál LinkedIn.
3. **Nefunkční zašedlé filtry.** Fastlane měl v UI šedé filtry Emotion a Audience, které nešly použít. V Adkinu zobrazovat jen filtry, pro které reálně máme data.

---

## 5. Navrhované UX pro sekci Competition Radar (`/radar`)

Cíl: aby sekce působila stejně čistě a jednoduše jako stávající knihovna Adkinu a přímo využila existující Brand Kit i generátor.

### 5.1 Výběr a správa konkurentů
- Zdroj pravdy: `BrandKit.business.competitors` (plus vazba na `radar_competitors`).
- Nahoře na stránce `/radar` lišta **Sledovaní konkurenti** (čipy / pilulky s počtem nalezených reklam a limitem, např. `4 / 10 konkurentů`) + tlačítko **+ Přidat konkurenta**.
- Pokud uživatel ještě nepotvrdil žádné konkurenty, zobrazit prázdný stav s návrhy z `lib/generate/competitors.ts` (u každého název, doména, krátký důvod proč je to přímý konkurent, a tlačítko **Sledovat** / **Přeskočit**) + formulář pro ruční přidání.
- Při ručním přidání stačí: **název firmy**, **doména** (nebo odkaz na LinkedIn Company Page, ze které jde získat numerické `linkedin_company_id` pro přesné filtrování bez kolizí názvů).

### 5.2 Lišta filtrů a řazení (jen funkční filtry)
- **Konkurent:** Všichni / výběr konkrétních firem.
- **Formát:** Single image, Video, Carousel, Document, Text/jiné.
- **Délka běhu / stav** (jen pokud máme EU datumy): Vše, Běží 30+ dní, Běží 90+ dní, Nové (posledních 14 dní).
- **Vyhledávání:** fulltext v názvu firmy, headline a intro textu.
- **Řazení:** Nejdelší běh (výchozí, když jsou datumy), Nejnovější, Podle konkurenta.

### 5.3 Karta reklamy v mřížce
- **Náhled kreativy:** obrázek (případně 1. frame videa s odznakem Video, nebo indikátor počtu slidů u carouselu).
- **Hlavička:** logo/iniciála a název konkurenta + malý štítek platformy (LinkedIn).
- **Meta řádek:** formát + doba běhu (např. `Single image · 68 dní`, nebo `EU data nedostupná`, pokud jde o non-EU reklamu).
- **Text:** 2 řádky intro textu nebo headline.
- **Akce:** klik na kartu otevře detail; na kartě přímé tlačítko **Remix** a ikona **Uložit**.

### 5.4 Detail reklamy (drawer nebo modal)
- Plný náhled kreativy.
- Celý copy text (intro text, headline, CTA tlačítko).
- Odkaz **Otevřít v LinkedIn Ad Library** (vždy, aby si uživatel mohl ověřit originál).
- **Transparentnostní blok (když jsou EU data k dispozici):**
  - První a poslední zobrazení + spočítaná délka běhu.
  - Rozsah zobrazení (impressions range) a top země.
  - Parametry cílení (přehledně jako štítky: zahrnuto / vyloučeno).
  - Pokud v MVP šetříme volání na detail API (SearchAPI.io), může tady být tlačítko **Načíst EU detaily**, které dotaz zavolá on-demand a výsledek uloží do Supabase.
- Primární CTA: **Remix pro moji značku**.

### 5.5 Napojení na generátor Adkinu (Remix bez kopírování)
- Kliknutí na **Remix** otevře existující generátor (composer) s předvybranou referencí z Radaru, obdobně jako dnešní „Create similar“ nebo drag-and-drop referenční reklamy (`docs/GENERATOR.md`).
- Před spuštěním ukázat malý náhled originálu, jasnou poznámku (*„Adkin převezme jen rozvržení a typ argumentu. Text, vizuál i čísla vzniknou z tvého Brand Kitu.“*) a volitelné pole **Co zachovat nebo změnit** (např. „zachovej srovnávací strukturu, použij náš produkt X“).
- **Bezpečnostní pravidlo (už existuje v `lib/generate/references.ts`):** do generování nepropouštět název konkurenta, jeho logo, doslovný text, čísla ani obrázek. Reklamu z Radaru nejdřív rozebrat na strukturu (archetyp, typ hooku, layout, hustota textu, vizuální princip) a generovat čistě z Brand Kitu uživatele.
- **Oddělení od kurátorované knihovny:** reklamy z Radaru se **nikdy** automaticky nepřidávají do hlavní globální knihovny archetypů (`ads`). Uživatel si je může uložit do svých uložených reklam, ale kurace hlavní knihovny zůstává ruční. Stávající detektor HDR (`lib/hdr.ts`) lze pustit jako informativní příznak (`hdr_flagged`), aby šlo nekvalitní HDR reklamy odfiltrovat nebo označit.

---

## 6. Navrhovaný datový model a aktualizace (Supabase)

Stávající tabulka `ads` je určená pro kurátorovanou knihovnu archetypů. Pro Radar je čistší použít vlastní tabulky, aby se data nemíchala a šla snadno obnovovat a mazat.

### Navrhované tabulky

1. **`radar_competitors`** (sdílený katalog sledovaných firem napříč uživateli, šetří API volání):
   - `id` (uuid, PK)
   - `company_key` (text, unique; stejná normalizace jako `nameKey` v `lib/generate/competitors.ts`)
   - `name` (text)
   - `domain` (text, nullable)
   - `linkedin_company_id` (text, nullable; numerické ID z URL firmy na LinkedInu pro přesné dotazy)
   - `linkedin_url` (text, nullable)
   - `last_synced_at` (timestamptz, nullable)
   - `sync_status` (text: `idle` | `syncing` | `ok` | `error`)
   - `sync_error` (text, nullable)
   - `created_at` (timestamptz)

2. **`user_radar_competitors`** (koho sleduje konkrétní uživatel / Clerk `user_id`):
   - `user_id` (text)
   - `competitor_id` (uuid, FK -> `radar_competitors.id`)
   - `origin` (text: `brand_kit` | `manual`)
   - `created_at` (timestamptz)
   - Primary key: `(user_id, competitor_id)`

3. **`radar_ads`** (cachované reklamy konkurence):
   - `id` (uuid, PK)
   - `competitor_id` (uuid, FK -> `radar_competitors.id`)
   - `platform` (text: `linkedin` | `meta` | `google`)
   - `platform_ad_id` (text; ID reklamy v Ad Library)
   - `ad_library_url` (text, nullable)
   - `advertiser_name` (text)
   - `payer_name` (text, nullable)
   - `format` (text: `single_image` | `video` | `carousel` | `document` | `text` | `other`)
   - `headline` (text, nullable)
   - `intro_text` (text, nullable)
   - `cta` (text, nullable)
   - `media_type` (text, nullable: `image` | `video` | `carousel`)
   - `media_url` (text, nullable; původní URL)
   - `storage_key` (text, nullable; případná vlastní kopie náhledu v Supabase Storage kvůli expiraci CDN odkazů)
   - `first_seen_at` (date, nullable)
   - `last_seen_at` (date, nullable)
   - `run_days` (int, nullable; počítáno z datumů nebo z vlastního prvního/posledního výskytu)
   - `is_active` (boolean, default true)
   - `eu_impressions_range` (text, nullable)
   - `eu_impressions_by_country` (jsonb, nullable)
   - `eu_targeting` (jsonb, nullable)
   - `details_fetched_at` (timestamptz, nullable)
   - `hdr_flagged` (boolean, default false)
   - `source_kind` (text: `manual_import` | `searchapi` | `scrapecreators` | `library_match`)
   - `raw_payload` (jsonb, nullable)
   - `fetched_at` (timestamptz)
   - Unique index: `(platform, platform_ad_id)`

4. **`radar_sync_runs`** (jednoduchý provozní log a hlídání nákladů):
   - `id` (uuid, PK)
   - `competitor_id` (uuid, FK)
   - `provider` (text)
   - `status` (text)
   - `ads_found` (int)
   - `ads_new` (int)
   - `api_calls_used` (int)
   - `error` (text, nullable)
   - `started_at` / `finished_at` (timestamptz)

### Frekvence aktualizací a kontrola nákladů (doporučení)
- **UI nikdy nevolá externí API napřímo.** Stránka `/radar` čte jen z `radar_ads` (a případně doplní shody ze stávající tabulky `ads`).
- **Týdenní synchronizace:** cron jednou týdně projde unikátní firmy v `radar_competitors`, které má alespoň jeden aktivní uživatel.
- **Ruční obnova:** tlačítko „Obnovit“ s cooldownem (např. max 1x za 24 hodin na firmu).
- **Limit na konkurenta:** držet v cache např. 30 až 60 nejnovějších / nejdéle běžících reklam na firmu (stejný limit jako Fastlane).
- **Náklady u Apify:** aktéry se platí za počet vrácených reklam. U `alexmorain/linkedin-ad-library-scraper` je to $1,00 za 1 000 reklam a $2,00 za 1 000 reklam s detailem při základní ceně. Při limitu 30 až 60 reklam na konkurenta a týdenní synchronizaci proto vychází načítání jedné firmy na jednotky centů týdně.
- **Hrubý odhad nákladů při použití SearchAPI.io nebo ScrapeCreators:**
  - 1 konkurent = 1 až 2 volání týdně na seznam reklam (detail jen na vyžádání v modalu).
  - Při 50 unikátních sledovaných firmách = cca 100 volání týdně = cca 400 volání měsíčně.
  - To je hluboko pod limitem SearchAPI.io Developer ($40/měs za 10 000 volání) i ScrapeCreators Freelance ($47 jednorázově za 25 000 kreditů).

---

## 7. Fázovaný plán implementace

### Fáze 1: Jednoduché MVP (postavit jako první)
1. Databázová migrace pro `radar_competitors`, `user_radar_competitors`, `radar_ads`, `radar_sync_runs`.
2. Rozhraní `lib/radar/provider.ts` se dvěma jednoduchými implementacemi:
   - Shody ze stávající knihovny Adkinu + ruční import (URL / screenshot + text) + přímý odkaz do veřejné LinkedIn Ad Library.
   - Adapter na Apify pro automatické stažení seznamu LinkedIn reklam, s výchozím aktérem `alexmorain/linkedin-ad-library-scraper`. Robin 20. 12. 2026 zvolil automatické načítání přes API třetí strany a uvedl, že Apify už má. Běh aktéra spouštěj ze serveru přes Apify API a výsledek čti z jeho datasetu. Aktér nastav přes konfiguraci. SearchAPI.io a další zdroje v sekci 3 jsou záloha.
3. Stránka `/radar` v levém menu:
   - Načtení potvrzených konkurentů z `BrandKit.business.competitors` + přidání/odebrání konkurenta (s limitem).
   - Mřížka karet reklam, základní filtry (konkurent, formát, hledání) a detail reklamy.
4. Napojení tlačítka **Remix** na stávající generátor s extrakcí struktury bez kopírování cizí značky (`lib/generate/references.ts`).

### Fáze 2: Po spuštění první verze
- Týdenní automatický cron + označení nových reklam („Nové tento týden“).
- On-demand načítání EU transparentnostních detailů (cílení a rozsahy zobrazení) a řazení podle délky běhu.
- Automatické přiřazení archetypu a typu hooku k reklamám v Radaru (stejná taxonomie jako hlavní knihovna Adkinu), aby šlo filtrovat podle archetypu.
- Přidání druhého kanálu: **Meta Ad Library** (EU komerční reklamy) pro konkurenty, kteří inzerují i na Metě.

### Fáze 3: Pokročilé funkce
- Přehled trendů za všechny sledované konkurenty (jaké formáty, nabídky a hooky v kategorii rostou).
- Archiv landing pages navázaných na reklamy konkurence.
- Doplňkově Google Ads Transparency Center.
- Propojení s budoucí fází testování vlastních LinkedIn reklam (až bude schválené LinkedIn Advertising API).

---

## 8. Právní upozornění a podmínky (ToS)

1. **Podmínky LinkedInu proti scrapingu:** [LinkedIn Ads Agreement](https://www.linkedin.com/legal/sas-terms) zakazuje používat automatizované prostředky nebo scraping ke sběru informací o reklamách bez výslovného písemného povolení LinkedInu. Použití třetí strany (SearchAPI.io, ScrapeCreators, Apify) toto smluvní riziko úplně neodstraňuje. Robin 20. 12. 2026 toto riziko přijal a zvolil API třetí strany. Zůstává provozní riziko výpadku, pokud LinkedIn změní web nebo poskytovateli přístup zablokuje, proto má být zdroj za vyměnitelným adapterem `lib/radar/provider.ts`.
2. **Zákaz komerčního použití oficiálního LinkedIn Ad Library API:** [Research Tools Program Terms](https://www.linkedin.com/legal/l/research-api-terms) zakazují použití API a dat pro obchodní nebo komerční účely. Nepočítej s tímto API pro produkční SaaS bez výslovného písemného povolení LinkedInu.
3. **Autorská práva a ochranné známky při Remixu:**
   - Nikdy nepřenášet cizí logo, ochrannou známku, fotografii, ilustraci, doslovný text ani cizí čísla/tvrzení do vygenerované reklamy.
   - Převzít jen obecnou kompoziční a argumentační strukturu (archetyp, layout, typ hooku).
4. **Ukládání a zobrazování náhledů:**
   - Reklamy v Radaru zobrazovat jen přihlášeným uživatelům jako soukromou referenci pro jejich analýzu konkurence, ne jako veřejnou indexovanou galerii nebo přeprodávaný dataset.
   - Vždy uvést zdroj (inzerent + odkaz na původní záznam v LinkedIn Ad Library).

---

## 9. Otevřené otázky a co nebylo ověřeno

### Rozhodnutí, která potřebuje udělat Robin před kódováním
1. **Zdroj dat v MVP:** Rozhodnuto. Robin 20. 12. 2026 zvolil **Cestu B**, tedy placené API třetí strany pro automatické načítání LinkedIn reklam. Poskytovatelem je Apify, které už má.
2. **Limit konkurentů podle tarifu:** Kolik konkurentů povolit v základu (návrh: 5) a kolik ve vyšším tarifu (návrh: 10 až 12)?
3. **Kde upravovat konkurenty:** Jen na `/radar`, nebo synchronizovaně na `/radar` i v Brand Kitu (`/kit`)? Doporučení: jeden sdílený seznam v `BrandKit.business.competitors` / `user_radar_competitors`, editovatelný z obou míst.

### Co nebylo v této rešerši ověřeno
- **ScrapeCreators LinkedIn endpoint:** ceník byl ověřen přímo na [scrapecreators.com/pricing](https://scrapecreators.com/pricing), ale dokumentační URL pro LinkedIn Ad Library vrátila 404, takže nebyla ověřena přesná struktura odpovědi ani cena v kreditech za jedno LinkedIn volání.
- **Živý test SearchAPI.io:** dokumentace a ceny byly ověřeny na webu SearchAPI.io, ale nebyl proveden živý API test na reálné B2B SaaS firmě (latence, přesnost lookupu `advertiser_id`, reálná úplnost EU dat).
- **Apify aktéry:** ceny a popisy jsou převzaté ze stránek jednotlivých aktérů. Žádný aktér nebyl spuštěn na skutečných datech, takže úplnost a spolehlivost výsledků není ověřená.
- **Další poskytovatelé:** Adyntel, AdLib a RichAPI byly posouzené jen podle jejich veřejných stránek a dokumentace, bez živého testu.
- **Současné UI Brand Kitu (`app/kit`):** v kódu je potvrzený datový model a backend pro konkurenty (`lib/generate/competitors.ts`, `lib/generate/types.ts`), ale nebylo kontrolováno, jak přesně je dnes správa konkurentů vykreslená v UI v `app/kit`. Claude si to ověří přímo při implementaci.
- **Možnost individuální komerční licence od LinkedInu:** standardní podmínky Research Tools Programu komerční použití zakazují; zda LinkedIn v praxi uděluje písemné výjimky pro B2B SaaS, nebylo ověřeno.
