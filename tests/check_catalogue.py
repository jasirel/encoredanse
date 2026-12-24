"""Run from any directory with python3 tests/check_catalogue.py. No network or dependencies."""
import json
import re
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
html = (ROOT / 'index.html').read_text()
feed = json.loads((ROOT / 'catalogue.json').read_text())
products = feed['products']
variants = [v for product in products for v in product['variants']]
assert feed['mode'] == 'test' and feed['currency'] == 'EUR'
assert 'name="robots" content="noindex' in html and 'noindex' in (ROOT / '_headers').read_text()
assert "connect-src 'self'; form-action 'none'" in html
assert 'method="dialog"' in html and html.index('class="summary"') < html.index('type="submit"')
assert 'as="image"' not in html
assert not re.search(r'<img [^>]*\ssrc="', html.split('<section class="story"',1)[1].split('</section>',1)[0])
for records, fields in [(products, ('id','slug','canonical_url')), (variants, ('id','sku'))]:
    for field in fields:
        assert len({r[field] for r in records if r[field]}) == len(records), field

for p in products:
    assert p['collection'] in ('femme','homme')
    assert p['canonical_url'] == 'https://encoredanse.com/?produit=' + p['slug']
    assert p['price'] > 0 and p['currency'] == feed['currency']
    assert all(p[k] for k in ('name','description','colour','materials','fit','care','variants','scenes'))
    assert len({v['size'] for v in p['variants']}) == len(p['variants'])
    for width in (480,768):
        size = (ROOT / 'commerce/thumbs' / f"{p['id']}-model-{width}.jpg").stat().st_size
        assert 0 < size < (130000 if width == 480 else 270000)
    for v in p['variants']:
        assert v['colour'] == p['colour'] and v['size']
        assert type(v['inventory']) is int and v['inventory'] >= 0
    for role in ('model','product','editorial'):
        url = urlparse(p['images'][role])
        assert url.scheme == 'https' and url.netloc == 'encoredanse.com'
        assert (ROOT / url.path.lstrip('/')).is_file(), url
        if role != 'editorial':
            assert (ROOT / 'commerce/thumbs' / (p['id']+'-'+role+'.jpg')).is_file()

for collection in ('femme','homme'):
    content = html.split('<div class="strip" data-path="'+collection+'"',1)[1].split('<div class="strip"',1)[0].split('</section>',1)[0]
    portraits = re.findall(r'<a class="portrait"[^>]*><img [^>]*src="([^"]+)"',content)
    pieces = [p for p in products if p['collection'] == collection]
    assert len(pieces) > 1
    assert sorted(i for p in pieces for i in p['scenes']) == list(range(len(portraits)))
    for p in pieces:
        assert portraits[p['scenes'][0]] == urlparse(p['images']['editorial']).path
    print(collection, len(pieces), 'pieces,', len(portraits), 'chapters')
print(len(products), 'products,', len(variants), 'unique variants and SKUs. Feed checks passed.')
