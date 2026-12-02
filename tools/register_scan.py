"""Register one locally reconstructed OBJ for the next downtown export."""
import argparse
import json
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import world_scans

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("building_id")
    p.add_argument("obj",type=Path)
    p.add_argument("anchors",type=Path,help="JSON list of {'scan':[x,y,z],'world':[x,y,z]}")
    p.add_argument("--source",required=True)
    a=p.parse_args()
    try:
        result=world_scans.register(a.building_id,a.obj,json.loads(a.anchors.read_text(encoding="utf-8")),a.source)
    except (ValueError,OSError,KeyError) as e:
        p.exit(1,str(e)+"\n")
    print(json.dumps(result,indent=2))

if __name__=="__main__":
    main()
