import importlib.util
from pathlib import Path
import sys
import tempfile
import unittest

SCRIPTS=Path(__file__).resolve().parents[1]/'scripts'
sys.path.insert(0,str(SCRIPTS))
from source_publish import source_files,blob_sha,publish_source
from build_provenance import write_build,verify_build,WEB_FILES

class SourceTests(unittest.TestCase):
    def test_allowlist_excludes_secrets_and_artifacts(self):
        with tempfile.TemporaryDirectory() as temporary:
            root=Path(temporary)
            for name in ['app.js','android/src/Main.java','android/signing/password.txt','assets/icon.png','work/github-token.txt','.credentials/token.dpapi','outputs/build.apk','scripts/__pycache__/x.pyc']:
                path=root/name;path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(b'source')
            self.assertEqual([name for name,_ in source_files(root)],['android/src/Main.java','app.js','assets/icon.png'])
            (root/'app.js').write_text('github_pat_'+'A'*40)
            with self.assertRaisesRegex(RuntimeError,'Potential credential'):source_files(root)

    def test_commit_preserves_parent_and_updates_without_force(self):
        with tempfile.TemporaryDirectory() as temporary:
            root=Path(temporary);(root/'app.js').write_bytes(b'new source')
            calls=[];sha=blob_sha(b'new source')
            def request(method,route,data=None):
                calls.append((method,route,data))
                if route.endswith('/git/ref/heads/main'):return {'object':{'sha':'old-head'}}
                if route.endswith('/git/commits/old-head'):return {'tree':{'sha':'old-tree'}}
                if route.endswith('/git/trees/old-tree?recursive=1'):return {'tree':[{'path':'update.json','sha':'preserve','type':'blob'}]}
                if route.endswith('/git/blobs'):return {'sha':sha}
                if route.endswith('/git/trees'):self.assertEqual(data['base_tree'],'old-tree');return {'sha':'new-tree'}
                if route.endswith('/git/commits'):self.assertEqual(data['parents'],['old-head']);return {'sha':'new-head'}
                if method=='PATCH':self.assertFalse(data['force']);return {}
                if route.endswith('/git/trees/new-head?recursive=1'):return {'tree':[{'path':'app.js','sha':sha,'type':'blob'},{'path':'update.json','sha':'preserve','type':'blob'}]}
                return {'default_branch':'main'}
            report,files=publish_source(root,'owner/repo',request,'0.3.2',12)
            self.assertEqual(report['commit'],'new-head');self.assertEqual(report['fileCount'],1)
            self.assertFalse(any(c[0]=='DELETE' for c in calls))

    def test_unchanged_snapshot_does_not_create_commit(self):
        with tempfile.TemporaryDirectory() as temporary:
            root=Path(temporary);(root/'app.js').write_bytes(b'same');sha=blob_sha(b'same')
            def request(method,route,data=None):
                self.assertEqual(method,'GET')
                if '/git/ref/' in route:return {'object':{'sha':'head'}}
                if '/git/commits/' in route:return {'tree':{'sha':'tree'}}
                if '/git/trees/' in route:return {'tree':[{'path':'app.js','sha':sha,'type':'blob'}]}
                return {'default_branch':'main'}
            report,_=publish_source(root,'owner/repo',request,'0.3.2',12)
            self.assertEqual(report['changedFiles'],0)

    def test_only_explicit_retired_files_are_removed(self):
        with tempfile.TemporaryDirectory() as temporary:
            root=Path(temporary);(root/'app.js').write_bytes(b'same');sha=blob_sha(b'same')
            retired='android/src/io/github/lporiaen/dailytasks/XiaomiFocus.java'
            kept=[{'path':'app.js','sha':sha,'type':'blob'},
                  {'path':'update.json','sha':'channel','type':'blob'},
                  {'path':'docs/remote-only.md','sha':'unrelated','type':'blob'}]
            def request(method,route,data=None):
                if '/git/ref/' in route:return {'object':{'sha':'old-head'}}
                if route.endswith('/git/commits/old-head'):return {'tree':{'sha':'old-tree'}}
                if route.endswith('/git/trees/old-tree?recursive=1'):
                    return {'tree':kept+[{'path':retired,'sha':'obsolete','type':'blob'}]}
                if route.endswith('/git/trees'):
                    self.assertEqual(data['tree'],[{'path':retired,'mode':'100644','type':'blob','sha':None}])
                    self.assertEqual(data['base_tree'],'old-tree');return {'sha':'new-tree'}
                if route.endswith('/git/commits'):return {'sha':'new-head'}
                if method=='PATCH':self.assertFalse(data['force']);return {}
                if route.endswith('/git/trees/new-head?recursive=1'):return {'tree':kept}
                return {'default_branch':'main'}
            report,_=publish_source(root,'owner/repo',request,'0.3.2',17)
            self.assertEqual(report['changedFiles'],1)

    def test_only_explicit_retired_files_are_removed(self):
        with tempfile.TemporaryDirectory() as temporary:
            root=Path(temporary);(root/'app.js').write_bytes(b'same');sha=blob_sha(b'same')
            retired='android/src/io/github/lporiaen/dailytasks/XiaomiFocus.java'
            kept=[{'path':'app.js','sha':sha,'type':'blob'},
                  {'path':'update.json','sha':'channel','type':'blob'},
                  {'path':'docs/remote-only.md','sha':'unrelated','type':'blob'}]
            def request(method,route,data=None):
                if '/git/ref/' in route:return {'object':{'sha':'old-head'}}
                if route.endswith('/git/commits/old-head'):return {'tree':{'sha':'old-tree'}}
                if route.endswith('/git/trees/old-tree?recursive=1'):
                    return {'tree':kept+[{'path':retired,'sha':'obsolete','type':'blob'}]}
                if route.endswith('/git/trees'):
                    self.assertEqual(data['tree'],[{'path':retired,'mode':'100644','type':'blob','sha':None}])
                    self.assertEqual(data['base_tree'],'old-tree');return {'sha':'new-tree'}
                if route.endswith('/git/commits'):return {'sha':'new-head'}
                if method=='PATCH':self.assertFalse(data['force']);return {}
                if route.endswith('/git/trees/new-head?recursive=1'):return {'tree':kept}
                return {'default_branch':'main'}
            report,_=publish_source(root,'owner/repo',request,'0.3.2',17)
            self.assertEqual(report['changedFiles'],1)

    def test_build_receipt_rejects_source_or_apk_drift(self):
        import zipfile
        with tempfile.TemporaryDirectory() as temporary:
            root=Path(temporary)
            for name in WEB_FILES:(root/name).write_bytes(b'source')
            apk=root/'test.apk'
            with zipfile.ZipFile(apk,'w') as archive:
                for name in WEB_FILES:archive.write(root/name,'assets/www/'+name)
            write_build(root,apk);self.assertTrue(verify_build(root,apk))
            (root/'app.js').write_bytes(b'changed')
            with self.assertRaisesRegex(RuntimeError,'changed since build'):verify_build(root,apk)

if __name__=='__main__':unittest.main()
