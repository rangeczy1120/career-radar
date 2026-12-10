#!/usr/bin/env python3
"""Local preview server for design-lab.

Why not `python3 -m http.server`:
  * it is single-threaded, so one hung keep-alive connection (browser tab,
    automation client) blocks every other request until it times out, which
    looks like "the preview suddenly cannot open" in Chrome;
  * it sends no cache headers, so Chrome can show a stale page after edits.

This server is threaded and sends `Cache-Control: no-store`, so the preview
always reflects the files on disk.

Usage:
  python3 scripts/preview-server.py [--port 4173] [--bind 127.0.0.1]
"""

import argparse
import functools
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class PreviewHandler(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

    def log_message(self, fmt, *args):
        # Keep the log line short; stdout is redirected to a log file by the
        # launcher when this runs in the background.
        print("%s - %s" % (self.address_string(), fmt % args), flush=True)


def main():
    parser = argparse.ArgumentParser(description="MOOWORK design-lab preview server")
    parser.add_argument("--port", type=int, default=4173)
    parser.add_argument("--bind", default="127.0.0.1")
    parser.add_argument("--root", default=os.getcwd())
    args = parser.parse_args()

    root = os.path.abspath(args.root)
    handler = functools.partial(PreviewHandler, directory=root)
    server = ThreadingHTTPServer((args.bind, args.port), handler)
    server.daemon_threads = True
    print(f"MOOWORK preview: http://{args.bind}:{args.port}/design-lab/site-mvp/  (root {root})", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
