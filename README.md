Though this is forked from "Frontend Boilerplate with React, Redux & TypeScript,"
it only contains Typescript now. And the dev scripts, hot reloading, build tools, etc.

## Project pages

Preview the portfolio at `http://localhost:8000` with `npm run serve-hot` for
automatic browser reloads and animation rebuilds, or `npm run serve-static` for
a plain static preview. Feature pages live at
`public_html/projects/<slug>.html` and share `projects.css` and the homepage
palette in `public_html/site-theme.css`. Keep the homepage links pointed at
these feature pages. Add feature-only images under `projects/media/<slug>/`.

Project background animations live in `src/patterns/projects/<slug>.ts` and
share the project palette in `src/patterns/palettes.ts`. On a fresh checkout, run
`npm ci` followed by `npm run build:site` before static preview or deployment.
Git ignores the generated bundle, animation chunks, source maps, and animation CSS.

The feature pages and their local media are versioned here. Launch links use the
existing demo builds under `public_html/with/` and `public_html/where/`. Copy
those builds from the existing site into a fresh checkout when testing demos
locally, and retain them when deploying the static pages.
