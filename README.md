# Party Games by Lio’s POV

Free, self-contained browser games for parties and group events. Play at [partygames.liospov.com](https://partygames.liospov.com), or download the HTML files and open them in a recent Chrome browser to play offline.

- **Duck Race** — edit the event name in the Host Desk, then add all your racers to one heat or try the six house ducks. Set the race length in seconds. The auto camera starts wide, zooms in on the pool at halfway, and brings the top ten back to the starting line for a short final heat. The first finalist across wins immediately. Use **Projector mode** to open a separate tab for the audience and start each heat from the Host Desk.
- **Paskong Panalo** — edit the event name, add participants and set the prize. The winner must be confirmed present before the adjustable claim timer expires. Drawn entries sit out later draws. Optionally queue several prizes, one per line: each draw reserves the next prize, it is used up only when the winner is confirmed present, and a forfeited prize returns to the top.

- **Team Randomizer** — paste names or upload a TXT or CSV list, then choose the number of teams or a maximum team size. Duplicate names are removed, team sizes differ by at most one, and team names and members are shuffled. Use **Space** to reveal one team at a time, or **Reveal all**, then export a CSV.

Duck Race and Paskong Panalo import Excel (.xlsx), CSV, and TXT. Use one name per line for TXT. For worksheets, a first-row header named Name and an optional Ticket column are recommended. Keep tickets with leading zeroes as text.

## Privacy

The three offline games have no participant-data server, login, trackers, or external runtime assets. Entered names and results stay in the host browser; the Duck Race projector is another local tab. Closing or clearing browser storage may remove local data, so export results before switching devices.

## Source and hosting

The standalone game files and landing page are in public/. The landing page links to each game for immediate play and lets hosts download working offline copies. The site can be served from any static web host; wrangler.jsonc configures deployment to this project's Cloudflare custom domain.

## Social Night Awards (online)

Deploy wrangler.jsonc with Workers Assets and SQLite Durable Objects. Set Worker secrets ADMIN_EMAIL (one super admin), GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET. Register https://partygames.liospov.com/api/awards/callback as the Google web OAuth redirect. Test on a separate Worker with its own redirect before production.

Open /social-night-awards?host and sign in. Latest login replaces the previous host session (8 hours). Open ?stage on the projector. While nominations are open, anyone with the event link can type their own name and the nominee’s name. No nominee list is needed. Names that differ only in case or spacing are tallied together; use consistent spelling. No signup or pass is required. Repeat submissions with the same normalized name are rejected per award; this is not identity verification. Give each guest a private pass only for final and runoff voting. One ballot per pass per round. Anyone with a pass can use it. Use display names with consent. Finalists and winners are public. Host advances after timeout or early close. Zero votes reopens the same phase. Download passes privately and delete the download after the event. Event settings > Erase event clears the server event including names, tallies, winners and passes. Sign out and close host tabs.

