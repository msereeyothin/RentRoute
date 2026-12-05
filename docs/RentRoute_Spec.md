# RentRoute — Final Project Specification

**Course:** Web Development — Open-Ended Web Application
**Status:** Draft for review
**One-liner:** RentRoute helps renters compare apartments by the total weekly commute to the places they actually go — campus, work, gym, groceries — while letting landlords claim buildings, post unit listings, and manage tour requests.

---

## 1. Problem & Goal

Listing sites filter by commute to a single destination, so renters end up checking every apartment-to-destination route by hand. RentRoute lets a renter save candidate buildings, define their regular destinations with trip frequency and travel mode, and see apartments ranked by total weekly travel time. Meanwhile, landlords can claim their buildings from the map catalog, publish available units and building amenities, and respond to renter tour requests.

**MVP scope:** search buildings, view details, save buildings, manage destinations, compare commutes, follow other users, claim buildings, manage unit listings, and handle tour requests.

---

## 2. User Roles

| Role | Description | Login required |
|---|---|---|
| **Anonymous** | Browses the site: search, building details, available units, public profiles | No |
| **Renter** | Saves buildings, manages destinations, compares commutes, requests tours, follows users | Yes |
| **Landlord** | Claims buildings, manages unit listings and building amenities, responds to tour requests | Yes |

A user has exactly one role, chosen via radio button at registration.

### 2.1 Features by role

**Anonymous**
- Home page: recently listed units, most recently saved buildings, newest members
- Search buildings; view results as cards and on a map (with save counts and available unit counts)
- Building details: remote info, claiming landlord (linked to profile), available unit listings, building amenities, save count, renters who saved it (linked to profiles)
- Public profiles (no email/phone)
- Register / log in. Any identity-required action (save, follow, request tour, claim building) redirects to `/login` and returns afterward

**Renter** — everything Anonymous can do, plus:
- Personalized home: your saved buildings, your latest commute ranking, your destinations, recent tour request updates
- Save / unsave buildings (bookmark)
- Destinations CRUD: name, address, trips per week, travel mode
- Commute panel on each details page: travel time to each destination + weekly total
- Compare page: rank saved buildings by weekly commute
- Request tours on claimed buildings / available units (and cancel pending requests)
- Follow / unfollow other renters and landlords
- Own profile: edit personal info (including budget and move-in date); see saved buildings, tour requests, following, followers

**Landlord** — everything Anonymous can do, plus:
- Landlord home: your managed buildings, pending tour requests, active unit listings summary, quick links to management tools
- Claim / unclaim buildings from Geoapify search/details and edit building amenities/notes (e.g., bike storage, parking, laundry, transit notes)
- Unit listings CRUD on claimed buildings: unit number/label, bedrooms, bathrooms, available date, status (`AVAILABLE` / `LEASED`) *(no pricing — out of scope)*
- Tour request inbox: view incoming tour requests from renters (with links to renter profiles and buildings) and accept or decline with a response note
- Follow / unfollow other users
- Own profile: edit personal info (including company name, office phone, license number); see managed buildings, active unit listings, followers, following

### 2.2 Role differences at a glance

| | Anonymous | Renter | Landlord |
|---|---|---|---|
| Nav links | Home, Search, Login/Register | Home, Search, Compare, Destinations, Profile, Logout | Home, Search, Manage Buildings, Inquiries, Profile, Logout |
| Home content | Recently listed units, recently saved buildings, newest members | Saved buildings, latest ranking, destinations, tour updates | Managed buildings, pending tour requests, active listings |
| Details page actions | View only (Save / Request Tour → login) | Save/Unsave, commute panel, Request Tour | Claim/Unclaim building, edit amenities, add/edit/delete units |
| Profile actions | View public info | Edit own info; follow others; Saved Buildings, Tour Requests, Following, Followers | Edit own info; follow others; Managed Buildings, Active Units, Followers, Following |
| Blocked pages | `/profile`, `/compare`, `/destinations`, `/manage`, `/inquiries` | `/manage`, `/inquiries` | `/compare`, `/destinations` |

---

## 3. Pages & Routes

**Map-Centric Layout Architecture:** The four spatial views (`/search`, `/details/{placeId}`, `/destinations`, `/compare`) share a **persistent central map layout** (`MapWorkspaceLayout`). Navigating between these routes keeps the map mounted in place and only swaps the surrounding sidebars, map pins, and route overlays, while updating the URL so every state survives a reload. On narrow/mobile screens (`< md`), the map stacks cleanly above a single collapsible or tabbed panel. Non-spatial routes (`/`, `/login`, `/register`, `/profile`, `/manage`, `/inquiries`) use standard full-page layouts.

### 3.1 Home — `/` (also `/home`)
- **Anonymous:** recently listed units (linked to building details), most recently saved buildings, newest members. All dynamic from the database.
- **Renter:** "Your saved buildings" (most recent first), "Your latest ranking" snippet linking to `/compare`, "Your destinations," and recent tour request statuses.
- **Landlord:** "Your managed buildings," "Pending tour requests" linking to `/inquiries`, and a summary of active unit listings linking to `/manage`.
- Clear tagline and hero explaining what RentRoute does.

### 3.2 Login / Register — `/login`, `/register`
- Register: username, password (masked with show/hide toggle), email, phone (optional), role radio (`Renter` / `Landlord`), plus optional role-specific fields (e.g., budget for Renter, company name for Landlord).
- Login with username + password (no email required).
- Logout from the nav. Session persists across reloads.
- Field validation with clear inline error messages.

### 3.3 Search — `/search` and `/search?criteria={criteria}`
- **Layout:** Google Maps-style **30/70 split** — search form and scrollable results list in the left sidebar (30%), interactive map in the main area (70%).
- Search form queries **Geoapify** (remote, not the local DB).
- Results: cards with building name/address, map pin indicator, and local augmentations (save count, available unit count, "Saved" badge if the renter saved it, "Managed" badge if claimed by the logged-in landlord).
- Clicking a card or map pin navigates to `/details/{placeId}`.
- Criteria are encoded in the URL; reloading re-runs the search and fits the map to the same pins.

### 3.4 Details — `/details/{placeId}`
- **Layout:** Map-centric **3-pane layout** on desktop (center map with emphasized selected building pin, left sidebar, right sidebar); stacks on mobile with the map on top and a `Commute` / `Units & Info` tabbed panel below.
- **Center map:** emphasizes the selected building's pin (and displays the renter's destination pins when logged in).
- **Left sidebar (Commute Panel):**
  - **Renter:** Save/Unsave button + weekly commute panel showing one-way & weekly travel time to each destination and the weekly total (right-justified), with a quick link to `/compare`.
  - **Anonymous / Landlord:** Geoapify building summary (name, address) + login prompt for anonymous visitors to unlock commute calculations.
- **Right sidebar (Availability, Contact & Community):**
  - **Remote + Local info:** claiming landlord (linked to `/profile/{uid}`), building amenities & transit notes, **available unit listings** (unit number, beds/baths, available date, `AVAILABLE`/`LEASED` status — **no pricing**), and renters who saved the building (count + links to `/profile/{uid}`).
  - **Renter actions:** Contact landlord / **Request Tour** modal (when building is claimed).
  - **Landlord actions:** "Claim Building" (if unclaimed), or "Edit Amenities," "Add/Edit/Delete Unit Availability," and "Unclaim Building" (if owned by this landlord).
- Anonymous users who click a login-required action (Save, Request Tour, Claim) are sent to `/login` and returned afterward.

### 3.5 Compare — `/compare?ids={placeId1},{placeId2},...` *(login required, Renter only)*
- **Layout:** Map-centric split (~30% left ranked sidebar, ~70% map).
- **Left sidebar:** pick which saved buildings to compare (encoded in URL) and view the ranked list/table ordered by total weekly commute, with per-destination breakdowns and consistently formatted, right-justified times (e.g., `4 h 35 min`).
- **Map:** displays all compared building pins and destination pins. Selecting a building in the sidebar emphasizes it and **highlights the routes** between that building and every destination (rendered as styled Leaflet connector polylines labeled with travel time & mode; street-level routing geometry optional stretch).

### 3.6 Destinations — `/destinations` *(login required, Renter only)*
- **Layout:** Map-centric split (~30% left search/add sidebar, ~70% map).
- **Left sidebar:** Geoapify autocomplete search/add bar and CRUD list of frequent places (name, address, trips per week, travel mode: walk, bike, transit, drive).
- **Map:** highlights all saved destination pins (clicking a destination in the sidebar pans/focuses the map on its pin).
- Changes trigger a recalculation of cached commute times.

### 3.7 Profile — `/profile` (own) and `/profile/{uid}` (other user)
- **Own profile:** view and edit personal info including private email and phone, plus role-specific attributes. Username cannot be changed.
- **Other profile:** public info only; email and phone hidden. Accessible to anonymous users.
- **Grouped sections (Renter):** Saved Buildings, Tour Requests (own profile only), Following, Followers. Each item links to its detail page or profile.
- **Grouped sections (Landlord):** Managed Buildings, Active Unit Listings, Following, Followers. Each item links to its building detail page or profile.
- Follow/Unfollow button on other users' profiles (login required).

### 3.8 Manage Buildings & Units — `/manage` and `/manage?building={placeId}` *(login required, Landlord only)*
- Lists all buildings claimed by the logged-in landlord, with quick link to Search to find and claim additional buildings.
- Selecting a building (encoded in the URL) lets the landlord edit building amenities/notes and perform full CRUD on its `UnitListing` records (unit number, beds, baths, available date, `AVAILABLE` / `LEASED` status).

### 3.9 Tour Inquiries — `/inquiries` and `/inquiries?status={PENDING|ACCEPTED|DECLINED}` *(login required, Landlord only)*
- Lists incoming tour requests for the landlord's buildings, filterable by status (encoded in the URL).
- Each item links to the requesting renter's profile and the target building's details page.
- Actions: Accept or Decline with an optional response note.

### 3.10 Privacy Policy — `/privacy` *(optional; no longer required by the assignment)*
- Banner shown on first visit (dismissal remembered); link in the footer on every page.

---

## 4. Data Model (MongoDB + Mongoose)

### 4.1 Users

**User (base)**
| Field | Type | Notes |
|---|---|---|
| `_id` | ObjectId | |
| `username` | String | unique, immutable |
| `passwordHash` | String | never returned to client |
| `email` | String | private |
| `phone` | String | private |
| `role` | `"RENTER" \| "LANDLORD"` | |
| `displayName` | String | public |
| `bio` | String | public |
| `createdAt` | Date | |

**Renter (discriminator)** — `budget` (Number), `moveInDate` (Date)

**Landlord (discriminator)** — `companyName` (String, public), `officePhone` (String, public), `licenseNumber` (String, optional, public)

### 4.2 Domain Models

**Building** (cached from Geoapify)
| Field | Type | Notes |
|---|---|---|
| `placeId` | String | unique; Geoapify ID used in URLs |
| `name` | String | |
| `address` | String | |
| `lat`, `lon` | Number | |
| `landlord` | ObjectId → Landlord | optional; set when claimed |
| `amenities` | [String] | landlord-managed (e.g., `"Bike Storage"`, `"In-Unit Laundry"`) |
| `transitNotes` | String | optional landlord note on nearby transit/parking |

**Destination**
| Field | Type | Notes |
|---|---|---|
| `renter` | ObjectId → Renter | |
| `name` | String | e.g., `"Campus"` |
| `address`, `lat`, `lon` | String / Number | |
| `tripsPerWeek` | Number | |
| `mode` | `"walk" \| "bike" \| "transit" \| "drive"` | |

**UnitListing** *(availability only — no pricing)*
| Field | Type | Notes |
|---|---|---|
| `building` | ObjectId → Building | |
| `landlord` | ObjectId → Landlord | |
| `unitNumber` | String | e.g., `"4B"` |
| `bedrooms` | Number | `0` for studio |
| `bathrooms` | Number | |
| `availableDate` | Date | |
| `status` | `"AVAILABLE" \| "LEASED"` | |
| `createdAt` | Date | |

### 4.3 Association Models

- **SavedBuilding** — `renter` → Renter, `building` → Building, `createdAt`
- **Follow** — `follower` → User, `followee` → User, `createdAt`
- **CommuteCache** — `building` → Building, `destination` → Destination, `mode`, `minutes`, `computedAt`
- **TourRequest** — `renter` → Renter, `landlord` → Landlord, `building` → Building, `unit` → UnitListing (optional), `preferredDate` (Date), `message` (String), `status` (`"PENDING" | "ACCEPTED" | "DECLINED"`), `responseNote` (String, optional), `createdAt` (Date)

### 4.4 Relationships (rubric check)

| Type | Relationship |
|---|---|
| One-to-many | Renter → Destinations |
| One-to-many | Landlord → Buildings (claimed) |
| One-to-many | Building → UnitListings |
| Many-to-many | Renter ↔ Building (`SavedBuilding`) |
| Many-to-many | Building ↔ Destination (`CommuteCache`) |
| Many-to-many | Renter ↔ Building/Landlord (`TourRequest`) |
| Many-to-many (user-user) | User ↔ User (`Follow`) |
| Inheritance | User → Renter, Landlord |

UML class diagram (≥5 classes) goes on the repo wiki page **Design**.

### 4.5 Commute Calculation

```
weeklyMinutes(building) = Σ over destinations:
    oneWayMinutes(building → destination, mode) × 2 × tripsPerWeek
```
Assumes round trips. Results cached in `CommuteCache`; recomputed when destinations or saved buildings change.

---

## 5. REST API (Express)

All responses JSON. Session-based auth (express-session).
`🔒` = login required (any role), `🏠` = Renter only, `🔑` = Landlord only. All user-owned resources live under `/api/users/:uid/...`.

### Users & Auth
| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/users/register` | Create account (Renter or Landlord) |
| POST | `/api/users/login` | Log in |
| POST | `/api/users/logout` | Log out |
| GET | `/api/users/me` 🔒 | Current user incl. private fields |
| GET | `/api/users/:uid` | Public profile |
| PUT | `/api/users/:uid` 🔒 | Update own profile (username immutable) |
| GET | `/api/users/:uid/following` · `/followers` | Follow lists |
| POST / DELETE | `/api/users/:uid/following/:targetId` 🔒 | Follow / unfollow |

### Home, Search, Buildings & Saves
| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/home` | Dynamic public home data (latest units, recent saves, newest users) |
| GET | `/api/search?criteria=` | Proxy Geoapify search, augment with local save & unit counts |
| GET | `/api/buildings/:placeId` | Geoapify details merged with local data (landlord, amenities, units, saves) |
| GET | `/api/buildings/:placeId/savers` | Renters who saved this building |
| GET | `/api/buildings/:placeId/units` | Unit listings for this building |
| GET | `/api/users/:uid/saved` | Renter's saved buildings |
| POST / DELETE | `/api/users/:uid/saved/:placeId` 🏠 | Save / unsave building |

### Destinations & Commutes
| Method | Endpoint | Purpose |
|---|---|---|
| GET / POST | `/api/users/:uid/destinations` 🏠 | List / create destinations |
| PUT / DELETE | `/api/users/:uid/destinations/:did` 🏠 | Update / delete destination |
| GET | `/api/users/:uid/commutes?buildings=a,b,c` 🏠 | Weekly commute ranking (TravelTime, cached) |
| GET | `/api/autocomplete?text=` | Proxy Geoapify autocomplete |

### Landlord: Claims, Unit Listings & Tour Inquiries
| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/users/:uid/buildings` | Buildings claimed by a landlord (public) |
| GET | `/api/users/:uid/units` | Active unit listings posted by a landlord (public) |
| POST / DELETE | `/api/buildings/:placeId/claim` 🔑 | Claim / unclaim a building |
| PUT | `/api/buildings/:placeId/amenities` 🔑 | Update amenities & transit notes on own building |
| POST | `/api/buildings/:placeId/units` 🔑 | Create a unit listing on own building |
| PUT / DELETE | `/api/units/:unitId` 🔑 | Update / delete own unit listing |
| GET | `/api/users/:uid/inquiries?status=` 🔒 | Renter: sent tour requests; Landlord: received tour requests |
| POST | `/api/buildings/:placeId/inquiries` 🏠 | Submit a tour request for a claimed building / unit |
| PUT | `/api/inquiries/:inquiryId` 🔑 | Accept or decline a tour request (with optional note) |
| DELETE | `/api/inquiries/:inquiryId` 🏠 | Cancel own pending tour request |

---

## 6. External APIs

| API | Use | Free tier / notes |
|---|---|---|
| **Geoapify Places / Geocoding** | Search page (e.g., apartment buildings near an area) | 3,000 requests/day, no credit card. Verify the apartment category name in docs. |
| **Geoapify Place Details** | Details page by `placeId` | Same key |
| **Geoapify Autocomplete** | Destination address input | Same key |
| **TravelTime Time Matrix** | One-way travel times building × destination, incl. transit | Free dev/evaluation plan; ~5 requests/min after 2-week trial — always cache |
| **OpenStreetMap tiles** | Maps via react-leaflet | Free, attribution required |

All keys live in server environment variables. The client only calls `/api/*`.

---

## 7. Architecture & Stack

Monorepo (`client/` + `server/`) mirroring the course `webdev-client` and `webdev-server` stack:

- **Client (`client/`):** Next.js 16 (App Router) + React 19 + TypeScript 5, Tailwind CSS v4 + **shadcn/ui** (accessible Radix-based components), `react-icons`, **Zustand 5** (auth session + shared map state), Axios (`withCredentials: true`), `leaflet` + `react-leaflet` (loaded client-side via `next/dynamic` inside a persistent route group layout).
- **Server (`server/`):** Node.js + Express 5 + TypeScript (`"type": "module"`, `tsx` / `nodemon`), `cors` (`credentials: true`), `express-session` (`sameSite: "none"`, `secure: true`, `proxy: true` in production), `bcryptjs` for password hashing (`select: false` on schema), `dotenv`, `uuid`.
- **Database:** MongoDB Atlas + Mongoose 9 (discriminators for Renter/Landlord; per-entity `schema.ts`, `model.ts`, `dao.ts`, `routes.ts` modules).
- **Deployment:** `client/` on Vercel, `server/` on Render, DB on MongoDB Atlas.

### Suggested file structure
```
RentRoute/
  docs/             RentRoute_Spec.md, final_project_requirements.pdf
  client/
    app/
      layout.tsx
      page.tsx                   Home (/)
      login/page.tsx             Login (/login)
      register/page.tsx          Register (/register)
      (map)/
        layout.tsx               Persistent central Leaflet MapWorkspaceLayout
        search/page.tsx          30/70 Search (/search?criteria=)
        details/[placeId]/       3-pane Details (/details/{placeId})
        destinations/page.tsx    30/70 Destinations (/destinations)
        compare/page.tsx         30/70 Compare + RouteOverlay (/compare?ids=)
      profile/
        page.tsx                 Own Profile (/profile)
        [uid]/page.tsx           Public Profile (/profile/{uid})
      manage/page.tsx            Landlord Manage Buildings & Units (/manage)
      inquiries/page.tsx         Landlord Tour Inquiries (/inquiries)
    components/
      ui/                        shadcn/ui primitives (Button, Card, Dialog, Tabs, Sheet, ...)
      map/                       MapView (dynamic ssr:false), RouteOverlay
      NavBar, BuildingCard, UnitCard, CommutePanel, TourRequestModal
    store/                       useAuthStore, useMapStore (Zustand)
    services/                    api (Axios), userService, buildingService,
                                 destinationService, listingService, inquiryService
  server/
    index.ts                     Express + Mongoose + CORS + express-session setup
    middleware/                  requireLogin, requireRenter, requireLandlord
    services/                    geoapify.ts, traveltime.ts
    users/                       schema.ts, model.ts, dao.ts, routes.ts
    buildings/                   schema.ts, model.ts, dao.ts, routes.ts
    destinations/                schema.ts, model.ts, dao.ts, routes.ts
    units/                       schema.ts, model.ts, dao.ts, routes.ts
    inquiries/                   schema.ts, model.ts, dao.ts, routes.ts
    commutes/                    schema.ts, model.ts, dao.ts, routes.ts
```

---

## 8. Styling & UX Checklist

- [ ] Responsive at phone, tablet, desktop widths (map-centric sidebars stack below the map on small screens; Details uses a tabbed panel on mobile); no unintended overlap, wrapping, or scrollbars
- [ ] Tailwind CSS v4 + shadcn/ui with a consistent custom palette, fonts, spacing
- [ ] Padding and margins on all containers; text left-justified, numbers right-justified
- [ ] Dates formatted consistently (e.g., `Dec 4, 2026`); currency (optional renter profile budget) as `$1,850.00`
- [ ] All form inputs have labels (clicking focuses input) and placeholders
- [ ] Logged-in user clearly shown in nav; Home and Profile links always visible
- [ ] Clear back-navigation from details/profile pages; no dead ends
- [ ] Errors clearly shown with a way to fix them
- [ ] Large click targets (whole card clickable, not just the link text)
- [ ] Meaningful URLs; state in URL (`/search?criteria=`, `/compare?ids=`, `/manage?building=`, `/inquiries?status=`)
- [ ] (Optional) Privacy banner on first visit + footer link

---

## 9. Requirements Traceability

| Requirement | Where it's met |
|---|---|
| 6 screens: Login/Register, Home, Profile, Search, Details | §3.1–3.4, 3.7 |
| Home dynamic for anonymous + logged-in | §3.1 |
| Profile: editable, public/private split, grouped lists, `/profile` + `/profile/{id}` | §3.7 |
| Search remote API, URL-encoded criteria (`/search?criteria=`) | §3.3, Geoapify |
| Details from remote API by ID + local related data + user links | §3.4 (landlord, units, savers) |
| ≥1 page requires login | `/compare`, `/destinations`, `/manage`, `/inquiries` |
| Login only when identity needed | §3.4 action gating |
| 2 roles with distinct UIs | Renter vs Landlord, §2 |
| 2 user models with distinct attributes | §4.1 |
| ≥2 domain models | Building, Destination, UnitListing |
| ≥1 one-to-many, ≥1 many-to-many | §4.4 |
| RESTful Express services, all HTTP verbs | §5 |
| Mongoose models with CRUD | §4 |
| External API with local DB (read-only API) | §6 + local Building cache |
| Bookmark content from the external API | SavedBuilding |
| UML on wiki page "Design" | §4.4 |

---

## 10. Open Questions for Instructor

1. Is Geoapify place search acceptable as the "remote search" domain, with apartment buildings as the searchable objects?
2. Is allowing any registered Landlord account to claim an unclaimed Geoapify building acceptable for the project scope (without real-world ownership verification)?

---

## 11. Milestones (tentative)

| Phase | Deliverables |
|---|---|
| 1 | Create GitHub repo + wiki, Mongoose models (User/Renter/Landlord + domain models), auth (register/login/logout/session), UML on wiki page "Design" |
| 2 | Search + Details with Geoapify; save buildings (Renter) + claim buildings & amenities (Landlord) |
| 3 | Destinations CRUD, TravelTime integration, Compare page (Renter) |
| 4 | Unit listings CRUD (`/manage`), Tour requests (`/inquiries` + Details modal), Profiles (own/other, follows) |
| 5 | Responsive styling pass, UX checklist, (optional) privacy banner, deployment |
