# Survey images

The welcome survey shows a picture on every option of two questions, so members can recognise
their own hair and nails: **hair pattern** (12 options) and **nail type** (5 options). Skin,
porosity, scalp and the other questions keep their text cards.

Until a file is added, the option shows a soft rose tile with its short code (for example `3B`
or `Gel`), so the survey always works.

## Where the files go

- Hair: `apps/member/src/assets/survey/hair/{id}.jpg`
- Nails: `apps/member/src/assets/survey/nails/{id}.jpg`

The app finds the files by name when it builds (`apps/member/src/assets/survey/manifest.ts`),
so adding a file is all that is needed. No code change.

## File spec

- JPG, square, 400 x 400 px, under 40 KB (export at about 70 to 80 percent quality).
- sRGB. No text, watermark or border on the picture.
- The app crops nothing: it shows the square as it is, with 16 px rounded corners.

## Crop guidance

- **Hair:** a tight close up of the hair texture or curl pattern only. Fill the frame with hair.
  No faces, no eyes, no identifiable person. Even, soft light; avoid strong colour casts.
- **Nails:** the nails and fingertips on a plain neutral background (cream, beige or soft grey).
  No rings, no faces, no busy backgrounds. For `enhanced`, one clear gel or acrylic set.
- Keep the look consistent across the set: same light, similar distance, similar background.

## The 17 images

| Question     | Option id  | File                  | Label in the survey         | Fallback code |
| ------------ | ---------- | --------------------- | --------------------------- | ------------- |
| Hair pattern | `1a`       | `hair/1a.jpg`         | 1A, Fine Straight           | 1A            |
| Hair pattern | `1b`       | `hair/1b.jpg`         | 1B, Medium Straight         | 1B            |
| Hair pattern | `1c`       | `hair/1c.jpg`         | 1C, Coarse Straight         | 1C            |
| Hair pattern | `2a`       | `hair/2a.jpg`         | 2A, Loose Soft Waves        | 2A            |
| Hair pattern | `2b`       | `hair/2b.jpg`         | 2B, Defined S-Waves         | 2B            |
| Hair pattern | `2c`       | `hair/2c.jpg`         | 2C, Thick Coarse Waves      | 2C            |
| Hair pattern | `3a`       | `hair/3a.jpg`         | 3A, Loose Spiral Curls      | 3A            |
| Hair pattern | `3b`       | `hair/3b.jpg`         | 3B, Springy Ringlets        | 3B            |
| Hair pattern | `3c`       | `hair/3c.jpg`         | 3C, Tight Corkscrew Curls   | 3C            |
| Hair pattern | `4a`       | `hair/4a.jpg`         | 4A, Soft Defined Coils      | 4A            |
| Hair pattern | `4b`       | `hair/4b.jpg`         | 4B, Z-Pattern Coily         | 4B            |
| Hair pattern | `4c`       | `hair/4c.jpg`         | 4C, Tightly Coiled Afro Hair | 4C           |
| Nail type    | `strong`   | `nails/strong.jpg`    | Natural & Strong            | Strong        |
| Nail type    | `soft`     | `nails/soft.jpg`      | Thin, Soft or Peeling       | Soft          |
| Nail type    | `brittle`  | `nails/brittle.jpg`   | Dry, Brittle or Splitting   | Brittle       |
| Nail type    | `ridged`   | `nails/ridged.jpg`    | Ridged or Slow-Growing      | Ridged        |
| Nail type    | `enhanced` | `nails/enhanced.jpg`  | Gel, Acrylic or Dip-Treated | Gel           |

The survey has no nail shape question, so there are no nail shape images.

## Credits

Fill in one row per file before release. Only use photos we own or have a licence for that
allows use in a paid app. No AI generated stand ins.

| File               | Source (photographer, stock site or own) | Licence | Link or reference | Added by | Date |
| ------------------ | ---------------------------------------- | ------- | ----------------- | -------- | ---- |
| hair/1a.jpg        |                                          |         |                   |          |      |
| hair/1b.jpg        |                                          |         |                   |          |      |
| hair/1c.jpg        |                                          |         |                   |          |      |
| hair/2a.jpg        |                                          |         |                   |          |      |
| hair/2b.jpg        |                                          |         |                   |          |      |
| hair/2c.jpg        |                                          |         |                   |          |      |
| hair/3a.jpg        |                                          |         |                   |          |      |
| hair/3b.jpg        |                                          |         |                   |          |      |
| hair/3c.jpg        |                                          |         |                   |          |      |
| hair/4a.jpg        |                                          |         |                   |          |      |
| hair/4b.jpg        |                                          |         |                   |          |      |
| hair/4c.jpg        |                                          |         |                   |          |      |
| nails/strong.jpg   |                                          |         |                   |          |      |
| nails/soft.jpg     |                                          |         |                   |          |      |
| nails/brittle.jpg  |                                          |         |                   |          |      |
| nails/ridged.jpg   |                                          |         |                   |          |      |
| nails/enhanced.jpg |                                          |         |                   |          |      |
