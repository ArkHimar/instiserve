#!/usr/bin/env python3
"""Convert PostgreSQL pg_dump output to SQLite-compatible SQL."""

import re
import sys

DUMP_FILE = "/Users/stream/Documents/GradeVerse/rcm/old portal files/rebuild rcm old portal/recsomdb_20240911_072531"
OUTPUT_FILE = "/Users/stream/Documents/GradeVerse/rcm/old portal files/rebuild rcm old portal/recsom/sqlite_import.sql"


def parse_copy_section(lines, start_idx):
    """Parse a COPY ... FROM stdin; section and return (table_name, columns, rows, end_idx)."""
    header = lines[start_idx]
    match = re.match(r'COPY public\.(\S+) \((.*?)\) FROM stdin;', header)
    if not match:
        return None, None, None, start_idx

    table_name = match.group(1)
    columns = [c.strip() for c in match.group(2).split(',')]

    rows = []
    idx = start_idx + 1
    while idx < len(lines) and lines[idx].strip() != '\\.':
        line = lines[idx]
        if line.strip():
            rows.append(line)
        idx += 1

    return table_name, columns, rows, idx


def escape_sqlite_value(value):
    """Escape a value for SQLite."""
    if value == r'\N' or value == 'nan' or value == 'NaN':
        return 'NULL'
    if value.upper() == 'TRUE':
        return '1'
    if value.upper() == 'FALSE':
        return '0'
    if value.upper() == 'NOW()':
        return "datetime('now')"
    if value.startswith("'") and value.endswith("'"):
        # Already a string literal, escape single quotes
        inner = value[1:-1].replace("'", "''")
        return f"'{inner}'"
    # Try as number
    try:
        float(value)
        return value
    except ValueError:
        pass
    # Treat as string
    inner = value.replace("'", "''")
    return f"'{inner}'"


def convert_copy_to_inserts(table_name, columns, rows):
    """Convert a COPY section to SQLite INSERT statements."""
    inserts = []
    col_list = ', '.join(f'"{c}"' for c in columns)

    for row in rows:
        # Split by tab, but be careful with values
        values = row.rstrip('\n').split('\t')
        if len(values) != len(columns):
            # Fallback: try to handle edge cases
            values = values[:len(columns)]

        escaped = [escape_sqlite_value(v) for v in values]
        val_list = ', '.join(escaped)
        inserts.append(f'INSERT INTO "{table_name}" ({col_list}) VALUES ({val_list});')

    return inserts


def main():
    with open(DUMP_FILE, 'r', encoding='utf-8') as f:
        lines = f.readlines()

    output_lines = [
        "PRAGMA foreign_keys = OFF;",
        "BEGIN TRANSACTION;",
        "",
    ]

    idx = 0
    while idx < len(lines):
        line = lines[idx]
        if line.startswith('COPY public.'):
            table_name, columns, rows, end_idx = parse_copy_section(lines, idx)
            if table_name and rows:
                inserts = convert_copy_to_inserts(table_name, columns, rows)
                output_lines.extend(inserts)
                output_lines.append("")
            idx = end_idx + 1
        else:
            idx += 1

    output_lines.append("COMMIT;")
    output_lines.append("PRAGMA foreign_keys = ON;")

    with open(OUTPUT_FILE, 'w', encoding='utf-8') as f:
        f.write('\n'.join(output_lines))

    print(f"Converted dump written to {OUTPUT_FILE}")
    print(f"Total lines: {len(output_lines)}")


if __name__ == '__main__':
    main()
