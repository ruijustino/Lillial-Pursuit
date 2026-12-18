# Lillial Pursuit

![Lillial Pursuit birthday invitation artwork](assets/repository-cover.jpg)

A homemade birthday-party trivia game inspired by *How I Met Your Mother*. Pull up a chair, compete against Marshall, Ted, Robin, Barney and Amanda, and prove that you know Lily Aldrin better than the rest of the gang.

**Version 1.4.0 · 108 questions · 66 episodes · 6 categories**

Designed as a single-player browser board game, with a warm tabletop, hand-lettered birthday invitations, paper question cards and colorful collectible badges. All opponents are computer-controlled.

## Play

No installation, account, server or framework is required.

- Extract the release ZIP, keeping the files and `assets/` directory together.
- Open `index.html` in a modern browser.
- On Windows, double-click `START_GAME.bat`, or run `Invoke-Item ".\index.html"` in PowerShell from inside the extracted folder.

Choose **New game** on the invitation. If a game was saved in the same browser and at the same address, choose **Continue game** instead.

## How to win

1. Roll the die and move clockwise or counterclockwise on the 24-space track.
2. Answer the question for the category you land on. A correct answer earns its badge if you have not collected it yet.
3. Collect badges in all six categories: Personal life, Love & family, Friendships, Career & art, Secrets & habits, and Legendary moments.
4. On your next turn, attempt the birthday challenge. Answer at least two of three final questions correctly to win.

Each answer ends a regular turn. A failed birthday challenge can be retried on your next turn.

## Features

- 108 original medium-to-hard trivia questions, covering all nine seasons.
- Five distinct opponents with different accuracy and movement strategies.
- Shuffled answer choices and a rotating question deck.
- Episode references revealed after each answer.
- Adjustable opponent difficulty, turn speed, player name and optional sound effects.
- Keyboard controls: **A–D** or **1–4** to select an answer.
- Automatic saving and a main menu that pauses the game. Opponent turns also pause when the browser tab is hidden.
- Responsive layout, larger touch targets and reduced-motion support.

## Publish on GitHub Pages

This project is a static website. It has no build step or runtime dependencies.

1. Create a GitHub repository, preferably empty if this is a new project.
2. Upload or push the **contents** of the extracted release folder, including `index.html`, `assets/` and `.nojekyll`, to the repository root.
3. Go to the repository's **Settings → Pages**.
4. Choose **Deploy from a branch**, select `main` and `/(root)`, and save.
5. Once the Pages deployment finishes, open the URL displayed in the Pages settings.

See the [GitHub Pages publishing guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) for details.

Do not upload only the ZIP; GitHub Pages needs the extracted files. If the repository already contains commits, clone it and copy the new release files into that checkout before committing. The supplied `.github/workflows/tests.yml` runs the automated checks on pushes and pull requests; Pages itself deploys separately from the branch.

The artwork in `assets/repository-cover.jpg` can also be used as the repository's social-preview image. No website address is hardcoded, so the game works from both the root of a website and a repository subdirectory.

## Development

The game uses plain HTML, CSS and JavaScript. Node.js is needed only for development tests.

```bash
npm run check
npm test
```

No `npm install` is necessary.

| File | Purpose |
| --- | --- |
| `index.html` | Birthday invitation and game screens |
| `styles.css` | Tabletop visual design and responsive layouts |
| `game.js` | Game state, opponent logic, navigation, settings and saving |
| `questions.js` | The question bank and category definitions |
| `assets/` | Original material textures, branding and locally bundled fonts |
| `tests/` | Dependency-free release validation and gameplay integration tests |
| `QUESTION-SOURCES.md` | Episode reference index (contains spoilers) |
| `CHANGELOG.md` | Release history |

## Privacy and saves

There are no accounts, analytics, external game requests or online multiplayer services in the game. The player name, settings and progress are stored in the browser's local storage, when available. They are not sent to a game server. Local files, GitHub Pages, different browsers and private-browsing sessions may have separate saves; the game displays a warning if storage is blocked. If you open an earlier save at the same address, the release preserves your collected badges and scores and safely migrates older question decks.

## Credits and fan project notice

Lillial Pursuit is an unofficial fan-made trivia project. It is not affiliated with or endorsed by the creators, cast, studios or distributors of *How I Met Your Mother*, or by any commercial board-game publisher. Show names and factual references are used for independent trivia. The games' question wording, party-track design, artwork, interface and sound effects were created for this project; no show footage, audio or actor portraits are bundled.

Caveat and Jost are included under their respective SIL Open Font Licenses in `assets/fonts/`. The project has not been assigned a separate open-source license by its owner. See [episode references](QUESTION-SOURCES.md) for the trivia research and [release history](CHANGELOG.md) for previous versions.

**Spoiler warning:** Questions include plot details from the entire series.

