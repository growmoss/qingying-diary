"""Unpack the pinned conversion wheel locally, not into Python's environment."""
import zipfile, pathlib, json
base=pathlib.Path(__file__).parent
wheel=base/'opencc_python_reimplemented-0.1.7-py2.py3-none-any.whl'
with zipfile.ZipFile(wheel) as z:
    for name in z.namelist():
        path=pathlib.PurePosixPath(name)
        assert not path.is_absolute() and '..' not in path.parts
    z.extractall(base/'conversion-vendor')
print('unpacked pinned wheel')
