"""
Vercel serverless WSGI entry point for the recsom Django project.

Two proxy behaviours have to be neutralised here, because Vercel's edge does not
pass request paths through untouched when they are rewritten to another origin:

1. Mount prefix. When the portal is served at instiserve.org/rcm/ the request
   still arrives with its /rcm prefix. This strips MOUNT_PREFIX from PATH_INFO
   and records it as SCRIPT_NAME - the translation a reverse proxy would do.
   Django's WSGI handler reads SCRIPT_NAME and calls set_script_prefix(), so
   reverse(), {% url %}, {% static %} and redirect() all emit prefixed URLs
   while the URLconf keeps matching ordinary root-relative paths.

2. Trailing slashes. The proxy strips them, which breaks every URLconf entry
   that ends in a slash - all of django.contrib.admin, plus password-reset and
   api-auth. Django's APPEND_SLASH then redirects back to the slash form, the
   proxy strips it again, and the browser is caught in a redirect loop that grows
   a nested ?next= parameter on every hop. Rather than depend on a proxy-layer
   setting to preserve slashes, this resolves the incoming path against the
   URLconf and falls back to the slash variant when that is the form that
   actually matches.

Requests that arrive in a form Django already resolves are passed through
untouched, so the portal still works when opened directly on recsom.vercel.app.
"""
import os
import sys

# Add the project root to the Python path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "recsom.settings")

from django.core.wsgi import get_wsgi_application

_django_app = get_wsgi_application()

from django.urls import Resolver404, resolve  # noqa: E402  (needs the app loaded)


def _strip_mount_prefix(environ):
    prefix = os.environ.get("MOUNT_PREFIX", "").strip().rstrip("/")
    if not prefix:
        return
    path = environ.get("PATH_INFO", "") or ""
    if path != prefix and not path.startswith(prefix + "/"):
        # Reached directly on recsom.vercel.app rather than through the proxy.
        return
    environ["SCRIPT_NAME"] = prefix
    environ["PATH_INFO"] = path[len(prefix):] or "/"


def _restore_stripped_trailing_slash(environ):
    """Serve the slash-suffixed URL when that is the one the URLconf defines.

    Only reached when the incoming path does not resolve at all, so a genuine
    404 still 404s - this cannot mask a missing route, it only rescues one whose
    trailing slash the proxy removed.
    """
    path = environ.get("PATH_INFO", "") or ""
    if path.endswith("/") or not path.strip("/"):
        return
    try:
        resolve(path)
        return
    except Resolver404:
        pass
    try:
        resolve(path + "/")
    except Resolver404:
        return
    environ["PATH_INFO"] = path + "/"


def application(environ, start_response):
    _strip_mount_prefix(environ)
    _restore_stripped_trailing_slash(environ)
    return _django_app(environ, start_response)
