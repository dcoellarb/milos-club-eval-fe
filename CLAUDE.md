# Milos Club Eval Frontend

## Project Overview
React TypeScript SPA for the Milo's Club AI Evaluation system (MaxStride). This frontend interfaces with the FastAPI backend to provide a user-friendly interface for running and reviewing AI evaluation runs.

## Tech Stack
- **Framework**: React 19 with TypeScript
- **Build Tool**: Vite 8
- **Routing**: React Router DOM v7
- **HTTP Client**: Fetch (thin wrapper in `src/api/evalHttp.ts`)
- **Styling**: Tailwind CSS v4 (via `@tailwindcss/vite` plugin)
- **Package Manager**: pnpm

## Project Structure
- `src/api/` - HTTP utilities and API service layer
- `src/pages/` - Page-level components (route targets)
- `src/types/` - TypeScript type definitions

## Key Commands
- `pnpm dev` - Start development server
- `pnpm build` - Type-check and build for production
- `pnpm lint` - Run ESLint
- `pnpm preview` - Preview production build

## Environment Variables
- `VITE_API_BASE_URL` - Backend API URL (optional in dev if using Vite proxy, required in production)

## Development Notes
- Uses Vite's environment variable system (prefix: `VITE_`)
- Tailwind CSS v4 configured via `@tailwindcss/vite` plugin — no separate `tailwind.config.js` needed
- Custom theme tokens defined in `src/index.css` via `@theme` directive
- Dark mode support via Tailwind `dark:` variants (system preference)
- Follows the same project patterns as `milos-club-rag-fe`
