"""Check dictionary coverage and the mapping to the unchanged French merchant feed."""
import json
import re
from pathlib import Path

root = Path(__file__).resolve().parents[1]
html = (root / 'index.html').read_text()
commerce = root / 'commerce'
languages = {code: json.loads((commerce / 'locales' / f'{code}.json').read_text())
             for code in ('fr', 'de', 'en', 'es', 'pt')}
products = json.loads((root / 'catalogue.json').read_text())['products']
fields = {'colour', 'description', 'materials', 'fit', 'care'}
required = set(re.findall(r'data-(?:i18n|label)="([^"]+)"', html))
for script in commerce.glob('*.js'):
    required.update(re.findall(r"\b(?:t|paragraph|section)\('([^']+)'", script.read_text()))
required.discard('products')  # French product copy lives in catalogue.json.
required.update({'standard', 'express', 'standardLabel', 'expressLabel', 'standardDelay', 'expressDelay'})
required.update(re.findall(r"new Error\('([^']+)'", (commerce / 'checkout.js').read_text()))
reference = languages['fr']
# Brand names and chapter cards always come from the French fallback.
shared = {'homeTitle', 'femme', 'homme', 'article', 'collection', 'maison',
          'baths', 'drive', 'dinner', 'invite', 'dance', 'encore'}
assert shared <= reference.keys()
assert required <= reference.keys(), required - reference.keys()
story = html.split('<section class="story"', 1)[1].split('</section>', 1)[0]
images = set(re.findall(r'<img [^>]*src="([^"]+)"', story))
for language, data in languages.items():
    expected = reference.keys() if language == 'fr' else reference.keys() - shared
    assert data.keys() - {'products'} == expected, language
    assert data['storyLink'].count('{name}') == 1, language
    assert all(value for value in data.values()), language
    assert '{n}' not in data['stock'] and 'last' not in data, language
    assert all(data[key] for key in ('demoPiece','measure','demoBag','stock','sold')), language
    assert images == data['alt'].keys() and all(data['alt'].values()), language
    translated = data.get('products', {}) if language != 'fr' else {p['id']: p for p in products}
    assert translated.keys() == {p['id'] for p in products}, language
    for pid, product in translated.items():
        if language == 'fr':
            assert product['name'].strip(), pid
        else:
            assert product.keys() == fields, (language, pid, product.keys() ^ fields)
        assert all(product.get(field, '').strip() for field in fields), (language, pid)
print(f'{len(languages)} languages, {len(products)} products and {len(images)} editorial images covered.')
