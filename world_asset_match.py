"""Create a local, bounded appearance-matching manifest from geographic evidence."""
import math

MATERIALS = {"brick": "brick", "masonry": "brick", "stone": "stone", "granite": "stone",
             "concrete": "concrete", "glass": "glass", "wood": "house"}


def rectangle(poly, base, height):
    # Do not replace irregular plans, courtyards or complex roofs with box assets.
    if poly.interiors or height <= 0:
        return None
    box = poly.minimum_rotated_rectangle
    if box.geom_type != "Polygon" or box.area <= 0 or poly.area / box.area < .995:
        return None
    points = list(box.exterior.coords)[:-1]
    if len(points) != 4:
        return None
    a,b,c,_ = points
    dx,dy = b[0]-a[0],b[1]-a[1]
    w,d = math.hypot(dx,dy), math.hypot(c[0]-b[0],c[1]-b[1])
    if min(w,d) < 3:
        return None
    center = box.centroid
    return {"width_cm": w*100, "depth_cm": d*100, "height_cm": height*100,
            "yaw_deg": -math.degrees(math.atan2(dy,dx)),
            "center_base_cm": [center.x*100, -center.y*100, base*100]}


def footprint(poly, tolerance=0.25):
    """Simplified exterior ring in Unreal centimetres (y flipped), without the closing point."""
    if poly is None or poly.is_empty:
        return None
    if poly.geom_type == "MultiPolygon":
        poly = max(poly.geoms, key=lambda p: p.area)
    ring = poly.simplify(tolerance, preserve_topology=True).exterior.coords
    points = [[round(x * 100, 1), round(-y * 100, 1)] for x, y in list(ring)[:-1]]
    return points if len(points) >= 3 else None


def manifest(pkg, blender_data, landmark):
    rows = []
    seen = set()
    for chunk in blender_data["chunks"]:
        for building in chunk["buildings"]:
            asset = building.get("asset")
            if not asset or building["id"] in seen:
                continue
            fid = building["id"]
            seen.add(fid)
            solid = pkg["solids"][fid]
            feature = solid["feature"]
            tags = feature.get("tags") or {}
            material = MATERIALS.get(str(tags.get("building:material", "")).lower())
            style = material or asset.get("style") or building["style"]
            known = landmark(feature) or asset.get("landmark")
            special = bool(known)
            profile = "sibley" if isinstance(known, dict) and known.get("name") == "sibley building" else None
            if profile:
                style = "brick"
            # Named landmark geometry remains protected; only estimated, unreviewed
            # Sibley surfaces may receive the explicit material-only profile.
            material_only = bool(profile and asset.get("facade_status") == "estimated"
                                 and not building.get("scan") and not building.get("reviewed_facades"))
            # Avoid replacing named structures, verified evidence, non-flat roofs,
            # and buildings for which no real height measurement exists.
            protected = bool(special or building.get("scan") or building.get("reviewed_facades")
                             or asset.get("facade_status") != "estimated")
            roof_shape = tags.get("roof:shape")
            rect = None
            if (not protected and not feature.get("name") and not building.get("roof_profile")
                    and roof_shape in (None, "", "flat") and solid["src"] == "lidar"):
                rect = rectangle(solid["poly"], solid["base"], solid["height"])
            rows.append({"id": fid, "asset_id": asset["asset_id"], "style": style,
                         "style_source": "osm_building_material" if material else "estimated",
                         "facade_status": asset["facade_status"], "protected": protected,
                         "profile": profile, "material_only": material_only,
                         "landmark_reference": known.get("source") if profile else None,
                         "rectangle": rect,
                         # Unreal-space outline for kit assembly (x cm, y cm flipped; same frame
                         # as rectangle.center_base_cm). Height source is reported, not hidden.
                         "footprint_cm": footprint(solid["poly"]) if not protected else None,
                         "base_cm": solid["base"] * 100, "height_cm": solid["height"] * 100,
                         "height_source": solid["src"],
                         "walls_cm": [[(a+chunk["origin"][0])*100,-(b+chunk["origin"][1])*100,
                                       (c+chunk["origin"][0])*100,-(d+chunk["origin"][1])*100,
                                       building["base"]*100,(building["top"]-building["base"])*100]
                                      for a,b,c,d,*_ in building.get("walls",[])] if rect and chunk.get("origin") else []})
    return {"schema": 1, "buildings": sorted(rows, key=lambda row: row["id"])}
