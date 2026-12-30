# Credits and licences

Every photo, video, font and icon that ships in the apps is listed here with its licence.
Add an entry before an asset is committed.

## Photos

### AI-generated stand-ins (task 1.7): replace before release

These five photos are **AI-generated stand-ins**, used only to build and review the design. They
must be **replaced with licensed photography before release**. Record each replacement's
photographer and licence here.

| File in the app | Shows | Used in | Size |
| --- | --- | --- | --- |
| `apps/member/src/assets/photos/welcome.webp` | portrait of a woman with natural curly hair | Welcome (signed out), full-bleed | 1080 x 1920, about 70 KB |
| `apps/member/src/assets/photos/avatar.webp` | smiling woman, head and shoulders | Today, the sample member's avatar | 256 x 256, about 4 KB |
| `apps/member/src/assets/photos/serum.webp` | amber dropper bottle | Today, Recommended product placeholder | 600 x 450, about 17 KB |
| `apps/member/src/assets/photos/cream.webp` | white cream jar | Today, Recommended product placeholder | 600 x 450, about 9 KB |
| `apps/member/src/assets/photos/petals.webp` | pink peony with dew | Today, first insight card | 800 x 533, about 15 KB |

- Source PNGs: `docs/design/assets/photos/*.png` (not committed; git-ignored).
- Made with `node scripts/optimise-photos.mjs` (local ffmpeg, WebP, each under 150 KB). Bundled
  in the app, never loaded from a remote host.
- Product photos come from the admin app later; until then these are placeholders only and
  name no real brand.

### Welcome hero: pink camellia (retired in task 1.8, no longer shipped)

Sign up and sign in now use the Welcome portrait (below). The derived files listed here were removed from the app.

- Source file: `docs/design/assets/welcome-flower.jpg` (4000 x 6000 JPG, not shipped)
- Source / photographer: **to confirm**
- Licence: **to confirm** (must allow commercial use in an app without attribution in the UI, or we add the credit to Me > About)
- Used in: welcome, sign in, sign up, forgot password, check your email and new password screens
- Derived files:
  - `apps/member/src/assets/photos/welcome-flower-1080.webp`: top 4000 x 5000 crop, scaled to 1080 x 1350, WebP quality 86 (about 63 KB)
  - the 24 px blurred placeholder inlined in `apps/member/src/assets/photos/welcomePhoto.ts`

### Today: nail studio

- File: `apps/member/src/assets/photos/nail-studio.webp`
- Source and licence: **to confirm** (carried over from task 1.1b)

## Video

- `docs/design/assets/welcome-bloom.mp4` (optional, not added yet). If it is added, record its source and licence here first. It must be under 1.5 MB, muted and loopable.

## Fonts

- Cormorant Garamond and Inter: SIL Open Font License 1.1, bundled through @fontsource.

## Icons

- Calendar, Routines and Reminders nav icons: the client's own files, supplied by Paula.
