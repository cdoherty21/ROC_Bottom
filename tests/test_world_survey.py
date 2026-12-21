import unittest
from unittest.mock import patch

import numpy as np
from shapely.geometry import box

import world_store as store
import world_survey as survey


class SurveyTests(unittest.TestCase):
    def test_only_matching_placeholder_is_used(self):
        f = dict(id='one', kind='building', points=[[0, 0], [9, 0], [3, 4]],
                 height_m=6, height_status='placeholder estimate')
        table = {'one': {'shape': survey.signature(f), 'm': 9.5}}
        with patch.object(survey, 'records', return_value=table):
            self.assertEqual(survey.resolve(f, None), (9.5, survey.LABEL))
            self.assertEqual(survey.resolve(f, [None, 4, 'osm'])[0], 9.5)
            self.assertEqual(survey.resolve(f, [12, 4, 'lidar']), (12, 'lidar'))
            self.assertEqual(next(store.render_features([f], '256:0:0'))['survey_height_m'], 9.5)
            self.assertNotIn('survey_height_m', f)
            for override in [dict(points=[[0, 0], [9, 0], [4, 5]]), dict(tags={'height': '6'}),
                             dict(tags={'start_date': '2020'}), dict(height_status='reported')]:
                self.assertIsNone(survey.fallback({**f, **override}))

    def test_roof_and_ground_support(self):
        poly = box(0, 0, 12, 12)
        ground = [[-1, y, 147, 2, 1] for y in range(12)]
        roof = [[x, y, 155.3, 1, 1] for x in range(1, 12) for y in range(1, 12)]
        measure = lambda rows: survey.estimate(poly, np.array(rows))
        self.assertEqual(measure(ground + roof)['m'], 8.3)
        self.assertIsNone(measure(roof))
        self.assertIsNone(measure(ground + roof[:30]))
        self.assertIsNone(measure(ground + [p[:4] + [0] for p in roof]))
        self.assertIsNone(measure(ground + roof + [[x, y, 166, 1, 1] for x, y, *_ in roof[:55]]))
