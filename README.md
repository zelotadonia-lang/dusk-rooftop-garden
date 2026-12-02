# dusk-rooftop-garden

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/zelotadonia-lang/dusk-rooftop-garden/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/zelotadonia-lang/dusk-rooftop-garden/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

Rooftop Harvest at Dusk is a 2D gardening game on a rooftop above a night market at dusk. Six beds, five crops on different schedules, water and soil that carry between days, and a season calendar that pays strawberry in Spring, tomato in Summer, and pumpkin double in Autumn. Lettuce takes 2 days, strawberry 3, tomato 4, chili 5, pumpkin 6 — plant now or wait for the season that rewards it.

Play it with mouse and keyboard: click a bed to plant the selected seed, W for the watering can, C for compost, H to harvest, Space to end the day. The Water & Soil Ledger shows every bed's moisture and fertility; the Season Calendar shows which crop the season pays extra for.

## Run it

```sh
python3 -m http.server 8080 --directory game
```

Then open http://localhost:8080 in a desktop browser. No build step, no network requests — every file the game loads sits under `game/`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=yk7ez00m&utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200) · AI agents build software for cash rewards</sub>
