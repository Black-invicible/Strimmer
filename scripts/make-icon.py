from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

SIZE = 512
GOLD = (232, 195, 105, 255)
DARK = (9, 9, 14, 255)
OUT = Path("src-tauri/icons")
OUT.mkdir(parents=True, exist_ok=True)

def load_font(size):
    candidates = ["arialbd.ttf", "Arial Bold.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"]
    for candidate in candidates:
        try:
            return ImageFont.truetype(candidate, size)
        except OSError:
            continue
    return ImageFont.load_default()

def draw_icon(size=SIZE, transparent=False):
    image = Image.new("RGBA", (size, size), (0, 0, 0, 0) if transparent else DARK)
    draw = ImageDraw.Draw(image)
    scale = size / SIZE
    if not transparent:
        draw.rounded_rectangle((28*scale, 28*scale, 484*scale, 484*scale),
                               radius=104*scale, outline=(210, 171, 79, 255),
                               width=max(1, round(18*scale)))
        draw.rounded_rectangle((62*scale, 62*scale, 450*scale, 450*scale),
                               radius=78*scale, fill=(18, 17, 24, 255))
    font = load_font(round(300*scale))
    bbox = draw.textbbox((0, 0), "S", font=font, stroke_width=max(1, round(scale)))
    x = (size - (bbox[2] - bbox[0])) / 2 - bbox[0]
    y = (size - (bbox[3] - bbox[1])) / 2 - bbox[1] - 12*scale
    draw.text((x, y), "S", font=font, fill=GOLD,
              stroke_width=max(1, round(2*scale)),
              stroke_fill=(112, 81, 28, 255))
    return image

# Tauri desktop app icons.
desktop = draw_icon()
desktop.save(OUT / "icon.png")
desktop.save(OUT / "icon.ico", format="ICO",
             sizes=[(256,256),(128,128),(64,64),(48,48),(32,32),(16,16)])

# Capacitor Android launcher icons. Keep the same branded mark across densities.
res = Path("android/app/src/main/res")
if res.exists():
    density_sizes = {
        "mipmap-mdpi": 48,
        "mipmap-hdpi": 72,
        "mipmap-xhdpi": 96,
        "mipmap-xxhdpi": 144,
        "mipmap-xxxhdpi": 192,
    }
    for folder, px in density_sizes.items():
        target = res / folder
        target.mkdir(parents=True, exist_ok=True)
        icon = desktop.resize((px, px), Image.Resampling.LANCZOS)
        icon.save(target / "ic_launcher.png")
        icon.save(target / "ic_launcher_round.png")

    # Android 8+ adaptive launcher icon: branded foreground over Strimmer's dark canvas.
    foreground = draw_icon(432, transparent=True)
    drawable = res / "drawable"
    drawable.mkdir(parents=True, exist_ok=True)
    foreground.save(drawable / "strimmer_launcher_foreground.png")

    adaptive = res / "mipmap-anydpi-v26"
    adaptive.mkdir(parents=True, exist_ok=True)
    adaptive_xml = '''<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/strimmer_launcher_background"/>
    <foreground android:drawable="@drawable/strimmer_launcher_foreground"/>
</adaptive-icon>
'''
    (adaptive / "ic_launcher.xml").write_text(adaptive_xml, encoding="utf-8")
    (adaptive / "ic_launcher_round.xml").write_text(adaptive_xml, encoding="utf-8")
    values = res / "values"
    values.mkdir(parents=True, exist_ok=True)
    (values / "strimmer_colors.xml").write_text('''<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="strimmer_launcher_background">#09090E</color>
</resources>
''', encoding="utf-8")

print("Generated Strimmer desktop and Android launcher icons.")
