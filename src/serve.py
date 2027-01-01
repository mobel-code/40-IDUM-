# Локальный просмотр сайта: python3 src/serve.py [порт] [папка]
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Event, Lock

events, lock = {}, Lock()

def event(key):
    with lock:
        return events.setdefault(key, Event())

class Handler(SimpleHTTPRequestHandler):
    # Для npm run shots: /hold?ключ отвечает, только когда сцена пришлёт /free?ключ (или через 20 секунд)
    def do_GET(self):
        path, _, key = self.path.partition('?')
        if path not in ('/hold', '/free'):
            return super().do_GET()
        if path == '/free':
            event(key).set()
        else:
            event(key).wait(20)
        self.send_response(204)
        self.end_headers()

class Server(ThreadingHTTPServer):
    request_queue_size = 128  # обычные 5 мест обрывают загрузку, когда файлов много
    daemon_threads = True

port = int(sys.argv[1]) if len(sys.argv) > 1 else 4040
folder = sys.argv[2] if len(sys.argv) > 2 else '.'
Server(('127.0.0.1', port), partial(Handler, directory=folder)).serve_forever()
