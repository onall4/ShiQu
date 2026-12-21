"""浏览器预览用的静态服务器。

和 `python -m http.server` 一样，只是每个响应都带 `Cache-Control: no-store`：
http.server 不发缓存头，浏览器会按启发式规则把 JS 模块缓存好几个小时，改完代码刷新也看不到。

用法：python tools/web-preview/serve.py [端口]
端口依次取：命令行参数、环境变量 PORT、8610。端口被占用时直接报错退出。
"""

import functools
import http.server
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript"}

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


class Server(http.server.ThreadingHTTPServer):
    # http.server 默认开启地址复用；在 Windows 上这会让两个进程绑定同一端口，
    # 请求仍落到先启动的那个进程，看起来像是「启动成功但页面 404」。
    allow_reuse_address = False


def main():
    port = int(sys.argv[1] if len(sys.argv) > 1 else os.environ.get("PORT", "8610"))
    handler = functools.partial(NoCacheHandler, directory=str(ROOT))
    with Server(("127.0.0.1", port), handler) as server:
        print(f"预览：http://127.0.0.1:{port}/tools/web-preview/index.html", flush=True)
        server.serve_forever()


if __name__ == "__main__":
    main()
