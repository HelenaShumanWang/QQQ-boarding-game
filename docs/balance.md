# Does 3Q finish?

Short answer: at Kate's numbers as written, almost never. Two games in a hundred
reach three stars, and with the discard pile left out of play, none do. The
reason is not that the game is too long. It is that the decks hand out one thing
and the projects ask for another.

This file is the evidence. Everything in the first two sections is arithmetic on
the data files. Everything in the tables is measured by playing the shipped
rules with the bot in `shared/engine/bot.js`, four bots per game. Everything in
the last section is a judgement, and is labelled as one.

## The supply does not match the demand

Add up every experience card in the game. Forty five cards holding 103 points:

| | IQ | EQ | FQ | total |
| --- | --- | --- | --- | --- |
| **The whole deck pays out** | 63 | 15 | 25 | 103 |
| **as a share** | 61% | 15% | 24% | |

Now add up what the twelve project cards ask for at Kate's numbers, and take the
average of one project:

| | IQ | EQ | FQ |
| --- | --- | --- | --- |
| **One project asks for, on average** | 7.8 | 5.3 | 7.7 |
| **as a share** | 38% | 25% | 37% |

So the deck pays out mostly IQ, and the projects want a roughly even split of
all three.

Divide the supply by what one project asks for, and you get how many projects'
worth of each stat exist in the whole game:

| | IQ | EQ | FQ |
| --- | --- | --- | --- |
| **Projects the deck can cover** | 8.0 | 2.9 | 3.3 |

There is plenty of IQ. There is enough EQ in the entire game for roughly three
projects, and enough FQ for roughly three.

A player needs **three** finished projects to win, and all four players are
drawing from the same three decks. The EQ and the FQ for one person's three
projects is more or less every point of EQ and FQ in the box, and three other
people are reaching for it too. The table runs dry.

## The second reason, which matters just as much

A card put into a project is **stuck there until that project is finished**.

Four projects sit on the table at once. Cards spread across four unfinished
projects are gone from the game. They are not in anybody's hand, they are not in
a deck, and they are not in a discard pile where the reshuffle could bring them
back.

This is why turning the reshuffle on does not rescue Kate's numbers on its own.
The reshuffle only returns cards from projects that have **already** finished,
and at Kate's numbers hardly anything finishes, so there is nothing to return.
The setting only starts earning its keep once projects begin completing.

## What happens when you play it

200 games per setting. Four bots, three stars to win, discard piles shuffled
back in when a deck runs out.

| setting | ended | median rounds | median projects | shared wins |
| --- | --- | --- | --- | --- |
| Kate's numbers | 2% | 9.5 | 0 | 41% |
| all at 80% | 49% | 8 | 4 | 68% |
| all at 70% | 79% | 7 | 5 | 72% |
| all at 60% (the short game) | 94% | 6 | 5 | 76% |
| all at 50% | 100% | 5 | 5 | 67% |
| EQ halved only | 22% | 9 | 2 | 57% |
| EQ halved and FQ at 60% | 98% | 7 | 5 | 76% |
| EQ at 35% and FQ at 40% | 100% | 6 | 5 | 75% |

That is the output of `node tools/simulate.js --games 200`, which prints exactly
these rows.

How to read the columns:

* **ended** is the share of games where somebody actually reached three stars.
  Everything else hit the forty round safety net with nobody there yet.
* **median rounds** counts only the games that ended, so it is "when a game
  ends, how long did it take".
* **median projects** is across all 200, finished or not. A median of 0 at
  Kate's numbers means that in most games, **not one project on the whole table
  ever got completed**.
* **shared wins** is the share of games whose top spot was held by more than one
  player. Read this one carefully at the top row. Where a setting mostly ends,
  it means what you expect: two partners crossed three stars on the same
  project. Where a setting mostly does not end, it is counting the tie recorded
  when the round limit stopped the game, and at Kate's numbers that is usually a
  tie on nothing at all. So the 41% in the first row is not the same kind of
  number as the 76% in the fourth.

### With the reshuffle turned off

Set "shuffle the discards back in" to off and a deck that runs out stays out.

| setting | ended | median projects |
| --- | --- | --- |
| Kate's numbers | 0% | 1 |
| all at 60% (the short game) | 1% | 2 |

Not nearly, not sometimes. The reshuffle is doing real work, and the game as
written needs it.

### A note on repeating these

Each figure comes from one run of 200 games. Running again with different seeds
moves every percentage by a few points, and the small ones move most, because 2%
of 200 games is four games. The ordering of the rows and the size of the gaps
between them are stable. The exact digits are not. If you want tighter numbers,
run more games. The seeds are derived from the setting name, so re running the
same sweep on the same data gives the same table every time.

## What we think this means

Everything above is measurement. Everything here is our reading of it, and you
should feel free to disagree.

**"EQ halved and FQ at 60%" is the interesting one.** It leaves Kate's IQ
numbers completely untouched and only corrects the mismatch with what the decks
actually hand out, and it finishes almost as reliably as cutting everything to
60%. It is not "make the game smaller". It is "make the ask match the supply".
That is why it ships in the app as **"Kate's numbers, balanced mix"**, and it is
what we would play at the next session.

**Halving EQ on its own is not enough.** This is worth knowing, because the
rules doc guesses EQ is the whole problem. It is not. EQ halved only takes you
from 2% to 22%, because FQ is short too, with only about 3.3 projects' worth in
the game. Fix one and the other becomes the wall. You can see it happen in the
last column of the sweep: halving EQ moves the stat that projects are waiting on
from a spread of all three to 83% FQ. The "easier EQ" setting is in
the app so you can see this for yourselves rather than take our word for it.

**Shared wins are common at every setting, and that is structural.** Both
partners take a star from the same project, so two people often land on their
third star in the same instant. There is no clever tie break that makes this
rare. The rules doc calls winning together a feature, so the app keeps it as the
default, and offers "one winner, not two" (`tieBreak: 'finisher'`) for anybody
who wants a single name at the end.

**There is a better fix than shrinking projects, and it is a design job, not a
software one.** The gap is EQ and FQ on the experience cards. You could put EQ
and FQ onto cards that currently only carry IQ, or add the fourth deck the rules
doc wonders about and make it the EQ and FQ deck. Either closes the gap from the
supply side and leaves every project card exactly as Kate drew it. The app
cannot make that call for you. What the numbers can tell you is precisely where
the hole is: roughly three projects' worth of EQ and three of FQ, against a game
that needs far more of both.

## Running it again

```sh
node tools/simulate.js
```

About half a minute. It plays its own sweep of settings and prints a row for
each, plus one extra column the tables above leave out: **which stat a project
was still waiting on right before it was finished**. A high EQ share there means
EQ was the bottleneck in the games that did finish.

The flags, as they behave today:

| flag | what it does |
| --- | --- |
| `--games 500` | how many games per setting. 200 by default. |
| `--csv runs.csv` | one row per game, for a spreadsheet. |
| `--size balanced` | run one of the project sizes from `data/settings.json` by its key: `kate`, `balanced`, `easier-eq` or `short`. |
| `--scale 0.6` | run one made up size, every stat at the same multiplier. |
| `--eq 0.5 --fq 0.6` | run one made up size with a multiplier per stat. Any stat you leave out stays at 1. |
| `--reshuffle false` | decks that run out stay out. On by default. |

Every row in the table above comes out of the plain `node tools/simulate.js`
sweep, including the one that ships as the recommended setting, so nothing here
needs a script of your own to reproduce.

**The simulator plays the shipped rules with the shipped bot.** It imports the
same `shared/engine/game.js` the app runs and reads the same `data/*.json`. So
the moment you change a number in `data/`, these results change too. Edit a
project card, run the sweep, and see what it did. That is the whole point of it.

The bot is a plain, sensible player: it works out which deck feeds what its
project is short of, it keeps feeding one project rather than spreading cards
over two, and it plays cards when they are worth at least as much as they waste.
It does not bluff, hoard or read the table. Real people will do better than it
in some ways and much worse in others, so treat these numbers as the shape of
the problem rather than as a prediction of your Tuesday evening.
