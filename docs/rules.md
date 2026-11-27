# How 3Q plays

This is the game as the app actually deals it, which is the rules doc with every
open question settled one way or another so that software can run it. Where the
rules doc left a choice open, the app either picked something and made it a
setting you can change, or picked something and left it alone. The last section
says which is which.

## What you are trying to do

Three gold stars.

You get a star every time a project next to you is finished. The catch is that
you cannot finish one on your own, and the person who shares it with you gets a
star at exactly the same moment.

## Setting up

Four players sit in a circle. Between every pair of neighbours there is one
project, so there are four projects on the table and every player can reach the
two beside them.

```
                 player 1
       project A          project B
  player 0                       player 2
       project D          project C
                 player 3
```

Player 0 shares project D with player 3 and project A with player 1. Player 1
shares project A with player 0 and project B with player 2, and so on round the
table.

Three decks sit in the middle:

* **Class**, in green. Eighteen cards, almost all IQ.
* **Research**, in blue. Fifteen cards, mostly IQ with a little FQ.
* **Social**, in purple. Twelve cards, and nearly all of the EQ in the game.

The three Changing World cards are shuffled into those decks at random, so
nobody knows which deck is about to change the world.

Everybody starts with three cards, one from each deck.

## A turn

A turn is two steps, in this order.

### Step one: draw one card

Tap one of the three decks. Work out which deck feeds what your project is short
of, then draw from it. You get exactly one card.

The card goes into your hand, with three exceptions:

* A card worth nothing in all three stats is read out and thrown away. Its words
  still happen, though. "Writer's block" is worth nothing and still skips your
  next turn.
* A card with its own instruction makes you do that thing now, before you can go
  on.
* A Changing World card is not a card you keep. See below.

### Step two: put cards into one project

Drag a card onto a project, or tap the card and then tap the project. You can
reach the two projects beside you and no others.

Put in as many cards as you like, but **all into the same project**. Once you
have chosen a project this turn, the other one is closed to you until next turn.

Each project shows what it still wants in IQ, EQ and FQ. When all three are met
or passed, the project is finished.

Then end your turn, and the next player goes clockwise.

You can also end your turn having put in nothing at all. Holding cards back
until you can finish something in one go is a real move, and often the right
one.

## Finishing a project

The moment a project has all the IQ, EQ and FQ it asked for:

* **Both players who share it take a gold star.** The one who placed the last
  card and the one on the other side. There is no difference between them.
* Any points over what it asked for are wasted. The app counts this up, because
  Kate flagged it as a real decision at the table.
* The cards in it go to the discard piles, where they can come round again.
* A fresh project is dealt into the empty space straight away. You cannot pour
  more cards into that one this turn. Your one project for the turn is spent.

First player to three stars wins.

## The two players who share a project

This is the part that makes 3Q what it is, so it is worth saying plainly.

Every project has exactly two owners, the players on either side of it. Both of
them can put cards in. Both of them get a star when it is done. Neither of them
can do it alone, because the game is long and the decks are thin.

That also means you are in two partnerships at once, one on each side, and they
are pulling you in different directions. The player across the table shares
nothing with you at all.

## Changing World cards

There are three of them, shuffled in among the ordinary cards. Drawing one is
not your draw for the turn. It happens to the whole table, and then **you draw
again** and your turn carries on as normal.

| Card | What happens |
| --- | --- |
| **Trade Day** | Every player may swap one card with the player across from them. Either side can decline, and then that pair does not trade. |
| **AI Boom** | Every player discards one class card. Anybody holding no class card is simply skipped. |
| **Campus Festival** | Every player draws one social card. |

For Trade Day and AI Boom the app waits for everybody to answer, not just the
player whose turn it is, so all four of you are doing something at once.

## The cards that do something

Most cards are just numbers. Five are not.

| Card | Deck | What it does |
| --- | --- | --- |
| **Writer's block** | Research | Skip your next turn. It is worth nothing, so it is thrown away as soon as it is read. |
| **Go through a breakup** | Social | Skip your next turn. Also worth nothing. |
| **Bail on a hangout to do work** | Research | Discard one social card of your choice. If you have no social card, nothing happens. |
| **Stay up too late and sleep through class** | Social | Discard a class card of your choice. If you have none in hand, the next class card you draw goes straight to the discard pile instead. It is worth 2 EQ and 2 FQ, so it is a good card with a bill attached. |
| **Get distracted**, **Sit at your computer but get distracted**, **Someone in the library isn't using headphones & you can't focus** | Research | Worth nothing at all. Drawn, read, thrown away. That was your draw. |

## How the game ends

The game ends the moment somebody reaches three stars.

**Two people often reach it at the same time**, because a single project hands
out two stars. When that happens they share the win, and the app says so. The
rules doc treats winning together as a feature rather than a problem, so that is
the default. There is a setting called "one winner, not two" that gives the win to
whoever placed the last card instead.

If forty rounds go by and nobody has three stars, the app stops the game and
records it as unfinished, with whoever has the most stars on top. This is not
really a rule of the game. It is a safety net, and at Kate's numbers it fires a
lot. That is what [docs/balance.md](balance.md) is about.

## The settings you can change before a game starts

Both the pass-and-play setup screen and the online lobby show the same list.

| Setting | What it does |
| --- | --- |
| **Kate's numbers** | The project cards exactly as written. The default. |
| **Kate's numbers, balanced mix** | IQ exactly as Kate wrote it, EQ halved and FQ at 60 percent, so what projects ask for matches what the decks hand out. |
| **Kate's numbers, easier EQ** | IQ and FQ as written, EQ halved. |
| **Short game** | Every project costs 60 percent as much. |
| **Stars needed to win** | Three by default. Anything from one to five. |
| **Shuffle the discards back in** | On by default. With it off, a deck that runs out stays out. |
| **One winner, not two** | Off by default. Turning it on breaks a shared win in favour of whoever placed the last card. |

All the numbers behind these live in `data/`, as plain JSON. Change a number
there and the game changes. No code involved.

## Open questions from the rules doc

The rules doc ends with a list of things the four of you had not settled. Here
is where each one stands now.

### Answered, and now a setting you can change

**How do you win?** Three stars, and the app lets you set it anywhere from one
to five. Kate's note in the doc leans towards a star count rather than a race to
a fixed round, and that is what got built.

**Who shares the win when two people finish together?** Both of them, by
default. The doc calls winning together a feature, so that is what ships. If you
want to test the other way, "one winner, not two" gives it to whoever placed the
last card.

**What should projects cost?** This is the one the app can really help with.
Four size settings ship, and the simulator plays hundreds of games at each so
you can argue from numbers. See [docs/balance.md](balance.md). The short answer
is that Kate's numbers as written almost never finish, and "Kate's numbers,
balanced mix" fixes it while leaving her IQ values exactly alone.

**Is EQ too hard to get?** Yes, and the "easier EQ" setting lets you play that
hunch. But the simulator says the hunch is only half right: halving EQ on its own
still only finishes about one game in five, because FQ is short too. This one is
answered more completely than the doc expected.

**Is winning together too easy?** Measured rather than argued. Shared wins
happen in most finished games at every setting the simulator tried. Whether that
is too easy is a taste question the numbers cannot settle, but at least you now
know how often it happens, and "one winner, not two" is there if you decide it is.

### Still open, and not something a setting can answer

**Neighbours only, or can you help anyone?** The app plays neighbours only. It
is baked into the board and into the code, because it is what makes the two
partnerships pull against each other. Changing it would be a real rewrite, not a
setting.

**How many Changing World cards should there be?** Three ship, which is what the
doc describes. Adding more is a matter of adding them to
`data/changing-world-cards.json`, and the engine will shuffle them in and play
them, as long as they use an effect it already knows: everyone draws, everyone
discards, trade across, skip a turn, or discard from hand. A genuinely new kind
of effect needs code.

**The goal cards idea.** Not built. Nothing in the app points towards it yet, so
this one is still entirely yours.

**Should there be a fourth deck?** Not built, but the balance numbers say
exactly where a fourth deck would earn its place. The decks hand out 61 percent
IQ, 15 percent EQ and 24 percent FQ, while the projects want roughly a third of
each. A fourth deck heavy in EQ and FQ would close that gap without shrinking a
single project. So would simply adding EQ and FQ to the experience cards that
already exist. Either is a better fix than making projects smaller, and the app
cannot choose for you.
