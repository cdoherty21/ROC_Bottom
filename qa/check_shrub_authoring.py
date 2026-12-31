"""Verify the actual five authored sites and prepare exact single-site cells."""
import sys,json,math
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path.cwd()/'tools/photoreal'))
import gamepack as g
for key in ['redd','boxfactory','charlottesq','royalcafe','uglyduck']:
    s,n,d=g.geometry(key)
    assert np.isfinite(np.asarray(s.P)).all(), key
    assert len(s.shrubs)>0 and np.isfinite(np.asarray(s.shrubs)).all(), key
    print(key,n,d,len(s.shrubs),flush=True)
    if key=='redd':
        assert len(s.shrubs)==32
        assert all(r[3:5]==[.55,1.05] for r in s.shrubs)
# Use the production cell writer, for the actual REDD asset only. No mock
# facade or map geometry. The site has no special paving generation entry.
g.SITES={'redd':g.SITES['redd']};g.PAVE={}
g.cells()
