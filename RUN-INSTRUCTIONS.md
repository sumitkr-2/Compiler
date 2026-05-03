# Commands to Run Code-Pipeline-Visualizer

## Prerequisites (run once)
```
pnpm install
pnpm build
```

## Development Servers

### Backend API (api-server)
```
PORT=8080 pnpm --filter api-server dev
```
- Runs on http://localhost:8080

### Main App (compiler-sim)
```
pnpm --filter compiler-sim dev
```
- http://localhost:3000/

### Mockup Sandbox
```
PORT=3001 pnpm --filter mockup-sandbox dev
```
- http://localhost:3001/ (or next free)

## Backend Connection
Frontend expects API at `http://localhost:8080`. Update vite proxy if port differs.

## Production Build
```
pnpm build
```
Serve artifacts/*/dist/public

Enjoy! 🚀
