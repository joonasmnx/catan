# Generator report

Seeds per mode: 10,000. Regenerate with `npm test && npm run report`.

## 4 players

| Check | Result |
| --- | --- |
| Hard-rule or component-count violations | 0 in 10,000 boards |
| Distinct boards | 10,000 of 10,000 |
| Optimised board worse than its own random start | 0 |
| Desert position uniform, chi-square | χ² = 25.6, df 18, p = 0.109 |
| Like values equally likely at every hex (wood/wool/grain, brick/ore, 6/8, 5/9 …), chi-square | χ² = 139.6, df 152, p = 0.757; smallest of 133 single tests p = 0.025 |
| Terrain share per hex vs tile count, largest gap | 4.5 points (6 of 19 hexes differ at p < 0.001) |
| Same test on a perfectly uniform valid sampler (reference) | 3.3 points (12 of 19 hexes differ at p < 0.001) |
| Generation time (Node, one core) | 10.6 ms per board |

| Score (lower is fairer) | Mean | Median | 95th pct | Worst |
| --- | --- | --- | --- | --- |
| Random valid board | 3,770 | 3,752 | 4,756 | 5,836 |
| Optimised board | 1,101 | 1,128 | 1,532 | 2,120 |

| Metric, mean | Random valid | Optimised |
| --- | --- | --- |
| Resource production gap, pips of 36 | 5.67 | 1.08 |
| First − last starting pick | 4.48 | 1.01 |
| Touching high-number pairs | 5.35 | 2.76 |
| Same resource two apart (not scored) | 13.04 | 12.71 |

## 5–6 players

| Check | Result |
| --- | --- |
| Hard-rule or component-count violations | 0 in 10,000 boards |
| Distinct boards | 10,000 of 10,000 |
| Optimised board worse than its own random start | 0 |
| Desert position uniform, chi-square | χ² = 22.2, df 29, p = 0.810 |
| Like values equally likely at every hex (wood/wool/grain, brick/ore, 6/8, 5/9 …), chi-square | χ² = 237.8, df 240, p = 0.527; smallest of 210 single tests p = 0.005 |
| Terrain share per hex vs tile count, largest gap | 1.9 points (6 of 30 hexes differ at p < 0.001) |
| Same test on a perfectly uniform valid sampler (reference) | 2.2 points (16 of 30 hexes differ at p < 0.001) |
| Generation time (Node, one core) | 15.6 ms per board |

| Score (lower is fairer) | Mean | Median | 95th pct | Worst |
| --- | --- | --- | --- | --- |
| Random valid board | 4,250 | 4,210 | 5,252 | 6,368 |
| Optimised board | 1,505 | 1,548 | 1,870 | 2,500 |

| Metric, mean | Random valid | Optimised |
| --- | --- | --- |
| Resource production gap, pips of 36 | 5.93 | 1.08 |
| First − last starting pick | 4.44 | 1.42 |
| Touching high-number pairs | 8.18 | 4.35 |
| Same resource two apart (not scored) | 24.15 | 23.62 |
