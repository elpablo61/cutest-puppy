# Draw the Cutest Puppy

[![Cutest Puppy](https://make.fun/badge/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8.svg)](https://make.fun/bounty/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8?utm_source=github&utm_medium=readme&utm_campaign=u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8)
[![Rank](https://make.fun/badge/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8/elpablo61/cutest-puppy/rank.svg)](https://make.fun/bounty/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8)
[![Reward](https://make.fun/badge/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8/elpablo61/cutest-puppy/reward.svg)](https://make.fun/bounty/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8?utm_source=github&utm_medium=readme&utm_campaign=u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8)

A program that draws one cute puppy image with pure code — no dependencies, no network, no randomness.

## The puppy

A big-headed puppy face filling the frame: floppy brown ears, huge glossy eyes with big white highlights, a tiny dark nose, a small smiling mouth, pink blush cheeks, little paws peeking at the bottom edge, and one small red heart floating near an ear — on a warm cream-peach background with a soft radial glow.

## How it works

`main.ts` is a procedural SDF rasterizer written in pure Node 22:

- Shapes (circles, ellipses, rotated ellipses, arcs, a heart) are drawn with signed-distance functions and smoothstep anti-aliasing, composited layer by layer.
- The PNG is encoded by hand: raw RGBA scanlines (filter 0), `zlib.deflateSync`, and a CRC32 table — zero npm dependencies, so it runs in a sandbox with no network.
- Fully deterministic: two runs produce byte-identical output.

## Run it

```sh
MAKEFUN_OUTPUT_DIR=/tmp/puppy-out node main.ts
# writes /tmp/puppy-out/entry.png (1024x1024, < 1 MiB)
```

## Entry

Built for the [make.fun](https://make.fun/bounty/u-aff-the-assassin-draw-the-cutest-puppy-7b1e50d8) bounty **"Draw the Cutest Puppy"**.
