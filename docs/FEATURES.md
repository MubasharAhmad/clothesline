# Clothesline: Game Design and Features

Version: draft v1.1 (2026-12-18)
Scope: the complete game, from the first playable level to live events and the mobile release.

Release tags used below:

- **[Launch]** needed for the first public release
- **[Live]** added after launch through updates and events
- **[Mobile]** only for the native mobile app

All numbers are starting values for tuning. They belong in config files.

---

## Contents

1. [Overview](#1-overview)
2. [Design pillars](#2-design-pillars)
3. [Core loop](#3-core-loop)
4. [Board and rules](#4-board-and-rules)
5. [Clothing items and special pieces](#5-clothing-items-and-special-pieces)
6. [Win, fail and stars](#6-win-fail-and-stars)
7. [Level design and difficulty](#7-level-design-and-difficulty)
8. [First-time experience](#8-first-time-experience)
9. [Progression and meta game](#9-progression-and-meta-game)
10. [Boosters](#10-boosters)
11. [Lives](#11-lives)
12. [Daily rewards, missions and streaks](#12-daily-rewards-missions-and-streaks)
13. [Events and live operations](#13-events-and-live-operations)
14. [Economy](#14-economy)
15. [Monetization](#15-monetization)
16. [Screens and flow](#16-screens-and-flow)
17. [Art direction](#17-art-direction)
18. [Audio and haptics](#18-audio-and-haptics)
19. [Game feel (juice)](#19-game-feel-juice)
20. [Accessibility](#20-accessibility)
21. [Localization](#21-localization)
22. [Social features](#22-social-features)
23. [Settings, saving and accounts](#23-settings-saving-and-accounts)
24. [Analytics and KPIs](#24-analytics-and-kpis)
25. [Tech notes: Phaser build](#25-tech-notes-phaser-build)
26. [Tech notes: mobile port](#26-tech-notes-mobile-port)
27. [Privacy, legal and store rules](#27-privacy-legal-and-store-rules)
28. [Originality and naming](#28-originality-and-naming)
29. [Glossary](#29-glossary)

---

## 1. Overview

**Pitch.** It's laundry day and the pile is a mess. Tap each piece of clothing to clip it onto the washing line of its colour. Fill a line and it dries in the sun and flies off. Items with no free line go into a 5-slot peg basket. Fill the basket and the level is lost.

| Item | Value |
| --- | --- |
| Genre | Casual sort puzzle with a limited holding tray |
| Platforms | Web (Phaser, HTML5) first; Android and iOS later |
| Orientation | Portrait, one hand |
| Controls | Tap only (no drag needed) |
| Session | 1 to 3 minutes per level, 5 to 20 minutes per sitting |
| Audience | Casual players 18 to 55, broad; light enough for younger players, deep enough for puzzle fans |
| Business model | Free to play: rewarded ads, light interstitials, in-app purchases for boosters, coins, passes and ad removal |
| Launch content | 300 levels across 10 worlds, daily challenge, 2 rotating events |

**What makes it different.** Most sort games use abstract tubes, balls or blocks. Clothesline puts the sort inside a warm, everyday scene with a strong "tidy up" payoff: a messy pile turns into neat, swaying rows of clothes that blow away in the wind. The 5-slot basket gives the tension of a holding-tray puzzle, and the layered pile with hidden items gives a small gamble on every tap.

---

## 2. Design pillars

1. **Understood in five seconds.** The first tap teaches the game. No text tutorial is needed for the core rule.
2. **Calm, with a little pressure.** No timer in normal levels. The pressure comes only from the basket filling up.
3. **Every tap is a decision.** The player should always be weighing which item to free next and what is hidden underneath.
4. **Tidy-up satisfaction.** Every line that fills should feel and sound great. Clearing the pile should feel like finishing a chore.
5. **Fair to the player.** Every level is solvable without boosters. A loss should feel like the player's own mistake and should look fixable.
6. **Short and repeatable.** A level fits a short break. The meta game gives a reason to come back tomorrow.

---

## 3. Core loop

### Moment to moment (seconds) [Launch]

1. Look at the pile and the active lines.
2. Tap an uncovered item.
3. It flies to a free peg on its colour's line, or into the basket if no line can take it.
4. A full line dries and leaves; the next line slides in.
5. Basket items jump to a new line automatically when it matches.

### Level (1 to 3 minutes) [Launch]

Start level → clear the pile → win screen with stars and coins → next level. On a loss: retry, use a continue, or leave.

### Session and meta (days and weeks)

- Win levels → earn coins and stars → spend stars to restore and decorate the current world's scene → finish the world → unlock the next world. [Launch]
- Daily reward, daily challenge and daily missions give a reason to open the game each day. [Launch]
- Weekly events, the season pass and collections give longer goals. [Live]

---

## 4. Board and rules

### 4.1 Layout (portrait) [Launch]

From top to bottom:

1. **Top bar:** level number, pause button, coins.
2. **Line area:** 2 to 4 active washing lines strung between poles, each with a colour and a row of pegs. A small "next lines" preview on the right shows the colours of the next 2 lines in the queue.
3. **Basket:** a wicker basket with 5 peg slots, between the lines and the pile.
4. **Pile:** a heap of clothes in layers, filling the lower half of the screen.
5. **Booster bar:** in-level boosters along the bottom.

### 4.2 Lines [Launch]

- Each line has one colour and a number of pegs (default 3; some levels use 4).
- A line accepts only items of its colour (see special items for exceptions).
- When every peg on a line is filled, the line **dries**: a short sun animation, then the clothes are unclipped and blow away, and the line rolls off screen.
- A new line slides in from the **line queue**. The queue order is set by the level. The player can see the next 2 colours.
- When the queue is empty, finished lines are not replaced.
- Lines are never fully hidden. Their colour is always shown by the pole tag, a colour icon and a pattern (see Accessibility).

### 4.3 The pile [Launch]

- Items lie in overlapping layers, like a real heap of laundry.
- An item can be tapped only if nothing covers it. Covered items are drawn darker and do not react to taps (a soft "blocked" wobble plays instead).
- Some items are **face-down** (crumpled): their colour is hidden until they become uncovered, then they unfold and show their colour. This is the main source of surprise.
- Removing an item can uncover several items at once.

### 4.4 Tapping an item [Launch]

When the player taps an uncovered item:

1. If an active line of that colour has a free peg, the item flies there.
2. Otherwise, if the basket has a free slot, the item flies into the basket.
3. Otherwise, nothing happens (this cannot occur in normal play, since a full basket ends the level).

### 4.5 The basket [Launch]

- 5 slots by default. A booster or a pre-level reward can add a 6th slot for one level.
- Whenever a line gains free pegs (a new line arrives), matching items in the basket move to it automatically, oldest first.
- The basket shows a warning when 4 of 5 slots are full: the basket shakes slightly and the empty slot glows.

### 4.6 Rules summary

- Win: every item in the pile is hung and every line that holds clothes has dried.
- Lose: the basket is full and the item just added cannot move to any line.
- No timer in normal levels. No move limit in normal levels.

---

## 5. Clothing items and special pieces

### 5.1 Basic items [Launch]

Basic items are cosmetic variety only; each has a colour and behaves the same.

T-shirt, shirt, trousers, shorts, skirt, dress, sock, scarf, cap, hoodie, towel, pillowcase, baby onesie, apron, jumper.

**Colours at launch:** red, orange, yellow, green, teal, blue, purple, pink, white, black. Levels use 3 to 8 colours at a time. Each colour has a fixed pattern for colour-blind play (see section 20).

### 5.2 Special pieces

A new special piece arrives every 10 to 20 levels so the game keeps changing. Each one gets a short animated introduction the first time it appears.

| Piece | Introduced | Rule |
| --- | --- | --- |
| **Face-down item** | Level 6 | Colour hidden until uncovered. [Launch] |
| **Sock pair** | Level 15 | Two socks tied together. Both go to the same line and take 2 pegs. If the line has only 1 free peg, the pair goes to the basket and takes 1 slot. [Launch] |
| **Big towel** | Level 25 | Takes 2 pegs on its line. [Launch] |
| **Laundry bag** | Level 35 | A closed bag on the pile holding 3 to 5 stacked items. Tap it to take out the top item, which peeks out of the bag so its colour shows. The rest stay hidden until taken. [Launch] |
| **Muddy item** | Level 50 | Must be washed first. Tapping it sends it to the wash tub (1 slot beside the basket). It becomes clean after the player makes 3 other moves, then it can be tapped again. If the tub is busy, it goes to the basket. A muddy item in the basket never jumps onto a line; when the tub empties, the oldest muddy item in the basket moves into it. [Launch] |
| **Two-tone shirt** | Level 65 | Striped in two colours. It can go on either colour's line. [Launch] |
| **Bird on the line** | Level 80 | A bird sits on one peg (the last) so that peg can't be used and the line can't dry. It flies away when a line in the next slot on screen dries; then waiting basket items can jump onto the freed peg. [Launch] |
| **Sleeping cat** | Level 95 | A cat naps on part of the pile; items under it (any item its patch overlaps) can't be tapped. It wakes and leaves after 2 lines dry, counted from the start of the level. [Launch] |
| **Knotted items** | Level 110 | Two items of different colours tied by a knot. Tapping one moves both (the tapped one first); each goes to its own line or to the basket. The pair can be tapped only when both items are free. If the basket fills with the first, the second stays and the level is lost. [Launch] |
| **Clothes rack** | Level 130 | A side rack holding 2 to 6 items in a column; only the bottom item can be taken (tap the rack), and the rest slide down. On a short sideways screen the rack lies as a row under the pile and its items are taken from the left. [Launch] |
| **Wind gust** | Level 150 | Every 8 moves, two active lines swap places, shown by a wind meter. The gusts take neighbouring slots in turn (the first two, then the next two, and back). Clothes stay on their lines. Visual challenge only. [Launch] |
| **Frozen line** (winter world) | Level 170 | A line covered in frost; it accepts items only after 3 items have been hung on other lines while it is on screen (items jumping from the basket count too). Then it thaws, and waiting basket items jump onto it. [Launch] |
| **Delicates line** | Level 190 | A line with clothes hangers instead of pegs, which only accepts dresses and shirts of its colour. [Launch] |
| **Mystery hamper** | Level 210 | A hamper on the pile holding 1 to 8 of the level's items. Each time a line dries it drops the next one, in a hidden order that is fixed for the level, on top of itself, until it is empty. Only the newest dropped item can be taken (tap the hamper). Dots under it show how many are still inside. [Launch] |
| **Rain cloud** | Special levels | A soft timer: a cloud moves across the sky, and the player must clear the board before it rains. Only in marked "Rain" levels and events. [Live] |
| **Iron-on patch** | Level 300+ | An item whose colour changes when the item above it is taken. [Live] |
| **Washing machine** | Level 330+ | A machine that turns every 5 moves and swaps the colours of the 2 items inside it. [Live] |

New special pieces are a main source of live content: plan for 1 new piece every 2 monthly updates. [Live]

---

## 6. Win, fail and stars

### 6.1 Win [Launch]

- The last line dries with a bigger "sunburst" celebration.
- Win screen: stars earned, coins earned, button to double coins with a rewarded ad, Next button.
- Win streak counter increases (see section 12.4).

### 6.2 Fail and continue [Launch]

- When the basket overflows, play stops and the overflowing item hovers above the basket.
- The continue popup offers, in order:
  1. **+2 basket slots and undo the last move** for coins (first continue 900 coins, second 1,900, third 2,900).
  2. **The same by rewarded ad**, once per level.
- Declining shows the fail screen: retry (costs 1 life) or go home. The fail screen shows "You were 3 items away!" when the player was close, to encourage a retry.

### 6.3 Stars [Launch]

Each won level gives 1 to 3 stars:

| Stars | Condition |
| --- | --- |
| 1 | Level cleared |
| 2 | Cleared without a continue |
| 3 | Cleared without a continue and the basket never held more than 3 items at once |

Stars are the meta currency that restores the world scene (section 9). Levels can be replayed for more stars once the player has passed them.

---

## 7. Level design and difficulty

### 7.1 Level parameters [Launch]

Each level is a JSON file with:

- Colours used, number of active lines, pegs per line, line queue order.
- Pile layout: item positions, layers, which items are face-down.
- Special pieces and their settings.
- Basket size (normally 5).
- Difficulty tag: Normal, Hard, Super Hard.
- Optional: theme, background, soundtrack.

Balance rule: for each colour, the number of items (counting 2-peg pieces as 2) equals the total pegs of that colour's lines, so every line can be filled exactly.

### 7.2 How levels are made [Launch]

1. A **level generator** builds candidate levels from difficulty parameters.
2. A **solver** plays each level with a search algorithm and records: whether it is solvable, how many winning paths exist, the minimum basket peak, and how often a random or greedy player loses.
3. The designer reviews, hand-tunes and saves the good ones.
4. After launch, real win rates per level replace the solver's estimate (section 24).

Every shipped level must be solvable with the default 5-slot basket, with no boosters, from the start position. The solver must also prove solvability for any random face-down colour assignment the level allows (or face-down colours are fixed in the level file).

### 7.3 Difficulty levers

- Number of colours.
- Number of active lines and pegs per line.
- Pile depth (layers) and the share of face-down items.
- How "deep" the items needed early are buried.
- Line queue order (needed colours arriving late).
- Special pieces.
- Basket size (normally fixed at 5 so players can read it).

### 7.4 Difficulty curve [Launch]

- **Sawtooth curve:** difficulty rises over 5 to 8 levels, then drops for a "breather" level.
- **Hard level** about every 10 levels (marked with a red tag and bigger coin reward). **Super Hard** about every 25 levels.
- The first 20 levels should have a win rate above 90%. Target first-try win rates after that: Normal 60% to 75%, Hard 35% to 50%, Super Hard 20% to 30%.
- Never place two Hard levels in a row.
- A new special piece always appears first in an easy level.

### 7.5 Level count

- 300 levels at launch (10 worlds of 30). [Launch]
- 30 to 60 new levels each month. [Live]
- When the player reaches the last level, show a "More levels coming" screen with the daily challenge and events. [Launch]

---

## 8. First-time experience

Goal: the player wins the first level within 30 seconds and understands the basket by level 3. [Launch]

| Level | Teaches |
| --- | --- |
| 1 | Tap a shirt, it goes to its line. A pointing hand shows the first tap only. 2 colours, no basket needed. |
| 2 | A line fills, dries and is replaced. 3 colours. |
| 3 | The basket: the only item available has no line yet, so it goes into the basket, then jumps to its line when it arrives. A one-line tip: "No line yet? It waits in the basket." |
| 4 | Covered items: tap the top ones first. |
| 5 | First small risk: the basket can get to 4. A light warning appears. |
| 6 | Face-down items. |
| 7 to 10 | Mix, first stars explained, first world decoration unlocked after level 5. |

Rules:

- No forced text screens. Tips are one line, shown once, and dismiss on the next tap.
- No ads in the first 15 levels or the first 10 minutes, whichever comes later.
- Free boosters are given just before the level where they unlock, with a guided first use.

---

## 9. Progression and meta game

### 9.1 Worlds [Launch]

Each world has 30 levels, its own background, colour mood and music variant, and a scene to restore.

| # | World | Scene to restore |
| --- | --- | --- |
| 1 | Grandma's Backyard | A tired garden and washing line |
| 2 | City Rooftop | A rooftop terrace among apartment blocks |
| 3 | Seaside Cottage | A windy cottage on the coast |
| 4 | Mountain Cabin | A wooden cabin in pine woods |
| 5 | Village Market | A busy market square with hanging cloth |
| 6 | Desert Oasis | A palm-shaded oasis guesthouse |
| 7 | Snowy Lodge | A winter lodge (frozen lines) |
| 8 | Festival Night | A lantern-lit fair |
| 9 | Riverside Mill | A watermill and old laundry house |
| 10 | Sky Island | A floating island with balloons |

More worlds arrive with updates. [Live]

### 9.2 Restoring the scene [Launch]

- Each world scene has 8 to 12 tasks such as "Fix the fence", "Plant flowers", "Paint the shed".
- Each task costs stars (1 to 5).
- Some tasks let the player pick 1 of 3 styles (for example, flower colour).
- Finishing all tasks gives a chest (coins, boosters, unlimited lives for 30 minutes) and a short "before and after" animation that can be shared.
- Levels and tasks are paced so that a player who earns mostly 2 stars finishes the scene at about the end of the world's levels.

### 9.3 Player level [Launch]

- Players earn XP from wins (more for Hard levels) and missions.
- Each player level gives a small reward. Some levels unlock features: daily missions at player level 3, events at level 5, season pass at level 8, leaderboards at level 10.

### 9.4 Collections: Fabric Album [Live]

- Winning levels and events drops **fabric swatches** (cards). Each world has an album page of 9 swatches.
- Completing a page gives a big reward and a cosmetic (a new clothespin style or line pole).
- Duplicate swatches turn into album coins for a small swatch shop.
- Drops are shown openly (no paid card packs). Swatches cannot be bought with money directly.

### 9.5 Cosmetics [Live]

Clothespin styles, washing-line poles, basket skins, background weather (sunny, breezy, cherry blossom). Earned through events, albums and the season pass, and some sold in the shop. Cosmetics never change gameplay.

---

## 10. Boosters

### 10.1 In-level boosters [Launch]

| Booster | Unlocks | Effect |
| --- | --- | --- |
| **Undo** | Level 8 | Takes back the last move. Can't undo a line that has dried. |
| **Extra peg** | Level 12 | Adds a 6th basket slot for the rest of the level. |
| **Shake** | Level 20 | Shuffles the positions of all uncovered and covered items in the pile, keeping counts and colours. |
| **Sunshine** | Level 30 | Lifts the 3 oldest items out of the basket and lays them back on top of the pile, uncovered, freeing 3 basket slots. |
| **Peek** | Level 40 | Reveals the colour of every face-down item for 5 seconds and marks them with a small colour dot for the rest of the level. |

### 10.2 Pre-level boosters [Launch]

Picked on the level start popup, used up only if the level starts.

| Booster | Unlocks | Effect |
| --- | --- | --- |
| **Big basket** | Level 18 | Basket starts with 6 slots. |
| **Head start** | Level 28 | The first line in the queue starts with 1 item already hung. |
| **Clean sweep** | Level 45 | Removes 3 random uncovered items of one colour into their line or the basket at the start. |

### 10.3 Rules [Launch]

- Each booster comes with 2 to 3 free uses when it unlocks.
- Boosters can be bought with coins or won from chests, the daily reward, the win streak, missions and events.
- Booster use is never required to win a level.

---

## 11. Lives

- 5 lives. A life is lost only when the player fails or leaves a level after making a move. [Launch]
- 1 life refills every 30 minutes. [Launch]
- Refill all lives for 900 coins, or 1 life by rewarded ad (up to 5 per day). [Launch]
- **Unlimited lives** for a set time are given by chests, the season pass and some bundles. [Launch]
- Ask friends for lives. [Live]
- Option to test: a "no lives" mode on web portals where retries are free but ads appear between attempts. [Launch, web only, A/B tested]

---

## 12. Daily rewards, missions and streaks

### 12.1 Daily login reward [Launch]

- 7-day calendar: coins, boosters, unlimited lives; day 7 gives a bigger chest.
- Missing a day doesn't reset the calendar; it just pauses. (Kind design that keeps players coming back.)
- Rewarded ad to double the day's reward.

### 12.2 Daily challenge [Launch]

- One special level per day, the same for everyone, with a twist (for example, only 4 basket slots, or all items face-down).
- Rewards: coins and a stamp. 7 stamps in a month gives a monthly prize (a cosmetic).
- A calendar screen shows past challenges; missed ones can be played for a rewarded ad or coins.

### 12.3 Daily missions [Launch]

- 3 missions a day, for example "Dry 15 red lines", "Win 3 levels without the basket going over 3", "Use a booster".
- Completing all 3 opens a daily chest.
- Missions feed the season pass points once the pass is live.

### 12.4 Win streak: "Sunny Streak" [Launch]

- Each win in a row without a loss raises the streak (up to 3 steps).
- Each step gives free pre-level boosters at the start of the next level: step 1 Head start, step 2 adds Big basket, step 3 adds Clean sweep.
- A loss resets the streak. The continue popup reminds the player that they will lose the streak.

### 12.5 Comeback rewards [Live]

A gift for players returning after 3 or more days away, and an easier "warm-up" level before their next hard level.

---

## 13. Events and live operations

All events are driven by remote config so they can be turned on and changed without an app update.

| Event | Length | How it works | Tag |
| --- | --- | --- | --- |
| **Laundry Race** | 1 to 2 days | Race against 4 other players (matched by skill) to be first to win 10 levels. Rewards for the top 3. | [Launch] |
| **Clothespin Collection** | 3 to 5 days | Golden clothespins appear on lines; collect them by drying those lines. Milestones give rewards. | [Launch] |
| **Weekend Tournament** | Weekend | Score points by stars earned; a leaderboard of 50 players with tiered rewards. | [Live] |
| **Season Line (season pass)** | 4 weeks | A free track and a paid premium track. Points come from wins, missions and events. Rewards: coins, boosters, cosmetics, album swatches. | [Live] |
| **Sock Hunt** | 3 days | A mini-game: each win gives one tap on a board of socks to find matching pairs for prizes. | [Live] |
| **Rainy Day** | 2 days | Special levels with the rain cloud soft timer and higher rewards. | [Live] |
| **Holiday themes** | Seasonal | Eid, Diwali, Christmas, Lunar New Year, summer: themed clothes, backgrounds and a themed collection. | [Live] |
| **Team Laundromat** | Ongoing | Join a team of up to 30, share lives, chat with set phrases, team chests and team events. | [Live] |
| **Piggy bank: Coin Jar** | Ongoing | Each win adds coins to a jar; the player can break it with a purchase once it is full enough. | [Launch] |

### Live ops calendar (starting rhythm) [Live]

- Always on: daily challenge, daily missions, coin jar.
- Each week: 1 Laundry Race, 1 collection or mini-game event, 1 weekend tournament.
- Each month: new levels (30 to 60), a new season pass, 1 themed event.
- Every 2 months: a new special piece and a new world.

---

## 14. Economy

### 14.1 Currencies [Launch]

| Currency | Earned by | Spent on |
| --- | --- | --- |
| **Coins** (soft) | Wins (base 20, Hard 40, Super Hard 60), chests, daily reward, missions, events, ads, purchases | Boosters, continues, lives, some cosmetics |
| **Stars** | Winning levels | Restoring world scenes |
| **Event currency** (for example golden clothespins) | During an event only | That event's rewards; expires with the event |
| **Album coins** [Live] | Duplicate swatches | Swatch shop |

One soft currency (coins) keeps the economy simple and easy to read. A second premium currency is not planned; it can be revisited later if analytics show a need.

### 14.2 Starting prices (coins) [Launch]

| Item | Price |
| --- | --- |
| Undo | 300 |
| Extra peg | 600 |
| Shake | 500 |
| Sunshine | 800 |
| Peek | 400 |
| Big basket (pre-level) | 500 |
| Head start (pre-level) | 300 |
| Clean sweep (pre-level) | 600 |
| Continue (1st / 2nd / 3rd in a level) | 900 / 1,900 / 2,900 |
| Refill all lives | 900 |

### 14.3 Balance goals

- A non-paying player who wins steadily can afford a continue about every 5 to 8 levels from coins alone.
- Players should feel slightly short of coins at Hard levels, but never blocked from progress.
- Coin rewards and prices live in remote config so they can be tuned per region and through A/B tests.

---

## 15. Monetization

### 15.1 Rewarded ads [Launch]

Always optional, always shown as a reward:

- Continue once per level.
- Double coins on the win screen.
- One free life (up to 5 per day).
- Double the daily login reward.
- Free booster from a daily "free gift" in the shop (up to 3 per day).

### 15.2 Interstitial ads [Launch]

- Not in the first 15 levels or the first 10 minutes.
- At most one every 3 levels and no more than one every 3 minutes, only after a level ends.
- Never after a loss followed by a retry, to avoid punishing a frustrated player.
- Not shown to players who bought anything or bought ad removal.

### 15.3 Banner ads [Launch, test]

Optional small banner on the home screen only (never during play). Turned on by remote config for regions where it tests well.

### 15.4 In-app purchases

| Product | Contents | Tag |
| --- | --- | --- |
| **Remove ads** | Removes interstitials and banners; rewarded ads stay available by choice | [Launch] |
| **Starter pack** (one-time, shown after level 15) | Coins, 2 of each booster, 2 hours unlimited lives | [Launch] |
| **Coin packs** | 6 sizes, bigger packs give more coins per dollar | [Launch] |
| **Booster bundles** | Mixed boosters plus coins | [Launch] |
| **Coin Jar** | Break the jar of saved coins | [Launch] |
| **Season Line premium** | Premium reward track | [Live] |
| **Special offers** | Time-limited offers triggered by moments such as being stuck on a level for a while or finishing a world | [Live] |
| **Cosmetic packs** | Clothespin and line styles | [Live] |

### 15.5 Pricing

- Use the stores' local price tiers. Keep low entry prices for South Asia and other price-sensitive markets (for example, a starter pack at the lowest local tier).
- On the web build, purchases depend on the portal or payment provider used (see section 25.9).

### 15.6 Fair-play rules [Launch]

- No paid random boxes. All chest contents are shown, or drop rates are published.
- Prices are always shown in real money before purchase.
- No purchase is ever needed to complete a level.
- No dark patterns: offers can be closed with a clear button, timers on offers are honest, and no fake "only 1 left" scarcity.

---

## 16. Screens and flow

### 16.1 Screen list [Launch unless marked]

1. **Splash and loading:** logo, loading bar, a short tip.
2. **Home / world map:** current world scene, Play button with level number, scene tasks, side buttons for shop, daily reward, events, missions, settings.
3. **Level start popup:** level number, difficulty tag, pre-level booster picks, Play button.
4. **Gameplay:** lines, basket, pile, booster bar, pause.
5. **Pause:** sound, music, haptics toggles, retry, home (warns about losing a life).
6. **Win screen:** stars, coins, double-coins ad, Next.
7. **Continue popup:** coins or ad offer.
8. **Fail screen:** retry, home, "X items away" note.
9. **Scene restore screen:** task list with star costs and style picks.
10. **Shop:** coin packs, bundles, remove ads, free daily gift.
11. **Daily reward calendar.**
12. **Daily challenge calendar.**
13. **Missions panel.**
14. **Events hub:** active events with timers.
15. **Event screens:** race standings, collection milestones.
16. **Settings:** sound, music, haptics, language, colour-blind patterns, reduced motion, left-handed layout, privacy, support, account.
17. **Profile:** player name, avatar, stats, achievements. [Live]
18. **Fabric Album.** [Live]
19. **Season Line.** [Live]
20. **Leaderboards and team screens.** [Live]

### 16.2 Main flow [Launch]

```
Splash → Loading → (first launch: Level 1 directly) → Home
Home → Level start popup → Gameplay
Gameplay → Win → (scene task ready? → Restore screen) → Home or next level
Gameplay → Basket full → Continue popup → (accept → Gameplay) / (decline → Fail → Retry or Home)
Home → Shop / Daily reward / Events / Missions / Settings
```

### 16.3 UI rules [Launch]

- All important buttons are in the bottom 60% of the screen for one-hand play.
- Touch targets at least 48 × 48 dp.
- The play button is the biggest and brightest element on the home screen.
- Popups never stack more than one deep; queued popups (daily reward, event news) show one at a time when returning to home.
- The screen adapts to every screen size: tall and wide phones in portrait, phones turned sideways (a two-column compact layout), tablets in both orientations, and desktop windows (a centered portrait frame with a decorated side background). Rules in [RESPONSIVE.md](RESPONSIVE.md).

---

## 17. Art direction

### 17.1 Look [Launch]

- Bright, warm 2D with soft shapes and a slightly hand-painted feel.
- Sunny daytime by default; each world shifts the palette (cool blues for the seaside, warm sand for the oasis, soft whites for the snowy lodge).
- Clothes are clearly readable: strong flat colours, a simple fabric texture and a bold outline so colours never blur together.
- The background is softer and less saturated than the clothes so the play area stands out.

### 17.2 Assets

- Clothing sprites: 15 item shapes × 10 colours, drawn as greyscale shapes tinted in code where possible, plus pattern overlays for colour-blind mode.
- Lines, poles, pegs, basket, wash tub, hamper, bag, rack, bird, cat.
- 10 world backgrounds (each with a "before" and "after" scene state).
- UI kit: buttons, popups, icons, fonts.
- Character: an optional friendly host, "Nani" (a grandmother who loves laundry day), who appears in tips and world intros. [Live]

### 17.3 Animation [Launch]

- Clothes sway gently on lines.
- Items fly in an arc from pile to peg with a small squash on landing.
- Lines dry with a sun glint and steam puffs, then clothes flutter off screen.
- Face-down items unfold with a small flip.
- The basket wobbles when nearly full.

---

## 18. Audio and haptics

### 18.1 Music [Launch]

- Light acoustic music (ukulele, guitar, soft percussion), one main theme with a variant per world.
- Calmer, quieter music during play; slightly more upbeat on menus.

### 18.2 Sound effects [Launch]

- Clothespin snap (with slight pitch rise for each peg on the same line).
- Fabric whoosh when an item flies.
- Line drying: a warm chime and a breeze sound.
- Basket drop: a soft wicker thump; warning sound when 4 of 5 slots are full.
- Unfold sound for face-down items.
- Win fanfare, fail sound (gentle, not harsh).
- Ambient: birds, light wind, distant neighbourhood sounds per world.

### 18.3 Haptics [Mobile]

Light tap on each clip, a stronger pulse when a line dries, a warning buzz when the basket is nearly full. All can be turned off.

---

## 19. Game feel (juice)

[Launch] The feel is a feature, not polish. Each of these should be in the first playable build:

- Instant response to a tap (under 100 ms to the start of movement).
- Arc flight with easing and a tiny landing bounce.
- Rising pitch on each peg filled in the same line.
- Small hit-pause and screen glow when a line dries.
- Combo text when two or more lines dry from one tap ("Double dry!").
- Particle confetti of fabric scraps on level win.
- Coins fly to the counter and tick up.
- A blocked tap on a covered item gives a soft wobble instead of nothing.

---

## 20. Accessibility

| Feature | Detail | Tag |
| --- | --- | --- |
| **Colour-blind patterns** | Every colour also has a pattern and an icon (stripes, dots, stars, checks, waves, zigzag, hearts, triangles, plain, crosshatch) on items and line tags. On by default as a subtle overlay; stronger in colour-blind mode. | [Launch] |
| **No time pressure** | Normal levels have no timer. Timed "Rain" levels are optional and in events only. | [Launch] |
| **Reduced motion** | Turns off screen shake, flashes and swaying. | [Launch] |
| **High contrast mode** | Darker outlines and plain backgrounds. | [Launch] |
| **Left-handed layout** | Mirrors side buttons and the booster bar. | [Launch] |
| **Large text** | UI text size option. | [Launch] |
| **One-hand, tap only** | No drag, no multi-touch. | [Launch] |
| **Sound not required** | Every sound cue also has a visual cue. | [Launch] |
| **Screen reader basics** | Menus readable by screen readers on mobile. | [Mobile] |

---

## 21. Localization

- Launch languages: English, Urdu, Hindi, Arabic, Spanish, Portuguese (Brazil), Indonesian, Turkish. [Launch]
- Later: French, German, Russian, Japanese, Korean, Vietnamese, Thai, Bengali. [Live]
- Right-to-left layout support for Urdu and Arabic. [Launch]
- All text in string tables; no text baked into images.
- Fonts that cover Latin, Arabic script, Devanagari and Thai.
- Holiday events matched to each region's calendar.

---

## 22. Social features

| Feature | Detail | Tag |
| --- | --- | --- |
| Share scene | Share the "before and after" restored scene as an image. | [Launch] |
| Share daily challenge | Share a spoiler-free result card. | [Launch] |
| Friends | Add friends by code or social login, see their progress on the map. | [Live] |
| Send and ask for lives | Between friends and team members. | [Live] |
| Teams | See Team Laundromat in section 13. | [Live] |
| Leaderboards | Weekly tournament boards, friend boards. | [Live] |

No open text chat at first; teams use set phrases and emoji to keep it safe.

---

## 23. Settings, saving and accounts

- **Local save** of all progress, written after each level and each purchase. [Launch]
- **Guest play** by default; no sign-in required to play. [Launch]
- **Cloud save** with optional sign-in (Google, Apple, email) so progress moves between devices and from web to mobile. [Live / Mobile]
- **Save versioning:** each save has a version number and migration code so updates never wipe progress. [Launch]
- **Purchase restore** on mobile. [Mobile]
- **Offline play:** levels play offline; events and purchases need a connection. [Launch]
- **Settings:** music, sound, haptics, language, notifications, accessibility options, privacy choices, support contact, delete account and data. [Launch]
- **Notifications:** lives full, daily reward ready, event starting or ending; capped at 1 to 2 a day and easy to turn off. [Mobile]

---

## 24. Analytics and KPIs

### 24.1 Key events to track [Launch]

- Session start and end, app open source.
- Tutorial step reached.
- Level start, win, fail, quit; for each: level id, moves, basket peak, boosters used, continues, time taken, items left on fail.
- Booster use and source.
- Coin earn and spend by source and sink.
- Ad offered, shown, completed, skipped, by placement.
- Shop open, offer shown, purchase started, completed, failed.
- Event join, progress, reward claim.
- Scene task completed.
- Settings changes (especially accessibility options).

### 24.2 Level health dashboard [Launch]

For each level: first-try win rate, average attempts to win, churn after the level (players who never return), booster and continue use. Levels with a big churn spike get re-tuned.

### 24.3 Targets

| Metric | Target |
| --- | --- |
| D1 retention | 40%+ |
| D7 retention | 15%+ |
| D30 retention | 6% to 8%+ |
| Average session length | 8 to 12 minutes |
| Sessions per day | 3+ |
| Tutorial completion (level 5 reached) | 85%+ |
| Rewarded ad opt-in (daily active users who watch at least one) | 40%+ |

These are starting targets based on what similar puzzle games report; tune once real data arrives.

### 24.4 A/B tests to plan [Live]

- Basket size 5 vs 6 in early levels.
- Interstitial frequency.
- Starter pack timing and price.
- Lives vs no lives on web.
- Star thresholds.
- Continue prices.

---

## 25. Tech notes: Phaser build

### 25.1 Stack [Launch]

- **Engine:** Phaser (latest stable release at project start) with **TypeScript**.
- **Build tool:** Vite.
- **Target:** modern mobile and desktop browsers on every screen size (phones in both orientations, foldables, tablets, desktop and ultrawide), using a responsive layout engine, safe area insets and a render scale based on pixel density. Full rules in [RESPONSIVE.md](RESPONSIVE.md); this replaces the earlier fixed 1080 × 1920 FIT canvas (see DECISIONS.md D3).
- **Renderer:** WebGL with Canvas fallback.

### 25.2 Architecture [Launch]

Keep the game rules separate from Phaser so they can be reused in the mobile port and tested without graphics.

```
src/
  core/          pure TypeScript game rules (no Phaser imports)
    board.ts       pile, layers, cover checks
    lines.ts       lines, queue, drying
    basket.ts      basket slots and auto-move
    pieces/        special piece rules
    level.ts       load and validate level JSON
    solver.ts      solver used by tests and tools
  game/          Phaser scenes and views
    scenes/        Boot, Preload, Home, Level, Popups
    views/         sprites for items, lines, basket
    fx/            tweens, particles, sound hooks
  meta/          economy, boosters, lives, missions, events, scene restore
  services/      save, analytics, ads, purchases, remote config (interfaces + web implementations)
  config/        balance values, prices, timers (JSON)
levels/          level JSON files
tools/           level generator, solver CLI, level preview
tests/           unit tests for core rules (Vitest)
```

- `core` emits events (item moved, line dried, basket full, level won). The Phaser layer listens and animates. The core never waits for animations.
- Every move is a small command object so Undo and replays are simple.
- Game state is plain data that can be saved and loaded at any point.

### 25.3 Level tools [Launch]

- **Generator CLI:** makes levels from difficulty parameters.
- **Solver CLI:** checks every level file; runs in CI so a broken level can't ship.
- **Level preview page:** loads any level JSON in the browser, with a debug panel (reveal face-down items, step back, auto-solve).
- Optional later: a simple browser level editor. [Live]

### 25.4 Assets and performance [Launch]

- Texture atlases (packed sprites) per world plus a shared UI atlas.
- Tinting greyscale clothing shapes in code to cut texture count.
- Object pooling for items, particles and coins.
- Audio sprites for sound effects; music streamed and loaded per world.
- Lazy loading: only the current world's assets load at start.
- Targets: first screen in under 5 seconds on a mid-range phone over 4G; steady 60 fps; initial download under 10 MB for web portals.

### 25.5 Save system [Launch]

- Web: `localStorage` (or IndexedDB for larger data), with a save version number.
- One save service interface so the mobile build can swap in native storage and cloud save.

### 25.6 Remote config [Launch]

Prices, rewards, ad frequency, event schedule and feature switches load from a JSON file on a server (or a service like Firebase Remote Config), with safe defaults built in.

### 25.7 Analytics [Launch]

An analytics service interface with a web implementation (for example GameAnalytics or Firebase for web). Event names are the same on web and mobile.

### 25.8 Ads on web [Launch]

- On web game portals, use the portal's own SDK for rewarded and interstitial ads behind the same ads interface.
- On a self-hosted site, use a web ad network that supports rewarded video.

### 25.9 Payments on web

- On portals, use the portal's payment system where offered.
- On a self-hosted site, payments can come later; the first web version can be ads-only.

### 25.10 Quality [Launch]

- Unit tests for all core rules and every special piece.
- Solver check for every level in CI.
- Device test list: low-end Android phone, mid-range Android, iPhone, iPad, desktop Chrome, Safari, Firefox.

---

## 26. Tech notes: mobile port

### 26.1 Options

| Option | How | Good | Watch out |
| --- | --- | --- | --- |
| **A. Wrap the Phaser build** | Capacitor (or Cordova) packages the web game as an Android and iOS app; native plugins add ads, purchases, haptics, notifications. | Fastest; one codebase; all levels and rules reused as-is. | Performance on low-end Android must be tested; webview quirks; ad and IAP plugins need care. |
| **B. Rebuild in a native engine** | Unity, Flutter with Flame, or another engine; port `core` logic by hand (TypeScript to C# or Dart). | Best performance and native feel; mature ad and IAP SDKs (especially Unity). | More work; two codebases to maintain. |

**Recommendation for now:** design the Phaser build so Option A works (services behind interfaces, no browser-only APIs inside `core`), and decide between A and B after the web version's performance and player data are known. Level JSON files stay the same either way.

### 26.2 Mobile-only features [Mobile]

- Native ads mediation (rewarded, interstitial, optional banner).
- Store purchases (Google Play Billing, Apple StoreKit), receipt checks on a server, restore purchases.
- Cloud save with Google and Apple sign-in.
- Push notifications.
- Haptics.
- App Tracking Transparency prompt on iOS; consent management for ads.
- App icons, splash screens, store screenshots and videos for each locale.
- Offline-first behaviour and handling app pause and resume.
- Moving web progress to the app through account sign-in.

### 26.3 Store readiness [Mobile]

- Age rating questionnaires.
- Privacy labels (Apple) and Data safety form (Google).
- Ads and IAP disclosure on the store page.
- Target the current required Android API level.

---

## 27. Privacy, legal and store rules

- Privacy policy and terms of service, linked from settings and the store pages. [Launch]
- Consent prompt for ads and analytics where required (GDPR in Europe, similar laws elsewhere). [Launch]
- Children: the game appeals to all ages, so decide early whether to target under-13s. If yes, use child-safe ad settings and follow children's privacy rules (COPPA in the US, and the stores' family policies). [Launch]
- Account and data deletion option in settings. [Launch]
- Publish drop rates for any random rewards. [Launch]
- Keep all third-party assets (fonts, sounds, art) properly licensed, with a credits list. [Launch]

---

## 28. Originality and naming

- The mechanic is a laundry-themed take on the sort and holding-tray puzzle genre; all art, names, characters and level designs are original.
- Before production, search the Play Store, App Store and web game portals for laundry or clothesline sort games. If a very similar game exists, keep the mechanic and adjust the theme or name.
- Check that the name "Clothesline" (and a backup name) is free on the stores, as a web domain, and on social handles. Backup ideas: "Hang It Up", "Laundry Day Sort", "Peg & Pile".

---

## 29. Glossary

| Term | Meaning |
| --- | --- |
| Line | A washing line of one colour with a set number of pegs |
| Peg | One space on a line for one item |
| Dry | A full line clears and leaves the screen |
| Line queue | The ordered list of lines that will slide in next |
| Pile | The heap of clothes the player taps from |
| Covered | An item with another item on top of it; can't be tapped |
| Face-down | An item whose colour is hidden until it is uncovered |
| Basket | The 5-slot holding area for items with no free line |
| Wash tub | A 1-slot area for cleaning muddy items |
| Continue | Paying coins or watching an ad to keep playing after the basket overflows |
| Scene | The world picture the player restores with stars |
