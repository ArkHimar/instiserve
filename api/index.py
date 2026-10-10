"""
Vercel serverless WSGI entry point for the recsom Django project.

When the portal is mounted behind a path prefix (instiserve.org/rcm/ proxies to
recsom.vercel.app/rcm/), this performs the translation a reverse proxy would
normally do: strip MOUNT_PREFIX from PATH_INFO and record it as SCRIPT_NAME.

Django's WSGI handler reads SCRIPT_NAME from the environ and calls
set_script_prefix(), so reverse(), {% url %}, {% static %} and redirect()
all emit prefixed URLs, while the URLconf keeps matching ordinary root-relative
paths. Requests that arrive without the prefix are passed through untouched, so
the portal still works when opened directly on recsom.vercel.app.
"""
import os
import sys

# Add the project root to the Python path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "recsom.settings")

from django.core.wsgi import get_wsgi_application

_django_app = get_wsgi_application()


def _apply_mount_prefix(environ):
    """Rewrite a prefixed request into a root-mounted one, in place."""
    prefix = os.environ.get("MOUNT_PREFIX", "").strip().rstrip("/")
    if not prefix:
        return

    path = environ.get("PATH_INFO", "") or ""
    if path != prefix and not path.startswith(prefix + "/"):
        # Reached directly on recsom.vercel.app rather than through the proxy.
        return

    environ["SCRIPT_NAME"] = prefix
    environ["PATH_INFO"] = path[len(prefix):] or "/"


def application(environ, start_response):
    _apply_mount_prefix(environ)
    return _django_app(environ, start_response)
