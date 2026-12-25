"""Build a local source archive from the deliverable paths only."""
import csv
from pathlib import Path
import re
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
include = [Path(name) for name in ('.gitignore','README.md','package.json','package-lock.json','wrangler.jsonc','data/personas-10000.csv')]
for folder in ['scripts','docs','server','public','test']:
    for f in sorted((root / folder).rglob('*')):
        path = f.relative_to(root)
        if f.is_file() and all(not p.startswith('.') and p != '__pycache__' for p in path.parts):
            include.append(path)
with (root / 'data/personas-10000.csv').open(encoding='utf-8-sig', newline='') as f:
    rows=csv.reader(f)
    header=next(rows)
    ids=set()
    for row in rows:
        assert len(header)==len(row)
        ids.add(row[0])
    assert len(ids)==10000
for path in include:
    file=root / path
    assert file.resolve()==file and file.is_file(), path
    assert path.suffix not in ('.pem','.key','.env','.log','.sqlite','.pyc'), path
    assert not re.search(rb'(?:[rs]k_(?:live|test)_[A-Za-z0-9]{16,}|whsec_[A-Za-z0-9]{20,}|-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----)',file.read_bytes()), path
archive=root / 'artifacts/wanxiang-persona.zip'
archive.parent.mkdir(exist_ok=True)
with ZipFile(archive,'w',compression=ZIP_DEFLATED) as z:
    for path in include:
        z.write(root / path, str(path))
with ZipFile(archive) as z:
    assert z.testzip() is None
    assert [n for n in z.namelist() if n.startswith('data/')]==['data/personas-10000.csv']
    print(len(z.namelist()),'files;',len(ids),'unique personas;',archive.stat().st_size,'bytes')
