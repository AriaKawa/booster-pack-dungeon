# Arena floor and props

Generated with ChatGPT image generation, then prepared with `python -I tools/compile-arena-floor.py`.

- `assets/arena/floor.webp` (`floor <png>`): "Pixel-art battle arena floor seen from above, irregular cracked flagstones
  of varying sizes, 3-4 tone shading, chipped edges, pebbles and faint moss near the edges, warm ochre/brown
  palette, soft warm glow from the top edge, low darker stone kerb border on all four edges, no walls, props,
  characters, text or UI, 1536x1024, crisp pixel art, no anti-aliasing." Cropped to the arena's 17:11 shape.
- `assets/arena/prop-pillar.png`, `prop-rubble.png`, `prop-fissure.png` (`props <png> prop-pillar prop-rubble prop-fissure`):
  one sheet on flat magenta with a broken sandstone pillar stump, a rubble pile and a glowing lava fissure,
  1-px dark brown outline, flat 3-4 tone shading. The script keys out the magenta and trims each object.
