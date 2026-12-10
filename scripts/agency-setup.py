#!/usr/bin/env python3
"""Safely initialize a dedicated white-label Docker Compose installation.

This script creates only a config file. It does not deploy, alter the database,
create users, start a container, expose a socket, or print its secret.
"""
import argparse
import ipaddress
import os
import shlex
from pathlib import Path
import secrets
import stat
import sys
from urllib.parse import urlsplit


def valid_origin(value: str) -> str:
    value = value.strip()
    try:
        parsed = urlsplit(value)
        port = parsed.port
        if parsed.scheme not in ("http", "https") or not parsed.hostname or parsed.username or parsed.password:
            raise ValueError("invalid scheme or authority")
        if parsed.path or parsed.query or parsed.fragment or not parsed.netloc:
            raise ValueError("origins must contain only scheme, host and optional port")
        if port is not None and not 1 <= port <= 65535:
            raise ValueError("invalid port")
        if any(c in value for c in ("\n", "\r", "#", " ", ",", "$", "=", "\t", "'", '"', "\\")):
            raise ValueError("invalid characters")
    except ValueError as exc:
        raise ValueError(f"Invalid origin '{value}': {exc}") from exc
    return value


def create_config(output: Path, port: int, binding: str, origins: list[str], secure_cookie: bool, lan: bool) -> None:
    if not 1024 <= port <= 65535:
        raise ValueError("Port must be between 1024 and 65535")
    if binding not in ("127.0.0.1", "0.0.0.0"):
        raise ValueError("Binding must be 127.0.0.1 or 0.0.0.0")
    if binding == "0.0.0.0" and not lan:
        raise ValueError("LAN binding requires an explicit --allow-trusted-lan flag")
    if secure_cookie and binding == "0.0.0.0":
        raise ValueError("Use loopback binding behind an HTTPS reverse proxy; do not expose this backend directly")
    if output.is_symlink() or output.exists():
        raise FileExistsError(f"Configuration already exists: {output} (never overwritten)")
    if not output.parent.is_dir():
        raise ValueError("Output directory does not exist")
    validated = [valid_origin(origin) for origin in origins]
    if len(set(validated)) != len(validated):
        raise ValueError("Duplicate allowed origins")
    token = secrets.token_hex(32)
    contents = (
        "# Private installation config. Never commit or share this file.\n"
        "# API_TOKEN is required only for the one-time administrator bootstrap.\n"
        f"API_TOKEN={token}\n"
        f"ALLOWED_ORIGINS={','.join(validated)}\n"
        f"PORT={port}\n"
        f"BIND_ADDRESS={binding}\n"
        "LOCAL_TESTING=false\n"
        f"COOKIE_SECURE={'true' if secure_cookie else 'false'}\n"
    )
    descriptor = os.open(output, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    try:
        os.fchmod(descriptor, stat.S_IRUSR | stat.S_IWUSR)
        with os.fdopen(descriptor, "w", encoding="utf-8") as stream:
            stream.write(contents)
    except BaseException:
        output.unlink(missing_ok=True)
        raise


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=Path(__file__).resolve().parents[1] / ".env")
    parser.add_argument("--port", type=int, default=8086)
    parser.add_argument("--bind", choices=("127.0.0.1", "0.0.0.0"), default="127.0.0.1")
    parser.add_argument("--allow-trusted-lan", action="store_true", help="Explicitly allow trusted-LAN binding; not public exposure")
    parser.add_argument("--allowed-origin", action="append", default=[], help="Exact approved HTTP(S) target origin; repeat to add more")
    parser.add_argument("--behind-https-proxy", action="store_true", help="Enable secure cookies with a separately configured HTTPS reverse proxy")
    args = parser.parse_args(argv)
    try:
        create_config(args.output, args.port, args.bind, args.allowed_origin, args.behind_https_proxy, args.allow_trusted_lan)
    except (ValueError, FileExistsError, OSError) as exc:
        parser.error(str(exc))
    print(f"Configuration created at {args.output} (owner-only permissions; secret intentionally not shown).")
    extra = "" if args.output.resolve() == (Path(__file__).resolve().parents[1] / ".env") else f"--env-file {shlex.quote(str(args.output))} "
    print(f"Run: docker compose {extra}config --quiet && docker compose {extra}up --build -d")
    address = "https://your-custom-domain/login" if args.behind_https_proxy else f"http://127.0.0.1:{args.port}/login"
    print(f"Open {address} and use API_TOKEN from your private config for first-admin setup.")
    if args.bind == "0.0.0.0":
        print("SECURITY: Trusted LAN only. Restrict the host firewall; no Internet exposure or sensitive logins over HTTP.")
    if not args.allowed_origin:
        print("NOTE: Target origins are unrestricted. Every scan still requires permission; consider --allowed-origin for agency policy.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
