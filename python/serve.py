#!/usr/bin/env python3
# 本地开发服务器：禁用缓存，避免浏览器缓存旧版资源导致界面异常（地图空白/新功能不出现）。
# 用法：python3 python/serve.py [端口]   （默认 8000，然后访问 http://localhost:8000）
import functools
import http.server
import os
import sys

class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()
    def log_message(self, *args):
        pass

port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # 项目根
http.server.ThreadingHTTPServer(
    ('0.0.0.0', port), functools.partial(NoCacheHandler, directory=ROOT)
).serve_forever()
