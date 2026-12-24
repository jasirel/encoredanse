"""Offline release checks. Test mutations are confined to disposable directories."""
import shutil
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from release import PUBLIC, ROOT, release


class PackageTests(unittest.TestCase):
    def setUp(self):
        work = tempfile.TemporaryDirectory()
        self.addCleanup(work.cleanup)
        self.root = Path(work.name)
        self.dist = self.root / 'dist'
        for name in PUBLIC:
            dest = self.root / name
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(ROOT / name, dest)
        release(self.root)

    def test_isolated_copy(self):
        (self.root / 'private.txt').write_text('never ship')
        release(self.root)
        release(self.root, check=True)
        for name in ['private.txt', 'commerce/address-search.js', 'commerce/address-view.js',
                     'server', '.dev.vars', 'wrangler.toml', 'a-table/index.html', 'AGENTS.md', 'tests', 'README.md']:
            self.assertFalse((self.dist / name).exists(), name)
        config = (ROOT / 'wrangler.toml').read_text()
        self.assertIn('main = "server/worker.mjs"', config)
        self.assertIn('run_worker_first = ["/api/address"]', config)
        for file in PUBLIC:
            if file.endswith(('.html','.js','.json')):
                content = (self.dist / file).read_bytes()
                self.assertNotIn(b'GEOAPIFY_API_KEY', content)
                self.assertNotIn(b'api-eu.geoapify.com', content)
        self.assertIn('directory = "./dist"', config)
        self.assertIn('command = "python3 release.py && python3 release.py --check"', config)

    def test_reject_foreign_file_without_removing_it(self):
        extra = self.dist / 'commerce/.unexpected'
        extra.write_text('leave intact')
        for check in (True, False):
            with self.assertRaisesRegex(ValueError, 'Unexpected release entry'):
                release(self.root, check)
        self.assertEqual(extra.read_text(), 'leave intact')

    def test_reject_symlinks(self):
        (self.dist / 'unexpected').symlink_to('index.html')
        with self.assertRaisesRegex(ValueError, 'symlink'):
            release(self.root)
        (self.root / 'commerce').rename(self.root / 'real')
        (self.root / 'commerce').symlink_to('real', target_is_directory=True)
        with self.assertRaisesRegex(ValueError, 'Symlink'):
            release(self.root)

    def test_stale_missing_and_unlisted_dependency(self):
        name = 'commerce/store.js'
        (self.dist / name).write_text('outdated')
        with self.assertRaisesRegex(ValueError, 'stale'):
            release(self.root, check=True)
        release(self.root)
        with (self.root / name).open('a') as f:
            f.write("\nimport './unlisted.js';")
        with self.assertRaisesRegex(ValueError, 'Unpackaged dependency'):
            release(self.root)
        self.assertEqual((self.dist / name).read_bytes(), (ROOT / name).read_bytes())
        (self.root / name).unlink()
        with self.assertRaisesRegex(ValueError, 'Missing'):
            release(self.root)

    def test_browser_policy(self):
        lines = (self.dist / '_headers').read_text().splitlines()
        self.assertEqual(lines[0], '/*')
        headers = dict(line.strip().split(': ', 1) for line in lines[1:])
        self.assertEqual(headers['X-Content-Type-Options'], 'nosniff')
        self.assertEqual(headers['Referrer-Policy'], 'no-referrer')
        self.assertEqual(headers['X-Robots-Tag'], 'noindex, nofollow, noarchive')
        self.assertIn('payment=()', headers['Permissions-Policy'])
        csp = dict(item.split(' ', 1) for item in headers['Content-Security-Policy'].split('; '))
        for key in ['default-src', 'base-uri', 'object-src', 'frame-ancestors', 'form-action', 'script-src-attr']:
            self.assertEqual(csp[key], "'none'")
        for key in ['connect-src', 'img-src', 'font-src']:
            self.assertEqual(csp[key], "'self'")
        self.assertRegex(csp['script-src'], "^'self' 'sha256-[a-zA-Z0-9+/=]+'$")
        html = self.root / 'index.html'
        html.write_text(html.read_text().replace('<script>', '<script>\n', 1))
        with self.assertRaisesRegex(ValueError, 'bootstrap'):
            release(self.root)

    def test_address_search_stays_private(self):
        parser = self.root / 'commerce/address.js'
        with parser.open('a') as f:
            f.write((ROOT / 'commerce/address-search.js').read_text())
        with self.assertRaisesRegex(ValueError, 'dormant address lookup'):
            release(self.root)


if __name__ == '__main__':
    unittest.main()
