# Cuts a shirt out of its pure-black product photo, so it can turn on the page without a box around it.
# Run from the store folder: python scripts/cutout.py
from PIL import Image, ImageChops, ImageDraw, ImageFilter

SOURCE = "../client-assets/from-site"


def crisp(picture, scale):
    """A larger, gently sharpened copy, so big screens do not have to stretch the photo themselves."""
    size = (round(picture.width * scale), round(picture.height * scale))
    return picture.resize(size, Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=1.4, percent=65, threshold=2))


def cut(photo):
    """Alpha for a shirt photographed on pure black."""
    w, h = photo.size
    bright = ImageChops.lighter(ImageChops.lighter(*photo.split()[:2]), photo.split()[2])
    solid = bright.point(lambda v: 255 if v > 3 else 0).filter(ImageFilter.MaxFilter(9))
    # Everything reachable from outside the picture is background; the rest (folds included) is shirt.
    framed = Image.new("L", (w + 2, h + 2), 0)
    framed.paste(solid, (1, 1))
    ImageDraw.floodfill(framed, (0, 0), 128)
    alpha = framed.crop((1, 1, w + 1, h + 1)).point(lambda v: 0 if v == 128 else 255)
    return alpha.filter(ImageFilter.MinFilter(9)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(0.8))


# The back view shares one picture with the front view, and their sleeve tips touch: paint the
# front sleeve out before cutting the back shirt from the sheet.
sheet = Image.open(f"{SOURCE}/craft-0.png").convert("RGB")
ImageDraw.Draw(sheet).polygon([(860, 300), (912, 330), (934, 388), (934, 397), (956, 408), (978, 418), (978, 480), (860, 480)], fill=(0, 0, 0))
back_photo = sheet.crop((920, 0, 1774, 887))
back_photo.save("public/seed/craft-back.webp", quality=92, method=6)

for name, photo, scale in (("craft-front", Image.open(f"{SOURCE}/shirts-2.png").convert("RGB"), 1.5), ("craft-back", back_photo, 2)):
    big = crisp(photo, scale)
    big.putalpha(cut(photo).resize(big.size, Image.LANCZOS))
    big.save(f"public/seed/{name}-spin.webp", quality=92, method=6)

# The running shirt's views all come from one sheet, so each is small: enlarge them the same way.
run = Image.open(f"{SOURCE}/run-1.png").convert("RGB")
for name, (x, y, w, h) in {"run-front": (20, 40, 650, 800), "run-back": (672, 40, 565, 800), "run-chest": (8, 860, 436, 368), "run-sleeve": (450, 860, 316, 368), "run-collar": (780, 860, 462, 368)}.items():
    crisp(run.crop((x, y, x + w, y + h)), 2).save(f"public/seed/{name}.webp", quality=92, method=6)

# The gym shorts scene wipes from the front photo to the back one. The title is painted into the front
# photo only, so the back gets the same title, with the shorts set a little lower to make room.
front = Image.open("public/seed/gym-front.webp").convert("RGB")
back = Image.open("public/seed/gym-back.webp").convert("RGB")
w, h = front.size
small = back.resize((int(w * 0.86), int(h * 0.86)), Image.LANCZOS)
soft = Image.new("L", small.size, 0)
ImageDraw.Draw(soft).rectangle((60, 30, small.width - 60, small.height), fill=255)
scene = Image.new("RGB", (w, h), (1, 1, 1))
scene.paste(back, (0, 0), Image.linear_gradient("L").resize((w, h)).point(lambda v: max(0, v - 170) * 3))
scene.paste(small, ((w - small.width) // 2, h - small.height), soft.filter(ImageFilter.GaussianBlur(28)))
band = int(h * 0.165)
fade = Image.new("L", (w, band), 255)
for y in range(band - 20, band):
    ImageDraw.Draw(fade).line((0, y, w, y), fill=int(255 * (band - y) / 20))
scene.paste(front.crop((0, 0, w, band)), (0, 0), fade)
scene.save("public/seed/gym-back-scene.webp", quality=86, method=6)
