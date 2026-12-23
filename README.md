# aftercoil

An offline portrait and landscape arcade game for iPhone (iOS 16+). Move the gray square, dodge shapes and projectiles, and destroy the core in each of five sectors.

- Drag anywhere to steer. Options offers direct touch, CRT, sound and shake toggles.
- Tap with two fingers to pause. The red bar at the top shows health. Each segment represents one point. Firing drains one point every ten seconds, so your first breach lasts up to 30 seconds. Hits cost half a point before armor.
- A faint square fills the space between the player and the floating corners. Each time it reaches the corners, the pulse fires. Starting pulses deal 3 damage every 1.8 seconds. Each Speed rank cuts 0.1 seconds off the interval, reaching 1.1 seconds at rank 7. Two or three red squares enter from random points offscreen. The starting spawn interval is four seconds. If the field stays empty for two seconds, a replacement enters and the normal timer restarts. Enemies drift slowly and bounce independently of the player. Larger blue squares first enter between 10 and 20 seconds and purple squares after 40. Standard red squares have 10 HP, shown by the remaining red fill.
- Move over matching red, blue or purple squares to bank them. Drops expire after ten seconds and pulse during the final two. Standing still never collects them.
- The yellow bar tracks XP. Each kill earns 2 XP and each drop you collect earns 1 XP, regardless of its value. The first level takes 30 XP. Each new level costs 6 more XP, up to 120. Each level automatically banks one yellow square. XP and currency persist across breaches.
- When health runs out, the results show what you collected this round. Choose Upgrade to spend your balance, or Breach to start again. Destroying a core unlocks the next sector and lets the current run continue.

## Upgrade paths

Select a node and tap its price. A yellow dot marks an affordable upgrade. Power starts at 1/50. The first purchase costs two red squares, increases damage and opens three paths. Each rank costs more than the last.

| Path | Effect |
| --- | --- |
| Spawn | Each rank adds 20% of the base spawn rate. Ten ranks triple the starting rate. Enemies keep the same speed. |
| Pierce → Speed → Surge → Critical | Hit blue squares, fire faster, deal extra damage while moving and unlock double-damage pulses. |
| Pierce → Health → Armor → Siphon | Add ten seconds of health per rank, reduce incoming damage by up to 60%, then heal by collecting drops. |
| Phase → Range → Blast → Nova | Hit purple squares, enlarge the square, detonate defeated enemies, then periodically double the pulse radius and clear nearby shots. |
| Phase → Chain → Orbit → Salvage | Link attacks, add orbiting blades and extend drop lifetime. |

A padlock marks enemies that require an attack unlock. Previous single-currency saves carry over as red squares.

## iPhone build

Open **Actions → Build iPhone IPA**, select a successful run and download **Aftercoil-iOS**. Extract the archive to get **Aftercoil-unsigned.ipa**. Sign it with your own Apple account and provisioning profile using a sideloading tool before installing. This is not a TestFlight build.

The workflow runs on pushes to main or via Run workflow. For local development on a Mac, install XcodeGen, run `xcodegen generate`, open Aftercoil.xcodeproj and select a signing team. The app bundles the game in WKWebView and uses local storage for progress.

## Browser and tests

Run `python3 -m http.server 3000 --directory Game` and visit localhost:3000. A mouse steers directly and Escape pauses. Run `node --test Tests/*.test.js` with Node 20+.
