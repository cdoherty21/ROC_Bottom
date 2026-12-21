import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import street_survey as survey


def row(uid, value='object--manhole', lon=2, lat=3, direction=10):
    return dict(id=uid, value=value, lon=lon, lat=lat, direction=direction)


class StreetSurveyTests(unittest.TestCase):
    def prepare(self, rows):
        return survey.prepare({'source':'Mapillary map features', 'objects':rows},
                              project=lambda x,y:(x,y))

    def test_keeps_stable_ids_and_labels_and_deduplicates(self):
        rows = [row('101'), row('102',lon=2.2), row('103',lon=4), row('103',lon=4),
                row('104','object--fire-hydrant'), row('105','object--traffic-cone')]
        first = self.prepare(rows)
        self.assertEqual(first, self.prepare(rows[::-1]))
        self.assertEqual([f['id'] for f in first['items']], ['mapillary-101','mapillary-103','mapillary-104'])
        self.assertEqual(first['position_accuracy'], 'detected, not surveyed')
        self.assertEqual(first['license'], 'CC BY-SA 4.0')

    def test_rejects_invalid_and_transient_data(self):
        data = self.prepare([row('text'), row('1',lon=float('inf')), row('2',lat=True),
                             row('3',value={}), row('4',direction='oops'), {}, None])
        self.assertEqual(len(data['items']),1)
        self.assertIsNone(data['items'][0]['dir'])

    def test_server_returns_only_owning_chunk_and_refreshes_cache(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp)/'survey.json'
            with patch.object(survey,'cache_path',return_value=path):
                self.assertEqual(survey.chunk('256:-1:0'), [])
                path.write_text(json.dumps({'items':[{'x':-0.02,'y':0,'id':'a'}, {'x':0,'y':0,'id':'b'}]}))
                self.assertEqual([v['id'] for v in survey.chunk('256:-1:0')], ['a'])
                self.assertEqual([v['id'] for v in survey.chunk('256:0:0')], ['b'])
                self.assertEqual(survey.chunk('512:-1:0'), [])
                path.write_text(json.dumps({'items':[{'x':-0.03,'y':0,'id':'replacement'}]}))
                self.assertEqual([v['id'] for v in survey.chunk('256:-1:0')], ['replacement'])


if __name__ == '__main__':
    unittest.main()
