# HorizontMovies

A movie discovery and search web application built with [Next.js](https://nextjs.org/) (Pages Router), [React](https://react.dev/), [Tailwind CSS](https://tailwindcss.com/), and the [TMDB API](https://www.themoviedb.org/documentation/api).

## Features

- **Trending & Top-Rated Discovery:** Browse weekly trending movies or filter top-rated releases by year (`2026`, `2025`, `2024`, `2023`) with **Load More** pagination.
- **Instant Search Overlay:** Search any movie title from the sticky header to open a full-screen results overlay (supports `ESC` to close and automatic dismissal on navigation).
- **Persistent Favorites:** Save and remove favorite movies from any card or detail view. Favorites are synchronized across the app via React Context and persisted in `localStorage`.
- **Detailed Movie Pages:** View full plot synopses, TMDB ratings, vote counts, runtime, certification, cast, crew, and a direct **Watch Trailer** link to YouTube.
- **Matte Editorial UI:** Combines a high-contrast matte black-and-white palette with nostalgic purple and amber accents, `Bebas Neue` display typography, and a custom 404 page.

## Tech Stack

- **Framework:** Next.js 15 (Pages Router) & React
- **Styling:** Tailwind CSS (`Bebas Neue` & `Plus Jakarta Sans`)
- **Data Fetching:** Axios + Next.js API Routes (`/api/list-movie`)
- **External API:** The Movie Database (TMDB v3)

## Getting Started

### 1. Install Dependencies

```bash
npm install

```

### 2. Configure Environment Variables

Create a `.env` file in the root directory and add your free [TMDB API key](https://www.themoviedb.org/settings/api):

```env
TMDB_API_KEY=your_tmdb_v3_api_key

```

### 3. Run the Development Server

```bash
npm run dev

```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

```text
├── components/
│   ├── Footer.js
│   ├── Layout.js
│   ├── MovieCard.js
│   ├── MovieInfoExtended.js
│   ├── Navbar.js
│   ├── PopularMovies.js
│   ├── SearchBar.js
│   ├── SearchMovieCard.js
│   └── utils/
│       ├── FavoriteUtils.js
│       └── LocalStorageUtils.js
├── context/
│   └── FavoritesContext.js
├── pages/
│   ├── api/
│   │   └── list-movie.js
│   ├── movie/
│   │   └── [id]/
│   │       └── index.js
│   ├── 404.js
│   ├── _app.js
│   └── index.js
└── styles/
    └── globals.css

