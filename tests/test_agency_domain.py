import importlib.util
from pathlib import Path
import unittest

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('agency_domain',ROOT/'scripts'/'validate-agency-domain.py')
mod=importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)

class DomainTests(unittest.TestCase):
    def test_valid_public_hostnames(self):
        self.assertEqual(mod.valid_domain('Audit.Agency.COM'),'audit.agency.com')
        self.assertEqual(mod.valid_domain('site.client.co.uk'),'site.client.co.uk')
        self.assertEqual(mod.valid_email('admin@agency.com'),'admin@agency.com')

    def test_rejects_private_wildcard_and_injection(self):
        for candidate in ('localhost','audit.local','audit.internal','audit.example','audit.test',
                          '*.agency.com','https://agency.com','audit.agency.com:443',
                          'audit.agency.com/path','example.com\nCOOKIE_SECURE=false',
                          '10.0.0.1','agency','-x.agency.com','agency..com','agency.c0m'):
            with self.subTest(candidate=candidate),self.assertRaises(ValueError):mod.valid_domain(candidate)
        for email in ('root','root@localhost','root@company.example\nFLAG=1', 'root @agency.com'):
            with self.subTest(email=email),self.assertRaises(ValueError):mod.valid_email(email)

    def test_proxy_template_is_optional_and_requires_secure_cookies(self):
        overlay=(ROOT/'compose.https.yaml').read_text()
        base=(ROOT/'compose.yaml').read_text()
        caddy=(ROOT/'infra/caddy/Caddyfile').read_text()
        self.assertNotIn('proxy:',base)
        self.assertIn("COOKIE_SECURE: 'true'",overlay)
        self.assertIn('AGENCY_DOMAIN:',overlay)
        self.assertIn('ACME_EMAIL:',overlay)
        self.assertIn('condition: service_healthy',overlay)
        self.assertIn('reverse_proxy workbench:8080',caddy)
        self.assertIn('Strict-Transport-Security',caddy)
        self.assertIn('caddy_data:',overlay)

if __name__=='__main__':unittest.main()
