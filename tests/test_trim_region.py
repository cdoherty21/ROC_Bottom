import json, tempfile, unittest, subprocess
from pathlib import Path
from shapely.geometry import Point, LineString
from tools.trim_region import clipped_region, trim_roads, trim_site, read, write, geom_of

ROOT=Path(__file__).resolve().parents[1]
def poly(a,b,c,d):return [[[a,b],[c,b],[c,d],[a,d],[a,b]]]
def region_fixture():
    return {'version':3,'label':'Fixture','reference':'source','outline':[poly(0,0,768,256)],'towns':[{'name':'Fixture','label_at':[700,128],'polygons':[poly(0,0,768,256)]}],'centers':[],'water':[],'counties':[], 'bounds':[0,0,768,256]}
def feat(id,a,b,c,d):return {'id':id,'kind':'building','geometry':{'type':'Polygon','coordinates':poly(a,b,c,d)},'points':poly(a,b,c,d)[0]}
class TrimRegionTest(unittest.TestCase):
    def test_approved_real_land_and_all_authored_markers(self):
        plan=read(ROOT/'cloud/trimmed-release.json');r,g,f=clipped_region(read(ROOT/'cloud/roc_region.json'),plan)
        self.assertAlmostEqual(r['area_km2'],597.53,places=1);self.assertTrue(g.covers(Point(-691,500)));self.assertFalse(g.covers(Point(-9500,-8000)));self.assertFalse(g.covers(Point(0,-11000)))
        self.assertTrue(f.covers(g));self.assertGreater(f.area,g.area);self.assertTrue(all(g.covers(Point(t['label_at'])) for t in r['towns'] if 'label_at' in t))
        for pos in [(-5600,-3800),(-4100,-10109),(12064,-9504),(12426,-9522)]:self.assertTrue(g.covers(Point(pos)),pos)
        src="import {EXPLORER_ITEMS} from './collectibles_data.mjs';import {STORY_SITES} from './story_sites.mjs';import {SIDE_MISSIONS} from './side_missions.mjs';import {SOCIAL_EVENTS} from './social_world.mjs';console.log(JSON.stringify({items:EXPLORER_ITEMS,story:STORY_SITES,side:SIDE_MISSIONS,social:SOCIAL_EVENTS}))"
        a=json.loads(subprocess.check_output(['node','--input-type=module','-e',src],cwd=ROOT,text=True));self.assertEqual(len(a['items']),110);self.assertEqual(len({x['id'] for x in a['items']}),110);self.assertEqual(len(a['story']),16);self.assertEqual(len(a['side']),18);self.assertEqual(len(a['social']),12)
        for x in a['items']:self.assertTrue(g.covers(Point(x['x'],x['y'])),x['id'])
        for k,s in a['story'].items():
            for loc in ['road','walk']:
                if loc in s:self.assertTrue(g.covers(Point(s[loc])),(k,loc))
        for s in a['side']:
            for loc in [s['at']]+[x['at'] for x in s['steps'] if x.get('at')]:self.assertTrue(g.covers(Point(loc)),(s['id'],loc))
        self.assertTrue(all(x['site'] in a['story'] for x in a['social']))
        reloc=read(ROOT/'cloud/trimmed-collectible-relocations.json');self.assertEqual(len(reloc['anchors']),9)
        for move in reloc['anchors']:
            self.assertFalse(g.covers(Point(move['old'])));self.assertTrue(g.buffer(-24).covers(Point(move['new'])));self.assertTrue(any(x['id']==move['id'] and [x['x'],x['y']]==move['new'] for x in a['items']))
    def test_full_fixture_retains_inside_bytes_and_clips_graph_only(self):
        with tempfile.TemporaryDirectory() as t:
            site=Path(t);m=site/'map';(m/'chunks').mkdir(parents=True);(m/'detail').mkdir();(m/'footprint_tiles').mkdir();(m/'far').mkdir()
            plan={'west':0,'south':0,'east':400,'label':'Fixture','approval':'fixture','far_buffer_m':100,'lake_flight_buffer_m':30,'lake_flight_south':100,'expected_area_km2':.1024,'expected_buildings':2,'expected_tiles':2}
            pin={'map_data_sha':'a','extension_sha':'b','expected_buildings':4,'expected_tiles':3};rows=[]
            for x,features in [(0,[feat('inside',30,30,70,70)]),(1,[feat('crossing',380,30,420,60),feat('outside',430,30,470,60)]),(2,[feat('far',530,30,570,60)])]:
                id=f'256:{x}:0';rows.append({'id':id,'x':x,'y':0,'count':len(features),'hash':str(x)});write(m/f'chunks/256_{x}_0.json.gz',{'id':id,'features':features,'streets':[],'hash':str(x)});write(m/f'detail/256_{x}_0.json.gz',{'id':id,'coarseTerrain':x>0,'heights':{}})
            first=(m/'chunks/256_0_0.json.gz').read_bytes();boundary=(m/'detail/256_1_0.json.gz').read_bytes()
            write(m/'regions.json.gz',region_fixture());write(m/'snapshot.json.gz',{'world':{'id':'w','size':256,'chunks':rows},'detail':{'chunks':[c['id'] for c in rows],'coarse_region':{'tiles':2,'original_lidar_tiles':1}}});write(m/'region-placeholders.json',{'unique_buildings':4,'region_tiles':3,'original_lidar_tiles':1});write(m/'about.json',{'commit':'a','buildings':4,'squares':3});write(m/'world.json.gz',{'buildings':{},'props':[],'lamps':[],'trees':[],'search':[]});write(m/'interiors.json.gz',[]);write(m/'massing.json.gz',{'buildings':{}});write(m/'footprints.json.gz',[]);write(m/'footprint_tiles/0_0.json.gz',[[i,poly(1,1,2,2)] for i in ['inside','crossing','outside','far']]);write(m/'roads.json.gz',{'size':256,'chunks':[c['id'] for c in rows],'roads':[{'name':'Through road','points':[[50,100],[300,100],[600,100]],'tags':{'highway':'primary','oneway':'yes'}},{'name':'Interior','points':[[10,10],[20,20]],'tags':{}},{'name':'Outside','points':[[600,20],[700,20]],'tags':{}}]});write(m/'far/index.json.gz',{'tile':256,'tiles':[[0,0],[1,0],[2,0],[4,0]],'note':'fixture'})
            for x in [0,1,2,4]:(m/f'far/{x}_0.bin.gz').write_bytes(b'fixture')
            rep=trim_site(site,plan,pin);self.assertEqual(rep['buildings'],2);self.assertEqual(rep['tiles'],2);self.assertEqual(rep['original_detail_tiles'],1);self.assertEqual(first,(m/'chunks/256_0_0.json.gz').read_bytes());self.assertEqual(boundary,(m/'detail/256_1_0.json.gz').read_bytes());self.assertFalse((m/'chunks/256_2_0.json.gz').exists());self.assertFalse((m/'detail/256_2_0.json.gz').exists());self.assertEqual(read(m/'chunks/256_1_0.json.gz')['features'],[feat('crossing',380,30,420,60)]);rr=read(m/'roads.json.gz')['roads'];self.assertEqual(rr[0]['points'],[[50.0,100.0],[300.0,100.0],[400.0,100.0]]);self.assertEqual(rr[0]['tags']['oneway'],'yes');self.assertEqual(rr[1]['points'],[[10,10],[20,20]]);self.assertEqual(len(rr),2);self.assertEqual([i[0] for i in read(m/'footprint_tiles/0_0.json.gz')],['inside','crossing']);self.assertFalse((m/'far/4_0.bin.gz').exists());self.assertEqual(read(m/'region-placeholders.json')['unique_buildings'],4)

if __name__=='__main__':unittest.main()
