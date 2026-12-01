import importlib.util
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

spec=importlib.util.spec_from_file_location('publisher',Path(__file__).resolve().parents[1]/'scripts/publish_github.py')
publisher=importlib.util.module_from_spec(spec);spec.loader.exec_module(publisher)

class PublisherTests(unittest.TestCase):
    def setUp(self):
        (publisher.ROOT/'work').mkdir(exist_ok=True)
    def test_upload_reuses_matching_asset(self):
        with tempfile.TemporaryDirectory(dir=publisher.ROOT/'work') as directory:
            path=Path(directory)/'app.apk';path.write_bytes(b'apk')
            existing={'id':1,'name':path.name,'state':'uploaded','digest':'sha256:'+publisher.digest(path)}
            with patch.object(publisher,'asset_list',return_value=[existing]),patch.object(publisher,'request') as request:
                self.assertEqual(publisher.upload({'id':1,'draft':False},path),existing)
                request.assert_not_called()

    def test_published_asset_is_immutable(self):
        with tempfile.TemporaryDirectory(dir=publisher.ROOT/'work') as directory:
            path=Path(directory)/'app.apk';path.write_bytes(b'apk')
            with patch.object(publisher,'asset_list',return_value=[{'id':1,'name':path.name,'digest':'different'}]),patch.object(publisher,'request') as request:
                with self.assertRaisesRegex(RuntimeError,'Published asset differs'):
                    publisher.upload({'id':1,'draft':False},path)
                request.assert_not_called()

    def test_incomplete_draft_asset_can_be_replaced(self):
        with tempfile.TemporaryDirectory(dir=publisher.ROOT/'work') as directory:
            path=Path(directory)/'app.apk';path.write_bytes(b'apk')
            with patch.object(publisher,'asset_list',return_value=[{'id':9,'name':path.name,'state':'starter'}]),patch.object(publisher,'request',return_value={'id':10}) as request:
                publisher.upload({'id':1,'draft':True,'upload_url':'https://uploads.github.com/repos/test/releases/1/assets{?name}'},path)
                self.assertEqual(request.call_args_list[0].args,('DELETE','/repos/L-Poriaen/Daily-Tasks/releases/assets/9'))
                self.assertEqual(request.call_args_list[1].args[0],'POST')

if __name__=='__main__': unittest.main()
