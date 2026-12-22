"""Temp folders that do not outlive the run. A gate's Chrome profiles and site copies
once filled the disk (2026-12-21): use temp_dir() in place of tempfile.mkdtemp()."""
import atexit
import shutil
import tempfile


def temp_dir(prefix=None):
    path = tempfile.mkdtemp(prefix=prefix)
    atexit.register(shutil.rmtree, path, ignore_errors=True)
    return path
