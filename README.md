# Mintframe – AI video studio (working name)

Chat with an AI director to turn a brand brief into a premium video: script → frames → scenes → final cut.

> The product name is a placeholder. Change it in one place: `web/src/config/brand.ts`.

## Structure

```
web/          Next.js 16 + React 19 + Tailwind v4 frontend (UI with mock data)
  src/config/brand.ts        product name and copy
  src/lib/types.ts           shared data contracts (backend will return these shapes)
  src/lib/mock-data.ts       sample templates and a demo project
  src/components/shell/      top tab bar, app shell, help button
  src/components/home/       home page: hero, prompt box, idea cards, template gallery
  src/components/project/    project tab: director chat + canvas (Script / Frames / Scenes / Video)
```

Coming next: `backend/` (FastAPI) with the director agent (Claude API), a video-model adapter layer and Remotion templates.

## Run locally

```bash
cd web
npm install
npm run dev
```

Open http://localhost:3000.

## Status

- [x] Home: prompt box with resolution/format menu, mode tabs, idea cards, template gallery with sticky categories
- [x] Project: director chat with tool-step timeline, canvas with Script, Frames, Scenes and Video views
- [ ] Backend director agent (Claude API)
- [ ] Video model adapters
- [ ] Remotion video templates (product launch first)
