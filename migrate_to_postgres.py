#!/usr/bin/env python
"""Move the RCM portal dataset from the local SQLite file into a managed
Postgres instance (Supabase, Neon or Vercel Postgres).

Why this exists rather than a bare `dumpdata | loaddata`: every model uses a
BigAutoField primary key, so `loaddata` restores the explicit ids but leaves the
Postgres sequences behind at 1. The first insert after the migration then dies
with a duplicate-key error on an existing row. This script loads the data and
then walks every sequence forward past the highest id that was restored.

Usage
-----
    # 1. Export from the current SQLite database.
    python migrate_to_postgres.py --export portal-fixture.json

    # 2. Import into the target. Pass the connection string either as
    #    DATABASE_URL in the environment or with --database-url.
    DATABASE_URL='postgresql://user:pass@host:5432/db?sslmode=require' \\
        python migrate_to_postgres.py --import portal-fixture.json

Both steps print a row count per table and the import fails loudly on any
mismatch, so a partial or silent data loss cannot pass unnoticed.
"""
import argparse
import json
import os
import subprocess
import sys
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
MANAGED_APPS = ["users", "students", "base"]

# Environment variables that could otherwise steer the target connection away
# from the explicit DATABASE_URL. Empty string == treated as unset.
DATABASE_OVERRIDES = [
    "DB_ENGINE", "DB_NAME", "DB_USER", "DB_PASSWORD", "DB_HOST", "DB_PORT",
    "POSTGRES_HOST", "POSTGRES_USER", "POSTGRES_PASSWORD", "POSTGRES_DATABASE", "POSTGRES_PORT",
]


def fail(message):
    print(f"ERROR: {message}", file=sys.stderr)
    raise SystemExit(1)


def manage(*args):
    """Run a manage.py subcommand in a subprocess.

    A subprocess matters: the connection registry is built once at django.setup()
    and will not follow a database change made later in the same process.
    """
    result = subprocess.run(
        [sys.executable, str(BASE_DIR / "manage.py"), *args],
        cwd=str(BASE_DIR), capture_output=True, text=True,
    )
    if result.returncode != 0:
        fail(f"manage.py {' '.join(args)} failed:\n{result.stderr.strip()[-4000:]}")
    return result.stdout


def row_counts():
    """Count rows per table in whichever database is currently configured."""
    from django.db import connection
    from django.apps import apps

    counts = {}
    with connection.cursor() as cursor:
        for label in MANAGED_APPS:
            for model in apps.get_app_config(label).get_models():
                table = model._meta.db_table
                try:
                    cursor.execute(f'SELECT COUNT(*) FROM "{table}"')
                    counts[table] = cursor.fetchone()[0]
                except Exception:
                    # A missing table means migrations have not been applied yet.
                    counts[table] = None
    return counts, connection.vendor


def reset_sequences():
    """Advance every Postgres sequence past the highest restored primary key."""
    from django.db import connection
    from django.apps import apps

    with connection.cursor() as cursor:
        for label in MANAGED_APPS:
            for model in apps.get_app_config(label).get_models():
                table = model._meta.db_table
                pk_column = model._meta.pk.column
                cursor.execute("SELECT pg_get_serial_sequence(%s, %s)", [table, pk_column])
                sequence = cursor.fetchone()[0]
                if not sequence:
                    continue  # No serial-backed sequence; nothing to align.
                cursor.execute(
                    f'SELECT setval(%s, COALESCE((SELECT MAX("{pk_column}") FROM "{table}"), 1), '
                    f'(SELECT COUNT(*) > 0 FROM "{table}"))',
                    [sequence],
                )


def compare(before, after):
    print(f"\n{'table':<28}{'expected':>12}{'target':>12}   status")
    print("-" * 66)
    mismatches = []
    for table, expected in sorted(before.items()):
        actual = after.get(table)
        if actual == expected:
            status = "ok"
        elif actual is None:
            status = "MISSING"
            mismatches.append((table, expected, actual))
        else:
            status = f"DIFF ({actual - expected:+d})"
            mismatches.append((table, expected, actual))
        print(f"{table:<28}{str(expected):>12}{str(actual):>12}   {status}")
    total_before = sum(v for v in before.values() if v)
    total_after = sum(v for v in after.values() if v)
    print("-" * 66)
    print(f"{'TOTAL':<28}{total_before:>12}{total_after:>12}")
    return mismatches


def do_export(path):
    counts, vendor = row_counts()
    print(f"source database: {vendor}")
    print("dumping fixture ...", flush=True)
    # dumpdata writes to stdout, so capture it rather than reusing manage().
    result = subprocess.run(
        [sys.executable, str(BASE_DIR / "manage.py"), "dumpdata", "--indent", "1", *MANAGED_APPS],
        cwd=str(BASE_DIR), capture_output=True, text=True,
    )
    if result.returncode != 0:
        fail(f"dumpdata failed:\n{result.stderr.strip()[-4000:]}")
    fixture = BASE_DIR / path
    fixture.write_text(result.stdout)
    payload = json.loads(fixture.read_text())
    print(f"wrote {fixture} ({len(payload)} objects, {fixture.stat().st_size / 1e6:.1f} MB)")
    print("\nrow counts captured at export time:")
    for table, count in sorted(counts.items()):
        print(f"  {table:<28}{count}")
    print(f"\nNext: point DATABASE_URL at the target, then run --import {path}")


def do_import(path, url, skip_verify):
    fixture = BASE_DIR / path
    if not fixture.exists():
        fail(f"fixture not found: {fixture}")
    if not url.startswith(("postgres://", "postgresql://")):
        fail(f"expected a postgres:// connection string, got {url[:40]!r}")

    # Configure the target before anything imports django, so every in-process
    # query in this script - verification included - runs against Postgres and
    # not the local SQLite file.
    os.environ["DATABASE_URL"] = url
    for stray in DATABASE_OVERRIDES:
        os.environ[stray] = ""
    sys.path.insert(0, str(BASE_DIR))
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "recsom.settings")
    import django
    django.setup()

    before, vendor = row_counts()
    print(f"target database: {vendor}")
    if vendor != "postgresql":
        fail(f"target resolved to {vendor}, expected postgresql - check DATABASE_URL")

    missing = [t for t, c in before.items() if c is None]
    if missing:
        fail(f"tables missing on target (run `manage.py migrate` against it first): {missing}")

    occupied = {t: c for t, c in before.items() if c}
    if occupied:
        print(f"WARNING: target already holds {sum(occupied.values())} rows across "
              f"{len(occupied)} tables.")
        print("         Importing on top will likely collide on primary keys.")
        answer = input("         Type 'overwrite' to continue: ").strip()
        if answer != "overwrite":
            fail("aborted at user request")

    print("applying migrations (idempotent) ...", flush=True)
    manage("migrate", "--noinput")

    print("loading fixture ...", flush=True)
    manage("loaddata", str(fixture))

    print("resetting primary-key sequences ...", flush=True)
    reset_sequences()

    after, _ = row_counts()
    mismatches = compare(counts_reference(fixture), after)
    if mismatches:
        print(f"\n{len(mismatches)} table(s) did not match.", file=sys.stderr)
        for table, expected, actual in mismatches:
            print(f"  {table}: expected {expected}, got {actual}", file=sys.stderr)
        if not skip_verify:
            fail("row counts differ; re-run with --skip-verify to accept")
    else:
        print("\nAll tables match.")
    print("Primary-key sequences advanced past the restored ids.")


def counts_reference(fixture):
    """Row counts per table recorded in the fixture, as the source of truth.

    Fixture entries carry `app_label.ModelName`, which is not the table name
    (users.User lives in t_users), so resolve each label through the app
    registry rather than guessing.
    """
    from django.apps import apps

    tables = {}
    for label in MANAGED_APPS:
        for model in apps.get_app_config(label).get_models():
            tables[f"{label}.{model._meta.model_name}"] = model._meta.db_table

    counts = {}
    unknown = set()
    for obj in json.loads(fixture.read_text()):
        label = obj.get("model", "")
        table = tables.get(label)
        if table is None:
            unknown.add(label)
            continue
        counts[table] = counts.get(table, 0) + 1
    if unknown:
        fail(f"fixture references models not in {MANAGED_APPS}: {sorted(unknown)}")
    return counts


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--export", metavar="FILE", help="dump the current database to a JSON fixture")
    group.add_argument("--import", dest="import_", metavar="FILE", help="load a JSON fixture into DATABASE_URL")
    parser.add_argument("--database-url", help="Postgres connection string (overrides DATABASE_URL)")
    parser.add_argument("--skip-verify", action="store_true", help="warn instead of failing on row-count mismatches")
    args = parser.parse_args()

    if args.export:
        sys.path.insert(0, str(BASE_DIR))
        os.environ.setdefault("DJANGO_SETTINGS_MODULE", "recsom.settings")
        import django
        django.setup()
        do_export(args.export)
    else:
        do_import(args.import_, args.database_url or os.environ.get("DATABASE_URL", ""), args.skip_verify)


if __name__ == "__main__":
    main()
