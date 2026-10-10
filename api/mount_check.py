"""Exercise the WSGI entry point under a mount prefix, the way the
instiserve.org/rcm proxy would. Run with MOUNT_PREFIX set by the caller."""
import io
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "recsom.settings")

import importlib.util  # noqa: E402

_spec = importlib.util.spec_from_file_location(
    "recsom_wsgi", os.path.join(os.path.dirname(os.path.abspath(__file__)), "index.py")
)
_module = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_module)
application = _module.application


def call(path, host="instiserve.org"):
    environ = {
        "REQUEST_METHOD": "GET",
        "PATH_INFO": path,
        "SCRIPT_NAME": "",
        "QUERY_STRING": "",
        "SERVER_NAME": "instiserve.org",
        "SERVER_PORT": "443",
        "SERVER_PROTOCOL": "HTTP/1.1",
        "HTTP_HOST": host,
        "wsgi.url_scheme": "https",
        "wsgi.input": io.BytesIO(b""),
        "wsgi.errors": sys.stderr,
        "wsgi.multithread": False,
        "wsgi.multiprocess": False,
        "wsgi.run_once": False,
    }
    captured = {}

    def start_response(status, headers, exc_info=None):
        captured["status"] = status
        captured["headers"] = headers
        return lambda data: None

    chunks = b"".join(application(environ, start_response))
    return captured["status"], dict(captured["headers"]), chunks.decode("utf-8", "replace")


def main():
    prefix = os.environ.get("MOUNT_PREFIX", "")
    print(f"MOUNT_PREFIX = {prefix!r}\n")

    for path in ["/rcm/", "/rcm/login", "/login", "/rcm/admin/login/", "/rcm/admin/login",
                 "/rcm/password-reset/", "/rcm/password-reset", "/login/", "/rcm/nope", "/rcm/nope/"]:
        status, headers, body = call(path)
        location = headers.get("Location", "")
        print(f"{path:26} -> {status}  {location}")

    # Generated URLs must carry the prefix so the browser stays on instiserve.org.
    print("\n--- URLs emitted on a prefixed login page ---")
    status, _, body = call("/rcm/login")
    print("status:", status)
    import re

    for pattern in (r'action="[^"]*"', r'(?:href|src)="/[^"]*"'):
        found = sorted(set(re.findall(pattern, body)))
        for item in found[:12]:
            print("  ", item)

    print("\n--- static assets ---")
    for asset in ["/rcm/static/css/style1.css", "/static/css/style1.css", "/rcm/static/rcm_logo.png"]:
        status, headers, body = call(asset)
        print(f"{asset:34} -> {status} {headers.get('Content-Type','')} {len(body)} bytes")


if __name__ == "__main__":
    main()
