import importlib.util
import os
from pathlib import Path
import stat
import subprocess
import sys
import tempfile
import unittest

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('agency_setup',ROOT/'scripts'/'agency-setup.py')
agency=importlib.util.module_from_spec(spec)
spec.loader.exec_module(agency)

class AgencySetupTests(unittest.TestCase):
    def test_generates_private_env_without_clobbering_data(self):
        with tempfile.TemporaryDirectory() as folder:
            path=Path(folder)/'.env'
            agency.create_config(path,8086,'127.0.0.1',['https://demo.example','https://client.example:8443'],False,False)
            content=path.read_text()
            self.assertEqual(stat.S_IMODE(path.stat().st_mode),0o600)
            self.assertIn('LOCAL_TESTING=false',content)
            self.assertIn('BIND_ADDRESS=127.0.0.1',content)
            self.assertIn('ALLOWED_ORIGINS=https://demo.example,https://client.example:8443',content)
            self.assertRegex(content,r'(?m)^API_TOKEN=[0-9a-f]{64}$')
            with self.assertRaises(FileExistsError):
                agency.create_config(path,8087,'127.0.0.1',[],False,False)
            self.assertEqual(content,path.read_text())

    def test_rejects_lan_without_explicit_consent_and_proxy_exposure(self):
        with tempfile.TemporaryDirectory() as folder:
            path=Path(folder)/'.env'
            with self.assertRaises(ValueError):agency.create_config(path,8086,'0.0.0.0',[],False,False)
            with self.assertRaises(ValueError):agency.create_config(path,8086,'0.0.0.0',[],True,True)
            with self.assertRaises(ValueError):agency.create_config(path,80,'127.0.0.1',[],False,False)
            self.assertFalse(path.exists())
            agency.create_config(path,8086,'0.0.0.0',[],False,True)
            self.assertIn('BIND_ADDRESS=0.0.0.0',path.read_text())

    def test_rejects_origin_injection_and_nonexact_targets(self):
        for origin in ('https://ok.example/path','https://ok.example/','https://ok.example?q=1',
                       'https://ok.example#fragment','https://user:pass@host.example',
                       'ftp://ok.example','https://ok.example,$PORT=bad','https://ok.example:bad',
                       'https://ok.example\nLOCAL_TESTING=true'):
            with self.subTest(origin=origin),self.assertRaises(ValueError):
                agency.valid_origin(origin)
        self.assertEqual(agency.valid_origin('https://example.org:443'),'https://example.org:443')

    def test_cli_does_not_echo_bootstrap_secret(self):
        with tempfile.TemporaryDirectory() as folder:
            path=Path(folder)/'.env'
            command=[sys.executable,str(ROOT/'scripts'/'agency-setup.py'),'--output',str(path),'--allowed-origin','https://example.org']
            result=subprocess.run(command,capture_output=True,text=True,check=True)
            secret=next(line.split('=',1)[1] for line in path.read_text().splitlines() if line.startswith('API_TOKEN='))
            self.assertNotIn(secret,result.stdout+result.stderr)
            self.assertIn('/login',result.stdout)
            self.assertIn('--env-file',result.stdout)
            self.assertIn(str(path),result.stdout)
            repeat=subprocess.run(command,capture_output=True,text=True)
            self.assertNotEqual(repeat.returncode,0)
            self.assertIn('never overwritten',repeat.stderr)

if __name__=='__main__':unittest.main()
