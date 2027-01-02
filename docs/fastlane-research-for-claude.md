# Fastlane: průzkum pro vývoj Adkinu

Podklad pro Clauda, který staví Adkin (dříve Brandkin), B2B generátor reklamních assetů Robina Holešínského.

Datum průzkumu: 20. 12. 2026.
Zdroj: přihlášená aplikace Fastlane na https://app.usefastlane.ai, účet přes Google `robin.holesinsky@gmail.com`, workspace „Rough s.r.o.“. Doplněno veřejným webem https://www.fastlane.ai a dokumentací https://developers.usefastlane.ai/.

## Kontext Adkinu

- Robin staví podobný produkt, ale ne stejný. Fastlane míří hlavně na B2C, TikTok, Instagram a Meta. Adkin má být zaměřený na B2B a hlavně na LinkedIn.
- V první fázi chce Robin řešit jen generování assetů. Testování kampaní, publikování a analytika výkonu patří až do další fáze.
- Adkin stojí na ručně kurátorované knihovně reklamních archetypů. Reklamy s HDR efektem do knihovny nepatří.
- Podle dokumentace repozitáře `rhdesign1/brandkin` (`docs/GENERATOR.md`) skládá text, hooky a layout Gemini 4 Neon (`gemini-4-neon`). Claude přes `ANTHROPIC_API_KEY` je jen volitelná záloha, když Gemini není nastavené nebo nic nevrátí. Obrázky dělá přednostně Higgsfield, případně Nano Banana přes `GEMINI_IMAGE_MODEL`.

Tento dokument popisuje, co Fastlane dělá a co z toho stojí za převzetí. Není to pokyn měnit současný stack modelů.

## Shrnutí

Fastlane je chat s agentem jménem Senna. Uživatel napíše zadání, Senna připraví kartu s plánem, cenou v kreditech, texty a promptem a asset vyrobí až po schválení.

Competitor Radar ukazuje reklamy konkurentů a značek z oboru, které běží na Meta. U každé reklamy je tlačítko Remix, které ji předělá pro značku uživatele.

V aplikaci není uvedený žádný AI model, který Fastlane při generování používá. Názvy modelů jsou jen ve veřejném katalogu na webu a ten neříká, že je Fastlane skutečně používá.

## 1. Struktura aplikace

Levé menu:

- Home: chat se Sennou
- Create (`/studio`): formáty a šablony
- Library: uložené assety
- Brand: profil značky
- Competitor Radar (`/radar`)
- Analytics
- Warmed accounts

V menu je také seznam chatů a zůstatek kreditů.

## 2. Jak Fastlane generuje reklamy

### Vstup

Domovská stránka má textové pole s textem: „Tell Senna what to make, paste a TikTok to remix, or pick a format below. You see the price before anything is made.“

Pod polem jsou volby Image, Video, Script a Campaign a tlačítko pro přílohu. Přepínač „Make without asking“ rozhoduje, jestli Senna před výrobou čeká na schválení. Při testu byl vypnutý, takže Senna nejdřív ukázala cenu.

### Test statické reklamy

Zadání:

> LinkedIn single-image ad for a B2B product design studio. Headline: "Your SaaS UX is leaking signups". Clean, professional, 1:1

Senna ukázala průběh s těmito popisky: Thinking, Checking the guide, Choosing ad formats, Checking the ad format, Preparing a card for you. Odpověď byla označená „7 steps · 1m 23s“.

Výsledkem byla karta s plánem, ne hotový obrázek. Karta měla název „LinkedIn ad for Rough s.r.o.“, štítek „Your idea · Feed 1:1“ a cenu 12 kreditů. Na účtu bylo 10 kreditů, takže karta ukazovala „You have 10“, „2 short“, „See plans“ a „Reject“. Tato karta nebyla schválena.

Senna napsala: „Nothing is made or charged until you approve it.“ Nabídla levnější alternativy: slideshow, wall of text nebo green screen za 5 kreditů.

Senna také vysvětlila, proč k titulku přidala podtitulek o práci bez předávání mezi dodavateli a výzvu k dvoutýdenní zkušební spolupráci. Dál nabídla propojení Meta ads, aby další výstupy vycházely z vlastních reklam uživatele a z reklam konkurence, a navrhla novoroční variantu.

Rozbalovací část karty „Words on the image, prompt, size, credits“ obsahovala:

Texty na obrázku, které Senna napsala sama:

- „Your SaaS UX is leaking signups“
- „One senior team for brand, product UX, and React code. No handoffs.“
- „Start with a 2-week trial“

Prompt pro obrázek:

> A clean, professional 1:1 B2B LinkedIn single-image ad on a crisp #F7F7F5 background with a subtle #E8E8E4 architectural grid. In the top-left corner sits the provided Rh logo in #111111 with generous whitespace. Across the upper-left and center is a bold geometric sans-serif headline in #111111 reading "Your SaaS UX is leaking signups". Directly beneath it is a smaller supporting line in #4A4A4A reading "One senior team for brand, product UX, and React code. No handoffs." In the lower-left is a sharp rectangular pill button in #111111 with #FFFFFF text reading "Start with a 2-week trial". On the lower-right is a minimal, crisp SaaS interface card in #FFFFFF with a #E0E0DC border showing an abstract onboarding flow diagram where a broken drop-off line in #D94F3D turns into a clean connected path in #111111, with no text inside the diagram. Leave out any stock photos, people, placeholder copy, extra labels, watermarks, or extra logos.

Prompt tedy použil barvy a logo z profilu značky a výslovně zakázal stock fotky, lidi, zástupné texty, vodoznaky a další loga.

Další údaje na kartě:

- „Makes: Static ad · about 2 min, Square · 1:1“
- „Square, for any feed.“
- Návazné volby „Make it 4:5 for the feed“ a „Make it a video ad“
- Náhled s textem „Your ad is drawn once you approve it.“
- Formát „Your idea“ a fotka „No photo in this one“

### Test generování slideshow za 5 kreditů

Vygenerovaná byla LinkedIn slideshow za 5 kreditů. Kreditů ubylo z 10 na 5.

Karta před schválením ukazovala:

- Název „LinkedIn slideshow for Rough s.r.o.“
- Cena „5 credits“
- „5 slides · 1:1“
- „Makes: 1 slideshow piece“
- „Cost: 5 credits. Usually made in under 2 min, then it shows here in this chat.“
- „Credits for anything we fail to make come back, making it again costs 5 credits, and caption edits are free.“

Texty jednotlivých slidů byly vidět ještě před schválením:

1. „Your SaaS UX is leaking signups“
2. „Most product teams split brand, UX, and engineering across separate vendors.“
3. „Every handoff drops context, slows onboarding, and makes your product harder to trust.“
4. „Rh works inside your Slack, Figma, and React repo as one founder-led senior team.“
5. „Ship production-ready pull requests, not static files. Start with a 2-week trial.“

Po schválení v 11:01 se karta změnila na „5 credits charged“ a „Approved by you 11:01 AM“. Výsledek byl označený „MADE 9s“. Hotová slideshow se uložila do Library jako „Your SaaS UX is leaking signups · Slideshow · Not scheduled yet“.

Vizuální výsledek: 5 slidů 1:1. Na každém byla fotka ve stylu stock fotografie, například notebook, kód nebo stůl, a přes ni bílý titulek. Výstup působil genericky a neodpovídal vizuálnímu stylu rh.design. Plán statické reklamy přitom stock fotky výslovně zakazoval, takže kvalita se mezi formáty liší.

U hotového výsledku byla tlačítka Schedule, Edit a Ask Senna a pod ním „Make another 5-credit piece“ a „Connect LinkedIn“.

### Editor

Stránka editoru: `https://app.usefastlane.ai/studio/create/slideshow?editId=...`

Pro každý slide jsou záložky Slide, Text a Overlay.

- Rozměry: 1:1, 4:5, 3:4, 9:16
- Obrázek: Swap image, My images
- Slidy: Add slide, Delete slide
- Akce: Save, Schedule
- „Saving edits is free“
- „A new picture or clip is 5 credits“

V nastavení (Configuration) jsou volby:

- Start from: „A blank slideshow“ nebo „Remix a trending one“
- Popis remixu: „Remix keeps the structure of a slideshow that is already doing well and rewrites its words for Rough s.r.o. over pictures from your sets. It makes no new pictures, so it costs the same as saving a slideshow.“
- Mention Rough s.r.o.: Yes nebo No. „Yes works Rough s.r.o. into the slides. No keeps it as pure value content.“
- Steer it (optional)
- Improve a Generate again

Tlačítko ke stažení nebylo nalezeno na kartě výsledku, v editoru ani u položky v Library.

### Formáty na stránce Create

- Poměry stran: 9:16, 1:1 a 4:5. Chybí 16:9 a 1.91:1.
- Záložky: Overview, Campaigns, Blitz, Formats a Influencers.
- Režimy: Brief („A few questions, one campaign“), Formats („Pick a format, make one ad“), Blitz („Review storyboards, make them all“) a Influencer („One face across every post“).
- Statické formáty stojí 12 kreditů. Příklady: Chat thread, WhatsApp chat, AI chat answer, Forum thread, Facebook post, Email screenshot, Whiteboard, Anti-design, Article page, News headline, General ad, Plain text, Held sign, Sticky note, four-panel stories a Camera screen.
- Video formátů je 40, například Talking Head UGC, Claymation, Lego, Pixar, Podcast, Ted Talk, Microdrama a Sitcom.
- „More formats“ obsahuje 16 dalších formátů, včetně Slideshow, Wall of Text a Video Hook & Demo. Některé mají poznámku „Needs a demo video“, „Needs a product image“ nebo „Needs an app“.
- Remix statické reklamy konkurence stojí 12 kreditů, remix videa konkurence 160 kreditů.
- „Make your own“ nabízí „Upload your own“, „Generate images“ a „Generate a video“.

Většina formátů je stavěná pro B2C obsah a sociální sítě ve stylu TikToku. Pro B2B LinkedIn jsou použitelné hlavně obecné statické reklamy, carousel neboli slideshow, article page, email screenshot a whiteboard.

## 3. Profil značky

Stránka Brand má záložky Profile, Products, Competitors, Demo videos a Photos and videos.

Profil obsahuje:

- What you do
- Why they choose you
- Produkty: 6, s cenou a příznakem „needs a photo“
- Persony: 5
- Barvy
- Přepínač Captions in your voice
- Přepínač Real proof in ads s poznámkou „A review or a number, never invented“

Na stránce je text „Senna reads these before making anything“. Profil se vyplnil automaticky podle webu rh.design. Samotný onboarding nebyl vidět.

V záhlaví Create bylo „Rough s.r.o. · Marketing / creative / PR agencies“.

## 4. Jak Fastlane zjišťuje konkurenci

Competitor Radar má podtitul „What your competitors and brands in your space run on Meta“. Jako zdroj je uvedená jen Meta. LinkedIn Ad Library tam není.

Ovládání:

- „Your competitors“ s počtem 12 a tlačítko „Add competitor“
- Omezení: „Watch another competitor. You watch 12, the most. Remove one on Brand to add another.“
- Vyhledávání: „Any word works, results show as you type.“
- Záložky „All 9“ a „In your space 9“
- Řazení „Most relevant“
- Filtry: Running now, Run length, Format a Platform. Filtry Emotion a Audience byly šedé a nešlo je použít.

Karta reklamy ukazuje:

- Důvod zobrazení, například „Advertises in ux research services“ nebo „Advertises in startup product design studio“
- Stav „Running“
- Název značky a titulek reklamy
- Typ a dobu běhu, například „Static · 4 months“, „Video · 36 days“ nebo „Static · Ran 1 day“
- Tlačítko Remix

Podle štítků s důvodem Fastlane nejspíš vybírá konkurenty podle klíčových slov nebo oborů odvozených z profilu značky. Pro Rough vyšly i slabě relevantní značky: Coursera, Hyper Startup Studio, Enhancv a Mobodevelopers.

Omezení trialu:

- Radar ukázal „9 of 68 ads from 4 brands“. Dřívější zobrazení uvádělo „9 of 38 ads from 4 brands“.
- Na stránce Create bylo: „Your trial shows 9 of the 68 ads on file: up to 3 from each of 4 competitors. A plan shows every ad, up to 60 per competitor, and finds new ones each week.“
- Pod seznamem je nabídka „Upgrade to see 100+ ads“.

Remix:

Kliknutí na Remix otevře `/home/new?remix=competitorAd:<id>` s kartou, která obsahuje:

- Název reklamy, například „Static image ad · Coursera · Meta · 4 months running“
- Přepínač „Show the original“
- Text: „Senna remakes the image for Rough s.r.o.: same layout and idea, your product and your line. You see it before anything posts.“
- Doporučení: „Good fit: a clear picture with little text to redo.“
- Pole: „What should the remix keep or change? For example: keep the hook, use my product“
- Tlačítko „Remix, 12 credits“ s poznámkou „Charged once, when you press Remix.“

Remix nebyl spuštěn. Domovská stránka má také pás „Remix a competitor ad“.

Veřejná stránka https://www.fastlane.ai/platform popisuje smyčku Watch, Make, Launch, Read, Refresh a uvádí, že Radar sleduje účty, které si uživatel vybere.

## 5. Modely

V aplikaci není uvedený žádný model pro generování a není tam ani výběr modelu. Totéž platí pro vygenerovaný výsledek, jeho detaily, editor i nastavení editoru.

Veřejná stránka https://www.fastlane.ai/models je katalog s názvem „Every AI video model, for marketers“. Neuvádí, že Fastlane tyto modely při generování používá, takže je ber jako nepotvrzené.

Obrázkové modely v katalogu:

- GPT Image 2.6
- GPT Image 2.5
- Seedream 5.5
- Nano Banana 2.1

Video modely v katalogu:

- Wan 3.0
- Vidu Q4
- Sora 2, uvedená jako ukončená
- Veo 3.1
- Gemini Omni
- Kling 3.0 a Kling 4.0
- Wan 2.6
- Grok Imagine
- Seedance 2.5
- Seedream 5
- MiniMax H3

Další tvrzení:

- Ceník u tarifu Enterprise uvádí „The latest state-of-the-art models“.
- Marketingový web uvádí „Our agent is trained on $100B+ ad data“.
- Textový ani hlasový model není nikde pojmenovaný.

V síťových požadavcích aplikace se objevily domény `clerk.usefastlane.ai` pro přihlášení, Convex a `p.usefastlane.ai` pro analytiku. Z těchto požadavků nevyplývá, jaký model generuje obrázky.

## 6. Další části aplikace

### Library

Složky: Ready to post, Need you, Scheduled, Posted, Drafts a All assets. Je tam filtr podle formátu, nahrávání vlastních souborů (Upload) a vytváření podsložek. Nahoře jsou odkazy „+ Meta ads“, „+ Instagram“ a „+ TikTok“.

V Library byla kromě vygenerované slideshow také položka „Remix of a trending post“ s textem „Some design handoffs quietly turn a two-day build into a…“, označená jako „Slideshow · Campaign post · Day 1“, s odkazem „See original“.

### Analytics

Záložky Paid ads a Organic posts.

- Paid ads bez propojeného Meta účtu: „Connect a Meta ad account to see your ads“ a ukázková data označená „Example data, not yours“, například Spend, Reported purchases, ROAS a Top creatives.
- Organic posts: ukázková data s rozdělením By platform, By format, By account a By post size, s platformami TikTok, Instagram a YouTube.

### Publikování

- Na domovské stránce je „Starter campaign: connect an account, then launch“.
- Create nabízí „Connect Meta ads“, „Connect Instagram“ a „Connect TikTok“.
- U vygenerované LinkedIn slideshow se objevilo tlačítko „Connect LinkedIn“.

### Warmed accounts

Placená služba pro TikTok nebo Instagram účty za $100 měsíčně plus $1.50 za příspěvek. Kroky: Buy, Set up, We warm it, Review and post.

### Ceny

- Starter: $29 měsíčně, 500 kreditů, podle ceníku „up to 41 statics or 2 videos, 15 seconds each“
- Growth: $79 měsíčně, 2 000 kreditů, včetně analytiky, remixu a automatických titulků
- Pro: $199 měsíčně, 7 500 kreditů
- Enterprise: individuální cena, pro útratu na Meta od $50k měsíčně

### API

Dokumentace https://developers.usefastlane.ai/ popisuje REST endpointy pro blitz, campaigns, ads, brand, competitors, products a influencers a také MCP server.

## 7. Co z Fastlane převzít do Adkinu v první fázi

První fáze Adkinu je generování assetů pro B2B reklamy na LinkedIn.

1. **Plán před generováním.** Po zadání nejdřív ukázat kartu s formátem, rozměrem, všemi texty na obrázku, promptem a cenou. Asset vytvořit až po schválení. Uživatel tak vidí a může upravit text dřív, než se utratí generování.
2. **Levnější alternativa při nedostatku kreditů.** Když zvolený formát stojí víc, než uživatel má, nabídnout formáty, které se do zůstatku vejdou.
3. **Brand kit jako vstup do promptu.** Barvy, logo, nabídku, persony a tón značky vkládat do promptu automaticky. Do promptu dávat i zákazy, například žádné stock fotky, lidé navíc, vodoznaky nebo cizí loga.
4. **Skutečné důkazy.** Recenze nebo čísla v reklamě používat jen tehdy, když jsou v profilu značky. Fastlane to popisuje slovy „A review or a number, never invented“.
5. **Úpravy textu zdarma.** Úpravu textu na hotovém assetu neúčtovat. Účtovat jen nové vygenerování obrázku.
6. **Vrácení kreditů při chybě.** Když se generování nepovede, kredity vrátit.
7. **Editor po generování.** Úprava textu, překryvu, výměna obrázku, vlastní obrázky, změna poměru stran a u carouselu přidání nebo smazání slidu.
8. **Rychlé varianty.** Po výsledku nabídnout změnu poměru stran, další variantu nebo převod do jiného formátu.
9. **Remix referenční reklamy.** Převzít layout a nápad z reklamy v knihovně a přepsat obsah pro značku uživatele. Uživatel může napsat, co zachovat a co změnit. Před spuštěním ukázat originál a cenu. Pro Adkin je přirozeným zdrojem jeho vlastní kurátorovaná knihovna archetypů.
10. **Knihovna výstupů.** Ukládat vygenerované assety s názvem, formátem a stavem a umožnit filtrování podle formátu.
11. **Stažení.** Fastlane neměl viditelné tlačítko ke stažení. Adkin by měl mít export hotového assetu snadno dostupný.

## 8. Co pro B2B LinkedIn udělat jinak

- Přidat formáty LinkedInu, hlavně 1.91:1 (1200 × 628) a 1:1, a zachovat 4:5. Fastlane nabízí jen 9:16, 1:1 a 4:5.
- Nabízet B2B formáty místo formátů ve stylu TikTok memů, například statickou reklamu s UI produktu, carousel s argumentací, srovnání, citaci zákazníka, statistiku a dokumentový nebo article styl.
- Držet vizuál podle značky klienta. Vygenerovaná slideshow ve Fastlane používala generické stock fotky.
- Pokud bude později sledování konkurence, brát reklamy z LinkedIn Ad Library, ne jen z Meta. U každé reklamy ukázat, proč je relevantní a jak dlouho běží. Výběr konkurentů podle obecných klíčových slov ve Fastlane vracel málo relevantní značky.
- Zkrátit čekání na plán. Příprava karty statické reklamy trvala asi 1 minutu a 23 sekund.
- Publikování, plánování, kampaně a analytika výkonu patří do další fáze, ne do první.

## 9. Co nebylo ověřeno

- Který AI model Fastlane skutečně používá pro obrázky, video nebo text.
- Výsledek statické reklamy za 12 kreditů, protože nebyla schválena.
- Výsledek remixu konkurenční reklamy, protože nebyl spuštěn.
- Jak přesně Fastlane vybírá konkurenty. Odvození z klíčových slov je jen odhad podle štítků na kartách.
- Možnost stažení assetu. Tlačítko nebylo nalezeno, ale nemusí to znamenat, že neexistuje.
