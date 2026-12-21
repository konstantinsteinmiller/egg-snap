"""Repaint the face of the painted button slab, keeping its wood rim, gloss and ink.

The face is found by comparing the gold slab with its red twin (btn-danger was
recoloured from it, face only): every pixel the two differ in is face. The
face's own light (value) is kept, so the gloss streak and the shading stay; its
colour is mapped onto a two-stop ramp.

    python scripts/art/slab-faces.py

ui-todo round 2 (21 Dec 2026):
  UIA-02  btn-walnut(-sm)  the one secondary tone: polished walnut, cream text
  UIA-07  btn-danger(-sm)  a darker brick red for the destructive reset
"""
import numpy as np
from PIL import Image

UI = 'public/images/snap/ui/'


def load(n):
    return np.asarray(Image.open(UI + n + '.webp').convert('RGBA')).astype(np.float32)


def face_mask(gold, red):
    d = np.abs(gold[..., :3] - red[..., :3]).sum(-1)
    return np.clip((d - 18) / 40, 0, 1)


def ramp(value, dark, light, gamma=1.0):
    t = np.clip(value, 0, 1) ** gamma
    dark = np.array(dark, np.float32)
    light = np.array(light, np.float32)
    return dark + (light - dark) * t[..., None]


def repaint(base, mask, dark, light, gamma=1.0, lift=0.0):
    rgb = base[..., :3]
    v = rgb.max(-1) / 255.0
    # the gold face runs ~0.55..1.0 in value; stretch it to the full ramp, gloss on top
    t = np.clip((v - 0.5) / 0.5 + lift, 0, 1)
    col = ramp(t, dark, light, gamma)
    # the gloss streak is near white: keep it a soft cream highlight
    gloss = np.clip((rgb.min(-1) / 255.0 - 0.72) / 0.2, 0, 1)[..., None]
    col = col * (1 - gloss * 0.6) + np.array([246, 230, 200], np.float32) * gloss * 0.6
    m = mask[..., None]
    out = base.copy()
    out[..., :3] = rgb * (1 - m) + col * m
    return out


def save(arr, name):
    Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGBA').save(UI + name + '.webp', 'WEBP', quality=92, method=6)
    print(UI + name + '.webp')


for size in ['', '-sm']:
    gold = load('btn-primary' + size)
    red = load('btn-danger' + size)
    m = face_mask(gold, red)
    save(repaint(gold, m, (40, 22, 12), (138, 88, 52), gamma=1.15), 'btn-walnut' + size)
    save(repaint(gold, m, (70, 16, 9), (168, 52, 34), gamma=1.1), 'btn-brick' + size)
