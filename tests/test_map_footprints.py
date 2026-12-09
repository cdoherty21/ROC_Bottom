import json
import sqlite3
import unittest
import zlib
from unittest.mock import patch

from world_gps import footprints


class FootprintTests(unittest.TestCase):
    def test_viewport_clips_and_deduplicates_canonical_buildings(self):
        db=sqlite3.connect(':memory:')
        db.executescript("""
            CREATE TABLE metadata(key TEXT,value TEXT);
            INSERT INTO metadata VALUES ('size','256');
            CREATE TABLE features(id TEXT,payload BLOB,kind TEXT);
            CREATE TABLE membership(chunk TEXT,feature TEXT);
        """)
        visible=[[250,0],[260,0],[260,12],[250,0]]
        outside=[[303,0],[309,0],[309,12],[303,0]]
        for fid,ring in (('one',visible),('two',outside)):
            data={'geometry':{'type':'Polygon','coordinates':[ring]}}
            db.execute('INSERT INTO features VALUES (?,?,?)',(fid,zlib.compress(json.dumps(data).encode()),'building'))
            db.executemany('INSERT INTO membership VALUES (?,?)',[('256:0:0',fid),('256:1:0',fid)])
        with patch('world_gps.store.database',return_value=db):
            self.assertEqual(footprints('offline',(248,-1,280,14)),[[visible]])

    def test_region_scale_does_not_read_buildings(self):
        db=sqlite3.connect(':memory:')
        db.executescript("CREATE TABLE metadata(key TEXT,value TEXT); INSERT INTO metadata VALUES ('size','256');")
        with patch('world_gps.store.database',return_value=db):
            self.assertEqual(footprints('offline',(0,0,92000,93000)),[])
