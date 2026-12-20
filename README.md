# LyricsLeap

Learn a language through songs and stories: paste or pick lyrics, click lines and words for translations, grammar and cultural context, then review with palabra cita.

- Live site: https://lyricsleap.com
- Stack: Next.js 15, React 18, TypeScript, Tailwind, Claude via the Anthropic SDK, Firebase (Firestore, Auth for the admin area)
- Hosting: Firebase App Hosting, project `lyricsleap-2027`, backend `lyricsleap-web`, deployed from `main`

## Develop

```bash
npm install
npm run dev
```

Put `ANTHROPIC_API_KEY` in `.env.local`. Run `npm run typecheck` and `npm test` before opening a PR.

See `CLAUDE.md` for the code layout and `DEVELOPER_GUIDE.md` for design rules.
