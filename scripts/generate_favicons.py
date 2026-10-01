from PIL import Image
import base64
import io

src = Image.open('public/logo-original.png')

# 1. Generate multi-resolution favicon.ico (16, 32, 48)
src.save('public/favicon.ico', format='ICO', sizes=[(16, 16), (32, 32), (48, 48)])
print('favicon.ico generated')

# 2. Generate 32x32 and 16x16 png favicons
src.resize((32, 32), Image.Resampling.LANCZOS).save('public/favicon-32x32.png', format='PNG')
src.resize((16, 16), Image.Resampling.LANCZOS).save('public/favicon-16x16.png', format='PNG')
src.resize((48, 48), Image.Resampling.LANCZOS).save('public/favicon.png', format='PNG')
print('PNG favicons generated')

# 3. Generate favicon.svg containing the logo as high-res embedded graphic with rounded corners
svg_img = src.resize((128, 128), Image.Resampling.LANCZOS)
buf = io.BytesIO()
svg_img.save(buf, format='PNG')
b64 = base64.b64encode(buf.getvalue()).decode('ascii')

svg_content = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
  <defs>
    <clipPath id="logo-clip">
      <rect width="128" height="128" rx="24" ry="24" />
    </clipPath>
  </defs>
  <image href="data:image/png;base64,{b64}" width="128" height="128" clip-path="url(#logo-clip)" />
</svg>'''

with open('public/favicon.svg', 'w', encoding='utf-8') as f:
    f.write(svg_content)
print('favicon.svg updated with official logo')
