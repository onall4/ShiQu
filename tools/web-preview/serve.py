"""浏览器预览用的静态服务器。

和 `python -m http.server` 一样，只是每个响应都带 `Cache-Control: no-store`：
http.server 不发缓存头，浏览器会按启发式规则把 JS 模块缓存好几个小时，改完代码刷新也看不到。

用法：python tools/web-preview/serve.py [端口，默认 8600]
"""

import functools
import http.server
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript"}

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8600
    handler = functools.partial(NoCacheHandler, directory=str(ROOT))
    with http.server.ThreadingHTTPServer(("127.0.0.1", port), handler) as server:
        print(f"预览：http://127.0.0.1:{port}/tools/web-preview/index.html", flush=True)
        server.serve_forever()


if __name__ == "__main__":
    main()
