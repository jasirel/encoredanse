"""Loopback-only QA preview. Load once, add to bag, reload and retry three times."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from time import sleep
from urllib.parse import urlsplit

root = Path(__file__).resolve().parents[1]
responses = iter(('ok', '503', 'invalid', 'stall'))


class Preview(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(root), **kwargs)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def do_GET(self):
        if urlsplit(self.path).path == '/catalogue.json':
            mode = next(responses, 'ok')
            if mode == '503':
                return self.send_error(503)
            if mode == 'invalid':
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(b'{"mode":"test","products":[{}]}')
                return
            if mode == 'stall':
                # A successful status with a body that never completes before the deadline.
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(b'{')
                sleep(12)
                return
        super().do_GET()


if __name__ == '__main__':
    ThreadingHTTPServer(('127.0.0.1', 8215), Preview).serve_forever()
