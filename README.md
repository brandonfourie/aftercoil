# aftercoil

An offline portrait and landscape arcade game for iPhone (iOS 16+). Move the gray square, dodge shapes and projectiles, and destroy the core in each of five sectors.

- Drag anywhere to steer. Options offers direct touch, CRT, sound and shake toggles.
- Tap with two fingers to pause. The dots under the block show hull strength.
- Floating corners show the square pulse footprint. Starting pulses deal 3 damage. Standard red squares have 10 HP, shown by the remaining red fill. Defeated shapes pay chips immediately.
- In Upgrades, select a node and tap the price. Power reveals Pierce for blue triangles and Phase for purple rings. A padlock indicates immunity until the matching attack is unlocked. Pierce leads to Speed and Hull. Phase opens Range and Chain. Range increases the starting 64 × 64 attack area by 12 points per side length per level, up to 136 × 136. Chain leads to Orbit.

## iPhone build

Open **Actions → Build iPhone IPA**, select a successful run and download **Aftercoil-iOS**. Extract the archive to get **Aftercoil-unsigned.ipa**. Sign it with your own Apple account and provisioning profile using a sideloading tool before installing. This is not a TestFlight build.

The workflow runs on pushes to main or via Run workflow. For local development on a Mac, install XcodeGen, run `xcodegen generate`, open Aftercoil.xcodeproj and select a signing team. The app bundles the game in WKWebView and uses local storage for progress.

## Browser and tests

Run `python3 -m http.server 3000 --directory Game` and visit localhost:3000. A mouse steers directly and Escape pauses. Run `node --test Tests/*.test.js` with Node 20+.
