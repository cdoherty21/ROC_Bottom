"""Export the cached OSM pilot as a local, geometry-only Blender/UE staging bundle."""
import argparse
import json
import csv
from pathlib import Path
import roc_engine as e
import world_store as store

def export(world, target):
    target.mkdir(parents=True,exist_ok=True)
    mesh=target/"buildings.obj"
    index=1
    count=0
    with mesh.open("w",encoding="utf-8") as out:
        out.write("# ROC Bottom placeholder extrusions in meters, Z up; OSM ODbL\n")
        for f in world["features"]:
            if f["kind"]!="building":
                continue
            p=f["points"][:-1]
            if len(p)<3:
                continue
            area=sum(p[i][0]*p[(i+1)%len(p)][1]-p[(i+1)%len(p)][0]*p[i][1] for i in range(len(p)))
            if abs(area)<0.01:
                continue
            if area<0:
                p=list(reversed(p))
            h=f["height_m"]
            n=len(p)
            out.write("o "+f["id"]+"\n")
            for z in (0,h):
                for x,y in p:
                    out.write(f"v {x:.3f} {y:.3f} {z:.3f}\n")
            out.write("f "+" ".join(str(index+n+i) for i in range(n))+"\n")
            out.write("f "+" ".join(str(index+i) for i in reversed(range(n)))+"\n")
            for i in range(n):
                j=(i+1)%n
                out.write(f"f {index+i} {index+j} {index+n+j} {index+n+i}\n")
            index+=2*n
            count+=1
    with (target/"roads.csv").open("w",encoding="utf-8",newline="") as out:
        writer=csv.writer(out)
        writer.writerow(["feature_id","point_index","east_m","north_m","name","highway"])
        for f in world["features"]:
            if f["kind"]=="road":
                for i,(x,y) in enumerate(f["points"]):
                    # Prevent spreadsheet formula interpretation of untrusted OSM text.
                    name=str(f.get("name") or "")
                    if name.startswith(("=","+","-","@","\t","\r")): name="'"+name
                    highway=str(f.get("tags",{}).get("highway",""))
                    if highway.startswith(("=","+","-","@","\t","\r")): highway="'"+highway
                    writer.writerow([f["id"],i,x,y,name,highway])
    manifest={k:world.get(k) for k in ("source","source_url","license","region","center","bbox","projection","fetched_at","limitations")}
    manifest.update({"building_mesh_count":count,"axis":"X east, Y north, Z up","units":"meters",
                     "ue_staging":"Convert meters to centimeters and validate axis/handedness at import",
                     "appearance":"Placeholder only, no textures or verified facade geometry","nys_reference_exported":False})
    (target/"manifest.json").write_text(json.dumps(manifest,indent=2),encoding="utf-8")
    return manifest

def export_chunk(snapshot, cid, target):
    meta=store.manifest(snapshot)
    data=store.read_chunk(snapshot,cid)
    if data is None: raise ValueError('Unknown chunk')
    owned=[]; dependencies={}
    for feature in data['features']:
        owner=store.chunk_id(*feature['points'][0],meta['size'])
        if owner==cid:owned.append(feature)
        else:dependencies.setdefault(owner,[]).append(feature['id'])
    manifest=export({'features':owned,'source':'OpenStreetMap','source_url':meta['source'].get('url'),'license':meta['source'].get('license'),'projection':meta['crs'],'center':meta['origin_lon_lat']},target)
    manifest.update({'snapshot':snapshot,'chunk':cid,'chunk_sha256':data['hash'],'dependencies':dependencies,'canonical_owner':'first geometry vertex; retain dependency metadata at import','asset_keys':{f['id']:f.get('asset_key',f['id']) for f in owned},'meters_to_unreal_centimeters':100})
    (target/'manifest.json').write_text(json.dumps(manifest,indent=2),encoding='utf-8')
    return manifest

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--region",choices=e.REGIONS,default="park")
    parser.add_argument("--chunk",help="Export one permanent snapshot chunk, e.g. 256:0:0")
    parser.add_argument("--snapshot",help="Optional immutable snapshot ID")
    args=parser.parse_args()
    if args.chunk:
        snapshot=args.snapshot or store.active()
        if not snapshot:parser.error("Build a county snapshot first")
        dest=e.ROOT/"exports"/snapshot/args.chunk.replace(":","_")
        print(json.dumps(export_chunk(snapshot,args.chunk,dest),indent=2));return
    world=e.load(args.region)
    if not world:
        parser.error("Import this region in ROC Studio first.")
    dest=e.ROOT/"exports"/args.region
    print(json.dumps(export(world,dest),indent=2))
    print("Local staging bundle:",dest)
if __name__=="__main__":
    main()

