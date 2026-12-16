from PIL import Image, ImageDraw, ImageFont
from pathlib import Path

out = Path("src-tauri/icons")
out.mkdir(parents=True, exist_ok=True)
size = 512
im = Image.new("RGBA", (size, size), (9, 9, 14, 255))
d = ImageDraw.Draw(im)
# Premium gold frame and monogram mark
d.rounded_rectangle((28, 28, 484, 484), radius=104, outline=(210, 171, 79, 255), width=18)
d.rounded_rectangle((62, 62, 450, 450), radius=78, fill=(18, 17, 24, 255))
try:
    font = ImageFont.truetype("arialbd.ttf", 300)
except OSError:
    font = ImageFont.load_default()
bbox = d.textbbox((0, 0), "S", font=font, stroke_width=1)
x = (size - (bbox[2] - bbox[0])) / 2 - bbox[0]
y = (size - (bbox[3] - bbox[1])) / 2 - bbox[1] - 12
d.text((x, y), "S", font=font, fill=(232, 195, 105, 255), stroke_width=2, stroke_fill=(112, 81, 28, 255))
im.save(out / "icon.png")
im.save(out / "icon.ico", format="ICO", sizes=[(256,256),(128,128),(64,64),(48,48),(32,32),(16,16)])
print("Generated Strimmer PNG and Windows ICO icons.")
