# Design system

## Identity and tone

OBSERVED: Product metadata calls the project “Camellia” and describes a beauty calendar (`metadata.json:1-6`). UI brand is “Poise and Dew”; PWA name is “Poise and Dew” and short name “Poise & Dew” (`src/components/TopNav.tsx:55-69`; `vite.config.ts:17-23`).

OBSERVED: Tone is elegant, calming and self-care oriented, with terms such as “ritual”, “dew”, “sanctuary”, “radiance” and “poise” in product names and copy (`src/data/careCatalog.ts:386-439`; `src/i18n/en.ts:1-600`). INFERRED: The intended mood is premium botanical beauty because the wordmark uses a serif face, palette is blush/cream/burgundy, and imagery filenames/alt labels include botanical vanity, roses and skincare (evidence below).

## Colors and type

OBSERVED color literals used in shared components include burgundy `#7C3A4E`, deep burgundy `#642C3D`, ink `#2C2225`, muted text `#6B585E`, cream background `#FDF9F6`, near-white `#FFFEFD`, blush `#FBF0F2`, and border `#E8DCD6` (`src/components/TopNav.tsx:44-177`; `src/App.tsx:1576-1580`; `vite.config.ts:24-25`). Green success color `#2E6F52` appears for complete action (`src/App.tsx:1629-1638`).

OBSERVED fonts: Cormorant Garamond for serif headings, Plus Jakarta Sans for body and JetBrains Mono for small numeric labels, loaded via Google Fonts (`src/index.css:1-20`; `index.html:25-29`).

OBSERVED shape/spacing: Tailwind utility classes use rounded-lg/xl, thin warm borders, generous card padding and max content width 1440px (`src/components/TopNav.tsx:44-177`; `src/components/AppointmentModal.tsx:92-110`; `src/App.tsx:1576-1580`). No separate token file was found; values are mostly inline.

## Icons, imagery and motion

OBSERVED: Lucide React icons appear across controls (`package.json:17`; component imports such as `src/components/TopNav.tsx:1`). Image assets are local under `src/assets/images`: `hero_botanical_vanity_1797140397439.jpg`, `skincare_ritual_card_1797140397198.jpg`, `haircare_texture_card_1797140397783.jpg`, `salon_appointment_card_1797140397803.jpg`, `membership_cupped_roses_water_1797365451640.jpg`, `poise_dew_realistic_emblem_1797142732939.jpg`, plus other skin/hair images. Filename is observed; exact image content is not asserted here.

OBSERVED: Intro slides auto-advance every 6000 ms (`src/components/SubscriptionIntroSlides.tsx:36-128`); CSS enables smooth scrolling (`src/index.css:9-20`); Motion package is present but use is not assumed without call-site evidence.

## Responsive and localization

OBSERVED: Header switches to mobile horizontal nav below `md`; layout uses `sm`, `md`, `lg` responsive variants and mobile card grids (`src/components/TopNav.tsx:44-177`; `src/components/AppointmentModal.tsx:92-110`). PWA uses standalone display (`vite.config.ts:17-40`).

OBSERVED: English plus Spanish, French, Portuguese, German, Italian, Swahili, Arabic, Hindi, Chinese, Japanese, Korean and Russian are registered (`src/i18n/types.ts:1-34`). Arabic sets RTL and language context updates document `lang` and `dir` (`src/i18n/LanguageContext.tsx:45-57`). UNKNOWN: Translation completeness/quality is not verified; all source dictionaries were inventoried but no native review is encoded.
