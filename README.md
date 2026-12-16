# shopALot 🛒

[![CI](https://github.com/mhenely/shopALot/actions/workflows/ci.yml/badge.svg)](https://github.com/mhenely/shopALot/actions/workflows/ci.yml)

A full-stack **MERN** e-commerce application — browse a catalog by category, manage a
shopping cart that survives login and page reloads, and check out. Built to practice
production-shaped patterns end to end: a REST API, JWT authentication, server-synced
state, automated tests, and continuous deployment.

### 🔗 Live demo: **[shopalot.matthenely.com](https://shopalot.matthenely.com)**

> Frontend on Cloudflare Pages · API and MongoDB on Railway. Enter with a one-click demo
> account, or sign up with any username (4+ chars) and password (5+ chars).
> Checkout runs in Stripe **test mode**: pay with card `4242 4242 4242 4242`, any future
> expiry, and any CVC.

![shopALot home page](docs/screenshots/home.png)

---

## Features

- **Product catalog** — categories and products served from MongoDB and rendered with
  loading / error / not-found states.
- **JWT authentication** — register and log in; passwords hashed with bcrypt, tokens
  signed server-side and attached to API requests via an axios interceptor.
- **Smart shopping cart** — persists in the backend for logged-in users and in
  `localStorage` for guests, and **merges the guest cart into the account on login**.
- **Demo accounts** — one click creates a throwaway account that deletes itself after 7 days
  (MongoDB TTL index).
- **Stripe Checkout (test mode)** — prices are looked up server-side, never trusted from the
  client.
- **Order confirmation email** — sent through Resend when Stripe's signed webhook reports a
  completed checkout.
- **Responsive UI** — built entirely with Tailwind CSS; keyboard-accessible navigation.
- **Tested** — backend integration tests and frontend component/unit tests, run by GitHub
  Actions on every pull request.

## Tech stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, Redux Toolkit (async thunks), React Router 6, Tailwind CSS, axios, Vite |
| **Backend** | Node.js, Express, Mongoose, JSON Web Tokens, bcrypt |
| **Database** | MongoDB |
| **Integrations** | Stripe Checkout, Resend (email), Cloudinary (product images) |
| **Testing** | `node:test` + supertest (API), Vitest + React Testing Library (UI) |
| **CI** | GitHub Actions — backend tests, frontend tests, and production build |
| **Deployment** | Cloudflare Pages (frontend) · Railway (API + MongoDB) — auto-deploy on push to `main` |

## Screenshots

| Category page | Product detail | Cart |
| --- | --- | --- |
| ![Category page](docs/screenshots/category.png) | ![Product detail](docs/screenshots/product.png) | ![Cart](docs/screenshots/cart.png) |

## Architecture

A monorepo with independently deployable halves:

```
shopALot/
├── backend/                 # Express REST API
│   ├── controllers/         # route handlers (auth, users, catalog, cart, checkout, webhook)
│   ├── models/              # Mongoose schemas (User, Category, ShopItem)
│   ├── utils/               # config, middleware (JWT extractor, error handler), seed data
│   ├── scripts/             # seed.js (populate DB), cart-smoke.js
│   ├── tests/               # supertest integration tests
│   ├── app.js               # Express app (no DB connection — importable for tests)
│   └── index.js             # connects to MongoDB and starts the server
└── frontend/                # React + Vite single-page app
    └── src/
        ├── api/             # axios client + endpoint modules
        ├── app/             # App shell + routed pages
        ├── components/      # UI components
        ├── features/        # Redux slices (shopData, auth, cart)
        └── stores/          # Redux store
```

**Cart sync strategy:** every cart mutation runs through a Redux async thunk that branches
on auth state — logged-in users hit the `/cart` API (server is the source of truth), while
guests update `localStorage`. On login, the guest cart is pushed to the server and merged.

## Getting started

### Prerequisites
- [Node.js](https://nodejs.org/) 18+
- A [MongoDB](https://www.mongodb.com/) connection string (local, or a free Atlas cluster)

### 1. Clone
```bash
git clone https://github.com/mhenely/shopALot.git
cd shopALot
```

### 2. Backend
```bash
cd backend
npm install
cp .env.example .env        # then fill in the values (see below)
npm run seed                # populate the DB with categories + products
npm run dev                 # API on http://localhost:3001
```

`backend/.env`:
```
MONGODB_URI=<your MongoDB connection string>
TEST_MONGODB_URI=<connection string for tests (the suite isolates a 'shopalot_test' db)>
PORT=3001
SECRET=<any long random string for signing JWTs>
```

The Stripe and Resend variables in `.env.example` are optional: without them the app runs, but
checkout responds that payments are not configured.

### 3. Frontend
```bash
cd frontend
npm install
npm run dev                 # app on http://localhost:5173
```

The frontend talks to `http://localhost:3001` by default. To point it elsewhere, create
`frontend/.env` with `VITE_API_URL=<backend url>`.

## Testing

```bash
# Backend API integration tests (auth, catalog, cart lifecycle)
cd backend && npm test

# Frontend unit + component tests (cart logic, components)
cd frontend && npm test
```

## API overview

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/users` | — | Register a new user |
| `POST` | `/login` | — | Log in, returns a JWT |
| `POST` | `/auth/demo` | — | Create a demo account, returns a JWT and credentials |
| `GET` | `/category` | — | Categories with populated products |
| `GET` | `/shopItems` | — | All products |
| `GET` | `/cart` | ✅ | Current user's cart |
| `POST` | `/cart` | ✅ | Add an item (or increment) |
| `PATCH` | `/cart` | ✅ | Set an item's quantity (0 removes it) |
| `DELETE` | `/cart/:itemId` | ✅ | Remove one item |
| `DELETE` | `/cart` | ✅ | Clear the cart |
| `POST` | `/checkout/create-session` | — | Create a Stripe Checkout session, returns its URL |
| `POST` | `/webhook` | Stripe signature | Sends the confirmation email on a completed checkout |

The catalog is read-only over HTTP and is managed with `npm run seed`.

## Possible future enhancements

- A persisted `Order` model and order history (checkout currently charges through Stripe and
  emails a confirmation without storing the order).
- Product search.

---

Built by [Matt Henely](https://github.com/mhenely).
