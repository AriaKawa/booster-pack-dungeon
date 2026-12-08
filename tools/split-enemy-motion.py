"""Package each monster's existing animation cells for encounter-sized loads."""
import json
from pathlib import Path
import subprocess

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
ARENA = ROOT / "assets" / "arena" / "enemy-motion"
CELL = 64
VIEWS = 5

def main():
    catalog = subprocess.check_output(
        ["node", "-e", """
        for (const file of ['party-data','party-monsters','party-enemy-motion']) require('./js/'+file+'.js');
        const {art, clips} = ArenaParty.enemyMotion;
        process.stdout.write(JSON.stringify({art, columns: clips.columns}));
        """],
        cwd=ROOT,
    )
    data = json.loads(catalog)
    columns = data["columns"]
    width = columns * CELL
    atlases = {}
    output = ARENA / "units"
    output.mkdir(exist_ok=True)
    for name, actor in data["art"].items():
        family, row = actor["family"], actor["row"]
        if family not in atlases:
            with Image.open(ARENA / f"{family}.webp") as source:
                atlases[family] = source.convert("RGBA")
        sheet = atlases[family]
        start = row * VIEWS * CELL
        tile = Image.new("RGBA", (width, VIEWS * CELL + 1))
        tile.paste(sheet.crop((0, start, width, start + VIEWS * CELL)))
        anchors = row * VIEWS * columns
        tile.paste(sheet.crop((anchors, sheet.height-1, anchors + VIEWS*columns, sheet.height)), (0, tile.height-1))
        tile.save(output / f"{name}.webp", lossless=True, method=5)
    print(f"Packaged {len(data['art'])} individual monster atlases on {output.drive}.")

if __name__ == "__main__":
    main()
