# Kate's art, and how it gets into the app

All the artwork in 3Q is Kate's. The app does not draw anything itself. What it
does is take her painted cards and lift the printed words off them, so the
titles and the IQ, EQ and FQ numbers can come from `data/*.json` and be changed
without anybody opening an image editor.

**Keep this private.** Her paint lives in two places in this repo:
`art-source/3Q_all_cards.pdf`, which is her original print sheet, and
`client/art`, which is what the app serves. Neither belongs on a public host.
See the top of the [README](../README.md).

## What is in client/art

| file | what it is |
| --- | --- |
| `board.webp` | the whole board |
| `frame-class.webp`, `frame-research.webp`, `frame-social.webp`, `frame-project.webp` | a blank card of each kind, with the words taken off |
| `frame-world.webp` | the cream and gold Changing World card |
| `back-class.webp`, `back-research.webp`, `back-social.webp`, `back-project.webp` | the card backs |
| `star.webp` | the gold star |
| `manifest.json` | the shape of each frame, and where its three circles sit |

`manifest.json` is the piece that ties art to data. For every frame it records
the aspect ratio and the centre and radius of the three watercolour circles, as
fractions of the card's width and height. The app reads those positions and
prints the numbers from `data/` into them. Nothing in the app has a pixel
measurement hard coded, so a frame cut from a different card still lines its
numbers up correctly.

## The problem this solves

Kate's PDF holds the board and sixty two finished cards, and every one of them
already has its words printed on it. "Group Lab Report", "8IQ", "5EQ", "7FQ",
all painted and typeset together.

That is exactly backwards for an app. If the words are in the picture, then
changing a project from 8 IQ to 4 IQ means editing an image, and the whole point
of keeping the numbers in `data/` is that the team can change them between
playtests in a text editor.

So the pipeline makes the opposite thing: Kate's paint with nothing written on
it. One blank frame per deck, reused for every card in that deck, with the words
drawn over the top by the browser.

## The pipeline, in plain language

It is `tools/art/build_art.py`, with the image work in `tools/art/lib_clean.py`
and `tools/art/lib_grid.py`. Here is what it does, step by step.

### 1. Pull the eight sheets out of the PDF

Her PDF is eight pages, and each page holds one full page picture at 300 dpi,
2480 by 3508 pixels. `pdfimages` pulls those pictures out as they are, with no
resampling, so the pipeline starts from exactly what Kate exported.

### 2. Find each card on the sheet

`lib_grid.py` does this the simple way. It marks every pixel that is not paper
white, adds those marks up along each row to find the horizontal bands of cards,
then adds them up along each column inside a band to find the individual cards.
Cards come out numbered left to right, then top to bottom.

### 3. Take the words off one chosen card per deck

This is the interesting bit, and it is in `lib_clean.py`.

Her lettering is dark, thin and sits on a smooth wash of colour. So:

* **Guess the paint underneath.** Run a grey max filter over the card. A max
  filter keeps the brightest pixel in a window, which wipes the thin dark
  strokes out entirely and leaves a good estimate of what the wash would look
  like with no type on it.
* **Anything much darker than that estimate is text.** That is the first gate.
* **Anything coloured is not text.** That is the second gate, and it is the one
  that saves the artwork. Kate's ink is neutral grey, about 11 on a 0 to 255
  colourfulness scale, while her thinnest paint is still well above 60. The
  three pip circles have rims every bit as dark as a letter stroke, but they are
  green, blue, purple or pink, so the colour gate lets them through untouched.
* **Fill the holes by relaxing towards the paint around them.** Rather than
  smear an average colour across the gap, the fill repeatedly replaces each
  masked pixel with the average of its four neighbours, which is solving
  Laplace's equation over the hole. That matches the slope of the surrounding
  wash, so a hole in the middle of a gradient comes out as a continuation of the
  gradient rather than as a flat patch.

One other small cleanup happens first. Kate's print layout puts a pink card next
to a green one, and a little pink bleeds across. On a green or a blue card those
stray pale pixels read as dirt, so pale off-hue specks are put back to paper
white before the text comes off.

### 4. Find the three circles by shape

The app needs to know where to print the numbers, and it should not be a fixed
offset, because then a frame cut from a different card would be wrong.

So `find_pips` looks for them. In the lower half of the card, it finds patches
that are both darker and more colourful than the wash behind them, keeps the
ones that are the right size and solid rather than wispy, and checks that the
row of them is between 2.3 and 3.8 times as wide as it is tall, which is what
three circles in a row looks like.

Two awkward cases get special handling. On the pink project card the circles
touch the painted border, which would make border and circles one single blob,
so the search window steps inwards a little at a time until the row comes free.
On the social cards the three circles sit so close together that they come back
as one blob, so rather than measure each one, it takes the row as a whole: the
row's height is
one circle across, and three equal circles are spaced evenly between the two
ends.

If it cannot find three circles, the script stops rather than writing out a
frame the app would print numbers onto the wrong part of.

### 5. Cut the card out of the page

A card on a scan is surrounded by white paper, and Kate's watercolour edges are
deliberately ragged. A rectangular crop would put a hard white box behind every
card and throw that edge away.

So `drop_paper` floods inwards from the four corners through the paper white
pixels and makes everything it reaches transparent. Paper that is enclosed by
paint, such as the pale middle of a card, is never reached and stays. The result
is a card with its real outline, feathered very slightly so the edge is not
jagged.

### 6. Make the Changing World frame out of the board

Kate has not drawn the Changing World cards yet. But her board has project slots
painted on it in cream and gold, with the word "project" hand lettered in gold
script, and that is a lovely frame for them.

Her board slots are pinned to the table at an angle, so the slot has to be
straightened first. `deskew_slot` finds the gold border of the slot, which is
the largest patch of gold in that corner, then tries angles in tenth of a degree
steps and keeps the one where the border's points pack into the smallest upright
rectangle. That is the angle that puts the card straight. It prints how far it
turned it, so you can sanity check the result.

Then the gold lettering comes off. The neutral colour test from step 3 is no use
here, because the writing is gold and the card is cream, so this one runs the
other way round: inside a tight inset, the saturated strokes are the writing and
the pale cream is the card. Same hole filling as before.

## Which card each blank frame came from

Short words lift away more cleanly than long ones, so the frames were cut from
the plainest cards on each sheet.

| frame | sheet | card |
| --- | --- | --- |
| class | 4 | the plain **Engineering** card, 1 IQ |
| research | 6 | **Breakthrough!**, 4 IQ and 1 FQ |
| social | 8 | **Make a new friend**, 1 EQ and 3 FQ |
| project | 2 | **Group Lab Report**, 8 IQ, 5 EQ, 7 FQ |
| world | 1 | a project slot on the board, straightened and de-lettered |

## Running it again

**You do not need to.** The results are committed in `client/art`, so the app
works out of the box and nobody has to install anything.

You only need this if Kate sends new art. Put the new PDF at
`art-source/3Q_all_cards.pdf` and run:

```sh
python3 tools/art/build_art.py
```

It needs three things that are not in this repo:

* **poppler**, for the `pdfimages` command. On a Mac, `brew install poppler`. On
  Ubuntu, `sudo apt install poppler-utils`.
* **Pillow** and **numpy**, via `pip install Pillow numpy`.

It takes a couple of minutes, mostly in the hole filling, and prints each file
as it writes it.

If the new sheets have cards in different places, the `(page, index)` numbers at
the top of `build_art.py` are what you change. They are the only part of the
script that knows anything about Kate's particular layout.

## A much better option, if Kate can do it

Everything above is careful guesswork at what was underneath the type. It is
good, but it is still a repair.

**If Kate can export the frames from Canva with no text on them at all, those
are strictly better.** No guessing, no filling, no risk of a faint ghost where a
descender used to be. To use them:

1. Export one blank card per deck as a PNG or WebP, at roughly 760 pixels wide,
   with a transparent background if Canva will do it.
2. Save them over `client/art/frame-class.webp` and friends.
3. Update the matching entry in `client/art/manifest.json` with the new aspect
   ratio, and the centre and radius of the three circles as fractions of the
   card's width and height. If the new frames match the old layout, the numbers
   already in there will be close enough to start with and you can nudge them
   until the numbers sit right.

The board, the backs and the star are untouched photographs of her work, so they
need nothing. It is only the four frames that are repaired, and only those four
would be worth replacing.
