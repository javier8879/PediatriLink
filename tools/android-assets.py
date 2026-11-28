#!/usr/bin/env python3
"""
Genera los recursos graficos de Android (iconos adaptativos + splash) de las dos apps
MediCitas.

    python3 tools/android-assets.py

Iconos:
  - Paciente: degradado #4f8cff -> #6ee7c8 con la "M" en azul marino
  - Doctor:   degradado #7b5cff -> #4f8cff con la "M" en blanco
"""

import os
import subprocess

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

APPS = {
    "web-paciente": {
        "c1": (79, 140, 255),    # #4f8cff
        "c2": (110, 231, 200),   # #6ee7c8
        "ink": (6, 18, 42),      # #06122a
        "bg": (11, 16, 32),      # #0b1020
    },
    "web-doctor": {
        "c1": (123, 92, 255),    # #7b5cff
        "c2": (79, 140, 255),    # #4f8cff
        "ink": (255, 255, 255),
        "bg": (11, 16, 32),
    },
}


DENSITIES = {
    "mdpi": (48, 108),
    "hdpi": (72, 162),
    "xhdpi": (96, 216),
    "xxhdpi": (144, 324),
    "xxxhdpi": (192, 432),
}


def gradient(size, c1, c2, angle=45):
    """Degradado lineal diagonal sin esquinas blancas (PIL + numpy)."""
    import numpy as np

    t = (np.linspace(0, 1, size)[None, :] + np.linspace(0, 1, size)[:, None]) / 2
    arr = np.zeros((size, size, 3), dtype=np.float64)
    for i in range(3):
        arr[..., i] = c1[i] + (c2[i] - c1[i]) * t
    return Image.fromarray(arr.astype(np.uint8), "RGB").convert("RGBA")


def draw_mark(size, ink, scale=None, canvas=None):
    """Dibuja la 'P' de PediatriLink. scale = factor respecto a 108 unidades."""
    canvas = canvas or size
    unit = scale if scale is not None else canvas / 108.0

    # Caja de la marca: x 30..82, y 24..84 (coordenadas de 108)
    w = (82 - 30) * unit
    h = (84 - 24) * unit
    ox = (canvas - w) / 2 - 30 * unit
    oy = (canvas - h) / 2 - 24 * unit

    def sx(x):
        return x * unit + ox

    def sy(y):
        return y * unit + oy

    layer = Image.new("RGBA", (canvas, canvas), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    # Palo vertical
    draw.rounded_rectangle(
        [sx(30), sy(24), sx(46), sy(84)], radius=4 * unit, fill=ink + (255,)
    )
    # Bucle de la P
    draw.ellipse([sx(40), sy(24), sx(82), sy(60)], fill=ink + (255,))
    # Hueco interior
    draw.ellipse([sx(47), sy(33), sx(67), sy(51)], fill=(0, 0, 0, 0))
    return layer


def rounded_mask(size, radius_ratio=0.22):
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle(
        [0, 0, size - 1, size - 1], radius=int(size * radius_ratio), fill=255
    )
    return mask


def circle_mask(size):
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).ellipse([0, 0, size - 1, size - 1], fill=255)
    return mask


def make_assets(app_dir, cfg):
    res = os.path.join(app_dir, "android", "app", "src", "main", "res")
    if not os.path.isdir(res):
        print(f"  ! {app_dir}/android todavia no existe, se omite")
        return

    # --- iconos ---
    for dens, (legacy, fg) in DENSITIES.items():
        outdir = os.path.join(res, f"mipmap-{dens}")
        os.makedirs(outdir, exist_ok=True)

        bg = gradient(512, cfg["c1"], cfg["c2"])
        icon = bg.copy()
        icon.alpha_composite(draw_mark(512, cfg["ink"]))
        icon.putalpha(rounded_mask(512))
        icon = icon.resize((legacy, legacy), Image.LANCZOS)
        icon.save(os.path.join(outdir, "ic_launcher.png"))

        round_icon = icon.copy()
        round_icon.putalpha(circle_mask(legacy))
        round_icon.save(os.path.join(outdir, "ic_launcher_round.png"))

        # primer plano adaptativo: la 'M' centrada dentro de la zona segura
        fg_layer = draw_mark(fg, cfg["ink"], scale=fg / 108.0 * 0.58)
        fg_layer.save(os.path.join(outdir, "ic_launcher_foreground.png"))

    with open(os.path.join(res, "values", "ic_launcher_background.xml"), "w") as fh:
        fh.write(
            '<?xml version="1.0" encoding="utf-8"?>\n'
            "<resources>\n"
            f'    <color name="ic_launcher_background">#{cfg["c1"][0]:02x}{cfg["c1"][1]:02x}{cfg["c1"][2]:02x}</color>\n'
            "</resources>\n"
        )

    # --- splash ---
    logo = gradient(512, cfg["c1"], cfg["c2"])
    logo.alpha_composite(draw_mark(512, cfg["ink"]))
    logo.putalpha(rounded_mask(512))

    for root, _dirs, files in os.walk(res):
        for f in files:
            if f != "splash.png":
                continue
            path = os.path.join(root, f)
            out = subprocess.run(
                ["identify", "-format", "%w %h", path], capture_output=True, text=True
            ).stdout.split()
            w, h = int(out[0]), int(out[1])
            size = int(min(w, h) * 0.30)
            splash = Image.new("RGBA", (w, h), cfg["bg"] + (255,))
            mark = logo.resize((size, size), Image.LANCZOS)
            splash.alpha_composite(mark, ((w - size) // 2, (h - size) // 2))
            splash.convert("RGB").save(path)

    print(f"  ok {app_dir}: iconos y splash generados")


def main():
    os.makedirs("/tmp/opencode", exist_ok=True)
    for app_dir, cfg in APPS.items():
        make_assets(os.path.join(ROOT, app_dir), cfg)


if __name__ == "__main__":
    main()
