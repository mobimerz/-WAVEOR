# Paints the home page sky (moon, nebulae, stars, rock) and prepares the logo for laying over it.
# Run from the store folder: python scripts/cosmos.py
import sys
import numpy as np
from PIL import Image, ImageFilter

rng = np.random.default_rng(11)
TALL = "tall" in sys.argv
CLOUDS = "clouds" in sys.argv  # python scripts/cosmos.py clouds
W, H = (1000, 2160) if TALL else (1200, 1200) if CLOUDS else (2400, 1350)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
BLACK, PURPLE, BLUE, SILVER, ICE = [np.array(c, np.float32) / 255 for c in
    ([5, 5, 9], [139, 37, 255], [39, 107, 255], [200, 203, 212], [245, 245, 255])]


def noise(cells):
    small = rng.random((max(2, int(cells * H / W) + 1), cells + 1)).astype(np.float32)
    return np.asarray(Image.fromarray(small, "F").resize((W, H), Image.BICUBIC), np.float32)


def fbm(base, octaves=7, gain=0.55):
    out, amp, total = np.zeros((H, W), np.float32), 1.0, 0.0
    for i in range(octaves):
        out += amp * noise(base * 2 ** i); total += amp; amp *= gain
    return out / total


def warp(field, dx, dy, k):
    x = np.clip(xx + (dx - 0.5) * k, 0, W - 1).astype(np.int32)
    y = np.clip(yy + (dy - 0.5) * k, 0, H - 1).astype(np.int32)
    return field[y, x]


def smooth(a, lo, hi):
    t = np.clip((a - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def blob(cx, cy, rx, ry, angle=0.0):
    c, s = np.cos(angle), np.sin(angle)
    u = (xx - cx * W) * c + (yy - cy * H) * s
    v = -(xx - cx * W) * s + (yy - cy * H) * c
    return np.exp(-((u / (rx * W)) ** 2 + (v / (ry * H)) ** 2))


def screen(img, colour, a):
    return 1 - (1 - img) * (1 - colour * np.clip(a, 0, 1)[..., None])


def paint_moon():
    """Writes public/seed/moon.webp: the disc and its halo on a clear background."""
    global W, H, xx, yy
    keep = W, H, xx, yy
    W = H = 1500
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    cx, cy, R = W * 0.5, H * 0.5, W * 0.42
    dx, dy = fbm(5, 5), fbm(5, 5)
    img = np.zeros((H, W, 3), np.float32)
    r = np.hypot(xx - cx, yy - cy) / R
    inside = smooth(-r, -1.004, -0.996)
    z = np.sqrt(np.clip(1 - r * r, 0, 1))
    height = fbm(14, 6, 0.6) * 0.55
    for n, lo, hi in ((26, 0.04, 0.11), (150, 0.012, 0.04), (900, 0.004, 0.012)):
        for _ in range(n):
            a, d = rng.random() * 2 * np.pi, np.sqrt(rng.random()) * R
            px, py, pr = cx + np.cos(a) * d, cy + np.sin(a) * d, R * (lo + (hi - lo) * rng.random() ** 2)
            x0, x1, y0, y1 = int(max(px - 2 * pr, 0)), int(min(px + 2 * pr, W)), int(max(py - 2 * pr, 0)), int(min(py + 2 * pr, H))
            if x1 <= x0 or y1 <= y0:
                continue
            q = np.hypot(xx[y0:y1, x0:x1] - px, yy[y0:y1, x0:x1] - py) / pr
            depth = min(pr / R * 1.3, 0.085)
            height[y0:y1, x0:x1] += depth * (-np.clip(1 - q * q, 0, 1) * 0.9 + np.exp(-((q - 1.05) / 0.22) ** 2) * 0.55)
    gy, gx = np.gradient(np.asarray(Image.fromarray(height, "F").filter(ImageFilter.GaussianBlur(0.7)) if False else height))
    nx, ny = (xx - cx) / R - gx * 105, (yy - cy) / R - gy * 105
    nz = z
    length = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-6
    light = np.array([0.86, -0.5, -0.06]); light /= np.linalg.norm(light)
    lit = np.clip((nx * light[0] + ny * light[1] + nz * light[2]) / length, 0, 1)
    maria = smooth(warp(fbm(4, 7), dx, dy, 300), 0.40, 0.64)
    albedo = (0.74 - 0.42 * maria) * (0.6 + 0.8 * fbm(30, 6, 0.65))
    moon = (lit ** 0.9 * albedo * 1.15 + 0.028 * albedo)[..., None] * np.array([0.93, 0.94, 1.02], np.float32)
    moon += (0.20 * np.clip(-(xx - cx) / R, 0, 1) * smooth(r, 0.72, 1.0))[..., None] * PURPLE
    img = np.clip(moon, 0, 1) * inside[..., None]
    rim = np.exp(-((r - 1.0) / 0.014) ** 2) * np.clip(((xx - cx) * light[0] + (yy - cy) * light[1]) / R + 0.45, 0, 1)
    img = screen(img, ICE * 0.9, rim * 0.75)
    img = screen(img, np.array([0.55, 0.6, 0.95], np.float32), np.exp(-np.clip(r - 1, 0, None) / 0.09) * (r > 1) * 0.28)
    # Over black, brightness is coverage: solid inside the disc, soft in the halo.
    alpha = np.maximum(inside, np.clip(img.max(axis=2) * 1.15, 0, 1))
    alpha *= smooth(-np.hypot(xx - cx, yy - cy) / (W * 0.5), -1.0, -0.9)
    colour = np.clip(img / np.maximum(alpha, 1e-3)[..., None], 0, 1)
    colour = np.where(inside[..., None] > 0.5, img, colour)
    rgba = np.dstack([colour, alpha])
    Image.fromarray((np.clip(rgba, 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA").resize((1200, 1200), Image.LANCZOS).save("public/seed/moon.webp", quality=84, method=6)
    W, H, xx, yy = keep


if not TALL and not CLOUDS:
    paint_moon()

img = np.ones((H, W, 3), np.float32) * BLACK
dx, dy = fbm(5, 5), fbm(5, 5)

# Stars
for count, size, strength in ((5200, 0, 0.55), (900, 1, 0.8), (110, 2, 1.0)):
    layer = np.zeros((H, W), np.float32)
    ys, xs = rng.integers(2, H - 2, count), rng.integers(2, W - 2, count)
    v = rng.random(count).astype(np.float32) ** 2.2 * strength
    for o in range(size + 1):
        layer[ys + o, xs] = v; layer[ys, xs + o] = v
    img = screen(img, ICE, layer)

def nebula(img, colour, mask, seed_scale, strength):
    cloud = warp(fbm(seed_scale, 8, 0.62), dx, dy, 520)
    fine = warp(fbm(seed_scale * 3, 6, 0.65), dy, dx, 260)
    body = smooth(cloud * 0.7 + fine * 0.3, 0.44, 0.74)
    ridge = (1 - np.abs(warp(fbm(seed_scale * 2, 6, 0.6), dx, dy, 380) - 0.5) * 2) ** 9
    dust = smooth(warp(fbm(seed_scale * 2, 6), dy, dx, 600), 0.52, 0.70)
    a = (body ** 1.3 * 1.05 + ridge * body * 0.55) * mask * (1 - dust * 0.75) * strength
    img = screen(img, colour, a)
    return screen(img, colour * 0.35 + ICE * 0.65, np.clip(a - 0.55, 0, 1) * body * 1.1)


img = nebula(img, PURPLE, np.clip(blob(0.06, 0.66, 0.24, 0.34, -0.3) * 1.25 + blob(0.25, 0.52, 0.16, 0.14, 0.4) * 0.8 + blob(0.24, 0.1, 0.12, 0.2) * 0.45 + blob(0.3, 0.86, 0.2, 0.12, 0.2) * 0.6, 0, 1), 4, 1.15)
img = nebula(img, BLUE, np.clip(blob(0.95, 0.55, 0.17, 0.30, -0.6) * 1.3 + blob(0.82, 0.8, 0.2, 0.18, -0.5) + blob(0.9, 0.08, 0.14, 0.18) * 0.4, 0, 1), 5, 1.2)
img = nebula(img, SILVER * 0.55 + PURPLE * 0.2 + BLUE * 0.25, np.clip(blob(0.66, 0.66, 0.16, 0.09, -0.3) + blob(0.4, 0.68, 0.14, 0.08, 0.2), 0, 1), 6, 0.6)


if CLOUDS:
    # Loose wisps on a clear background, laid over the sky and drifted by the page.
    for name, colour, seed in (("violet", PURPLE, 4), ("blue", BLUE, 5)):
        dx, dy = fbm(5, 5), fbm(5, 5)
        mask = np.clip(blob(0.5, 0.5, 0.3, 0.3) * 1.3, 0, 1) * smooth(-np.hypot(xx / W - 0.5, yy / H - 0.5), -0.48, -0.22)
        cloud = nebula(np.zeros((H, W, 3), np.float32), colour, mask, seed, 1.25)
        alpha = np.clip(cloud.max(axis=2), 0, 1)
        rgba = np.dstack([np.clip(cloud / np.maximum(alpha, 1e-3)[..., None], 0, 1), alpha])
        Image.fromarray((rgba * 255 + 0.5).astype(np.uint8), "RGBA").resize((900, 900), Image.LANCZOS).save(f"public/seed/cloud-{name}.webp", quality=72, method=6)
    sys.exit()


def rock(img, ridge_points, glow, soft):
    px, py = zip(*ridge_points)
    line = np.interp(xx[0] / W, px, py) * H
    line = line + (fbm(14, 7, 0.62)[0] - 0.5) * H * 0.2 + (fbm(90, 4, 0.6)[0] - 0.5) * H * 0.035
    d = yy - line[None, :]
    m = smooth(d, -2, 2)
    tex = fbm(26, 7, 0.68)
    ty, tx = np.gradient(tex)
    facet = np.clip((-tx - ty * 1.4) * 38, 0, 1)
    shade = BLACK * 0.55 + (facet * np.exp(-np.clip(d, 0, None) / (H * 0.11)))[..., None] * (glow * 0.62 + ICE * 0.12)
    shade = shade + (np.exp(-np.clip(d, 0, None) / soft) * (0.35 + tex))[..., None] * glow * 0.55
    img = img * (1 - m[..., None]) + np.clip(shade, 0, 1) * m[..., None]
    return screen(img, glow, np.exp(-np.abs(d) / 26) * (d < 0) * 0.3)


img = rock(img, [(0, 1.02), (0.55, 1.12), (0.68, 1.0), (0.77, 0.80), (0.86, 0.73), (0.93, 0.58), (1, 0.47)], BLUE, 9)
img = rock(img, [(0, 0.90), (0.08, 0.94), (0.18, 1.03), (0.3, 1.12), (1, 1.15)], PURPLE * 0.75, 7)

# Bright flares
for fx, fy, size, col in ((0.14, 0.15, 90, PURPLE), (0.28, 0.1, 40, PURPLE), (0.67, 0.32, 62, ICE), (0.91, 0.12, 44, BLUE), (0.06, 0.4, 30, ICE)):
    u, v = np.abs(xx - fx * W), np.abs(yy - fy * H)
    flare = np.exp(-u / 1.6 - v / (size * 0.42)) + np.exp(-v / 1.6 - u / (size * 0.42)) + np.exp(-(u * u + v * v) / 30.0)
    img = screen(img, col * 0.45 + ICE * 0.55, flare)
    img = screen(img, col, np.exp(-(u * u + v * v) / (size * size * 0.35)) * 0.4)

# Darken the top (menu) and fade the bottom into the page
img *= (1 - 0.35 * np.exp(-yy / (H * 0.08)))[..., None]
fade = smooth(yy, H * 0.93, H)[..., None]
img = img * (1 - fade) + BLACK * fade
img += (rng.random((H, W)).astype(np.float32) - 0.5)[..., None] / 140
out = Image.fromarray((np.clip(img, 0, 1) * 255 + 0.5).astype(np.uint8))
if TALL:
    out.save("public/seed/sky-tall.webp", quality=78, method=6)
    sys.exit()
out.save("public/seed/sky.webp", quality=80, method=6)

# The client's logo, unchanged, with its black backing made see-through
logo = np.asarray(Image.open("public/seed/banner.webp").convert("RGBA"), np.float32) / 255
lum = logo[..., :3].max(axis=2)
alpha = smooth(lum, 0.07, 0.34) * logo[..., 3]
cut = np.dstack([logo[..., :3], alpha])
Image.fromarray((cut * 255 + 0.5).astype(np.uint8), "RGBA").save("public/seed/logo-hero.webp", quality=94, method=6)
