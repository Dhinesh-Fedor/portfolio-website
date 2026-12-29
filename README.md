# Fedoraa

Personal site of Dhinesh Kumar. Built with [Astro](https://astro.build): static HTML, no UI framework.

## Run it

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # writes the finished site to dist/
npm run preview  # serves dist/ locally
```

## Where things are

```text
public/            fonts and favicon, copied as they are
src/
  data/            the words: edit these to update the site
    site.js        name, email, links
    pairs.js       projects, each with the question beside it
    profile.js     about, record, skills, hobbies, open questions
  components/      one file per section
    demos/         the interactive piece for each project
  scripts/         browser code, one file per interactive piece
  layouts/         the page shell
  pages/           index.astro puts the sections in order
  styles/          colours, type and shared layout
```

To add a project, add an entry to `src/data/pairs.js` and a small demo in `src/components/demos/`, then register the demo in `Pairs.astro`.
