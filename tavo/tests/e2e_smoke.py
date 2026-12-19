#!/usr/bin/env python3
"""End-to-end smoke test against the running dev server (real HTTP flows)."""
import re, html as htmllib, json, os, ssl, sys, time, urllib.request, urllib.parse, http.cookiejar

BASE = os.environ.get("TAVO_BASE_URL", "http://localhost:3157").rstrip("/")
ORIGIN = f"{urllib.parse.urlsplit(BASE).scheme}://{urllib.parse.urlsplit(BASE).netloc}"
HOST = urllib.parse.urlsplit(BASE).netloc
EXPECT_DEV_RESET_LINK = os.environ.get("EXPECT_DEV_RESET_LINK") == "1"
ALLOW_UNVERIFIED_SSL = os.environ.get("TAVO_INSECURE_SSL") == "1"
PASS = []
FAIL = []

def check(name, cond, extra=""):
    (PASS if cond else FAIL).append(name)
    print(("  ✓ " if cond else "  ✗ ") + name + (f"  [{extra}]" if extra and not cond else ""))

class Client:
    def __init__(self):
        self.jar = http.cookiejar.CookieJar()
        self.extra_headers = {}
        handlers = [urllib.request.HTTPCookieProcessor(self.jar), NoRedirect()]
        if ALLOW_UNVERIFIED_SSL:
            # Local Python installations may not have a CA bundle. Use only
            # for an explicit smoke run against a known deployment URL.
            handlers.append(urllib.request.HTTPSHandler(context=ssl._create_unverified_context()))
        self.opener = urllib.request.build_opener(*handlers)

    @staticmethod
    def _hdrs(h):
        return {k.lower(): v for k, v in h.items()}

    @staticmethod
    def _url(path):
        # A base-path root is canonical without a trailing slash (`/tavo`).
        return BASE if path == "/" else BASE + path

    def get(self, path):
        req = urllib.request.Request(self._url(path), headers={"Host": HOST, **self.extra_headers})
        try:
            with self.opener.open(req, timeout=120) as r:
                return r.status, self._hdrs(r.headers), r.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as e:
            return e.code, self._hdrs(e.headers), e.read().decode("utf-8", "replace")

    def post(self, path, fields, follow=False):
        # Server-action MPA fallback requires multipart/form-data
        boundary = "----tavoSmokeBoundary7MA4YWxk"
        parts = []
        for k, v in fields.items():
            parts.append(
                f'--{boundary}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'
            )
        parts.append(f"--{boundary}--\r\n")
        body = "".join(parts).encode()
        req = urllib.request.Request(
            self._url(path), data=body, method="POST",
            headers={
                "Content-Type": f"multipart/form-data; boundary={boundary}",
                "Origin": ORIGIN,
                "Referer": self._url(path),
                "Host": HOST,
                **self.extra_headers,
            })
        try:
            with self.opener.open(req, timeout=120) as r:
                return r.status, self._hdrs(r.headers), r.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as e:
            return e.code, self._hdrs(e.headers), e.read().decode("utf-8", "replace")

    def cookie(self, name):
        for c in self.jar:
            if c.name == name:
                return c.value
        return None


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None  # never follow — we inspect redirects


def action_fields(page_html, form_index=0):
    forms = re.findall(r'<form[^>]*action=""[^>]*>(.*?)</form>', page_html, re.S)
    if not forms:
        return None
    fields = {}
    for inp in re.findall(r"<input\b[^>]*>", forms[form_index]):
        name = re.search(r'name="([^"]+)"', inp)
        if not name:
            continue
        val = re.search(r'value="([^"]*)"', inp)
        fields[htmllib.unescape(name.group(1))] = htmllib.unescape(val.group(1)) if val else ""
    return fields


print("── Authentication ──")

# 1. signed out root redirects
c = Client()
code, hdrs, body = c.get("/")
check("signed-out / redirects to login", code in (302, 307) and "/login" in hdrs.get("location", ""), f"{code} {hdrs.get('Location')}")

# 2. wrong credentials
code, hdrs, body = c.get("/login")
fields = action_fields(body)
check("login form has action fields", bool(fields))
code, hdrs, body = c.post("/login", {**fields, "email": "demo@tavo.app", "password": "wrongpass1"})
check("wrong password → clear error", code == 200 and "Incorrect email or password" in body, f"code={code}")
check("wrong password → no session", c.cookie("tavo_session") is None)

# 3. empty fields
code, hdrs, body = c.post("/login", {**fields, "email": "", "password": ""})
check("empty login → field error", code == 200 and ("required" in body.lower() or "Email" in body), f"code={code}")

# 4. correct login (MPA action post)
code, hdrs, body = c.post("/login", {**fields, "email": "demo@tavo.app", "password": "TavoDemo!2026"})
loc = hdrs.get("location", "")
check("login succeeds → redirect home", code in (302, 303, 307) and loc == "/", f"{code} {loc}")
check("session cookie set", c.cookie("tavo_session") is not None)

# 5. authenticated pages render
for path, marker in [
    ("/", "Good "),           # greeting
    ("/tasks", "My Tasks"),
    ("/today", "Today"),
    ("/upcoming", "Upcoming"),
    ("/completed", "Completed"),
    ("/lists", "My Lists"),
    ("/shared", "Shared with me"),
    ("/settings", "Settings"),
]:
    code, hdrs, body = c.get(path)
    check(f"GET {path} renders ({marker})", code == 200 and marker in body, f"code={code}")

# 6. seeded content visible
code, hdrs, body = c.get("/lists")
check("seeded list visible", "Work priorities" in body)
code, hdrs, body = c.get("/")
check("overview shows focus tasks", "Ship the Tavo landing copy" in body)

# 7. session persists across "refresh" (same cookie, fresh client)
sess = c.cookie("tavo_session")
c2 = Client()
c2.extra_headers = {"Cookie": f"tavo_session={sess}"}
code, hdrs, body = c2.get("/")
check("session persists in a fresh client", code == 200 and "Good " in body, f"code={code}")

# 8. logout
code, hdrs, body = c2.get("/lists")
# logout form is in the sidebar: find its action fields (form with no named action)
logout_fields = None
for m in re.finditer(r"<form[^>]*>(.*?)</form>", body, re.S):
    f = action_fields("<form action=''>" + m.group(1) + "</form>")
    if f and all(k.startswith("$ACTION") for k in f) and len(f) >= 1:
        # multiple action forms; try each
        pass
# simpler: POST to /lists with the sidebar logout action — find ALL action field groups
groups = []
for fm in re.findall(r"<form[^>]*>(.*?)</form>", body, re.S):
    f = {}
    for inp in re.findall(r"<input\b[^>]*>", fm):
        n = re.search(r'name="(\$ACTION[^"]*)"', inp)
        if n:
            v = re.search(r'value="([^"]*)"', inp)
            f[htmllib.unescape(n.group(1))] = htmllib.unescape(v.group(1)) if v else ""
    if f:
        groups.append(f)
check("found action forms for logout", len(groups) >= 1, f"groups={len(groups)}")
logged_out = False
for g in groups:
    code, hdrs, body = c2.post("/lists", g)
    if code in (302, 303, 307) and "/login" in hdrs.get("location", ""):
        logged_out = True
        break
check("logout destroys session → login redirect", logged_out)
code, hdrs, body = c2.get("/")
check("after logout / sends to login", code in (302, 307) and "/login" in hdrs.get("location", ""))

# 9. signup duplicate
c3 = Client()
code, hdrs, body = c3.get("/signup")
fields = action_fields(body)
code, hdrs, body = c3.post("/signup", {**fields, "name": "Dup", "email": "demo@tavo.app", "password": "abcdefgh"})
check("duplicate signup → clear error", code == 200 and "already exists" in body, f"code={code}")

# 10. fresh signup works
c4 = Client()
code, hdrs, body = c4.get("/signup")
fields = action_fields(body)
unique_email = f"newuser-smoke-{int(time.time())}@test.dev"
code, hdrs, body = c4.post("/signup", {**fields, "name": "Test User", "email": unique_email, "password": "Sup3rSecret!"})
check("fresh signup → redirected in", code in (302, 303, 307) and c4.cookie("tavo_session") is not None, f"{code}")
code, hdrs, body = c4.get("/lists")
check("new user sees empty lists state", code == 200 and ("Create your first list" in body or "New list" in body))

# 11. forgot password (dev link)
c5 = Client()
code, hdrs, body = c5.get("/forgot-password")
fields = action_fields(body)
code, hdrs, body = c5.post("/forgot-password", {**fields, "email": "demo@tavo.app"})
check("forgot-password returns generic success", code == 200 and "reset" in body.lower(), f"code={code}")
if EXPECT_DEV_RESET_LINK:
    check("dev mode exposes reset link", "reset-password?token=" in body)
else:
    check("production hides reset link", "reset-password?token=" not in body)

print()
print("── Lists, sharing & isolation (IDOR) ──")

OWN_LIST = "cmxrm2c1k0003nzp1bubr5gh2"        # demo's "Work priorities"
SHARED_EDIT = "cmxrm2c3n0013nzp101bsh3cp"     # casey's list, demo = accepted EDITOR
PENDING_INVITE = "cmxrm2c4n001hnzp19qhrkafl"  # casey's list, demo invite NOT accepted

# log in fresh as demo
cD = Client()
code, hdrs, body = cD.get("/login")
fields = action_fields(body)
code, hdrs, body = cD.post("/login", {**fields, "email": "demo@tavo.app", "password": "TavoDemo!2026"})
check("demo login for isolation tests", code in (302, 303, 307), str(code))

code, hdrs, body = cD.get(f"/lists/{OWN_LIST}")
check("own list page renders tasks", code == 200 and "Ship the Tavo landing copy" in body, str(code))
check("own list shows open count", "open" in body)

code, hdrs, body = cD.get(f"/lists/{SHARED_EDIT}")
check("accepted EDIT share accessible", code == 200 and "Team offsite checklist" in body, str(code))
check("editor badge rendered", "Editor" in body)

code, hdrs, body = cD.get(f"/lists/{PENDING_INVITE}")
check("PENDING invite gives NO access (404)", code == 404, str(code))

code, hdrs, body = cD.get("/lists/cmnotareallistid000000")
check("unknown/foreign list id → 404", code == 404, str(code))

code, hdrs, body = cD.get("/lists/cmnotareallistid000000")
check("404 page has no data leakage", code == 404 and "Book club" not in body and "Team offsite" not in body)

code, hdrs, body = cD.get("/api/export")
check("export endpoint returns JSON", code == 200 and "application/json" in hdrs.get("content-type", ""), str(code))
if code == 200:
    payload = json.loads(body)
    names = [l["name"] for l in payload.get("lists", [])]
    check("export = own data only (3 lists)", len(names) == 3 and "Book club picks" not in names, str(names))
    check("export never includes password hash", "passwordHash" not in body)

# a second account cannot reach demo's list at all (no relationship)
cX = Client()
code, hdrs, body = cX.get("/login")
fields = action_fields(body)
code, hdrs, body = cX.post("/login", {**fields, "email": "casey@tavo.test", "password": os.environ["TAVO_TEST_COLLABORATOR_PASSWORD"]})
check("casey login", code in (302, 303, 307), str(code))
code, hdrs, body = cX.get(f"/lists/{OWN_LIST}")  # casey has VIEW share on Work priorities
check("casey sees shared list as viewer (200 + Viewer)", code == 200 and "Viewer" in body, str(code))

# casey's private list id should 404 for a random third account
cZ = Client()
unique = f"thirdparty-{int(__import__('time').time())}@test.dev"
code, hdrs, body = cZ.get("/signup")
fields = action_fields(body)
code, hdrs, body = cZ.post("/signup", {**fields, "name": "Third", "email": unique, "password": "AnotherPass1!"})
check("third account signup", code in (302, 303, 307), str(code))
code, hdrs, body = cZ.get(f"/lists/{SHARED_EDIT}")
check("unrelated account → 404 on casey's list", code == 404, str(code))
code, hdrs, body = cZ.get(f"/lists/{OWN_LIST}")
check("unrelated account → 404 on demo's list", code == 404, str(code))

print()
print(f"PASS {len(PASS)}  FAIL {len(FAIL)}")
if FAIL:
    print("Failed:", ", ".join(FAIL))
    sys.exit(1)
