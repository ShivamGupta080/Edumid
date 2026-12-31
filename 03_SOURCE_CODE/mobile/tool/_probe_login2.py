import io
from PIL import Image

img = Image.open(r'D:/_edumid_main_all/_visual_audit/staff/app_login2.png').convert('RGB')
W, H = img.size
print('size', W, H)
px = img.load()

# Scan center column band, report distinct color rows (input fields/button).
prev = None
for y in range(0, H, 8):
    r = g = b = 0
    n = 0
    for x in range(30, W - 30, 8):
        pr, pg, pb = px[x, y]
        r += pr; g += pg; b += pb; n += 1
    r, g, b = r // n, g // n, b // n
    key = (r // 14, g // 14, b // 14)
    if key != prev:
        print(f'y={y} avg=({r},{g},{b})')
        prev = key
