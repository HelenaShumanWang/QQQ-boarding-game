"""Find card bounding boxes on a scanned sheet by projecting ink onto each axis."""
import numpy as np
from PIL import Image

WHITE = 247  # anything brighter than this on all channels counts as paper


def ink_mask(img: Image.Image, white: int = WHITE) -> np.ndarray:
    a = np.asarray(img.convert("RGB")).astype(np.int16)
    return (a < white).any(axis=2)


def bands(flags: np.ndarray, min_run: int, gap: int) -> list[tuple[int, int]]:
    """Group True runs in a 1D boolean array, merging runs closer than `gap`."""
    out: list[list[int]] = []
    start = None
    for i, v in enumerate(flags):
        if v and start is None:
            start = i
        elif not v and start is not None:
            out.append([start, i])
            start = None
    if start is not None:
        out.append([start, len(flags)])
    merged: list[list[int]] = []
    for b in out:
        if merged and b[0] - merged[-1][1] <= gap:
            merged[-1][1] = b[1]
        else:
            merged.append(b)
    return [(a, b) for a, b in merged if b - a >= min_run]


def card_boxes(img: Image.Image, min_side=250, gap=40, density=0.02):
    """Return (left, top, right, bottom) boxes for each card on the sheet."""
    m = ink_mask(img)
    h, w = m.shape
    rows = bands(m.sum(axis=1) > w * density, min_side, gap)
    boxes = []
    for top, bottom in rows:
        strip = m[top:bottom]
        cols = bands(strip.sum(axis=0) > (bottom - top) * density, min_side, gap)
        for left, right in cols:
            sub = m[top:bottom, left:right]
            ys = np.where(sub.any(axis=1))[0]
            xs = np.where(sub.any(axis=0))[0]
            if len(ys) == 0 or len(xs) == 0:
                continue
            boxes.append((left + int(xs[0]), top + int(ys[0]),
                          left + int(xs[-1]) + 1, top + int(ys[0]) + int(ys[-1] - ys[0]) + 1))
    return boxes
