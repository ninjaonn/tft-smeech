# Smeech planner (TFT Set 19)

Open `index.html`. Nothing to install, no server; champion pictures come from Riot's Data Dragon.

Smeech unlocks at level 9 with 9 or more active traits, not counting unique ones. Choose the champions you have: the page lists the 9-unit boards that get there with the fewest champions to find, which to add, which to bench, and which are worth holding because they fit many answers. Champions can be pinned to the board. R&B can be left out of the count while a patch does not count it. A board can be saved as a plan (kept in this browser). TH/EN at the top right; the texts are in `WORDS` in `index.html`, the unlock conditions in `data.js`.

It is for planning before a game and reviewing after one. [Riot's TFT policy](https://developer.riotgames.com/docs/tft) does not allow apps that make suggestions from the current game state, so there is no capture of the running game. Static plans made before the game are fine.

- `data.js`: champions, traits and the count that first activates each. Band traits from [Riot's Set 19 overview](https://teamfighttactics.leagueoflegends.com/en-us/news/media/tft-set-19-prismatic-tour-overview/); class traits and unlock conditions from [Hex & Roll](https://www.hexandroll.com/en/guides/tft-set-19-traits/), champions' traits checked against [tftez](https://tftez.gg/champions/). Check it again after every patch.
- `solver.js`: the search. It tries 0 units to find, then 1, up to 4, and stops at the first number that works, so no answer needs fewer. After 8 seconds it says that it is not complete.
- `reader.js`: reads a picture that you choose, paste or drop, for after a game. It compares every place and size with Riot's champion icons, in the browser; the picture is not sent anywhere. It needs screens that show champions as flat icons, such as match history. It cannot read the 3D models on the board: in a picture from inside the game it finds the shop cards. It does not read stars or items. Drag a box on the picture to read only your own row.
- `tests.html`: open it; it must say ALL OK.

Not in it: Collab (each game rolls other champions), and Smeech, Sona and Baron Nashor as suggestions.

The public site counts visits with [GoatCounter](https://www.goatcounter.com/) (no cookies, no personal data); opened from a file at home it counts nothing. `SITE` at the top of the script in `index.html` sets the counter and the donation link.

This project isn't endorsed by Riot Games.
