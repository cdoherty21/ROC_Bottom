"""Local-only ROC Studio HTTP server. Python 3.10+, no pip packages."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json
import os
import re
import shutil
import threading
import webbrowser
import argparse
from urllib.parse import urlsplit, parse_qs
import roc_engine as engine
import nys_reference as nys
import world_store as store
import world_acquire as acquisition
import world_reference as reference
import world_job as jobs
import world_detail as detail
import world_regions as regions
import updater
import studio_launcher
import devtools
import world_materials
import world_props
import world_facades
import world_massing
import studio_audit
import studio_inventory
import world_photo_cache
import world_development
import world_reconstruction
from tools import asset_sources, vendor_rapier
import world_export as exporter
import unreal_bridge
import subprocess
import sys
import time
import world_gps as gps
import world_chart
import world_streets as streets
import world_relief as relief
import world_pavement as pavement
import world_defects as defects
import browser_build
import world_shared
import city_registry

ROOT = Path(__file__).resolve().parent
LOCK = threading.Lock()
POST_LOCK = threading.Lock()  # serialize mutation admission
VERSION = "0.8"
STARTED_AT = time.time()
SERVER = [None]
UPDATE_CACHE = {"at":0,"info":None}
BUILDING_RE = re.compile(r"osm-(?:way|relation|node)-\d{1,14}(?:-part-\d{1,4})?")
CHUNK_RE = re.compile(r"\d{2,4}:-?\d{1,6}:-?\d{1,6}")
STATIC = {"/studio_viewer.js":("studio_viewer.js","application/javascript; charset=utf-8"),
          "/studio_update.js":("studio_update.js","application/javascript; charset=utf-8"),
          "/review_controls.mjs":("review_controls.mjs","application/javascript; charset=utf-8"),
          "/review_location.mjs":("review_location.mjs","application/javascript; charset=utf-8"),"/play3d":("play3d.html","text/html; charset=utf-8"),"/play3d.js":("play3d.js","application/javascript; charset=utf-8"),"/water3d.js":("water3d.js","application/javascript; charset=utf-8"),
          "/vendor/three.module.min.js":("vendor/three.module.min.js","application/javascript; charset=utf-8"),
          "/photoreal_decode.js": ("photoreal_decode.js", "text/javascript; charset=utf-8"), "/groundcover3d.js": ("groundcover3d.js", "text/javascript; charset=utf-8"), "/ground_far.js": ("ground_far.js", "text/javascript; charset=utf-8"), "/city_places.mjs": ("city_places.mjs", "text/javascript; charset=utf-8"), "/signs3d.js": ("signs3d.js", "text/javascript; charset=utf-8"), "/sidewalk.js": ("sidewalk.js", "text/javascript; charset=utf-8"), "/crop-atlas.webp":("vendor/crop-atlas.webp","image/webp"), "/crop3d.js":("crop3d.js","application/javascript; charset=utf-8"),"/crop_core.mjs":("crop_core.mjs","application/javascript; charset=utf-8"),"/tree3d.js":("tree3d.js","application/javascript; charset=utf-8"),"/foliage3d.js":("foliage3d.js","application/javascript; charset=utf-8"),"/vegetation_core.mjs":("vegetation_core.mjs","application/javascript; charset=utf-8"),"/tree_inventory.mjs":("tree_inventory.mjs","application/javascript; charset=utf-8"),"/vendor/grass-scan.jpg":("vendor/grass-scan.jpg","image/jpeg"),"/vendor/grass-normal.jpg":("vendor/grass-normal.jpg","image/jpeg"),
          "/landmarks3d.js":("landmarks3d.js","application/javascript; charset=utf-8"),
          "/recon3d.js":("recon3d.js","application/javascript; charset=utf-8"),
          "/recon_panel.js":("recon_panel.js","application/javascript; charset=utf-8"),
          "/houses3d.js":("houses3d.js","application/javascript; charset=utf-8"),
          "/city_families.mjs":("city_families.mjs","application/javascript; charset=utf-8"),
          "/city_families.json":("city_families.json","application/json; charset=utf-8"),
          "/city_forms.mjs":("city_forms.mjs","application/javascript; charset=utf-8"),
          "/city":("city.html","text/html; charset=utf-8"),"/city.js":("city.js","application/javascript; charset=utf-8"),
          "/forms3d.js":("forms3d.js","application/javascript; charset=utf-8"),
          "/rooftop_core.mjs":("rooftop_core.mjs","application/javascript; charset=utf-8"),
          "/weapon_config.js":("weapon_config.js","application/javascript; charset=utf-8"),
          "/weapon_models.js":("weapon_models.js","application/javascript; charset=utf-8"),
          "/vendor/FBXLoader.js":("vendor/FBXLoader.js","application/javascript; charset=utf-8"),
          "/vendor/NURBSCurve.js":("vendor/NURBSCurve.js","application/javascript; charset=utf-8"),
          "/vendor/NURBSUtils.js":("vendor/NURBSUtils.js","application/javascript; charset=utf-8"),
          "/vendor/fflate.module.js":("vendor/fflate.module.js","application/javascript; charset=utf-8"),
          "/pistol3d.js":("pistol3d.js","application/javascript; charset=utf-8"),
          "/wet_reflect.js":("wet_reflect.js","application/javascript; charset=utf-8"),
          "/failure_state.mjs":("failure_state.mjs","application/javascript; charset=utf-8"),
          "/failure_body.mjs":("failure_body.mjs","application/javascript; charset=utf-8"),
          "/failure.css":("failure.css","text/css; charset=utf-8"),
          "/loading_art.js":("cloud/loading_art.js","application/javascript; charset=utf-8"),
          "/vehicle_fuel.mjs":("vehicle_fuel.mjs","application/javascript; charset=utf-8"),
          "/driving_core.mjs":("driving_core.mjs","application/javascript; charset=utf-8"),
          "/drive_hud.mjs":("drive_hud.mjs","application/javascript; charset=utf-8"),
          "/action_core.mjs":("action_core.mjs","application/javascript; charset=utf-8"),
          "/car_core.mjs":("car_core.mjs","application/javascript; charset=utf-8"),
          "/car3d.js":("car3d.js","application/javascript; charset=utf-8"),
          "/car_photo_optics.mjs":("car_photo_optics.mjs","application/javascript; charset=utf-8"),
          "/locomotion.js":("locomotion.js","application/javascript; charset=utf-8"),
          "/rapier_world.mjs":("rapier_world.mjs","application/javascript; charset=utf-8"),
          "/vendor/rapier.mjs":("vendor/rapier.mjs","application/javascript; charset=utf-8"),
          "/vendor/rapier.LICENSE.txt":("vendor/rapier.LICENSE.txt","text/plain; charset=utf-8"),
          "/collision_core.mjs":("collision_core.mjs","application/javascript; charset=utf-8"),
          "/camera_rig.js":("camera_rig.js","application/javascript; charset=utf-8"),
          "/flight_core.mjs":("flight_core.mjs","application/javascript; charset=utf-8"),
          "/airport_core.mjs":("airport_core.mjs","application/javascript; charset=utf-8"),
          "/aircraft_core.mjs":("aircraft_core.mjs","application/javascript; charset=utf-8"),
          "/aircraft_art.mjs":("aircraft_art.mjs","application/javascript; charset=utf-8"),
          "/aircraft3d.js":("aircraft3d.js","application/javascript; charset=utf-8"),
          "/wheel_contact3d.js":("wheel_contact3d.js","application/javascript; charset=utf-8"),
          "/airport3d.js":("airport3d.js","application/javascript; charset=utf-8"),
          "/far3d.js":("far3d.js","application/javascript; charset=utf-8"),
          "/flight3d.js":("flight3d.js","application/javascript; charset=utf-8"),
          "/airport_roc.json":("shared_world/airport_roc.json","application/json; charset=utf-8"),
          "/sfx.js":("sfx.js","application/javascript; charset=utf-8"),
          "/vehicle_physics.js":("vehicle_physics.js","application/javascript; charset=utf-8"),
          "/police.js":("police.js","application/javascript; charset=utf-8"),
          "/police_world.js":("police_world.js","application/javascript; charset=utf-8"),
          "/junctions3d.js":("junctions3d.js","application/javascript; charset=utf-8"),
          "/river_levels.mjs":("river_levels.mjs","application/javascript; charset=utf-8"),
          "/signal_detail.mjs":("signal_detail.mjs","application/javascript; charset=utf-8"),
          "/road_grade_core.mjs":("road_grade_core.mjs","application/javascript; charset=utf-8"),
          "/parking_layout.mjs":("parking_layout.mjs","application/javascript; charset=utf-8"),
          "/subway3d.js":("subway3d.js","application/javascript; charset=utf-8"),
          "/subway_core.mjs":("subway_core.mjs","application/javascript; charset=utf-8"),
          "/sewer_scene.js":("sewer_scene.js","application/javascript; charset=utf-8"),
          "/sewer_layout.mjs":("sewer_layout.mjs","application/javascript; charset=utf-8"),
          "/utility3d.js":("utility3d.js","application/javascript; charset=utf-8"),
          "/utility_visual_core.mjs":("utility_visual_core.mjs","application/javascript; charset=utf-8"),
          "/regional_poles.mjs":("regional_poles.mjs","application/javascript; charset=utf-8"),
          "/osm_visible_poles.mjs":("osm_visible_poles.mjs","application/javascript; charset=utf-8"),
          "/street_asset_core.mjs":("street_asset_core.mjs","application/javascript; charset=utf-8"),
          "/neighborhood_evidence.mjs":("neighborhood_evidence.mjs","application/javascript; charset=utf-8"),
          "/market_hardstand.mjs":("market_hardstand.mjs","application/javascript; charset=utf-8"),
          "/county_signals.mjs":("county_signals.mjs","application/javascript; charset=utf-8"),
          "/mapillary_street_points.mjs":("mapillary_street_points.mjs","application/javascript; charset=utf-8"),
          "/mapillary_signal_heads.mjs":("mapillary_signal_heads.mjs","application/javascript; charset=utf-8"),
          "/osm_junction_controls.mjs":("osm_junction_controls.mjs","application/javascript; charset=utf-8"),
          "/road_surface_core.mjs":("road_surface_core.mjs","application/javascript; charset=utf-8"),
          "/road_surface3d.js":("road_surface3d.js","application/javascript; charset=utf-8"),
          "/survey_objects3d.js":("survey_objects3d.js","application/javascript; charset=utf-8"),
          "/models/trees/broadleaf-photo.webp":("models/trees/broadleaf-photo.webp","image/webp"),
          "/models/street/road-surface.webp":("models/street/road-surface.webp","image/webp"),
          "/models/street/road-surface-normal.webp":("models/street/road-surface-normal.webp","image/webp"),
          "/models/street/bench.glb":("models/street/bench.glb","model/gltf-binary"),
          "/models/street/hydrant.glb":("models/street/hydrant.glb","model/gltf-binary"),
          "/models/street/stop-sign.glb":("models/street/stop-sign.glb","model/gltf-binary"),
          "/models/people/clothes-wdg_scruffy_beard.png":("models/people/clothes-wdg_scruffy_beard.png","image/png"),
          "/models/people/eyebrows-eyebrow001.png":("models/people/eyebrows-eyebrow001.png","image/png"),
          "/models/people/eyes.jpg":("models/people/eyes.jpg","image/jpeg"),
          "/models/people/female-skin.jpg":("models/people/female-skin.jpg","image/jpeg"),
          "/models/people/female_casualsuit01-ao.jpg":("models/people/female_casualsuit01-ao.jpg","image/jpeg"),
          "/models/people/female_casualsuit01-diffuse.jpg":("models/people/female_casualsuit01-diffuse.jpg","image/jpeg"),
          "/models/people/female_casualsuit01-normal.jpg":("models/people/female_casualsuit01-normal.jpg","image/jpeg"),
          "/models/people/hair-long01.png":("models/people/hair-long01.png","image/png"),
          "/models/people/hair-short01.png":("models/people/hair-short01.png","image/png"),
          "/models/people/male-skin.jpg":("models/people/male-skin.jpg","image/jpeg"),
          "/models/people/male_casualsuit05-ao.jpg":("models/people/male_casualsuit05-ao.jpg","image/jpeg"),
          "/models/people/male_casualsuit05-diffuse.jpg":("models/people/male_casualsuit05-diffuse.jpg","image/jpeg"),
          "/models/people/male_casualsuit05-normal.jpg":("models/people/male_casualsuit05-normal.jpg","image/jpeg"),
          "/models/people/manifest.json":("models/people/manifest.json","application/json"),
          "/models/people/native-female.glb":("models/people/native-female.glb","model/gltf-binary"),
          "/models/people/native-male.glb":("models/people/native-male.glb","model/gltf-binary"),
          "/models/people/shoes03-diffuse.jpg":("models/people/shoes03-diffuse.jpg","image/jpeg"),
          "/models/people/shoes05-diffuse.jpg":("models/people/shoes05-diffuse.jpg","image/jpeg"),
          "/world_sim.js":("world_sim.js","application/javascript; charset=utf-8"),
          "/traffic_counts.mjs":("traffic_counts.mjs","application/javascript; charset=utf-8"),
          "/street_activity.mjs":("street_activity.mjs","application/javascript; charset=utf-8"),
          "/shops.js":("shops.js","application/javascript; charset=utf-8"),
          "/sibley.js":("sibley.js","application/javascript; charset=utf-8"),
          "/interiors.js":("interiors.js","application/javascript; charset=utf-8"),
          "/jobs.js":("jobs.js","application/javascript; charset=utf-8"),
          "/wardrobe.js":("wardrobe.js","application/javascript; charset=utf-8"),
          "/humanoid.js":("humanoid.js","application/javascript; charset=utf-8"),
          "/character_rig.mjs":("character_rig.mjs","application/javascript; charset=utf-8"),
          "/props3d.js":("props3d.js","application/javascript; charset=utf-8"),
          "/pavement3d.js":("pavement3d.js","application/javascript; charset=utf-8"),"/pavement_core.mjs":("pavement_core.mjs","application/javascript; charset=utf-8"),
          "/vendor/concrete-grain.jpg":("vendor/concrete-grain.jpg","image/jpeg"),
          "/vendor/asphalt-grain.jpg":("vendor/asphalt-grain.jpg","image/jpeg"),"/vendor/asphalt-normal.jpg":("vendor/asphalt-normal.jpg","image/jpeg"),
          "/vendor/three_addons.js":("vendor/three_addons.js","application/javascript; charset=utf-8"),
          "/region_map.js":("region_map.js","application/javascript; charset=utf-8"),
          "/units.js":("units.js","application/javascript; charset=utf-8"),
          "/game_shell.js":("game_shell.js","application/javascript; charset=utf-8"),"/game_theme.css":("game_theme.css","text/css; charset=utf-8"),"/fonts/BarlowCondensed-Bold.ttf":("fonts/BarlowCondensed-Bold.ttf","font/ttf"),"/fonts/BarlowCondensed-OFL.txt":("fonts/BarlowCondensed-OFL.txt","text/plain; charset=utf-8"),"/fonts/LobsterTwo-BoldItalic.ttf":("fonts/LobsterTwo-BoldItalic.ttf","font/ttf"),"/fonts/LobsterTwo-OFL.txt":("fonts/LobsterTwo-OFL.txt","text/plain; charset=utf-8"),"/ui_kit.css":("ui_kit.css","text/css; charset=utf-8"),"/weather.js":("weather.js","application/javascript; charset=utf-8"),
          "/radio.js":("radio.js","application/javascript; charset=utf-8"),"/life.js":("life.js","application/javascript; charset=utf-8"),"/curb_layout.mjs":("curb_layout.mjs","application/javascript; charset=utf-8"),"/street_detail.js":("street_detail.js","application/javascript; charset=utf-8"),"/relief3d.js":("relief3d.js","application/javascript; charset=utf-8"),"/relief_core.mjs":("relief_core.mjs","application/javascript; charset=utf-8"),"/defects3d.js":("defects3d.js","application/javascript; charset=utf-8"),"/defects_core.mjs":("defects_core.mjs","application/javascript; charset=utf-8"),"/kit3d.js":("kit3d.js","application/javascript; charset=utf-8"),"/kit_core.mjs":("kit_core.mjs","application/javascript; charset=utf-8"),"/kit_specs.mjs":("kit_specs.mjs","application/javascript; charset=utf-8"),"/connor.js":("connor.js","application/javascript; charset=utf-8"),"/vehicles.js":("vehicles.js","application/javascript; charset=utf-8"),"/civic_fleet_art.js":("civic_fleet_art.js","application/javascript; charset=utf-8"),
          "/gps.js":("gps.js","application/javascript; charset=utf-8"),
          "/reference_looks.js":("reference_looks.js","application/javascript; charset=utf-8"),
          "/optics.mjs":("optics.mjs","application/javascript; charset=utf-8"),
          "/lens.js":("lens.js","application/javascript; charset=utf-8"),
          "/photoreal3d.js":("photoreal3d.js","application/javascript; charset=utf-8"),
          "/shrub3d.js":("shrub3d.js","application/javascript; charset=utf-8"),
          "/shrub_geometry.mjs":("shrub_geometry.mjs","application/javascript; charset=utf-8"),
          "/station_core.mjs":("station_core.mjs","application/javascript; charset=utf-8"),"/station3d.js":("station3d.js","application/javascript; charset=utf-8"),"/station_life.js":("station_life.js","application/javascript; charset=utf-8"),"/stations.json":("cloud/stations.json","application/json; charset=utf-8"),"/stations/ceiling.webp":("cloud/stations/ceiling.webp","image/webp"),"/stations/floor.webp":("cloud/stations/floor.webp","image/webp"),"/stations/goods.webp":("cloud/stations/goods.webp","image/webp"),"/stations/pump.webp":("cloud/stations/pump.webp","image/webp"),"/stations/block.webp":("cloud/stations/block.webp","image/webp"),"/stations/brick-dark.webp":("cloud/stations/brick-dark.webp","image/webp"),"/stations/brick-red.webp":("cloud/stations/brick-red.webp","image/webp"),"/stations/render.webp":("cloud/stations/render.webp","image/webp"),"/stations/wood.webp":("cloud/stations/wood.webp","image/webp"),"/stations/credits.json":("cloud/stations/credits.json","application/json; charset=utf-8"),
          "/surface.js":("surface.js","application/javascript; charset=utf-8"),
          "/shafts.js":("shafts.js","application/javascript; charset=utf-8"),
          "/weather_volume.js":("weather_volume.js","application/javascript; charset=utf-8"),
          "/facade_layout.mjs":("facade_layout.mjs","application/javascript; charset=utf-8"),
          "/facade_fx.js":("facade_fx.js","application/javascript; charset=utf-8"),
          "/ambient_stops.mjs":("ambient_stops.mjs","application/javascript; charset=utf-8"),
          "/gameplay.js":("gameplay.js","application/javascript; charset=utf-8"),
          "/emergency_core.mjs":("emergency_core.mjs","application/javascript; charset=utf-8"),
          "/cyclist_core.mjs":("cyclist_core.mjs","application/javascript; charset=utf-8"),"/cyclist3d.js":("cyclist3d.js","application/javascript; charset=utf-8"),
          "/traffic_motion.mjs":("traffic_motion.mjs","application/javascript; charset=utf-8"),
          "/tire_fx3d.js":("tire_fx3d.js","application/javascript; charset=utf-8"),
          "/tire_fx_core.mjs":("tire_fx_core.mjs","application/javascript; charset=utf-8"),
          "/open_world.js":("open_world.js","application/javascript; charset=utf-8"),
          "/highway_traffic.mjs":("highway_traffic.mjs","application/javascript; charset=utf-8"),"/highway_visual_core.mjs":("highway_visual_core.mjs","application/javascript; charset=utf-8"),"/wall_core.mjs":("wall_core.mjs","application/javascript; charset=utf-8"),"/walls3d.js":("walls3d.js","application/javascript; charset=utf-8"),"/highway_visuals3d.js":("highway_visuals3d.js","application/javascript; charset=utf-8"),
          "/collectibles3d.js":("collectibles3d.js","application/javascript; charset=utf-8"),"/collectibles_core.mjs":("collectibles_core.mjs","application/javascript; charset=utf-8"),"/collectibles_data.mjs":("collectibles_data.mjs","application/javascript; charset=utf-8"),
          "/act_one_voice.mjs":("act_one_voice.mjs","application/javascript; charset=utf-8"),
          "/story_interior_core.mjs":("story_interior_core.mjs","application/javascript; charset=utf-8"),
          "/story_interior_art.mjs":("story_interior_art.mjs","application/javascript; charset=utf-8"),
          "/story_interior_runtime.js":("story_interior_runtime.js","application/javascript; charset=utf-8"),
          "/story_act_one.mjs":("story_act_one.mjs","application/javascript; charset=utf-8"),"/story_campaign.mjs":("story_campaign.mjs","application/javascript; charset=utf-8"),"/story_core.mjs":("story_core.mjs","application/javascript; charset=utf-8"),"/story_menu.mjs":("story_menu.mjs","application/javascript; charset=utf-8"),"/story_sites.mjs":("story_sites.mjs","application/javascript; charset=utf-8"),"/phone_ui.mjs":("phone_ui.mjs","application/javascript; charset=utf-8"),"/story3d.js":("story3d.js","application/javascript; charset=utf-8"),"/social_world.mjs":("social_world.mjs","application/javascript; charset=utf-8"),"/social_world_ui.mjs":("social_world_ui.mjs","application/javascript; charset=utf-8"),"/side_mission3d.js":("side_mission3d.js","application/javascript; charset=utf-8"),"/side_mission_core.mjs":("side_mission_core.mjs","application/javascript; charset=utf-8"),"/side_missions.mjs":("side_missions.mjs","application/javascript; charset=utf-8"),"/gameplay.json":("shared_world/gameplay_liberty_pole.json","application/json; charset=utf-8"),
          "/story_cinematics.js":("story_cinematics.js","application/javascript; charset=utf-8"),
          "/story_cinematic_core.mjs":("story_cinematic_core.mjs","application/javascript; charset=utf-8"),
          "/story_score.mjs":("story_score.mjs","application/javascript; charset=utf-8"),
          "/audio/score/blackjack.mp3":("audio/score/blackjack.mp3","audio/mpeg"),
          "/audio/score/discovery.mp3":("audio/score/discovery.mp3","audio/mpeg"),
          "/audio/score/junk.mp3":("audio/score/junk.mp3","audio/mpeg"),
          "/audio/score/loss.mp3":("audio/score/loss.mp3","audio/mpeg"),
          "/audio/score/morning.mp3":("audio/score/morning.mp3","audio/mpeg"),
          "/audio/score/recognition.mp3":("audio/score/recognition.mp3","audio/mpeg"),
          "/audio/score/stinger.mp3":("audio/score/stinger.mp3","audio/mpeg"),
          "/personal_progression.mjs":("personal_progression.mjs","application/javascript; charset=utf-8"),
          "/personal_garage.mjs":("personal_garage.mjs","application/javascript; charset=utf-8"),
          "/minigames.mjs":("minigames.mjs","application/javascript; charset=utf-8"),
          "/minigame_ui.mjs":("minigame_ui.mjs","application/javascript; charset=utf-8"),
          "/outdoor_activity.mjs":("outdoor_activity.mjs","application/javascript; charset=utf-8"),
          "/boat_activity.mjs":("boat_activity.mjs","application/javascript; charset=utf-8"),
          "/boat_practice.mjs":("boat_practice.mjs","application/javascript; charset=utf-8"),
          "/watercraft_art.mjs":("watercraft_art.mjs","application/javascript; charset=utf-8"),
          "/outdoor_challenge_core.mjs":("outdoor_challenge_core.mjs","application/javascript; charset=utf-8"),
          "/gps.css":("gps.css","text/css; charset=utf-8"),
          "/roc_hdr.js":("roc_hdr.js","application/javascript; charset=utf-8"),
          "/shared3d.js":("shared3d.js","application/javascript; charset=utf-8"),
          "/shared_search.js":("shared_search.js","application/javascript; charset=utf-8"),
          "/browser_panel.js":("browser_panel.js","application/javascript; charset=utf-8")}

INTERIOR_LOCK = threading.Lock()
BUILDING_LOCK = threading.Lock()
BUILDING_CACHE = {}

def building_detail(snapshot, cid):
    root = exporter.export_root("downtown")
    manifest = root / "ue5" / "manifest.json"
    source = root / "blender" / "input.json"
    if not manifest.is_file() or not source.is_file():
        return []
    if json.loads(manifest.read_text(encoding="utf-8")).get("snapshot") != snapshot:
        return []
    key = (source, source.stat().st_mtime_ns, snapshot)
    with BUILDING_LOCK:
        if key not in BUILDING_CACHE:
            chunks = json.loads(source.read_text(encoding="utf-8"))["chunks"]
            index = {c["id"]: [{k:b[k] for k in ("walls","base","top","style")} |
                               {"id": b["asset"]["id"], "landmark": (b["asset"].get("landmark") or {}).get("name")}
                               for b in c["buildings"] if b.get("asset")] for c in chunks}
            BUILDING_CACHE.clear()
            BUILDING_CACHE[key] = index
        return BUILDING_CACHE[key].get(cid, [])

class Handler(BaseHTTPRequestHandler):
    def send_data(self, payload, status=200, mime="application/json; charset=utf-8"):
        data = payload if isinstance(payload, bytes) else json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self' blob:; img-src 'self' blob: data:; form-action 'self'; frame-ancestors 'none'")
        self.end_headers()
        self.wfile.write(data)

    def redirect(self, location):
        self.send_response(303)
        self.send_header("Location", location)
        self.send_header("Content-Length", "0")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()

    def local_host(self):
        # Reject DNS-rebinding requests: a foreign site resolving to 127.0.0.1 still sends its own Host.
        host = self.headers.get("Host", "")
        return host if host in (f"127.0.0.1:{self.server.server_port}", f"localhost:{self.server.server_port}") else None

    def do_GET(self):
        if not self.local_host():
            return self.send_data({"error":"Local origin required"}, 403)
        path = urlsplit(self.path).path
        try:
            if path == "/" and "asset_settings" not in parse_qs(urlsplit(self.path).query):
                # The main link is the game. The developer Studio lives at /studio.
                return self.redirect("/play/latest")
            if path == "/studio" and "asset_settings" not in parse_qs(urlsplit(self.path).query):
                return self.send_data((ROOT/"studio_viewer.html").read_bytes(), mime="text/html; charset=utf-8")
            if path == "/api/studio/viewer":
                world=store.manifest()
                if not world or not world["chunks"]:
                    return self.send_data({"id":None,"size":store.SIZE,"chunks":[],"bounds":None})
                size=world["size"]
                positions=[[c["x"],c["y"]] for c in world["chunks"]]
                bounds=[min(x for x,y in positions)*size,min(y for x,y in positions)*size,
                        (max(x for x,y in positions)+1)*size,(max(y for x,y in positions)+1)*size]
                return self.send_data({"id":world["id"],"size":size,"chunks":positions,"bounds":bounds,
                                       "libertyPole":store.project(*detail.SPAWN)})
            if path in ("/", "/studio"):
                page = (ROOT/"studio.html").read_text(encoding="utf-8")
                result = parse_qs(urlsplit(self.path).query).get("asset_settings", [""])[0]
                test_messages = {
                    "test_ok": "Mapillary access verified. Downtown Rochester imagery metadata is available.",
                    "test_empty": "Mapillary access verified. No imagery returned for the test area.",
                    "test_missing": "Save your Mapillary token before testing access.",
                    "test_denied": "Mapillary denied access. Check your client access token.",
                    "test_rate": "Mapillary rate limit reached. Try again later.",
                    "test_network": "Could not reach Mapillary from this computer. Check your internet connection.",
                    "test_error": "Mapillary rejected the test request. Check your token and application permissions.",
                }
                if result in test_messages:
                    message = test_messages[result]
                elif result == "invalid":
                    message = "Token was not saved. Copy the complete client access token beginning with MLY| from the developer dashboard."
                elif result == "error":
                    message = "Could not save the token locally."
                else:
                    try:
                        message = ("Token saved locally. Access has not been tested yet."
                                   if asset_sources.token_configured() else "No token saved.")
                    except OSError:
                        message = "Could not read local token settings."
                page = page.replace("Checking token…", message)
                return self.send_data(page.encode("utf-8"), mime="text/html; charset=utf-8")
            if path == "/play/latest":
                # Always the newest ready browser build (never a bookmark of an old one or a cached copy).
                q = parse_qs(urlsplit(self.path).query)
                rec = browser_build.ensure()
                params = {k: q[k][0] for k in ("quality", "profile", "goto", "start") if q.get(k) and re.fullmatch(r"[A-Za-z0-9._-]{1,64}", q[k][0])}
                review=q.get("review",[""])[0]
                if re.fullmatch(r"-?\d{1,7}(?:\.\d{1,6})?,-?\d{1,7}(?:\.\d{1,6})?",review) and all(abs(float(n))<=1e6 for n in review.split(",")):
                    params.update(review=review,start="0")
                area = q.get("area", [""])[0]
                if area in world_shared.AREAS and area != world_shared.DEFAULT_AREA and "goto" not in params:
                    params["goto"] = "area-" + area  # same world and spawn; the game travels to the area
                if rec:
                    params["build"] = rec["id"]
                params["t"] = str(int(time.time()))  # unique URL: no cached page from an earlier build
                from urllib.parse import urlencode
                return self.redirect("/play3d?" + urlencode(params))
            if path == "/api/city/status":
                return self.send_data({"job": dict(city_registry.STATE), "queue": city_registry.queue_items()})
            if path == "/api/city/summary":
                return self.send_data(city_registry.summary())
            if path == "/api/city/buildings":
                try:
                    box = [float(v) for v in parse_qs(urlsplit(self.path).query).get("box", [""])[0].split(",")]
                    if len(box) != 4 or not all(abs(v) <= 1e6 for v in box) or box[2] - box[0] > 8000 or box[3] - box[1] > 8000:
                        raise ValueError
                except ValueError:
                    return self.send_data({"error": "Zoom in to see single buildings"}, 400)
                return self.send_data({"buildings": city_registry.window(*box)})
            if path == "/api/city/building":
                ident = parse_qs(urlsplit(self.path).query).get("id", [""])[0]
                item = city_registry.building(ident) if BUILDING_RE.fullmatch(ident) else None
                return self.send_data(item) if item else self.send_data({"error": "Unknown building"}, 404)
            if path == "/api/browser-build":
                return self.send_data(browser_build.status())
            if path == "/api/browser-build/world":
                file = browser_build.world_file(parse_qs(urlsplit(self.path).query).get("id", [""])[0])
                return self.send_data(file.read_bytes()) if file else self.send_data({"error": "Unknown browser build"}, 404)
            if path == "/api/shared/search":
                q = parse_qs(urlsplit(self.path).query).get("q", [""])[0][:80]
                try:
                    doc = world_shared.current()
                except (ValueError, OSError) as exc:
                    return self.send_data({"error": str(exc), "results": []}, 409)
                return self.send_data({"results": [{k: r[k] for k in ("type", "id", "label", "x", "y") if k in r} for r in world_shared.search(doc, q)]})
            if path == "/play":
                return self.send_data((ROOT/"play.html").read_bytes(), mime="text/html; charset=utf-8")
            if path in ("/play.js", "/controls.js", "/controls-menu.js"):
                return self.send_data((ROOT/path[1:]).read_bytes(), mime="application/javascript; charset=utf-8")
            if path == "/world_panel.js":
                return self.send_data((ROOT/"world_panel.js").read_bytes(), mime="application/javascript; charset=utf-8")
            if re.fullmatch(r"/photoreal/(?:[a-z0-9]+/)?[-a-z0-9_]+\.(?:json|jpg|png|webp|bin\.gz)", path) and (ROOT/path[1:]).is_file():
                return self.send_data((ROOT/path[1:]).read_bytes(), mime={"json":"application/json","jpg":"image/jpeg","png":"image/png"}.get(path.rsplit(".",1)[1],"application/octet-stream"))
            if path == "/characters.json":
                character_file = ROOT / "characters.json"
                if character_file.is_file() and not character_file.is_symlink():
                    return self.send_data(character_file.read_bytes(), mime="application/json; charset=utf-8")
                return self.send_data({"schemaVersion":1,"characters":[]})
            if path.startswith("/mocap/rigs/"):
                # Only the explicitly opted-in, public browser GLB and its manifest.
                # Never expose reference footage, project rigs or batch outputs.
                folder = ROOT / "mocap" / "rigs"
                manifest = folder / "browser.json"
                if manifest.is_file() and not manifest.is_symlink():
                    try:
                        info = json.loads(manifest.read_text(encoding="utf-8"))
                        url = info.get("url") if isinstance(info,dict) else None
                        if isinstance(info,dict) and info.get("schemaVersion") == 1 and isinstance(url,str) and re.fullmatch(r"/mocap/rigs/[a-zA-Z0-9_-]+\.glb",url):
                            glb = folder / url.rsplit("/",1)[1]
                            if glb.is_file() and not glb.is_symlink() and glb.resolve().parent == folder.absolute():
                                if path == "/mocap/rigs/browser.json":
                                    return self.send_data(info)
                                if path == url:
                                    return self.send_data(glb.read_bytes(),mime="model/gltf-binary")
                    except (OSError,ValueError,TypeError):
                        pass
                if path == "/mocap/rigs/browser.json":
                    return self.send_data({"schemaVersion":1,"url":None})
                return self.send_data({"error":"No published browser character rig"},404)
            if path.startswith("/models/weapons/"):
                folder = ROOT / "models" / "weapons"
                names = [f.name for f in folder.glob("*") if f.is_file() and not f.is_symlink()
                         and re.fullmatch(r"[a-z0-9_-]+\.(glb|fbx|jpg|jpeg|png|webp)", f.name)]
                if path == "/models/weapons/index.json":
                    return self.send_data(sorted(names))
                name = path.rsplit("/", 1)[-1]
                if name in names:
                    return self.send_data((folder/name).read_bytes(), mime="application/octet-stream")
            # Public bundled field recordings only, not audio elsewhere on disk.
            if re.fullmatch(r"/audio/field/(?:[a-z0-9_-]+\.mp3|sources\.json)", path):
                folder = ROOT / "audio" / "field"
                file = folder / path.rsplit("/",1)[1]
                if file.is_file() and not file.is_symlink() and file.resolve().parent == folder.resolve():
                    return self.send_data(file.read_bytes(), mime="audio/mpeg" if file.suffix == ".mp3" else "application/json")
                return self.send_data({"error":"Field recording unavailable"},404)
            # Offline original Act I dialogue only; do not expose authoring WAVs or model files.
            if re.fullmatch(r"/audio/act1/[a-f0-9]{16}\.mp3", path):
                folder = ROOT / "audio" / "act1"
                file = folder / path.rsplit("/",1)[1]
                if file.is_file() and not file.is_symlink() and file.resolve().parent == folder.resolve():
                    return self.send_data(file.read_bytes(), mime="audio/mpeg")
                return self.send_data({"error":"Dialogue unavailable"},404)
            if path in STATIC:
                name,mime=STATIC[path]
                if path.startswith("/vendor/rapier") and not (ROOT/name).is_file(): vendor_rapier.ensure()
                return self.send_data((ROOT/name).read_bytes(), mime=mime)
            if path in ("/api/gps/route", "/api/gps/roads", "/api/gps/search", "/api/gps/map"):
                query=parse_qs(urlsplit(self.path).query)
                try:
                    snapshot=query.get("snapshot",[None])[0] or store.active()
                    if not snapshot: raise ValueError("Build a county snapshot first")
                    mode=query.get("mode",["drive"])[0] if path.endswith("/route") else None
                    graph=None if path.endswith("/map") else gps.graph(snapshot,mode)
                    if path.endswith("/route"):
                        data=(graph.approach if mode else graph.route)(gps.point(json.loads(query.get("start",["null"])[0])),gps.point(json.loads(query.get("end",["null"])[0])))
                    elif path.endswith("/search"):
                        data=graph.search(query.get("q",[""])[0][:100])
                    else:
                        bounds=json.loads(query.get("bounds",["null"])[0])
                        if not isinstance(bounds,list) or len(bounds)!=4: raise ValueError("Invalid map bounds")
                        bounds=(*gps.point(bounds[:2]),*gps.point(bounds[2:]))
                        if bounds[0]>bounds[2] or bounds[1]>bounds[3]: raise ValueError("Invalid map bounds")
                        major=query.get("major",["1"])[0]=="1"
                        if path.endswith("/map"):
                            default_level=0 if major else 4 if query.get("detail",["0"])[0]=="1" else 2
                            level=max(0,min(4,int(query.get("level",[default_level])[0])))
                            chart=world_chart.chart(bounds,level)
                            if chart is None:
                                graph=gps.graph(snapshot)
                                data=graph.overview(bounds) if major else graph.map(bounds,False)
                            else:data=chart
                            show_buildings=not major and query.get("detail",["0"])[0]=="1" and max(bounds[2]-bounds[0],bounds[3]-bounds[1])<=9000
                            data={"roads":data,"buildings":gps.footprints(snapshot,bounds) if show_buildings else [],"referenceRoads":chart is not None}
                        else:
                            data=graph.map(bounds,major)
                    return self.send_data(data)
                except (ValueError,TypeError) as e:
                    return self.send_data({"error":str(e)},400)
            if path == "/api/system/update-check":
                fetch=parse_qs(urlsplit(self.path).query).get("fetch",["1"])[0]!="0"
                if fetch or not UPDATE_CACHE["info"] or time.time()-UPDATE_CACHE["at"]>600:
                    UPDATE_CACHE.update(info=updater.check(updater.APP,fetch=fetch),at=time.time())
                last=(store.ROOT/"update-status.json")
                return self.send_data({**UPDATE_CACHE["info"],"job_running":jobs.worker_alive(),"version":VERSION,"started_at":STARTED_AT,
                                       "last":json.loads(last.read_text(encoding="utf-8")) if last.is_file() else None})
            if path == "/api/mapillary/settings":
                return self.send_data({"configured": asset_sources.token_configured()})
            if path == "/api/tools":
                refresh=parse_qs(urlsplit(self.path).query).get("refresh",["0"])[0]=="1"
                return self.send_data({"tools":devtools.detect(refresh)})
            if path == "/api/export/areas":
                out=[]
                for a in exporter.areas():
                    m=exporter.export_root(a["id"])/"ue5"/"manifest.json"
                    try: last=json.loads(m.read_text(encoding="utf-8")) if m.is_file() else None
                    except ValueError: last=None
                    out.append({**a,"last":{k:last.get(k) for k in ("created_at","counts","tools","seconds")} if last else None,"folder":str(exporter.export_root(a["id"]))})
                return self.send_data({"areas":out})
            if path == "/api/world-regions":
                data=ensure_regions()
                return self.send_data(data,mime="application/json; charset=utf-8") if data else self.send_data({"error":"Planning-area map unavailable: "+(REGION_ERROR[0] or "not prepared")+". It is created automatically when the internet is available."},503)
            if path == "/workbench":
                return self.send_data((ROOT/"studio_workbench.html").read_bytes(), mime="text/html; charset=utf-8")
            if path == "/studio_workbench.js":
                return self.send_data((ROOT/"studio_workbench.js").read_bytes(), mime="application/javascript; charset=utf-8")
            if path == "/studio_activity.js":
                return self.send_data((ROOT/"studio_activity.js").read_bytes(), mime="application/javascript; charset=utf-8")
            if path == "/unreal_panel.js":
                return self.send_data((ROOT/"unreal_panel.js").read_bytes(), mime="application/javascript; charset=utf-8")
            if path == "/api/unreal/status":
                return self.send_data(unreal_bridge.status())
            if path == "/api/studio/activity":
                return self.send_data({"world":jobs.status(),"photos":world_photo_cache.status(),
                                       "development":world_reconstruction.status(),"audit":studio_audit.status(),"unreal":unreal_bridge.status()})
            if path == "/api/studio/inventory":
                focus = parse_qs(urlsplit(self.path).query).get("scope",["spawn"])[0] != "downtown"
                return self.send_data(studio_inventory.inventory(focus))
            if path == "/api/studio/development":
                return self.send_data(world_development.current())
            if path == "/api/studio/reconstruction/coverage":
                return self.send_data(world_reconstruction.coverage())
            if path == "/api/studio/reconstruction":
                return self.send_data(world_reconstruction.status())
            if path == "/api/studio/drafts":
                area = world_development.current()
                active = area.get("active")
                return self.send_data({"drafts":world_reconstruction.drafts({"snapshot":area["snapshot"],"chunks":active["chunks"]}) if active else []})
            if path == "/api/studio/draft-image":
                key = parse_qs(urlsplit(self.path).query).get("id",[""])[0]
                if not world_reconstruction.DRAFT_ID.fullmatch(key):
                    return self.send_data({"error":"Unknown draft"},404)
                file = world_reconstruction.image_path(key)
                if file.is_file() and world_reconstruction.record_path(key).is_file():
                    return self.send_data(file.read_bytes(),mime="image/jpeg")
                return self.send_data({"error":"Draft unavailable"},404)
            if path == "/api/studio/photo-plan":
                try:
                    return self.send_data(world_photo_cache.plan())
                except ValueError as exc:
                    return self.send_data({"error":str(exc)},409)
            if path == "/api/studio/photo-status":
                return self.send_data(world_photo_cache.status())
            if path == "/api/studio/source-photo":
                key = parse_qs(urlsplit(self.path).query).get("id",[""])[0]
                if not world_photo_cache.ID.fullmatch(key):
                    return self.send_data({"error":"Unknown photo"},404)
                meta = world_photo_cache.cached(key,None)
                if meta:
                    file,_ = world_photo_cache.paths(key)
                    return self.send_data(file.read_bytes(),mime="image/jpeg")
                return self.send_data({"error":"Photo unavailable"},404)
            if path == "/api/studio/audit":
                return self.send_data(studio_audit.status())
            if path == "/facades":
                return self.send_data((ROOT/"facades.html").read_bytes(), mime="text/html; charset=utf-8")
            if path == "/api/facades/liberty":
                from tools import liberty_photos
                return self.send_data(liberty_photos.status())
            if path == "/api/facades/sibley":
                from tools import sibley_photos
                return self.send_data(sibley_photos.status())
            if path == "/api/facades/catalog":
                catalog = world_facades.catalog()
                records = list(catalog.get("buildings",{}).values())
                focus = parse_qs(urlsplit(self.path).query).get("focus",[""])[0] == "spawn"
                if focus:
                    records = world_facades.spawn_candidates(records, store.project(*detail.SPAWN)) if store.active() else []
                return self.send_data({"snapshot":catalog.get("snapshot"), "buildings":records, "scope":"spawn" if focus else "downtown"})
            if path == "/api/massing":
                data = world_massing.read()
                wanted = parse_qs(urlsplit(self.path).query).get("snapshot", [""])[0]
                return self.send_data(data if data.get("snapshot") == wanted else {"buildings": {}})
            if path == "/api/facades":
                q = parse_qs(urlsplit(self.path).query)
                return self.send_data(world_facades.entries(q.get("snapshot", [""])[0],q.get("id", [""])[0]))
            if path == "/api/facade/tile":
                file = world_facades.tile_path(parse_qs(urlsplit(self.path).query).get("name", [""])[0])
                if file and file.is_file():
                    return self.send_data(file.read_bytes(), mime="image/jpeg")
                return self.send_data({"error":"Tile unavailable"},404)
            if path == "/api/facade/photo":
                q = parse_qs(urlsplit(self.path).query)
                file = world_facades.image_path(q.get("key", [""])[0])
                if file and file.is_file():
                    return self.send_data(file.read_bytes(), mime="image/jpeg")
                return self.send_data({"error":"Photo unavailable"},404)
            if path == "/api/material":
                query = parse_qs(urlsplit(self.path).query)
                file = world_materials.path_for(query.get("role", [""])[0], query.get("channel", [""])[0])
                if file and file.is_file():
                    return self.send_data(file.read_bytes(), mime="application/octet-stream" if file.suffix==".hdr" else "image/jpeg")
                return self.send_data({"error":"Material not downloaded"}, 404)
            if path == "/api/game-texture":
                name = parse_qs(urlsplit(self.path).query).get("name", [""])[0]
                if not re.fullmatch(r"[a-f0-9]{64}\.(?:jpg|jpeg|png)",name):
                    return self.send_data({"error":"Unknown texture"},404)
                file = exporter.export_root("downtown") / "game" / "textures" / name
                if file.is_file():
                    return self.send_data(file.read_bytes(),mime="image/png" if name.endswith(".png") else "image/jpeg")
                return self.send_data({"error":"Texture unavailable"},404)
            if path == "/api/recon/status":
                import world_realityscan as recon
                return self.send_data(recon.status())
            if path == "/api/recon/models":
                import world_realityscan as recon
                models = [{"id": fid, "name": r.get("name"), "pivot": (r.get("stats") or {}).get("pivot"), "quality": r.get("quality"),
                           "textured": r.get("textured"), "passed": (r.get("gate") or {}).get("passed"), "review": r.get("review"),
                           "key": r.get("key", "")[:16]} for fid, r in recon.accepted().items()]
                return self.send_data({"models": [m for m in models if m["pivot"]]})
            if path == "/api/recon/asset":
                import world_realityscan as recon
                q = parse_qs(urlsplit(self.path).query)
                file = recon.asset_file(q.get("id", [""])[0], q.get("f", [""])[0])
                if not file:
                    return self.send_data({"error": "No such reconstructed asset"}, 404)
                return self.send_data(file.read_bytes(), mime="model/gltf-binary")
            if path == "/api/game-buildings":
                q = parse_qs(urlsplit(self.path).query)
                cid = q.get("id", [""])[0]
                root = exporter.export_root("downtown")
                manifest = root / "ue5" / "manifest.json"
                if not CHUNK_RE.fullmatch(cid) or not manifest.is_file():
                    return self.send_data({"ids": [], "materials": []})
                meta = json.loads(manifest.read_text(encoding="utf-8"))
                if meta.get("snapshot") != q.get("snapshot", [""])[0] or meta.get("tools", {}).get("blender", {}).get("status") != "ok":
                    return self.send_data({"ids": [], "materials": []})
                file = root / "game" / (cid.replace(":", "_").replace("-", "m") + ".json")
                return self.send_data(file.read_bytes()) if file.is_file() else self.send_data({"ids": [], "materials": []})
            if path == "/api/building-detail":
                q = parse_qs(urlsplit(self.path).query)
                return self.send_data(building_detail(q.get("snapshot", [""])[0], q.get("id", [""])[0]))
            if path == "/api/detail/chunk":
                cid=parse_qs(urlsplit(self.path).query).get("id",[""])[0]
                if not CHUNK_RE.fullmatch(cid): return self.send_data({"error":"Invalid chunk ID"},400)
                data=detail.read_chunk(cid)
                return self.send_data(data,mime="application/json; charset=utf-8") if data else self.send_data({"error":"No 3D detail for this chunk"},404)
            if path == "/api/props":
                return self.send_data(world_props.manifest())
            if path.startswith("/api/prop/"):
                parts = path[len("/api/prop/"):].split("/", 1)
                file = world_props.path_for(parts[0], parts[1]) if len(parts) == 2 else None
                if not file or not file.is_file(): return self.send_data({"error": "Prop not downloaded"}, 404)
                mime = {"gltf": "model/gltf+json", "bin": "application/octet-stream", "jpg": "image/jpeg", "png": "image/png", "glb": "model/gltf-binary"}[file.suffix[1:]]
                return self.send_data(file.read_bytes(), mime=mime)
            if path == "/api/detail/relief":
                cid=parse_qs(urlsplit(self.path).query).get("id",[""])[0]
                if not CHUNK_RE.fullmatch(cid): return self.send_data({"error":"Invalid chunk ID"},400)
                raw=relief.read(cid)
                return self.send_data(raw,mime="application/octet-stream") if raw else self.send_data({"error":"No measured street relief for this chunk"},404)
            if path == "/api/detail/pavement":
                cid=parse_qs(urlsplit(self.path).query).get("id",[""])[0]
                if not CHUNK_RE.fullmatch(cid): return self.send_data({"error":"Invalid chunk ID"},400)
                raw=pavement.read(cid)
                return self.send_data(raw,mime="application/octet-stream") if raw else self.send_data({"error":"No aerial photo for this chunk"},404)
            if path == "/api/detail/defects":
                cid=parse_qs(urlsplit(self.path).query).get("id",[""])[0]
                if not CHUNK_RE.fullmatch(cid): return self.send_data({"error":"Invalid chunk ID"},400)
                raw=defects.read(cid)
                # Not looked at yet (or no usable photos): an empty answer, not an error; the game draws nothing there.
                return self.send_data(raw,mime="application/json") if raw else self.send_data({"chunk":cid,"lines":[],"looked":False})
            if path == "/api/detail/ortho":
                cid=parse_qs(urlsplit(self.path).query).get("id",[""])[0]
                if not CHUNK_RE.fullmatch(cid): return self.send_data({"error":"Invalid chunk ID"},400)
                image=detail.ortho_path(cid)
                return self.send_data(image.read_bytes(),mime="image/jpeg") if image else self.send_data({"error":"No aerial photo for this chunk"},404)
            if path == "/world.js":
                return self.send_data((ROOT/"world.js").read_bytes(), mime="application/javascript; charset=utf-8")
            if path == "/api/interiors":
                path_file = ROOT / "data/interiors/play.json"
                # This request runs on its own thread. Keep the street playable offline.
                with INTERIOR_LOCK:
                    if not path_file.is_file():
                        try:
                            import world_interiors
                            world_interiors.main()
                        except Exception as exc:
                            self.log_error("Interior generation failed: %s", exc)
                            return self.send_data([], 503)
                return self.send_data(path_file.read_bytes())
            if path == "/api/snapshot":
                query=parse_qs(urlsplit(self.path).query)
                unchanged=query.get("known",[None])[0]==store.active() and store.active() is not None
                return self.send_data({"unchanged":unchanged,"world":None if unchanged else store.manifest(), "snapshots":store.snapshots(), "profiles":store.PROFILES,"hardware":store.hardware(), "used":store.used(), "budget":store.BUDGET, "free":free_space(), "root":str(store.ROOT), "reference":reference.status(), "detail":detail.manifest(), "relief":relief.status(), "defects":{**defects.status(),"token":asset_sources.token_configured()}, "detail_target":{"area":detail.DEFAULT_AREA,"label":detail.AREAS[detail.DEFAULT_AREA]["label"]}, "spawn3d":store.project(*detail.SPAWN) if store.active() else None, "pipeline_version":store.PIPELINE_VERSION, "job":jobs.status(), "sources":[{"id":s["id"],"label":s["label"],"quick":bool(s.get("quick"))} for s in acquisition.SOURCES]})
            if path == "/api/job":
                return self.send_data({"job":jobs.status()})
            if path == "/api/reference/chunk":
                cid=parse_qs(urlsplit(self.path).query).get("id",[""])[0]
                if not re.fullmatch(r"\d{2,4}:-?\d{1,6}:-?\d{1,6}",cid):
                    return self.send_data({"error":"Invalid chunk ID"},400)
                return self.send_data({"reference":reference.query_chunk(cid)})
            if path == "/api/chunk":
                query=parse_qs(urlsplit(self.path).query)
                cid=query.get("id",[""])[0]
                if not re.fullmatch(r"\d{2,4}:-?\d{1,6}:-?\d{1,6}",cid):
                    return self.send_data({"error":"Invalid chunk ID"},400)
                try:
                    snapshot=query.get("snapshot",[None])[0] or store.active()
                    with_streets=query.get("streets",["0"])[0]=="1"
                    data=store.read_chunk(snapshot,cid,render=not with_streets)
                    if data and with_streets:
                        data["streets"]=streets.cached(snapshot,data)
                        data["features"]=list(store.render_features(data["features"],cid))
                except ValueError as e:
                    return self.send_data({"error":str(e)},404)
                return self.send_data(data if data else {"error":"Missing chunk"},200 if data else 404)
            if path == "/api/world":
                region = parse_qs(urlsplit(self.path).query).get("region", ["park"])[0]
                return self.send_data({"world":engine.load(region)})
            if path == "/api/nys":
                region = parse_qs(urlsplit(self.path).query).get("region", ["park"])[0]
                return self.send_data({"reference":nys.load(region)})
            if path == "/api/regions":
                return self.send_data({"regions":[{"id":k,"label":v[0]} for k,v in engine.REGIONS.items()]})
            if path == "/api/health":
                return self.send_data({"status":"ok","version":VERSION,"local_only":True,"started_at":STARTED_AT})
            return self.send_data({"error":"Not found"}, 404)
        except Exception as e:
            return self.send_data({"error":str(e)}, 500)

    def do_POST(self):
        if not POST_LOCK.acquire(blocking=False):
            return self.send_data({"error":"Another Studio request is in progress. Try again."},409)
        try:
            return self._do_POST()
        finally:
            POST_LOCK.release()

    def _do_POST(self):
        # Require browser same-origin JSON request; no CORS or remote control.
        host = self.local_host() or ""
        origin = self.headers.get("Origin")
        if not host or (origin and origin != "http://"+host):
            return self.send_data({"error":"Local origin required"}, 403)
        route = urlsplit(self.path).path
        if studio_launcher.update_pending(store.ROOT):
            return self.send_data({"error":"Studio is updating and restarting. Wait for it to reconnect before starting another operation."},409)
        if route == "/api/browser-build":
            # Data-only and quick; allowed while Unreal builds (it never touches Unreal files).
            if origin != "http://" + host or self.headers.get("Content-Type") != "application/json":
                return self.send_data({"error":"Local origin required"},403)
            try:
                length = int(self.headers.get("Content-Length","0"))
                body = json.loads(self.rfile.read(length) or b"{}") if 0 <= length <= 256 else None
                if not isinstance(body, dict) or set(body) - {"area"}:
                    raise ValueError("Invalid browser build request.")
                if not store.active():
                    raise ValueError("Build the world first (Jobs > Build / update world).")
                return self.send_data(browser_build.start(body.get("area") or world_shared.DEFAULT_AREA), 202)
            except (ValueError, TypeError) as exc:
                return self.send_data({"error": str(exc), **browser_build.status()}, 409)
        if unreal_bridge.busy():
            return self.send_data({"error":"Finish the Unreal build before changing world data or restarting Studio."},409)
        if route in ("/api/city/build", "/api/city/review"):
            # Reads the world, writes only its own files under ROOT/city; allowed while other jobs run.
            if origin != "http://" + host or self.headers.get("Content-Type") != "application/json":
                return self.send_data({"error":"Local origin required"},403)
            try:
                length = int(self.headers.get("Content-Length","0"))
                body = json.loads(self.rfile.read(length) or b"{}") if 0 <= length <= 1024 else None
                if not isinstance(body, dict):
                    raise ValueError("Invalid request")
                if route == "/api/city/build":
                    return self.send_data(city_registry.start(), 202)
                if not BUILDING_RE.fullmatch(str(body.get("id"))):
                    raise ValueError("Unknown building")
                return self.send_data(city_registry.act(body["id"], str(body.get("action")), body.get("note") or ""))
            except (ValueError, TypeError) as exc:
                return self.send_data({"error": str(exc)}, 400)
        if route == "/api/unreal/connection":
            if origin != "http://" + host or self.headers.get("Content-Type") != "application/json":
                return self.send_data({"error":"Local origin required"},403)
            try:
                length = int(self.headers.get("Content-Length","0"))
                if not 0 < length <= 4096:
                    raise ValueError("Invalid Unreal connection request.")
                body = json.loads(self.rfile.read(length))
                if not isinstance(body,dict) or body.get("kind") not in ("project","editor"):
                    raise ValueError("Invalid Unreal file type.")
                if set(body) == {"kind","path"}:
                    return self.send_data(unreal_bridge.save_connection(body["kind"], body["path"]))
                if set(body) == {"kind"}:
                    return self.send_data(unreal_bridge.choose_file(body["kind"]))
                raise ValueError("Invalid Unreal connection request.")
            except (ValueError,TypeError,OSError,subprocess.SubprocessError) as exc:
                return self.send_data({"error":str(exc)},409)
        if route == "/api/unreal/action":
            if origin != "http://" + host or self.headers.get("Content-Type") != "application/json":
                return self.send_data({"error":"Local origin required"},403)
            if jobs.worker_alive() or studio_audit.status()["state"] == "running" or world_photo_cache.status()["state"] == "running" or world_reconstruction.status()["state"] == "running":
                return self.send_data({"error":"Finish active Studio jobs before opening or building Unreal."},409)
            try:
                length = int(self.headers.get("Content-Length","0"))
                if not 0 < length <= 256:
                    raise ValueError("Invalid Unreal action.")
                body = json.loads(self.rfile.read(length))
                if not isinstance(body,dict) or set(body) != {"action"} or body["action"] not in ("build","retry","play","edit","preview","play_preview"):
                    raise ValueError("Invalid Unreal action.")
                return self.send_data(unreal_bridge.start(body["action"]),202)
            except (ValueError,TypeError,OSError,subprocess.SubprocessError) as exc:
                return self.send_data({"error":str(exc)},409)
        if route in ("/api/studio/reconstruction/start", "/api/studio/reconstruction/approve", "/api/studio/reconstruction/retry"):
            if origin != "http://" + host or self.headers.get("Content-Type") != "application/json":
                return self.send_data({"error":"Local origin required"},403)
            if jobs.worker_alive() or studio_audit.status()["state"] == "running" or world_photo_cache.status()["state"] == "running":
                return self.send_data({"error":"Finish active jobs before preparing or reviewing textures."},409)
            try:
                length = int(self.headers.get("Content-Length","0"))
                if not 0 < length <= 2048:
                    return self.send_data({"error":"Invalid reconstruction request"},400)
                data = json.loads(self.rfile.read(length))
                if not isinstance(data,dict):
                    raise ValueError("Expected a request object")
                if route.endswith("/start") and set(data)=={"plan_id"}:
                    return self.send_data(world_reconstruction.start(data["plan_id"]),202)
                if route.endswith("/retry") and set(data)=={"id","reason","comment","mode"}:
                    return self.send_data(world_reconstruction.retry(data["id"],data["reason"],data["comment"],data["mode"]),202)
                if route.endswith("/approve") and set(data)=={"id","confirmed"}:
                    with LOCK:
                        return self.send_data({"saved":world_reconstruction.approve(data["id"],data["confirmed"])})
                raise ValueError("Invalid reconstruction action")
            except (ValueError,TypeError,KeyError,OSError) as exc:
                return self.send_data({"error":str(exc) if isinstance(exc,ValueError) else "Reconstruction data unavailable."},409)
        if world_photo_cache.status()["state"] == "running" and route not in ("/api/studio/development/preview",):
            return self.send_data({"error":"Finish the photo operation before changing world data or starting another job."},409)
        if world_reconstruction.status()["state"] == "running" and route not in ("/api/studio/development/preview",):
            return self.send_data({"error":"Finish the development pass before changing world data or starting another job."},409)
        if route in ("/api/studio/development/preview", "/api/studio/development/save"):
            if origin != "http://" + host or self.headers.get("Content-Type") != "application/json":
                return self.send_data({"error":"Local origin required"},403)
            try:
                length = int(self.headers.get("Content-Length","0"))
                if not 0 < length <= 8192:
                    return self.send_data({"error":"Invalid area request"},400)
                data = json.loads(self.rfile.read(length))
                if not isinstance(data,dict):
                    raise ValueError("Expected an area selection")
                args = (data.get("chunks"), data.get("name"), data.get("mode"))
                if route.endswith("/preview"):
                    return self.send_data(world_development.preview(*args))
                if jobs.worker_alive() or world_photo_cache.status()["state"] == "running" or studio_audit.status()["state"] == "running":
                    return self.send_data({"error":"Finish active jobs before changing development area."},409)
                return self.send_data(world_development.save(*args, data.get("revision")))
            except (ValueError,TypeError,KeyError) as exc:
                return self.send_data({"error":str(exc)},409)
        if route in ("/api/studio/photos", "/api/studio/photo-discovery"):
            if origin != "http://" + host or self.headers.get("Content-Type") != "application/json":
                return self.send_data({"error":"Local origin required"},403)
            if jobs.worker_alive() or studio_audit.status()["state"] == "running":
                return self.send_data({"error":"Finish the active world job or audit before collecting photos."},409)
            try:
                length = int(self.headers.get("Content-Length","0"))
                if not 0 < length <= 2048:
                    return self.send_data({"error":"Invalid plan request"},400)
                body = json.loads(self.rfile.read(length))
                if not isinstance(body,dict) or set(body) != {"plan_id"}:
                    return self.send_data({"error":"Only a server-generated development area plan is accepted"},400)
                start = world_photo_cache.start_discovery if route.endswith("photo-discovery") else world_photo_cache.start
                return self.send_data(start(body["plan_id"]),202)
            except (ValueError,TypeError) as exc:
                return self.send_data({"error":str(exc)},409)
        if route == "/api/studio/audit":
            if origin != "http://" + host or self.headers.get("Content-Type") != "application/json":
                return self.send_data({"error":"Local origin required"},403)
            if jobs.worker_alive() or world_photo_cache.status()["state"] == "running":
                return self.send_data({"error":"Finish the active world job or photo download before auditing."},409)
            studio_audit.start()
            return self.send_data(studio_audit.status(),202)
        if route == "/api/facades/liberty":
            if origin != "http://" + host or self.headers.get("Content-Type") != "application/json":
                return self.send_data({"error":"Local origin required"},403)
            from tools import liberty_photos
            return self.send_data(liberty_photos.start(),202)
        if route == "/api/facades/sibley":
            if origin != "http://" + host or self.headers.get("Content-Type") != "application/json":
                return self.send_data({"error":"Local origin required"},403)
            from tools import sibley_photos
            return self.send_data(sibley_photos.start(),202)
        if route == "/api/facades/save":
            if origin != "http://" + host or self.headers.get("Content-Type") != "application/json":
                return self.send_data({"error":"Local origin required"},403)
            try:
                length = int(self.headers.get("Content-Length","0"))
                if not 0 < length <= 6*1024*1024:
                    return self.send_data({"error":"Photo is too large"},413)
                data = json.loads(self.rfile.read(length))
                snapshot = store.active()
                cid = data.get("chunk","")
                if not CHUNK_RE.fullmatch(cid) or snapshot != data.get("snapshot"):
                    raise ValueError("Reopen the building catalog for the active snapshot.")
                building = next((b for b in building_detail(snapshot,cid) if b["id"] == data.get("id")),None)
                if not building:
                    raise ValueError("Building missing from the downtown export.")
                with LOCK:
                    item = world_facades.save(snapshot,cid,building,data.get("wall"),data.get("jpeg"),data.get("source"))
                return self.send_data({"saved":True,"facade":item})
            except (ValueError, TypeError, KeyError):
                return self.send_data({"error":"Check the selected wall, JPEG and photo source."},400)
            except OSError:
                return self.send_data({"error":"Could not save local facade photo."},500)
        if route in ("/settings/save", "/settings/test"):
            # A normal same-origin HTML form works even when a browser blocks AJAX.
            if origin != "http://" + host:
                return self.send_data({"error": "Local origin required"}, 403)
            if self.headers.get("Content-Type") != "application/x-www-form-urlencoded":
                return self.send_data({"error": "Unsupported request"}, 400)
            try:
                length = int(self.headers.get("Content-Length", "0"))
                if not 0 <= length <= 4096:
                    return self.send_data({"error": "Request too large"}, 413)
                fields = parse_qs(self.rfile.read(length).decode("utf-8"), max_num_fields=4)
                if route == "/settings/test":
                    result = asset_sources.test_mapillary_access()
                else:
                    asset_sources.save_mapillary_token(fields.get("token", [""])[0])
                    result = "saved"
            except (ValueError, UnicodeError):
                result = "invalid"
            except OSError:
                result = "error"
            self.send_response(303)
            self.send_header("Location", "/?asset_settings=" + result)
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", "0")
            self.end_headers()
            return
        if route not in ("/api/import","/api/nys/import","/api/snapshot/build","/api/snapshot/reference","/api/snapshot/detail","/api/snapshot/relief","/api/snapshot/defects","/api/snapshot/control","/api/system/update","/api/snapshot/export","/api/system/open-folder","/api/snapshot/activate","/api/mapillary/settings","/api/snapshot/materials","/api/snapshot/research") or self.headers.get("Content-Type") != "application/json":
            return self.send_data({"error":"Unsupported request"}, 400)
        try:
            length=int(self.headers.get("Content-Length","0"))
            if not 0 <= length <= 1024:
                return self.send_data({"error":"Request too large"},413)
            body=json.loads(self.rfile.read(length) or b"{}")
            if not isinstance(body,dict):
                return self.send_data({"error":"Expected object"},400)
        except (ValueError, TypeError):
            return self.send_data({"error":"Invalid JSON"},400)
        if route == "/api/mapillary/settings":
            try:
                asset_sources.save_mapillary_token(body.get("token"))
            except ValueError as e:
                return self.send_data({"error": str(e)}, 400)
            except OSError:
                return self.send_data({"error": "Could not save the token locally"}, 500)
            return self.send_data({"configured": True})
        if route == "/api/snapshot/control":
            try:
                return self.send_data({"job":jobs.control(body.get("action"))})
            except ValueError as e:
                return self.send_data({"error":str(e)},409)
        if route == "/api/snapshot/research":
            try:
                jobs.spawn("research")
            except ValueError as error:
                return self.send_data({"error":str(error)},409)
            return self.send_data({"job":jobs.status()},202)
        if route == "/api/snapshot/materials":
            try:
                jobs.spawn("materials")
            except ValueError as error:
                return self.send_data({"error":str(error)},409)
            return self.send_data({"job":jobs.status()},202)
        if route == "/api/recon/start":
            try:
                jobs.spawn("reconstruct")
            except ValueError as e:
                return self.send_data({"error":str(e)+". Use Pause, Resume or Cancel."},409)
            return self.send_data({"job":jobs.status()},202)
        if route == "/api/recon/review":
            import world_realityscan as recon
            try:
                return self.send_data(recon.review(str(body.get("id") or ""), str(body.get("verdict") or ""), str(body.get("note") or "")))
            except ValueError as e:
                return self.send_data({"error":str(e)},400)
        if route == "/api/snapshot/export":
            area=str(body.get("area") or "downtown")
            if area not in [a["id"] for a in exporter.areas()]:
                return self.send_data({"error":"Unknown export area"},400)
            try:
                jobs.spawn("export",area=area)
            except ValueError as e:
                return self.send_data({"error":str(e)+". Use Pause, Resume or Cancel."},409)
            return self.send_data({"job":jobs.status()},202)
        if route == "/api/system/open-folder":
            area=str(body.get("area") or "")
            folder=exporter.export_root(area).resolve() if area else None
            if not folder or not folder.is_dir() or (store.ROOT/"exports").resolve() not in folder.parents:
                return self.send_data({"error":"Export folder not found; run the export first"},404)
            try:
                if os.name=="nt": os.startfile(str(folder))  # noqa: S606 - local folder chosen from our own exports
                else: subprocess.Popen(["xdg-open",str(folder)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
            except OSError as e:
                return self.send_data({"error":"Could not open the folder: "+str(e),"folder":str(folder)},500)
            return self.send_data({"opened":str(folder)})
        if route == "/api/system/update":
            if world_photo_cache.status()["state"] == "running" or studio_audit.status()["state"] == "running":
                return self.send_data({"error":"Finish the photo operation or audit before restarting Studio."},409)
            info=updater.check(updater.APP,fetch=False)
            if not info["available"]:
                return self.send_data({"error":info["error"]},409)
            cmd=[sys.executable,str(updater.APP/"updater.py"),"--port",str(self.server.server_port),"--root",str(store.ROOT)]
            if jobs.worker_alive(): cmd.append("--no-install")  # never replace packages a running world job has loaded
            flags=(subprocess.DETACHED_PROCESS|subprocess.CREATE_NEW_PROCESS_GROUP|subprocess.CREATE_NO_WINDOW) if os.name=="nt" else 0
            marker=store.ROOT/studio_launcher.UPDATE_MARKER
            if studio_launcher.update_pending(store.ROOT):
                return self.send_data({"error":"An update is already in progress."},409)
            try:
                marker.parent.mkdir(parents=True,exist_ok=True)
                marker.touch()
                subprocess.Popen(cmd,cwd=str(updater.APP),stdin=subprocess.DEVNULL,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,
                                 creationflags=flags,start_new_session=(os.name!="nt"))
            except OSError as exc:
                try: marker.unlink(missing_ok=True)
                except OSError: pass
                return self.send_data({"error":"Could not start the updater: "+str(exc)},500)
            if SERVER[0] is not None: threading.Timer(0.8,SERVER[0].shutdown).start()
            return self.send_data({"restarting":True,"started_at":STARTED_AT},202)
        if route == "/api/snapshot/defects":
            try:
                if not asset_sources.token_configured():
                    return self.send_data({"error":"Save a Mapillary token in Studio first (Settings → Mapillary)."},409)
                jobs.spawn("defects")
            except ValueError as e:
                return self.send_data({"error":str(e)+". Use Pause, Resume or Cancel."},409)
            return self.send_data({"job":jobs.status()},202)
        if route == "/api/snapshot/relief":
            try:
                jobs.spawn("relief")
            except ValueError as e:
                return self.send_data({"error":str(e)+". Use Pause, Resume or Cancel."},409)
            return self.send_data({"job":jobs.status()},202)
        if route == "/api/snapshot/detail":
            try:
                jobs.spawn("detail")
            except ValueError as e:
                return self.send_data({"error":str(e)+". Use Pause, Resume or Cancel."},409)
            return self.send_data({"job":jobs.status()},202)
        if route in ("/api/snapshot/build","/api/snapshot/reference"):
            try:
                source=body.get("source")
                if source is not None and source not in [s["id"] for s in acquisition.SOURCES]:
                    return self.send_data({"error":"Unknown map source"},400)
                jobs.spawn("reference" if route.endswith("reference") else "county", None if route.endswith("reference") else source)
            except ValueError as e:
                return self.send_data({"error":str(e)+". Use Pause, Resume or Cancel."},409)
            return self.send_data({"job":jobs.status()},202)
        if not LOCK.acquire(blocking=False):
            return self.send_data({"error":"Import already in progress"},409)
        try:
            if route == "/api/snapshot/activate":
                with store.exclusive_build(wait=2): store.activate(body.get("snapshot"))
                return self.send_data({"world":store.manifest()})
            region = body.get("region","park")
            if route == "/api/nys/import":
                return self.send_data({"reference":nys.download(region, force=body.get("refresh") is True)})
            return self.send_data({"world":engine.download(force=body.get("refresh") is True, region=region, quick=body.get("quick") is not False)})
        except store.BuildLocked:
            return self.send_data({"error":"A world job is running. Pause or cancel it before switching snapshots."},409)
        except Exception as e:
            return self.send_data({"error":str(e)},502)
        finally:
            LOCK.release()

REGION_LOCK = threading.Lock()
REGION_ERROR = [None]

def ensure_regions():
    """Planning-area map layers. Prepared on first use (about 1.3 MB of public-domain Census files),
    so the map is correct even before the world is rebuilt for the new area."""
    path=regions.folder()/"regions.json"
    current=regions.load()
    if current and current.get("version")==regions.VERSION: return path.read_bytes()
    with REGION_LOCK:
        current=regions.load()
        if not (current and current.get("version")==regions.VERSION):
            try:
                regions.prepare(policy=__import__("downloader").Policy(give_up_after=20,backoff_max=5))
                REGION_ERROR[0]=None
            except Exception as e:  # offline: use the packaged story-region layer, not the old broad plan
                REGION_ERROR[0]=str(e)
                packaged=ROOT/'cloud'/'roc_region.json'
                return packaged.read_bytes() if packaged.is_file() else None
    return path.read_bytes()

def after_update():
    """Finish an "Update and restart": rebuild the world automatically if the update changed the pipeline."""
    path=store.ROOT/"update-status.json"
    try: status=json.loads(path.read_text(encoding="utf-8"))
    except (OSError,ValueError): return None
    if not status.pop("rebuild_if_outdated",False): return status
    meta=store.manifest() if store.active() else None
    if meta and meta.get("pipeline_version")!=store.PIPELINE_VERSION and not jobs.worker_alive():
        try:
            source=(jobs.read_job() or {}).get("source") or meta.get("source",{}).get("source_id")
            jobs.spawn("county",source if source in [x["id"] for x in acquisition.SOURCES] else None)  # same map source as last time
            status["messages"]=status.get("messages",[])+["The saved world was built by an older version, so it is being rebuilt automatically (see Jobs)."]
        except ValueError as e:
            status["messages"]=status.get("messages",[])+["Automatic world rebuild could not start: "+str(e)]
    # Rochester street kit: model it once (or again when tools/roc_street changed) if the street props were
    # downloaded before and Blender is here. The materials job skips what it has, then builds the kit.
    try:
        import devtools, world_street_kit
        if world_props.ready("fire_hydrant") and not world_street_kit.current() and devtools.find_blender() and not jobs.worker_alive():
            jobs.spawn("materials")
            status["messages"]=status.get("messages",[])+["Building the Rochester street kit (benches, racks, lamps, hydrants) in Blender (see Jobs)."]
    except (ValueError,OSError) as e:
        status["messages"]=status.get("messages",[])+["Street kit build could not start: "+str(e)]
    path.write_text(json.dumps(status),encoding="utf-8")
    return status

def free_space():
    folder=store.ROOT
    while not folder.exists() and folder.parent!=folder: folder=folder.parent
    try: return shutil.disk_usage(folder).free
    except OSError: return None

def log_message_quiet(self, fmt, *args):
    pass

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--port",type=int,default=8765)
    parser.add_argument("--no-browser",action="store_true")
    args=parser.parse_args()
    Handler.log_message=log_message_quiet  # keep the console readable; errors are returned to the UI
    ThreadingHTTPServer.daemon_threads=True
    try:
        server=ThreadingHTTPServer(("127.0.0.1",args.port),Handler)
    except OSError:
        print(f"Port {args.port} is busy. ROC Studio may already be running: open http://127.0.0.1:{args.port}")
        if not args.no_browser: webbrowser.open(f"http://127.0.0.1:{args.port}/studio")
        return
    SERVER[0]=server
    with server:
        address=f"http://127.0.0.1:{server.server_port}/studio"  # the launcher opens the Studio; / is the game
        print("ROC Studio "+VERSION+" — It's all downhill from here.")
        print("World storage: "+str(store.ROOT))
        print(address+" | Ctrl+C to stop. Background world jobs keep running and resume automatically.")
        # Offline migration only; never invalidate or download the existing world.
        legacy = store.ROOT / "building-assets" / "downtown"
        if not jobs.worker_alive() and (legacy.is_dir() or (store.ROOT / "facades" / "index.json").is_file()):
            try:
                import world_photo_migration
                photo_cache = world_photo_migration.migrate(store.ROOT)
                if photo_cache["changed"]:
                    print("Photographic cache migrated: "
                          f"{photo_cache['image_metadata']} image references, "
                          f"{photo_cache['reviewed_wall_photos']} existing wall photos, "
                          f"{photo_cache['warnings']} warnings; no downloads.")
            except (OSError, ValueError, TypeError) as e:
                print("Photographic cache migration needs attention; existing data preserved.")
        updated=after_update()
        if updated: print("Update: "+(updated.get("error") or " ".join(updated.get("messages",[])) or "done"))
        resumed=jobs.resume_interrupted()
        if resumed: print("Resuming the unfinished world job from its saved progress.")
        if os.name=="nt" and not os.environ.get("CI") and args.port==studio_launcher.PORT:
            try:
                if not studio_launcher.install_shortcut(store.ROOT,args.port):
                    print("Desktop shortcut was not created; use the manual launcher if needed.")
            except (OSError, subprocess.SubprocessError) as exc:
                print("Desktop shortcut setup failed: "+str(exc))
        if not args.no_browser:
            threading.Timer(0.4,lambda:webbrowser.open(address)).start()
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
