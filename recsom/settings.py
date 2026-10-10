
from pathlib import Path
import os

BASE_DIR = Path(__file__).resolve().parent.parent

# Sessions, CSRF tokens and password-reset links are all signed with this key, so
# it must come from the environment in production - a committed key would let
# anyone forge a session cookie. Generate with:
#   python -c "from django.core.management.utils import get_random_secret_key as k; print(k())"
SECRET_KEY = os.environ.get('DJANGO_SECRET_KEY', '').strip() or 'django-insecure-d2j&5*3im))1cx*x2_veq2p^jd3+65wp1(w&!d#2ak_2zte9(='

DEBUG = os.environ.get('DEBUG', 'False') == 'True'

if os.environ.get('VERCEL') and SECRET_KEY.startswith('django-insecure-'):
    # Loud rather than fatal: a missing key breaks every signed cookie, which is
    # a far worse failure mode to debug from a 500 page than a clear warning.
    import warnings
    warnings.warn(
        'DJANGO_SECRET_KEY is not set - falling back to the committed development '
        'key. Set DJANGO_SECRET_KEY in the Vercel project environment.',
        RuntimeWarning,
    )

ALLOWED_HOSTS = [
    'localhost', '127.0.0.1', '[::1]', 'testserver',
    'instiserve.org', 'www.instiserve.org',
    '.vercel.app',
]
HOST = os.environ.get('HOST', 'http://localhost:8099/')
INTERNAL_IPS = [
    # ...
    "127.0.0.1",
    # ...
]

CSRF_TRUSTED_ORIGINS = [
    'https://*.recsom.run.edu.ng',
    'http://recsom.run.edu.ng',
    'https://recsom.run.edu.ng',
    'https://instiserve.org',
    'https://www.instiserve.org',
    'http://instiserve.org',
    'http://www.instiserve.org',
]

# Application definition

INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',

    #  'debug_toolbar',
    'rest_framework',
    # 'crispy_forms',

    'base',
    'students',
    'users',
]

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',

    'django_session_timeout.middleware.SessionTimeoutMiddleware',
]

ROOT_URLCONF = 'recsom.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [BASE_DIR / 'templates'],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'recsom.wsgi.application'


# Database
# https://docs.djangoproject.com/en/4.1/ref/settings/#databases



def _database_from_url(url):
    """Parse a postgres:// / postgresql:// connection string into a Django
    DATABASES entry. Accepts the schemes used by Vercel Postgres, Neon and
    Supabase, including `?sslmode=require` query parameters."""
    from urllib.parse import urlparse, unquote, parse_qs

    parsed = urlparse(url)
    if parsed.scheme not in ('postgres', 'postgresql', 'psql'):
        raise ValueError('DATABASE_URL must be a postgres:// connection string, got %r' % parsed.scheme)

    options = parse_qs(parsed.query)
    config = {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': unquote(parsed.path.lstrip('/')),
        'USER': unquote(parsed.username or ''),
        'PASSWORD': unquote(parsed.password or ''),
        'HOST': unquote(parsed.hostname or ''),
        'PORT': str(parsed.port or ''),
    }
    # Managed providers hand out certificates, so require TLS unless the
    # connection string explicitly says otherwise.
    sslmode = (options.get('sslmode') or [''])[0]
    if sslmode:
        config['OPTIONS'] = {'sslmode': sslmode}
    if 'sslrootcert' in options:
        config.setdefault('OPTIONS', {})['sslrootcert'] = options['sslrootcert'][0]
    return config


def _database_from_env():
    """Resolve the database config from the environment.

    Precedence:
      1. DATABASE_URL      - a full postgres:// connection string
                              (what Vercel Postgres, Neon and Supabase all emit)
      2. POSTGRES_*        - the discrete vars Vercel injects for Postgres
      3. DB_*              - the original discrete vars, kept for compatibility
      4. local SQLite file
    """
    database_url = os.environ.get('DATABASE_URL', '').strip()
    if database_url:
        return _database_from_url(database_url)

    postgres_host = os.environ.get('POSTGRES_HOST', '').strip()
    if postgres_host:
        return {
            'ENGINE': 'django.db.backends.postgresql',
            'NAME': os.environ.get('POSTGRES_DATABASE', os.environ.get('POSTGRES_DB', 'postgres')),
            'USER': os.environ.get('POSTGRES_USER', 'postgres'),
            'PASSWORD': os.environ.get('POSTGRES_PASSWORD', ''),
            'HOST': postgres_host,
            'PORT': os.environ.get('POSTGRES_PORT', '5432'),
        }

    engine = os.environ.get('DB_ENGINE', '').strip()
    if engine:
        return {
            'ENGINE': engine,
            'NAME': os.environ.get('DB_NAME', str(BASE_DIR / 'db.sqlite3')),
            'USER': os.environ.get('DB_USER', ''),
            'PASSWORD': os.environ.get('DB_PASSWORD', ''),
            'HOST': os.environ.get('DB_HOST', ''),
            'PORT': os.environ.get('DB_PORT', ''),
        }

    return {'ENGINE': 'django.db.backends.sqlite3', 'NAME': str(BASE_DIR / 'db.sqlite3')}


DATABASES = {'default': _database_from_env()}

if DATABASES['default']['ENGINE'] == 'django.db.backends.postgresql':
    # Vercel reuses a warm lambda across requests but spins up a fresh one on
    # demand, so hold the connection open instead of reconnecting per request -
    # otherwise every cold start pays a full TLS handshake to the database and
    # the provider's connection cap gets exhausted quickly.
    DATABASES['default']['CONN_MAX_AGE'] = int(os.environ.get('DB_CONN_MAX_AGE', '600'))
    DATABASES['default']['CONN_HEALTH_CHECKS'] = True
    # Managed Postgres terminates TLS; keep Django's own CA bundle in play and
    # let the pool reuse a single verified connection.
    DATABASES['default'].setdefault('OPTIONS', {}).setdefault('sslmode', 'require')
    DATABASES['default']['ATOMIC_REQUESTS'] = False



# Password validation
# https://docs.djangoproject.com/en/4.1/ref/settings/#auth-password-validators

AUTH_PASSWORD_VALIDATORS = [
    {
        'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator',
    },
]


# Internationalization
# https://docs.djangoproject.com/en/4.1/topics/i18n/

LANGUAGE_CODE = 'en-us'

TIME_ZONE = 'UTC'

USE_I18N = True

USE_TZ = True


# MIDDLEWARE = MIDDLEWARE + [
#     'debug_toolbar.middleware.DebugToolbarMiddleware',
# ]


# Static files (CSS, JavaScript, Images)
# https://docs.djangoproject.com/en/4.1/howto/static-files/

# When the portal is served through a path-based proxy (instiserve.org/rcm/ ->
# recsom.vercel.app/rcm/), MOUNT_PREFIX holds the prefix the proxy forwards.
# api/index.py strips it from PATH_INFO and records it as SCRIPT_NAME, which
# makes reverse() emit prefixed URLs, while the URLconf keeps matching plain
# root-relative paths. Leave it empty to run the portal mounted at the root.
MOUNT_PREFIX = os.environ.get('MOUNT_PREFIX', '').strip().rstrip('/')

STATIC_URL = f'{MOUNT_PREFIX}/static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'
STATICFILES_DIRS = [
    os.path.join(BASE_DIR, 'static')
]

STATICFILES_STORAGE = 'whitenoise.storage.CompressedStaticFilesStorage'

if MOUNT_PREFIX:
    # WhiteNoise matches against the already-stripped PATH_INFO, so its prefix
    # must exclude the mount point. Set it explicitly rather than letting it
    # derive the value from get_script_prefix(): the middleware is constructed
    # before the first request, when the script prefix is still unset.
    WHITENOISE_STATIC_PREFIX = '/static/'
# STATIC_URL = 'static/'

# STATICFILES_DIRS = [
#     BASE_DIR / 'static'
# ]

# Default primary key field type
# https://docs.djangoproject.com/en/4.1/ref/settings/#default-auto-field

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'


# Customize user model
AUTH_USER_MODEL = 'users.User'

SESSION_EXPIRE_SECONDS = 3600
SESSION_EXPIRE_AFTER_LAST_ACTIVITY = True
SESSION_EXPIRE_AFTER_LAST_ACTIVITY_GRACE_PERIOD = 3600 # group by minute
SESSION_TIMEOUT_REDIRECT = 'index'



REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': [
        'rest_framework.authentication.BasicAuthentication',
        'rest_framework.authentication.SessionAuthentication',
    ]
}
