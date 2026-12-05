# RentRoute

RentRoute is a map-centric apartment discovery web application that helps renters compare buildings by **total weekly round-trip commute time** across all their frequent destinations (campus, work, gym, groceries), while letting landlords claim buildings, publish unit availability, and respond to tour requests.

See [docs/RentRoute_Spec.md](docs/RentRoute_Spec.md) for the full project specification.

## Key Features

- **Anonymous Visitors:** Browse recent listings and saves on Home, search apartment buildings via Geoapify on a 30/70 map-first interface, inspect building details/availability, and view public user profiles.
- **Renters:** Save buildings, manage regular destinations (trips/week + walk/bike/transit/drive), view per-building weekly commute panels, compare saved buildings with highlighted routes on a persistent central map, request tours, and follow other users.
- **Landlords:** Claim Geoapify buildings, manage building amenities and unit availability (no pricing), and accept/decline renter tour requests.

## Tech Stack

Monorepo (`client/` + `server/`) mirroring the CS 4550 course stack:

| Layer | Technologies |
|---|---|
| **Client (`client/`)** | Next.js 16 (App Router), React 19, TypeScript 5, Tailwind CSS v4, shadcn/ui, Zustand 5, Axios, Leaflet + `react-leaflet`, `react-icons` |
| **Server (`server/`)** | Node.js, Express 5, TypeScript (`tsx` + `nodemon`), Mongoose 9, `express-session`, `cors`, `bcryptjs`, `uuid`, `dotenv` |
| **Database** | MongoDB (local dev / MongoDB Atlas) |
| **External APIs** | Geoapify (Places, Place Details, Autocomplete), TravelTime (Time Matrix), OpenStreetMap tiles |
| **Deployment** | Vercel (`client/`), Render (`server/`), MongoDB Atlas |

## Repository Layout

```
RentRoute/
├── client/     # Next.js 16 + Tailwind v4 + shadcn/ui + Leaflet frontend
├── server/     # Express 5 + Mongoose 9 + TypeScript REST API
└── docs/       # Project specification & course requirements
```

## Local Development

### Prerequisites
- Node.js 20+
- MongoDB running locally (or a MongoDB Atlas connection string)
- API keys for Geoapify and TravelTime (configured in `server/.env`)

### 1. Start the Server (`http://localhost:4000`)
```bash
cd server
cp .env.example .env   # fill in DB connection string & API keys
npm install
npm run dev
```

### 2. Start the Client (`http://localhost:3000`)
```bash
cd client
cp .env.example .env.local
npm install
npm run dev
```
