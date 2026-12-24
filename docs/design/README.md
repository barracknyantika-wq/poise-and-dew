# Design sources

- `Poise_and_Dew_App_UI_Design.pdf`: the eight designed screens and the design system (24 Dec 2026). Source of truth.
- `screens/Poise_and_Dew_Screens/01-08.png`: the same eight screens at 390x844 @2x.
- `icons/`: the client's Calendar, Routines (daily-routine) and Reminders icons, originals. The app ships 144 px copies from `packages/ui/src/icons/`.
- `built/`: what the app actually renders (`npm run capture`): screens, reduced-motion screens, target-vs-built comparisons, motion GIF/MP4 and a smoothness probe.
- `built/fonts/`: Today, Calendar and Me in each candidate font pairing (current, a, b, c), side-by-side sheets `*_current-a-b-c.png`, and full-length Calendar and Me (`*-full.png`). Temporary until a pairing is chosen.
- Canvas link: _to be added_.
- Still to come: `SplashScreen.tsx` (the Gemini loading screen component, needed for task 1.2).
