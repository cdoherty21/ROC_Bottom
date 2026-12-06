"""Choose a CitySample modular kit per building and lay its wall modules on the real footprint.

Pure Python (no Unreal import) so it can be unit-tested. Street photos contribute only the
gist: an approximate facade colour from the stored histogram and the material class. The
mapped footprint and measured height stay authoritative; modules are stretched slightly so
whole modules fit each wall and each floor. Every result is an unverified approximation.

Kit convention (measured from the CitySample meshes): a wall module spans local -Y from 0 to
-width, its height runs up local +Z from 0, and the facade faces local -X (EXTERIOR_X).
"""
import math
import re

EXTERIOR_X = -1          # flip to +1 if facades turn out to face inward
OUTSET_CM = 4.0          # cover the ROC shell's facade so the two do not z-fight
MAX_MODULES_PER_BUILDING = 600
MAX_STRETCH = 1.45       # beyond this the module is replaced by more/fewer modules

CLASSES = {"brick": ("brickoffset", "brickstacked", "brick"),
           "stone": ("limestone", "granite", "paintedstone", "stone", "block"),
           "concrete": ("concrete",),
           "glass": ("glass",),
           "metal": ("metal", "paintedmetal", "brass", "copper", "chrome", "brushed"),
           "wood": ("wood", "cedar")}
COLORS = {"white": (222, 220, 212), "beige": (199, 182, 152), "khaki": (176, 160, 120),
          "tan": (180, 160, 125), "yellow": (205, 175, 95), "grey": (145, 145, 143),
          "gray": (145, 145, 143), "charcoal": (62, 62, 62), "black": (38, 38, 40),
          "brown": (118, 82, 58), "red": (148, 62, 48), "green": (78, 108, 78),
          "blue": (72, 92, 128), "copper": (150, 92, 62), "cedar": (140, 92, 60)}
DEFAULT_COLOR = {"brick": (148, 70, 52), "stone": (190, 178, 155), "concrete": (160, 158, 152),
                 "glass": (95, 115, 130), "metal": (110, 110, 112), "wood": (140, 92, 60)}
# Building styles used by the ROC manifest -> acceptable kit body classes, best first.
STYLE_CLASSES = {"brick": ("brick",), "stone": ("stone",), "concrete": ("concrete", "stone"),
                 "glass": ("glass", "metal"), "house": ("wood", "brick")}


def words(name):
    name = re.sub(r"^(MI|M)_(Bldg_)?", "", str(name))
    return [w for w in re.split(r"[_\W]+", re.sub(r"([a-z])([A-Z])", r"\1_\2", name).lower()) if w]


def material_class(name):
    tokens = words(name)
    joined = "".join(tokens)
    for cls in ("glass", "brick", "concrete", "wood", "stone", "metal"):
        if any(key in tokens or key in joined for key in CLASSES[cls]):
            return cls
    return None


def material_color(name, cls):
    for token in words(name):
        if token in COLORS:
            return COLORS[token]
    return DEFAULT_COLOR.get(cls, (150, 150, 150))


def kit_descriptor(material_names):
    """Body class and colour of a kit from its M_Bldg_* material names."""
    body = [(n, material_class(n)) for n in material_names]
    solid = [(n, c) for n, c in body if c in ("brick", "stone", "concrete", "wood")]
    pick = solid[0] if solid else next(((n, c) for n, c in body if c == "glass"), None) \
        or next(((n, c) for n, c in body if c), None)
    if not pick:
        return {"class": None, "color": (150, 150, 150), "glazed": False}
    name, cls = pick
    return {"class": cls, "color": material_color(name, cls),
            "glazed": any(c == "glass" for _, c in body)}


def evidence_color(record):
    """Approximate mean facade colour (sRGB 0-255) from stored street-photo histograms."""
    total, acc = 0.0, [0.0, 0.0, 0.0]
    for item in record.get("visual_evidence") or []:
        hist = (item.get("features") or {}).get("hist")
        if not hist or len(hist) != 64:
            continue
        for index, weight in enumerate(hist):
            if weight <= 0:
                continue
            u, v, lum = index // 16, (index // 4) % 4, index % 4
            rf, gf = (u + .5) / 4, (v + .5) / 4
            bf = max(0.0, 1 - rf - gf)
            level = (lum + .5) * 64 * 3
            rgb = [min(255.0, f * level) for f in (rf, gf, bf)]
            for i in range(3):
                acc[i] += rgb[i] * weight
            total += weight
    return tuple(round(c / total) for c in acc) if total > 0 else None


def color_distance(a, b):
    return math.dist(a, b) / 441.7  # 0..1


def wall_module(kit):
    """The kit's main wall module if it follows the measured convention, else None."""
    walls = sorted((m for m in kit.get("modules", []) if m["kind"] == "Wall"), key=lambda m: m["index"])
    for m in walls:
        width = -m["min"][1]
        height = m["max"][2] - m["min"][2]
        if (abs(m["max"][1]) < 25 and 150 <= width <= 1000 and 150 <= height <= 700
                and abs(m["min"][2]) < 25):
            return {"path": m["path"], "width": width, "height": height,
                    "materials": [n for n in m.get("slot_parents") or [] if n]}
    return None


def candidates(catalog):
    out = []
    for name, kit in sorted(catalog.get("kits", {}).items()):
        module = wall_module(kit)
        if not module:
            continue
        desc = kit_descriptor(module["materials"] or kit.get("materials", []))
        level = re.search(r"_L(\d+)_", name + "_")
        out.append(dict(desc, name=name, module=module, level=int(level.group(1)) if level else 0))
    return out


def edges(points):
    ring = [tuple(p) for p in points]
    area = sum(ax * by - bx * ay for (ax, ay), (bx, by) in zip(ring, ring[1:] + ring[:1])) / 2
    if area < 0:          # make counter-clockwise so the left normal points inward
        ring.reverse()
    return [(a, b, math.dist(a, b)) for a, b in zip(ring, ring[1:] + ring[:1]) if math.dist(a, b) >= 100]


def fit_count(length, size):
    count = max(1, round(length / size))
    return count, length / (count * size)


def dimension_score(record, module):
    """0 (perfect) .. 1: how naturally whole modules tile this building's walls and floors."""
    walls = edges(record["footprint_cm"])
    if not walls or record.get("height_cm", 0) <= 0:
        return 1.0
    stretch = [abs(math.log(fit_count(length, module["width"])[1])) for _, _, length in walls]
    floors = abs(math.log(fit_count(record["height_cm"], module["height"])[1]))
    width_penalty = sum(stretch) / len(stretch)
    return min(1.0, (width_penalty + floors) / (2 * math.log(MAX_STRETCH)))


def choose(record, kits):
    """Pick a kit: material class first, then photo colour, then how well modules fit.

    Returns (kit, status, detail). status is kit_photo_match, kit_style_match or
    kit_dimension_fallback; all are unverified approximations.
    """
    if not kits or not record.get("footprint_cm"):
        return None, None, None
    wanted = STYLE_CLASSES.get(record.get("style"), ())
    color = evidence_color(record)
    best = None
    for kit in kits:
        dims = dimension_score(record, kit["module"])
        if dims >= 1.0:
            continue
        class_ok = kit["class"] in wanted
        rank = wanted.index(kit["class"]) if class_ok else len(wanted)
        # Without a photo, prefer the class's typical colour (e.g. red-brown brick).
        target = color or DEFAULT_COLOR.get(wanted[0] if wanted else "", (150, 150, 150))
        hue = color_distance(target, kit["color"])
        score = (0 if class_ok else 3) + 0.4 * rank + (1.5 if color else 0.6) * hue + dims
        if best is None or score < best[0]:
            best = (score, kit, class_ok, hue, dims)
    if not best:
        return None, None, None
    score, kit, class_ok, hue, dims = best
    status = ("kit_photo_match" if class_ok and color else "kit_style_match" if class_ok
              else "kit_dimension_fallback")
    detail = {"kit": kit["name"], "class": kit["class"], "kit_color": list(kit["color"]),
              "photo_color": list(color) if color else None, "color_distance": round(hue, 3),
              "fit": round(dims, 3), "score": round(score, 3)}
    return kit, status, detail


def placements(record, module, limit=MAX_MODULES_PER_BUILDING):
    """Wall module transforms (location cm, yaw deg, scale) covering the real footprint.

    Modules are stretched so a whole number fits each wall and floor. Tall or long buildings
    beyond ``limit`` use proportionally larger modules rather than thousands of actors.
    """
    walls = edges(record["footprint_cm"])
    height, base = record["height_cm"], record["base_cm"]
    if not walls or height <= 0:
        return []
    width, floor = module["width"], module["height"]
    grow = 1.0
    while True:
        floors, sz = fit_count(height, floor * grow)
        per_floor = sum(fit_count(length, width * grow)[0] for _, _, length in walls)
        if floors * per_floor <= limit or grow > 8:
            break
        grow *= 1.25
    out = []
    for (ax, ay), (bx, by), length in walls:
        dx, dy = (bx - ax) / length, (by - ay) / length
        count, sy = fit_count(length, width * grow)
        yaw = math.degrees(math.atan2(dx, -dy))        # local -Y follows the wall A->B
        # With a CCW ring the left normal (-dy, dx) points inward and local +X = (-dy, dx), so
        # local -X faces out. Push modules outward so they cover the ROC shell's facade.
        ox, oy = dy * OUTSET_CM, -dx * OUTSET_CM
        if EXTERIOR_X == 1:
            yaw += 180.0
        step = width * grow * sy
        for i in range(count):
            for k in range(floors):
                if EXTERIOR_X == 1:
                    sx_, sy_ = ax + dx * step * (i + 1), ay + dy * step * (i + 1)
                else:
                    sx_, sy_ = ax + dx * step * i, ay + dy * step * i
                out.append({"location": [sx_ + ox, sy_ + oy, base + k * floor * grow * sz],
                            "yaw": yaw, "scale": [grow, grow * sy, grow * sz]})
    return out
