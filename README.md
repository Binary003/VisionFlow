# Signal Scout Smart Traffic

Standalone traffic-signal control dashboard built with React, TanStack Start,
and Vite. It can run vehicle detection in the browser or connect to the local
FastAPI/YOLO service.

## Requirements

- Node.js 22.12 or newer
- Python 3.10 or newer for the optional ML service

## Run the frontend

From the repository root:

```powershell
npm install
npm run dev
```

Open the local URL printed by Vite. The browser detector works without the ML
service. To use the API detector, create `.env.local` from `.env.example`, start
the service below, then choose **ML API** in the app's Settings.

## Run the ML service

Follow the setup instructions in [ml-service/README.md](./ml-service/README.md).
The frontend expects the API at `http://localhost:8000` by default.

## Production

```powershell
npm run build
npm start
```

The production server listens on port `3000` by default.

## Checks

```powershell
npm test
npx tsc --noEmit
npm run lint
```
