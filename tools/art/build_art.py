#!/usr/bin/env python3
"""Turn Kate's print sheet into the web app's art.

Her PDF holds one board and sixty two finished cards, with every word already
printed on them. The app needs the opposite: her paint with nothing written on
it, so the text and the IQ, EQ and FQ numbers can come from the data files and
be changed without touching a pixel. This script does that cut.

    python3 tools/art/build_art.py

Needs poppler (pdfimages), Pillow and numpy. The results are committed, so
nobody has to run this unless Kate sends new art.
"""
from __future__ import annotations

import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

sys.path.insert(0, str(Path(__file__).resolve().parent))
from lib_clean import chroma, despeckle_foreign, drop_paper, gold_text_mask, inpaint, text_mask
from lib_grid import card_boxes

ROOT = Path(__file__).resolve().parents[2]
PDF = ROOT / "art-source" / "3Q_all_cards.pdf"
OUT = ROOT / "client" / "art"

# Where each thing sits on her sheet, as (page, index) with cards read left to
# right then top to bottom. Index 8 on page 4 is a plain "Engineering" card and
# index 1 on page 8 is "Make a new friend": short words lift away cleanly, which
# is the only reason those two were picked as the blanks.
BACKS = {"project": (2, 0), "class": (2, 1), "research": (2, 2), "social": (2, 3)}
STAR = (2, 4)
FRAME_SOURCES = {
    "project": ((2, 5), None),
    "class": ((4, 8), "green"),
    "research": ((6, 0), "blue"),
    "social": ((8, 1), "purple"),
}
BOARD = (1, 0)
# The slot on her board that reads "project" in gold script. Lifting that one
# word off it gives the cream and gold card the Changing World deck uses.
# Box drawn generously around the bottom left slot, in board pixels.
WORLD_SLOT = (30, 1664, 880, 2470)

CARD_W = 760        # exported card width in pixels
BOARD_W = 1800


def run_pdfimages(pdf: Path, into: Path) -> None:
    if not shutil.which("pdfimages"):
        sys.exit("pdfimages not found. Install poppler-utils, or keep the committed art.")
    subprocess.run(["pdfimages", "-j", "-p", str(pdf), str(into / "page")], check=True)


def load_sheets(tmp: Path) -> dict[int, list[Image.Image]]:
    sheets: dict[int, list[Image.Image]] = {}
    for path in sorted(tmp.glob("page-*.jpg")):
        page = int(path.name.split("page-")[1][:3])
        img = Image.open(path).convert("RGB")
        sheets[page] = [img.crop(b) for b in card_boxes(img)]
    return sheets


def _blobs(mask: np.ndarray) -> list[np.ndarray]:
    """Split a boolean mask into connected patches, with a plain queue walk.
    The masks here hold a handful of blobs, so this stays quick and keeps the
    tool to Pillow and numpy."""
    from collections import deque

    h, w = mask.shape
    seen = np.zeros((h, w), np.int32)
    out: list[np.ndarray] = []
    tag = 0
    for sy, sx in zip(*np.where(mask)):
        if seen[sy, sx]:
            continue
        tag += 1
        q = deque([(int(sy), int(sx))])
        seen[sy, sx] = tag
        while q:
            y, x = q.popleft()
            for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not seen[ny, nx]:
                    seen[ny, nx] = tag
                    q.append((ny, nx))
        out.append(seen == tag)
        if tag > 200:
            break
    return out


def find_pips(blank: Image.Image) -> list[tuple[float, float, float]] | None:
    """Locate the three watercolour circles so the app can print numbers in them.

    They are the only round patches in the lower half of a card that are both
    darker and more colourful than the wash behind them. Finding them by shape
    rather than by a fixed offset means a frame cut from any of Kate's cards
    lines its numbers up correctly."""
    a = np.asarray(blank.convert("RGB")).astype(np.int16)
    h, w = a.shape[:2]
    lum = 0.299 * a[..., 0] + 0.587 * a[..., 1] + 0.114 * a[..., 2]
    ch = chroma(a)
    inner = (slice(int(h * 0.28), int(h * 0.46)), slice(int(w * 0.3), int(w * 0.7)))
    mid = float(np.median(lum[inner]))            # the plain wash in the middle
    mid_chroma = float(np.median(ch[inner]))
    paint = (lum < mid - 35) & (ch > mid_chroma + 10)

    # The pips sit close to the painted border, and on the pink project card
    # they touch it, which would make border and pips one blob. So step the
    # search window inwards until the row of circles comes free of the frame.
    for inset in (0.04, 0.07, 0.10, 0.13, 0.16, 0.19):
        window = np.zeros((h, w), bool)
        window[int(h * 0.46):int(h * 0.97), int(w * inset):int(w * (1 - inset))] = True
        keep = []
        for blob in _blobs(paint & window):
            ys, xs = np.where(blob)
            bw, bh = xs.max() - xs.min() + 1, ys.max() - ys.min() + 1
            if not (h * 0.10 < bh < h * 0.30 and bw > w * 0.12):
                continue
            if blob.sum() < bw * bh * 0.45:          # solid, not a wispy edge
                continue
            keep.append((xs.min(), ys.min(), xs.max(), ys.max()))
        if not keep:
            continue
        # On the social cards the three circles overlap and come back as one
        # blob, so work from the row as a whole: its height is one pip across,
        # and three equal pips are spaced evenly between the two ends.
        x0 = min(k[0] for k in keep); x1 = max(k[2] for k in keep)
        y0 = min(k[1] for k in keep); y1 = max(k[3] for k in keep)
        d = y1 - y0 + 1
        span = x1 - x0 + 1
        if not 2.3 * d < span < 3.8 * d:
            continue
        step = (span - d) / 2
        cy = (y0 + y1 + 1) / 2 / h
        return [(round(float((x0 + d / 2 + i * step) / w), 4), round(float(cy), 4),
                 round(float(d / 2 / w), 4)) for i in range(3)]
    return None


def blank_card(card: Image.Image, hue: str | None, rounds=1800) -> Image.Image:
    if hue:
        card = despeckle_foreign(card, hue)
    return inpaint(card, text_mask(card, erase=18, grow=5), rounds=rounds)


def _gold(a: np.ndarray) -> np.ndarray:
    """Kate's gold leaf, told apart from her pink wash. Both are warm, but the
    gold is far further from its own blue channel than the pink ever gets."""
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    return (r - b > 95) & (g - b > 60)


def _border_points(gold: np.ndarray) -> np.ndarray:
    """Just the card's own painted border.

    Her border is watercolour, so it thins to nothing in places and the raw
    mask comes back in pieces, with a scatter of stray gold elsewhere in the
    box. Growing the mask first bridges the thin places into one ring, and
    keeping only the biggest ring throws the strays away. A single stray pixel
    in a corner would otherwise stretch the bounding box and send the angle
    search to a confident wrong answer."""
    grown = np.asarray(
        Image.fromarray((gold * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(13))
    ) > 127
    blobs = _blobs(grown)
    if not blobs:
        return gold
    biggest = max(blobs, key=lambda b: int(b.sum()))
    return gold & biggest


def deskew_slot(board: Image.Image, box: tuple[int, int, int, int]) -> Image.Image:
    """Lift one project slot off the board and stand it upright.

    Her slots are pinned to the table at an angle. The gold border of the card
    is the biggest piece of gold in this corner, so the work is: find that
    border, then try angles until the border's corners pack into the smallest
    upright rectangle. Rotating a few thousand points is quick, which is why
    this searches the angle on the points rather than on the picture."""
    patch = board.crop(box)
    a = np.asarray(patch.convert("RGB")).astype(np.int16)
    gold = _border_points(_gold(a))
    if gold.sum() < 2000:
        sys.exit("no gold border found in the Changing World slot")
    ys, xs = np.where(gold)
    pts = np.stack([xs - xs.mean(), ys - ys.mean()]).astype(np.float64)

    best = None
    for tenths in range(-450, 451, 2):
        rad = np.radians(tenths / 10)
        c, s_ = np.cos(rad), np.sin(rad)
        rx = pts[0] * c - pts[1] * s_
        ry = pts[0] * s_ + pts[1] * c
        area = (rx.max() - rx.min()) * (ry.max() - ry.min())
        if best is None or area < best[0]:
            best = (area, tenths / 10)
    angle = best[1]

    # PIL turns anticlockwise for a positive angle, and the search measured
    # how far the card is turned anticlockwise, so the two signs agree.
    big = patch.resize((patch.width * 2, patch.height * 2), Image.LANCZOS)
    rot = big.rotate(angle, Image.BICUBIC, expand=True, fillcolor=(255, 255, 255))
    ra = np.asarray(rot.convert("RGB")).astype(np.int16)
    ys, xs = np.where(_border_points(_gold(ra)))
    pad = 6
    print(f"  straightened by {angle:.1f} degrees")
    return rot.crop((max(0, int(xs.min()) - pad), max(0, int(ys.min()) - pad),
                     min(rot.width, int(xs.max()) + pad), min(rot.height, int(ys.max()) + pad)))


def save(img: Image.Image, name: str, width: int) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    h = round(img.height * width / img.width)
    out = img.resize((width, h), Image.LANCZOS)
    out.save(OUT / f"{name}.webp", "WEBP", quality=92, method=6)
    print(f"  {name}.webp  {out.width}x{out.height}  {(OUT / (name + '.webp')).stat().st_size // 1024} KB")


def main() -> None:
    if not PDF.exists():
        sys.exit(f"Kate's sheet is missing: {PDF}")
    with tempfile.TemporaryDirectory() as td:
        tmp = Path(td)
        run_pdfimages(PDF, tmp)
        sheets = load_sheets(tmp)

        manifest: dict[str, dict] = {"frames": {}}
        print("board")
        board = sheets[BOARD[0]][BOARD[1]]
        save(board, "board", BOARD_W)

        print("backs and token")
        for deck, (page, idx) in BACKS.items():
            save(drop_paper(sheets[page][idx]), f"back-{deck}", CARD_W)
        save(drop_paper(sheets[STAR[0]][STAR[1]]), "star", 420)

        print("blank frames")
        for deck, ((page, idx), hue) in FRAME_SOURCES.items():
            blank = blank_card(sheets[page][idx], hue)
            pips = find_pips(blank)
            if pips is None:
                sys.exit(f"could not find the three pip circles on the {deck} frame")
            save(drop_paper(blank), f"frame-{deck}", CARD_W)
            manifest["frames"][deck] = {
                "aspect": round(blank.width / blank.height, 4),
                "pips": [{"x": x, "y": y, "r": r} for x, y, r in pips],
            }

        print("changing world frame, cut from the board")
        slot = deskew_slot(board, WORLD_SLOT)
        # Her slot sits at forty five degrees, so straightening it leaves a
        # sliver of the pink table along two edges. A small trim takes that
        # off without eating into the painted border.
        trim = round(min(slot.width, slot.height) * 0.022)
        slot = slot.crop((trim, trim, slot.width - trim, slot.height - trim))
        world = inpaint(slot, gold_text_mask(slot), rounds=2600)
        save(drop_paper(world), "frame-world", CARD_W)
        manifest["frames"]["world"] = {"aspect": round(world.width / world.height, 4), "pips": []}

        (OUT / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
        print(f"\nwrote {OUT}")


if __name__ == "__main__":
    main()
