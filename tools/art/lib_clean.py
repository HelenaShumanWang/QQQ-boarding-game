"""Lift printed text off Kate's watercolour cards, leaving a blank frame.

Her text is dark, thin and sits on a smooth wash, so a grey max filter wipes the
strokes out and gives a clean estimate of the paint underneath. Everything that
is much darker than that estimate is text. The holes are then filled by solving
Laplace's equation over them, which matches the slope of the surrounding wash
rather than smearing an average across it.
"""
from __future__ import annotations

import numpy as np
from PIL import Image, ImageFilter


def _gray(a: np.ndarray) -> np.ndarray:
    return 0.299 * a[..., 0] + 0.587 * a[..., 1] + 0.114 * a[..., 2]


def chroma(a: np.ndarray) -> np.ndarray:
    """How colourful a pixel is, in plain 0..255 units. Kate's ink is neutral
    (about 11) and her thinnest paint is still well above 60, so this one
    number tells type apart from watercolour at any brightness."""
    return a.max(axis=2) - a.min(axis=2)


def text_mask(img: Image.Image, inset=0.06, erase=22, grow=4, window=25,
              max_chroma=38) -> np.ndarray:
    """True where printed text sits. Two gates: darker than the paint around it,
    and neutral in colour. The colour gate is what saves the pip circles, whose
    rims are just as dark as a letter stroke but are green, blue, purple or pink."""
    g = img.convert("L")
    bg = g.filter(ImageFilter.MaxFilter(window))
    diff = np.asarray(bg).astype(np.int16) - np.asarray(g).astype(np.int16)
    a = np.asarray(img.convert("RGB")).astype(np.int16)
    m = (diff > erase) & (chroma(a) < max_chroma)
    h, w = m.shape
    box = np.zeros_like(m)
    box[int(h * inset):int(h * (1 - inset)), int(w * inset):int(w * (1 - inset))] = True
    m &= box
    if grow:
        m = np.asarray(
            Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(grow * 2 + 1))
        ) > 127
    return m


def gold_text_mask(img: Image.Image, inset=0.12, erase=26, min_chroma=52,
                   grow=6, window=29) -> np.ndarray:
    """The same idea as text_mask, turned the other way round.

    Her hand lettering on the board slots is gold on cream, so the neutral
    test that finds her black serif is no use. What still holds is that the
    writing is darker than the paint around it, and that it is more colourful
    than the cream it sits on. Neither test alone works, because her wash is
    gold too and has its own soft shadows, but together they find the strokes
    and leave the painting alone."""
    g = img.convert("L")
    bg = g.filter(ImageFilter.MaxFilter(window))
    diff = np.asarray(bg).astype(np.int16) - np.asarray(g).astype(np.int16)
    a = np.asarray(img.convert("RGB")).astype(np.int16)
    m = (diff > erase) & (chroma(a) > min_chroma)
    h, w = m.shape
    box = np.zeros_like(m)
    box[int(h * inset):int(h * (1 - inset)), int(w * inset):int(w * (1 - inset))] = True
    m &= box
    if grow:
        m = np.asarray(
            Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(grow * 2 + 1))
        ) > 127
    return m


def inpaint(img: Image.Image, mask: np.ndarray, rounds=900) -> Image.Image:
    """Fill the masked pixels by relaxing towards the average of their
    neighbours, coarse grid first so the fill reaches the middle of thick strokes."""
    a = np.asarray(img.convert("RGB")).astype(np.float32)
    out = a.copy()
    # Seed the holes with a blurred version of the plate so relaxation starts close.
    seeded = np.asarray(
        Image.fromarray(np.where(mask[..., None], 255, a).astype(np.uint8))
        .filter(ImageFilter.GaussianBlur(14))
    ).astype(np.float32)
    out[mask] = seeded[mask]
    for _ in range(rounds):
        nb = np.empty_like(out)
        nb[1:-1, 1:-1] = (out[:-2, 1:-1] + out[2:, 1:-1] + out[1:-1, :-2] + out[1:-1, 2:]) * 0.25
        nb[0] = out[0]; nb[-1] = out[-1]; nb[:, 0] = out[:, 0]; nb[:, -1] = out[:, -1]
        out[mask] = nb[mask]
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))


def _outside(paper: np.ndarray) -> np.ndarray:
    """The paper that is outside the card.

    A walk inwards from the edge of the crop. Anything white that the walk can
    reach is page; anything white it cannot reach is a pale part of the
    painting, which must stay. Written out here rather than handed to Pillow's
    flood fill, which quietly does nothing on a mask built this way and leaves
    every card with a white rectangle around it."""
    from collections import deque

    h, w = paper.shape
    seen = np.zeros((h, w), bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if paper[y, x] and not seen[y, x]:
                seen[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if paper[y, x] and not seen[y, x]:
                seen[y, x] = True
                q.append((y, x))
    while q:
        y, x = q.popleft()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w and paper[ny, nx] and not seen[ny, nx]:
                seen[ny, nx] = True
                q.append((ny, nx))
    return seen


def drop_paper(img: Image.Image, feather=1.4, white=243) -> Image.Image:
    """Cut the card out of the page, so the ragged watercolour outline is the
    edge of the card rather than a white rectangle around it."""
    a = np.asarray(img.convert("RGB")).astype(np.int16)
    paper = (a > white).all(axis=2)
    outside = _outside(paper)
    alpha = Image.fromarray(np.where(outside, 0, 255).astype(np.uint8), "L")
    if feather:
        alpha = alpha.filter(ImageFilter.GaussianBlur(feather))
    rgba = img.convert("RGBA")
    rgba.putalpha(alpha)
    return rgba


def despeckle_foreign(img: Image.Image, keep: str, strength=12, light=184) -> Image.Image:
    """Kate's sheets carry a little pink bleed from the neighbouring card in her
    layout. On a green or blue card those stray pixels read as dirt, so pale
    off-hue specks go back to paper white."""
    a = np.asarray(img.convert("RGB")).astype(np.int16)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    lum = _gray(a)
    if keep == "green":
        foreign = (r - g > strength) & (lum > light)
    elif keep == "blue":
        foreign = (r - b > strength) & (lum > light)
    elif keep == "purple":
        foreign = (r - b > strength) & (g > b) & (lum > light)
    else:
        return img
    out = a.copy()
    out[foreign] = 255
    return Image.fromarray(out.astype(np.uint8))
