import io
from PIL import Image

img = Image.open(r'D:/_edumid_main_all/_visual_audit/staff/app_login.png').convert('RGB')
W, H = img.size
print('size', W, H)
px = img.load()

# Scan for horizontal bands that look like input fields (surface-container-low,
# a slightly different fill) or the primary button. Sample the center column
# and report rows where color changes significantly.
# We scan y in steps and note the dominant color in the middle band.
prev = None
for y in range(0, H, 6):
    # average color across x in [40, W-40]
    r = g = b = 0
    n = 0
    for x in range(40, W - 40, 8):
        pr, pg, pb = px[x, y]
        r += pr; g += pg; b += pb; n += 1
    r, g, b = r // n, g // n, b // n
    key = (r // 12, g // 12, b // 12)
    if key != prev:
        print(f'y={y} avg=({r},{g},{b})')
        prev = key
