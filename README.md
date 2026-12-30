# Fedoraa

Personal site. Built with [Astro](https://astro.build): static HTML, no UI framework.

## Run it

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # writes the finished site to dist/
npm run preview  # serves dist/ locally
```

## Publish it

Every push to `main` builds the site and publishes it at https://dhinesh-fedor.github.io/portfolio-website/ (see `.github/workflows/deploy.yml`).

## The weather

There is one sky, moon and house behind the whole page (`src/components/Sky.astro`). As you scroll, `src/scripts/weather.js` clouds it over, rains hardest beside the about section, and parts the clouds for a full moon at the contact section, still raining. `src/scripts/rain.js` draws the rain and `src/scripts/glass.js` the drops on the window of the room. Dark is midnight, Light is early evening with the moon rising, and the choice is remembered. `public/preview.png` is the picture shown when the link is shared.

The menu is the moon's path: each section is a phase, from a crescent to full, and `src/scripts/nav.js` moves a light along it as you scroll. The moon on the theme switch and the cloud on the rain switch talk back; their lines are in `src/scripts/talk.js`. The resume is served from `public/`; replace that file to update it.

## The scenery

The mountains, forest, meadow, house and clouds are drawn by a small C program, `tools/place.c`. It pushes land up while simulated rivers cut it down, then walks rays through the result and lights it once for midnight and once for early evening. `tools/room.c` does the same for the room and the cat, with the lamp on and off. `tools/render.sh` runs both and writes the pictures to `src/assets/` (`render.sh place` or `render.sh room` for just one); it needs a C compiler and ImageMagick, and takes about two minutes. The house lights are a separate picture, so the lamp in the room can switch them off.

## Sounds

- `violin.mp3`: Paganini, Caprice No. 24 (theme and variation I), [Queen Mary University of London](https://archive.org/details/Paganini_Caprice24), public domain
- `rain.mp3`: [Rain against the window](https://commons.wikimedia.org/wiki/File:Rain_against_the_window.ogg) by Cori Samuel, public domain
- `purr.mp3` and `meow.mp3`: [Cat Purr & Meow](https://opengameart.org/content/cat-purr-meow) by Kerzoven, CC0, trimmed and rebalanced for small speakers
- `switch.wav`: [Light Switch Turn On And Off SFX](https://opengameart.org/content/light-switch-turn-on-and-off-sfx-0) by FunnyDude, trimmed, CC0
- `thunder-near.mp3`: [Thunder, Very Close, Rain, 01](https://opengameart.org/content/thunder-very-close-rain-01) by InspectorJ (www.jshaw.co.uk), trimmed, CC BY 3.0 (keep the credit on the page)
- `thunder-far.mp3`: [Rain, long thunder](https://opengameart.org/content/rain-long-thunder) by WuxiaScrub, trimmed, CC0
- `keys.wav`: [Single key press sounds](https://opengameart.org/content/single-key-press-sounds) by eklee and qubodup, trimmed, CC BY 3.0 (keep the credit on the page)

## File Structure

```text
public/            fonts, sounds and favicon, copied as they are
tools/             draws the scenery
src/
  assets/          the scenery, written by tools/render.sh
  data/            the words: edit these to update the site
    site.js        name, email, links
    pairs.js       projects, each with what broke and the question beside it
    thoughts.js    the opening line and the closing one
    room.js        what the cat, violin, lamp, mug and laptop say
    profile.js     about, education, paper, skills, hobbies, open questions
  components/      one file per section
    demos/         the interactive piece for each project
  scripts/         browser code, one file per interactive piece
  layouts/         the page shell
  pages/           index.astro puts the sections in order
  styles/          themes.css holds both palettes; global.css the rest
```

To add a project, add an entry to `src/data/pairs.js` and a small demo in `src/components/demos/`, then register the demo in `Pairs.astro`.
