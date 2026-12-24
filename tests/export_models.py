"""Rebuild scaled delivery copies of the original 2:3 model photos with macOS sips."""
import json
from pathlib import Path
import subprocess
from urllib.parse import urlparse

root = Path(__file__).resolve().parents[1]
for piece in json.loads((root / 'catalogue.json').read_text())['products']:
    source = root / urlparse(piece['images']['model']).path.lstrip('/')
    for width, quality in [(480, 78), (768, 82)]:
        output = root / 'commerce/thumbs' / f"{piece['id']}-model-{width}.jpg"
        subprocess.run(['sips', '--resampleWidth', str(width), '-s', 'format', 'jpeg',
                        '-s', 'formatOptions', str(quality), str(source), '--out', str(output)],
                       check=True, stdout=subprocess.DEVNULL)
