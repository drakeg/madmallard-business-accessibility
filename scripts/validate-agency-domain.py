#!/usr/bin/env python3
"""Preflight a single-agency custom-domain HTTPS proxy without starting it."""
import argparse
import ipaddress
import re
import sys

DOMAIN_LABEL = re.compile(r'^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$')
EMAIL = re.compile(r'^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$')


def valid_domain(value):
    if not isinstance(value, str) or len(value) > 253 or value != value.strip():
        raise ValueError('Enter one valid public domain')
    domain=value.lower()
    if ('://' in domain or '/' in domain or ':' in domain or '*' in domain or '_' in domain
            or any(ord(char)>127 for char in domain)):
        raise ValueError('Use a DNS hostname without scheme, port, wildcard, underscore or path')
    labels=domain.split('.')
    if len(labels)<2 or not all(DOMAIN_LABEL.fullmatch(label) for label in labels):
        raise ValueError('Invalid DNS hostname')
    try:
        ipaddress.ip_address(domain)
    except ValueError:
        pass
    else:
        raise ValueError('Public domain required, not an IP address')
    if labels[-1] in ('local','localhost','test','invalid','example','internal') or not labels[-1].isalpha() or len(labels[-1])<2:
        raise ValueError('Use an actual public domain instead of a private/reserved/test hostname')
    return domain


def valid_email(value):
    if not isinstance(value,str) or len(value)>120 or not EMAIL.fullmatch(value):
        raise ValueError('Enter a valid ACME contact email')
    return value


def main(argv=None):
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--domain',required=True)
    parser.add_argument('--email',required=True)
    args=parser.parse_args(argv)
    try:
        domain=valid_domain(args.domain)
        valid_email(args.email)
    except ValueError as exc:
        parser.error(str(exc))
    print('Validated hostname format and certificate contact (DNS ownership and network reachability NOT verified).')
    print('Compose HTTPS overlay is opt-in. Obtain approval before opening ports 80/443 and enabling public ingress.')
    print(f'Domain: {domain}')
    return 0

if __name__=='__main__':sys.exit(main())
