"""Runs the node gameplay suites (pure logic, no browser) as part of `python3 -m unittest discover -s tests`."""
import pathlib
import shutil
import subprocess
import unittest

APP = pathlib.Path(__file__).resolve().parent.parent
SUITES = ["test_unreal_handoff.mjs", "test_greg_workers.mjs", "test_greg_depot.mjs", "test_story_cinematic.mjs", "test_traffic_motion.mjs", "test_cyclists.mjs", "test_boat_practice.mjs", "test_highway_visuals.mjs", "test_street_activity.mjs", "test_explorer.mjs", "test_side_missions.mjs", "test_side_runtime.mjs", "test_audio.mjs", "test_utility_visual.mjs", "test_sewer_scene.mjs", "test_nature_runtime.mjs", "test_rapier_world.mjs", "test_tire_fx.mjs", "test_rapier_surface_edge.mjs", "test_rapier_breakaway_recovery.mjs", "test_collision_core.mjs", "test_collision_integration.mjs", "test_vehicle_fuel.mjs", "test_character_rig.mjs", "test_wheel_controls.mjs", "test_driving_core.mjs", "test_story_menu.mjs", "test_phone.mjs", "test_phone_integration.mjs", "test_story.mjs", "test_act_one.mjs", "test_story_interiors.mjs", "test_vegetation.mjs", "test_gameplay.mjs", "test_locomotion.mjs", "test_vehicle_physics.mjs", "test_car_visibility.js", "test_vehicle_restore.mjs", "test_action_core.mjs", "test_outdoor_activities.mjs", "test_outdoor_ui.mjs", "test_police.mjs", "test_traffic_control.mjs", "test_ambient_stops.mjs", "test_lively_crowds.mjs", "test_traffic_demand.mjs", "test_world_sim.mjs", "test_pedestrian_life.mjs", "test_shops.mjs", "test_jobs.mjs"]


@unittest.skipUnless(shutil.which("node"), "node is not installed")
class NodeGameplaySuites(unittest.TestCase):
    def test_suites(self):
        for name in SUITES:
            path = APP / "tests" / name
            if not path.exists():
                continue
            with self.subTest(suite=name):
                r = subprocess.run([shutil.which("node"), str(path)], cwd=APP, capture_output=True, text=True, timeout=120)
                self.assertEqual(r.returncode, 0, r.stdout[-2000:] + r.stderr[-2000:])


if __name__ == "__main__":
    unittest.main()
