# Our project

## Our pitch

### 🌟 Light the Tree

**Problem / opportunity.** Christmas Eve is the fullest night of the year, with lots of guests.
There's no simple, joyful way for people to share what they're thankful for or praying for, and
see the whole church's gratitude together.

**App users.** Everyone in the lobby on Christmas Eve, and the staff running the lobby screens.

**The idea.**

- A big-screen Christmas tree where each praise, thanks, or prayer becomes an ornament
- Post from your phone with a QR code
- Staff approve posts before they appear, so the screen stays safe
- Could work for other moments too: Easter, a thanksgiving wall, baptism Sunday
- Dark mode by included

---

## Your app in one minute

This is a small working website: a page with a guestbook that saves messages to a database.
You'll change it into your project, one small step at a time. It's written in Python using
**FastAPI** (a popular tool for building web servers) and an HTML page template.

| File | What it does | Change it when you want to… |
|---|---|---|
| `app/theme.py` | Every word on the starter page | Change the title, greeting, or text |
| `app/templates/index.html` | The page itself (HTML, with `{{ … }}` to fill in data) | Change the page layout |
| `app/main.py` | The addresses your app answers (`/`, `/entries`, `/api/…`) | Add a new page |
| `app/entries.py` | Saving and reading guestbook messages | Change what gets saved or how it's listed |
| `app/db.py` | The database tables | Save a new kind of thing |
| `web/src/` | The React code that runs in the browser (TypeScript) | Make the page interactive |
| `tests/` | Small checks that run before every deploy | Make sure something keeps working |
| `Dockerfile` | How the Launchpad packages your app to put it online | Usually never |

**Words you'll see:** a *route* is an address your app answers, like `/` (the home page) or
`/api/entries`. A *database table* is like a spreadsheet tab: columns, and one row per thing saved.

## Your first change (about 5 minutes)

1. Run `./launchpad dev` and open <http://localhost:8080>. You'll see the starter page.
   (The first run takes a minute to install Python packages.)
2. Open `app/theme.py`, change `"greeting"` to anything you like, and save the file.
3. Refresh the browser. Your words are there (the app restarts on its own when you save).
4. Save it to GitHub, so your team and the Launchpad can see it:

   ```sh
   git add -A
   git commit -m "feat: our own greeting"
   git push
   ```

5. Put it online: `./launchpad deploy` (or **Actions → Deploy → Run workflow** on GitHub). About
   4–5 minutes later you get a link. Open it on your phone and show a host! 🎉

## The React part (`web/`)

Python is the app: it serves the pages, the JSON, and the database. The `web/` folder is a small
Node project that uses **Vite** to bundle React code into `app/static/`, and the Python page loads
it from there. Node only runs when building; nothing from Node runs online.

To work on it, keep `./launchpad dev` running in one terminal, and in a second one:

```sh
cd web
npm install      # first time only
npm run dev      # rebuilds every time you save a file in web/src
```

Then refresh the browser to see your change.

The app has three screens, all drawn by React (`web/src/App.tsx` picks one from the address):

| Address | Screen | File |
|---|---|---|
| `/` | The big lobby screen: tree, messages, QR code | `web/src/pages/TreePage.tsx` |
| `/add` | The phone page the QR code opens, where guests post | `web/src/pages/PostPage.tsx` |
| `/staff` | Where staff sign in and approve posts | `web/src/pages/StaffPage.tsx` |

**The screens use the real backend.** They get their data through `web/src/api.ts`, which calls
the Python routes in `app/main.py`. Posts are saved in the database by `app/posts.py`, so a post
from a phone reaches the staff page on any device, and the big screen once staff approve it.

| Route | Who | What |
|---|---|---|
| `POST /api/posts` | anyone | send a post; it waits for staff |
| `GET /api/posts` | anyone | approved posts for the big screen, never emails |
| `GET /api/staff/posts` | staff | every post, with emails |
| `POST /api/staff/posts/{id}/status` | staff | approve, remove or move back |

- Without the build, each address shows a short "not built yet" note, so the tests don't need Node.
- Deploys build `web/` for you inside the `Dockerfile`. `app/static/` is not saved to GitHub.

## Next steps, in small bites

- **Add a field to the form** (e.g. "favourite carol"): add an `<input name="carol">` in
  `app/templates/index.html`, a `carol` column on `Entry` in `app/db.py`, a `carol: str = Form("")`
  in `post_entry` in `app/main.py`, and pass it through in `app/entries.py`. A table that already
  exists doesn't get new columns by itself: on your laptop delete the `.data` folder, and if
  you've already deployed, ask a host to reset your team's database (made-up data only, so
  nothing is lost).
- **Add a new page**: copy `home` in `app/main.py`, change `"/"` to `"/about"`, and give it its
  own HTML file in `app/templates/`.
- **Save a new kind of thing** (e.g. teams, tags, notes): add a class like `Entry` in `app/db.py`
  (it's created on startup), then copy `app/entries.py` as a pattern.
- **Use the data from JavaScript in the browser**: `/api/entries` gives the saved messages as JSON.
- **Need Planning Center data?** Never use the church's real data. Use the Practice Planning
  Center: see the Planning Center section in `AGENTS.md`.

Your database is a file in `.data/` on your laptop. When deployed, your team gets its own real
database automatically. **Use made-up data only:** your app's link is public.

## Staff sign-in (Planning Center)

`/staff` asks for an email, and the server (`app/staff.py`) checks it with Planning Center.
Only people Planning Center marks as staff get in: a site administrator, or a People "Editor"
or "Manager". We use the **Practice Planning Center** (an invented church, see `PCO.md`),
never the real one.

- Run it next to the app: `npx -y github:Celebration-Dev-Connect/pco-practice-api`
  (the deployed app starts it by itself).
- Practice staff to sign in with: `mary.example@example.com`, `rachel.dubois@example.com`,
  `nathan.keller@example.org`. Add more in `pco-data/people/Person.json` by setting
  `"people_permissions": "Editor"`, then run the `check` command from `PCO.md`.
- To protect a new staff-only route: `person: dict = Depends(staff.require_staff)`.
- The practice server has no passwords, so the email alone signs you in. Fine for the demo;
  with real Planning Center, use "Sign in with Planning Center" (OAuth) instead.

## Accessibility

Every screen works with a keyboard and a screen reader, and the colours are checked for contrast.

- **Keyboard:** Tab reaches everything, with a gold ring on whatever has focus. The three
  ornament kinds work like radio buttons (arrow keys). After sending a post, focus moves to
  "Thank you"; after a staff action, to the next post. On the big screen, Tab reveals an
  "Add your ornament" link (a keyboard can't scan a QR code) and a "Pause messages" button.
- **Alt text:** the tree has a description, decorative pictures (snow, backdrop, icons) are
  hidden from screen readers, and the big screen carries a hidden list of every message.
  Staff buttons say which post they act on.
- **Contrast:** text is at least 4.5:1 against its background, and the edges of boxes you type
  in are at least 3:1. `tests/test_accessibility.py` fails the deploy if a colour change
  breaks that, or if a picture is added without a description.
- Animations stop for people who ask their device for reduced motion.

## The staff page with many posts

The staff page stays manageable however many posts arrive:

- Three lists, each with its total: **Waiting** (oldest first, like a queue), **On the tree**
  and **Removed** (newest first).
- 20 posts a page, with Previous and Next.
- A search box (words in the message, or a name) and chips to show only what the AI helper
  flagged, passed or never checked.
- "Approve AI-passed" works on the page you are looking at.
- The list, page and search are kept in the address, so a refresh returns to the same place.

## Icons and sharing

The tab icon, the phone home-screen icons and the picture shown when the link is shared are in
`app/icons/`. The tags that point to them are in `app/templates/index.html`. To change the
icon, edit `app/icons/favicon.svg` and make the other sizes from it again.

## The snow switch

The staff page has a "Snow" switch. On (the default), snow falls on every screen; off, it
stops everywhere within a few seconds, with no refresh needed on the big screen. Only signed-in
staff can flip it, and the choice is saved in the database (`app/settings.py`).

## The AI helper

When a guest sends a post, an AI model reads it and leaves a note for staff on `/staff`:
"looks fine", or "take a closer look" with a reason (swearing, an advert, someone's private
details, a guest who may need pastoral follow-up). Staff still decide every post; the AI never
puts anything on the tree or takes it off. The code is `app/moderation.py`.

- **The key** is the repo secret `LLM_API_KEY` (Settings → Secrets and variables → Actions).
  The Deploy workflow hands it to the app. With no key the helper is off and posts arrive
  without a note.
- **Which AI:** OpenAI by default (`gpt-5.4-nano`). Any service that speaks the same "chat
  completions" format works: change `DEFAULT_BASE_URL` and `DEFAULT_MODEL` in `app/moderation.py`.
- **Try it locally:** copy `.env.example` to `.env`, put your key after `LLM_API_KEY=`, and
  run `./launchpad dev`. `.env` stays on your laptop: it is never saved to GitHub.
- **Privacy:** only the kind and the message go to the AI service. Names and emails never do,
  and neither the key nor a guest's words are written to the logs.
- **Approve in one go:** the staff page has an "Approve AI-passed (N)" button. It
  approves only the waiting posts on screen that the AI read and did not flag. Flagged posts,
  and posts the AI never read, stay for a person to decide.
- The guest gets their "Thank you" straight away; the AI reads the post afterwards, so the
  note appears on the staff page a few seconds later.

## Secrets and input checks

**No secrets in the repo.** Passwords, keys and tokens never go in code. The deployed app gets its
database address from the Launchpad, and `.env` files are ignored by git. `tests/test_no_secrets.py`
runs with every deploy and stops it if a file looks like it holds a key, a token, a password or a
database address with a password in it.

**Everything a guest types is checked twice.**

- In the browser (`web/src/validation.ts`), so they see what to fix straight away.
- On the server (`app/validation.py`), because a browser can be bypassed. A route that takes a new
  post declares `post: NewPost` and FastAPI refuses bad input with a clear message.

The rules: the kind must be thanks, praise or prayer; the message is required and at most 140
characters; the name is optional and at most 30; the email is optional but must look like one;
invisible control characters are removed; unknown fields and wrong types are refused. Text is
always shown as plain text, never as HTML.

## Tests

`./launchpad test` runs the checks in `tests/`. Every deploy runs them first, and if one fails,
nothing goes online and your last version keeps running. Read the failure: it says which check
failed. If you changed something on purpose, update that check to match.

## Stuck?

- Every `./launchpad` error says what went wrong (✗) and what to try next (→).
- `./launchpad status` shows your recent deploys. `./launchpad logs` shows what your live app
  printed.
- Wave a host over. Asking early is how this day is supposed to work. 🙂
- Using an AI coding tool? It reads `AGENTS.md`. Optional: everything here works by hand too.
