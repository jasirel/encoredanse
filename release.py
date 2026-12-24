"""Build or verify the Encore Danse public file set. No network or third-party tools."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import re
import tempfile
from urllib.parse import urljoin, urlsplit

ROOT = Path(__file__).resolve().parent
PIECES = 'bains costume danse invitation lin route table'.split()
PUBLIC = {
    'index.html', '_headers', 'catalogue.json', 'a-table/signature.png',
    'commerce/collection.css', 'commerce/shop.css',
    *(f'commerce/{name}.js' for name in (
        'address address-lookup bag bag-view catalogue checkout checkout-view collection '
        'feed language pages restock restock-view store').split()),
    *(f'commerce/locales/{lang}.json' for lang in 'fr en de es pt'.split()),
    *(f'{name}.jpg' for name in (
        'after-dinner dance encore-danse garnet-dinner riviera sail silk terrace').split()),
    *(f'story/{name}.jpg' for name in (
        'booth bread dawn drive ladder road sauna sea steps street taxi terrace whisper wind wine').split()),
    *(f'a-table/{name}.jpg' for name in 'bain costume homme ivoire lin robe route'.split()),
    *(f'a-table/pieces/{piece}.jpg' for piece in PIECES),
    *(f'commerce/thumbs/ed-{piece}-{role}.jpg' for piece in PIECES
      for role in ('product', 'model', 'model-480', 'model-768')),
}
DIRECTORIES = {str(parent) for name in PUBLIC for parent in Path(name).parents if parent != Path('.')}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def source(root, name):
    path = root / name
    for part in (path, *path.parents):
        if part == root:
            break
        require(not part.is_symlink(), f'Symlink in public source: {part}')
    require(path.is_file() and path.stat().st_size, f'Missing or empty source: {name}')
    return path.read_bytes()


def check_dependencies(files):
    html = files['index.html'].decode()
    headers = files['_headers'].decode()
    require(not any(b'photon.komoot.io' in content for content in files.values()),
            'Keep the dormant address lookup out of the public package')
    blocks = re.findall(r'<script>(.*?)</script>', html, re.S)
    require(len(blocks) == 1, 'Review inline script policy')
    digest = base64.b64encode(hashlib.sha256(blocks[0].encode()).digest()).decode()
    require(f"'sha256-{digest}'" in headers, 'Review inline bootstrap and update its CSP hash')
    require('name="robots" content="noindex' in html and 'X-Robots-Tag: noindex' in headers,
            'Demonstration must request no indexing')
    feed = json.loads(files['catalogue.json'])
    require(feed.get('mode') == 'test' and feed.get('merchant_id') == 'encore-danse',
            'Only the Encore Danse test catalogue is permitted')
    require(sorted(p['id'] for p in feed['products']) == ['ed-' + k for k in PIECES],
            'Review product set before packaging')

    def dependency(ref, origin='index.html'):
        url = urlsplit(urljoin('https://encoredanse.com/' + origin, ref))
        require(url.netloc == 'encoredanse.com' and url.path.lstrip('/') in files,
                f'Unpackaged dependency in {origin}: {ref}')

    for product in feed['products']:
        for role in ('model', 'editorial', 'product'):
            dependency(product['images'][role], 'catalogue.json')
    for ref in re.findall(r'(?:\bsrc|data-src)="([^"]+)"|<link [^>]*href="([^"]+)"', html):
        value = ref[0] or ref[1]
        if value != 'https://encoredanse.com/':
            dependency(value)
    for name, data in files.items():
        if name.endswith(('.html', '.css')):
            for ref in re.findall(r"""url\(['"]?([^'")]+)""", data.decode()):
                if not ref.startswith('#'):
                    dependency(ref, name)
        elif name.endswith('.js'):
            for ref in re.findall(r"""(?:from\s+|import\s*\(?\s*)['"]([^'"]+)['"]""", data.decode()):
                dependency(ref, name)
            for ref in re.findall(r"""['"](/[^'"]+\.(?:png|jpg|webp|json))['"]""", data.decode()):
                dependency(ref, name)


def inspect(folder, files=None):
    """Reject unexpected paths even on rebuild. Never remove unknown contents."""
    require(not folder.is_symlink() and folder.is_dir(), f'Expected release directory: {folder}')
    for path in folder.rglob('*'):
        name = path.relative_to(folder).as_posix()
        require(not path.is_symlink(), f'Unexpected symlink: {name}')
        require((name in PUBLIC and path.is_file()) or (name in DIRECTORIES and path.is_dir()),
                f'Unexpected release entry: {name}')
    if files is not None:
        for name, data in files.items():
            path = folder / name
            require(path.is_file() and path.read_bytes() == data, f'Missing or stale release file: {name}')


def release(root, check=False):
    output = root / 'dist'
    files = {name: source(root, name) for name in sorted(PUBLIC)}
    check_dependencies(files)
    if not check:
        with tempfile.TemporaryDirectory(prefix='.release-', dir=root) as work:
            stage = Path(work) / 'new'
            for name, data in files.items():
                dest = stage / name
                dest.parent.mkdir(parents=True, exist_ok=True)
                dest.write_bytes(data)
            inspect(stage, files)
            previous = Path(work) / 'previous'
            if output.exists() or output.is_symlink():
                inspect(output)
                output.rename(previous)
            try:
                stage.rename(output)
            except OSError:
                if previous.exists():
                    previous.rename(output)
                raise
    inspect(output, files)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Verify an existing build without writing')
    args = parser.parse_args()
    try:
        release(ROOT, args.check)
    except (OSError, ValueError, KeyError, TypeError) as error:
        parser.error(str(error))
    print(f'Verified {len(PUBLIC)} public files in {ROOT / "dist"}')
