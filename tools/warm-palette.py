"""Shift cool UI colours (cyan, slate and blue greys) to warm umber and bronze at the same lightness.
Golds, reds, greens used for HP, purples and rarity colours are left alone. Usage: python -I tools/warm-palette.py file.css ..."""
import colorsys, re, sys

def warm(hexcode):
    body = hexcode[1:]
    if len(body) in (3, 4):
        body = ''.join(c * 2 for c in body)
    rgb, alpha = body[:6], body[6:]
    r, g, b = (int(rgb[i:i + 2], 16) / 255 for i in (0, 2, 4))
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    deg = h * 360
    if s < .08 or l < .025:
        h2, s2 = 30 / 360, max(s, .1) if l > .04 else s
    elif 150 <= deg <= 255:
        h2 = (28 + (deg - 150) / 105 * 14) / 360
        s2 = min(s, .55) * .85
    else:
        return hexcode
    r, g, b = colorsys.hls_to_rgb(h2, l, s2)
    return '#' + ''.join(f'{round(v * 255):02x}' for v in (r, g, b)) + alpha

for path in sys.argv[1:]:
    text = open(path, encoding='utf8').read()
    count = 0
    def swap(match):
        global count
        new = warm(match.group(0))
        count += new.lower() != match.group(0).lower()
        return new
    text = re.sub(r'#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b', swap, text)
    open(path, 'w', encoding='utf8').write(text)
    print(path, count, 'colours warmed')
