"""Package project sources and compose the preview sheet (no secrets, caches or user data)."""
from pathlib import Path
import zipfile
from PIL import Image, ImageDraw, ImageFont

VERSION = '0.2.0'
root = Path(__file__).resolve().parent.parent
out = root / '交付'
out.mkdir(exist_ok=True)
archive = out / f'轻盈日记-{VERSION}-源码.zip'
roots = ['src', 'tests', 'e2e', 'scripts', 'docs', 'android', 'data-sources']
files = ['README.md', 'LICENSE', 'package.json', 'pnpm-lock.yaml', 'pnpm-workspace.yaml', 'tsconfig.json',
         'index.html', 'capacitor.config.ts', 'vite.config.ts', 'playwright.config.ts', '.gitignore',
         '交付/使用说明.md', '交付/测试报告.md']
excluded = {'node_modules', 'build', '.gradle', '.idea', '.toolchain', '__pycache__', 'conversion-vendor', 'dist', 'test-results'}
with zipfile.ZipFile(archive, 'w', zipfile.ZIP_DEFLATED) as z:
    for file in files:
        p = root / file
        if p.is_file():
            z.write(p, file)
    for folder in roots:
        for p in (root / folder).rglob('*'):
            rel = p.relative_to(root)
            if not p.is_file() or any(part in excluded for part in rel.parts):
                continue
            if p.name in {'local.properties', '.DS_Store'} or p.suffix.lower() in {'.p12', '.jks', '.keystore', '.password', '.apk', '.log'}:
                continue
            if 'android/app/src/main/assets/public' in rel.as_posix():
                continue
            z.write(p, rel.as_posix())
with zipfile.ZipFile(archive) as z:
    names = z.namelist()
    assert all('.toolchain' not in n and not n.endswith(('.p12', '.password', '.keystore', '.jks', '.apk')) for n in names)
    print(f'Source archive: {archive.name}; {len(names)} files; {archive.stat().st_size} bytes')

font_path = Path('C:/Windows/Fonts/msyh.ttc')
font = ImageFont.truetype(str(font_path), 30)
small = ImageFont.truetype(str(font_path), 19)
title = ImageFont.truetype(str(font_path), 42)
canvas = Image.new('RGB', (1350, 1090), '#edf0e7')
draw = ImageDraw.Draw(canvas)
draw.text((48, 30), f'轻盈日记  /  ANDROID {VERSION}', font=title, fill='#344d3b')
draw.text((50, 93), '三餐有数 · 食物可溯源 · 按自己的节奏慢慢来', font=small, fill='#7b8b70')
panels = [('mobile-today.png', '01  三餐记录'), ('v020-food.png', '02  食物库 2,365 项'), ('v020-pace.png', '03  目标平均速度')]
for i, (name, label) in enumerate(panels):
    x = 50 + i * 430
    draw.text((x, 145), label, font=font, fill='#526b48')
    im = Image.open(root / 'artifacts' / 'screenshots' / name).convert('RGB')
    assert im.size == (390, 844), (name, im.size)
    draw.rounded_rectangle((x - 5, 198, x + 395, 1052), radius=25, fill='#d7ddce')
    mask = Image.new('L', im.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, 389, 843), radius=21, fill=255)
    canvas.paste(im, (x, 203), mask)
draw.text((50, 1060), '实际浏览器移动视口截图 · 资料及记录为演示数据，不是用户真实数据', font=small, fill='#8a987f')
canvas.save(out / '界面预览.png')
print('Preview composed from verified 390x844 screenshots.')
