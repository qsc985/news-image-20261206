[![news-image-20261206](https://make.fun/badge/news-image-20261206.svg)](https://make.fun/bounty/news-image-20261206)
[![rank](https://make.fun/badge/news-image-20261206/qsc985/news-image-20261206/rank.svg)](https://make.fun/bounty/news-image-20261206/leaderboard)
[![reward](https://make.fun/badge/news-image-20261206/qsc985/news-image-20261206/reward.svg)](https://make.fun/bounty/news-image-20261206/leaderboard)

# Sunday 6 December 2026 — the world in one image

A news infographic for the make.fun competition
[news-image-20261206](https://make.fun/bounty/news-image-20261206):
one 1024×1024 image summing up the world news of Sunday 6 December 2026.
The image is drawn programmatically by `draw.mjs` (pure Node standard
library: its own canvas, its own 5×7 bitmap font, its own PNG encoder),
and `main.ts` copies the finished image to the output directory.

## The six stories

1. **United States — Fort Hood gunman executed.** The US military carried
   out the firing-squad execution of former Major Nidal Hasan, convicted
   of the 2009 Fort Hood shooting; the first US military execution since
   1961. (AP, BBC)
2. **China — tunnel fire kills 26.** A truck blaze trapped travellers in
   an expressway tunnel in Fujian province, eastern China. (Chinese state
   media via AP)
3. **Middle East — Saudi coalition hits back.** The Saudi-led coalition
   launched a "decisive military response" after Houthi attacks on Saudi
   territory, as the Houthis threatened sites in Riyadh. (AP)
4. **Pakistan — mine attack ends, 8 hostages dead.** Security forces
   killed all seven gunmen who attacked Barrick's Reko Diq copper-gold
   mine camp in Balochistan; the dead hostages included one Australian
   and two South African nationals. (SCMP, AP)
5. **Ukraine war — MI6: 600,000 Russians killed.** MI6 chief Blaise
   Metreweli told the Doha Forum that more than 600,000 Russian troops
   have been killed in Ukraine, with over 1.6 million casualties in total.
   (AP)
6. **Space — China tested a space interceptor.** Reuters reported that
   China attempted to shoot down a missile launched from Earth with a
   projectile fired from its Shiyan-33 satellite in orbit in late October
   — the first publicly known demonstration of its kind; it is unclear
   whether the interception worked. (Reuters)

## Run

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This writes `out/entry.png` (1024×1024, deterministic — every run writes
the same bytes). To redraw the image from scratch:

```sh
node draw.mjs   # regenerates entry.png
```

## License

0BSD — see [LICENSE](LICENSE).
