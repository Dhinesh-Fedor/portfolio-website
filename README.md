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

## Getting around

The page is a row of cards you swipe through, and nothing scrolls inside a card. `src/scripts/deck.js` runs it: swipes, the mouse wheel, the arrow keys and the menu all turn the cards. A phone has five cards: Study has no card there and becomes the first tab of On paper. What a card has no room for waits behind its tabs (`src/scripts/tabs.js`): give a `.leaf` a `data-tab` name and it gets one. If you add text, check that it still fits on a small phone.

There are no boxes: the words are what the lantern shows you. `src/components/Company.astro` and `src/scripts/walk.js` are the light, the person in the fedora who carries the lantern, and the cat and dog who follow. While it rains the umbrella is up and all three keep under it, and the drops land on it (`src/scripts/roof.js`); when the rain is stopped it is rolled up under an arm. Click any of the three. Under the full moon at the end the lantern goes out.

The pictures are drawn by `tools/pets.c` (`sh tools/render.sh pets`, or `render.sh pets dog` for one). Each walker has a skeleton and 120 poses: a walk, a run, sitting down, resting, turning round, looking up, a habit and a call. They come in two sheets, so a visit first loads only what it needs. Browsers that know AVIF get it, the others WebP.

The menu is a wire of small lanterns in `src/components/Hero.astro`; each comes on when you get there. The paper moon beside it changes the time of day, and the paper cloud (`src/components/RainSwitch.astro`) turns the rain off. The wooden signposts are `src/components/Signs.astro`. `src/scripts/arrive.js` shows the words of a card one after another.

Each project is a lit window on the Work card. Pressing one goes in, to its own address at `/work/<slug>/`. The projects are a second row of cards in `src/components/Projects.astro`, and `src/scripts/project.js` handles going in, coming out and the address. A link straight to a project skips the opening.

## The weather

There is one sky, moon and house behind the whole page (`src/components/Sky.astro`). As you go, `src/scripts/weather.js` clouds it over, rains hardest beside the about section, and parts the clouds for a full moon at the contact section, still raining. `src/scripts/rain.js` draws the rain and `src/scripts/glass.js` the drops on the window of the room. Dark is midnight, Light is early evening with the moon rising, and the choice is remembered. `public/preview.png` is the picture shown when the link is shared.

The resume is served from `public/`; replace that file to update it.

## The scenery

The mountains, forest, meadow, house and clouds are drawn by a small C program, `tools/place.c`. It pushes land up while simulated rivers cut it down, then walks rays through the result and lights it once for midnight and once for early evening. `tools/room.c` does the same for the room and the cat, with the lamp on and off. `tools/render.sh` runs both and writes the pictures to `src/assets/` (`render.sh place` or `render.sh room` for just one); it needs a C compiler and ImageMagick, and takes about a quarter of an hour, most of it the walkers. The house lights are a separate picture, so the lamp in the room can switch them off.

## Fonts

Headings are [Newsreader](https://fonts.google.com/specimen/Newsreader) and everything else is [Hanken Grotesk](https://fonts.google.com/specimen/Hanken+Grotesk), both under the SIL Open Font License (copies in `public/fonts/`).

## Sounds

- `violin.mp3`: Paganini, Caprice No. 24 (theme and variation I), [Queen Mary University of London](https://archive.org/details/Paganini_Caprice24), public domain
- `rain.mp3`: [Rain against the window](https://commons.wikimedia.org/wiki/File:Rain_against_the_window.ogg) by Cori Samuel, public domain
- `purr.mp3` and `meow.mp3`: [Cat Purr & Meow](https://opengameart.org/content/cat-purr-meow) by Kerzoven, CC0, trimmed and rebalanced for small speakers
- `bark.mp3`: [Barking of a dog](https://commons.wikimedia.org/wiki/File:Barking_of_a_dog.ogg) by Amada44, trimmed, CC BY-SA 3.0 (keep the credit on the page; the trimmed file is under the same licence)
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
    pairs.js       projects, each with the question it answers and what broke
    thoughts.js    the opening line and the closing one
    room.js        what the cat, violin, lamp, mug and laptop say
    profile.js     about, education, paper, skills, hobbies
  components/      one file per section
    demos/         the interactive piece for each project
  scripts/         browser code, one file per interactive piece
  layouts/         the page shell
  pages/           index.astro puts the sections in order
  styles/          themes.css holds both palettes; global.css the rest
```

To add a project, add an entry to `src/data/pairs.js` and a small demo in `src/components/demos/`, then register the demo in `Pairs.astro`.
