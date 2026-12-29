"""Validate original-fiction character data and current campaign/ambient coverage.

No dependencies. This validates the JSON Schema vocabulary used by our checked-in
schema; semantic invariants supplement (rather than replace) structural validation.
"""
from __future__ import annotations
import json
import math
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

def strict_load(path: Path):
    def pairs(items):
        d = {}
        for key, value in items:
            if key in d:
                raise ValueError(f"{path.name}: duplicate JSON key {key!r}")
            d[key] = value
        return d
    def invalid(v):
        raise ValueError(f"{path.name}: invalid non-finite JSON number {v}")
    return json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=pairs, parse_constant=invalid)

def schema_errors(data, schema, path="$"):
    errors = []
    types = {"object": lambda x: isinstance(x, dict), "array": lambda x: isinstance(x, list),
             "string": lambda x: isinstance(x, str), "integer": lambda x: type(x) is int,
             "number": lambda x: type(x) is int or (type(x) is float and math.isfinite(x))}
    t = schema.get("type")
    if t and not types[t](data):
        return [f"{path}: expected {t}"]
    if "const" in schema and data != schema["const"]:
        errors.append(f"{path}: invalid const")
    if "enum" in schema and data not in schema["enum"]:
        errors.append(f"{path}: unsupported enum member")
    if t == "object":
        props = schema.get("properties", {})
        for key in schema.get("required", []):
            if key not in data: errors.append(f"{path}.{key}: missing")
        for key, value in data.items():
            if key in props:
                errors.extend(schema_errors(value, props[key], f"{path}.{key}"))
            elif schema.get("additionalProperties") is False:
                errors.append(f"{path}.{key}: unexpected")
    elif t == "array":
        if not schema.get("minItems", 0) <= len(data) <= schema.get("maxItems", 10**9):
            errors.append(f"{path}: array length outside bounds")
        if schema.get("uniqueItems") and len({json.dumps(v, sort_keys=True) for v in data}) != len(data):
            errors.append(f"{path}: duplicated items")
        for i, value in enumerate(data):
            errors.extend(schema_errors(value, schema["items"], f"{path}[{i}]"))
    elif t == "string":
        if not schema.get("minLength", 0) <= len(data) <= schema.get("maxLength", 10**9) or not data.strip():
            errors.append(f"{path}: invalid empty/oversized string")
        if "pattern" in schema and not re.fullmatch(schema["pattern"], data):
            errors.append(f"{path}: invalid format")
    elif t in ("integer", "number"):
        if not schema.get("minimum", -math.inf) <= data <= schema.get("maximum", math.inf):
            errors.append(f"{path}: out of bounds")
    return errors

def js_object_keys(path, name):
    source = path.read_text(encoding="utf-8")
    match = re.search(r"export const " + name + r"\s*=\s*\{(.*?)^};", source, re.S | re.M)
    if not match:
        raise ValueError(f"Could not locate {name} in {path.name}")
    return set(re.findall(r"^\s{2}([a-zA-Z0-9_]+)\s*:\s*\{", match.group(1), re.M))

# Internal gameplay IDs predate the authoritative source-cast correction. They
# are compatibility identifiers, not character labels. This mapping is reviewed
# against the synced script, never against the old placeholder campaign.
SCRIPT_CHARACTER_IDS = {
    "connor": "Connor",
    "nico": 'Anthony "DiLeo" DiLeo',
    "lena": "Lauren",
    "rae": "Lex",
    "wes": "Wilkie",
    "broker": "Pete the Gambler",
    "brick": 'Ryan "Headlocker" Haigh',
    "mick": "Mario the Greek",
    "jules": "Christian the Guido",
    "hank": "Greg the Plower",
    "zeke": "Zach (Miami)",
    "cal": "Jimmy",
    "noa": "Nina",
    "sammy": "Sammy",
    "lola": "Lola",
    "callahan": "Declan Callahan",
}
def script_character_names(root=ROOT):
    """Derive names from the synced narrative, including its joint and pet entries.

    A story-cast edit must be reviewed in registry data (no silently invented
    substitute or omitted cast member). The antagonist and pets are explicitly
    named in prose rather than their own bullet headings.
    """
    text = (root / "docs/STORY_BIBLE.md").read_text(encoding="utf-8").replace(chr(92) + '"', '"')
    section2 = re.search(r"^# \*\*Section 2:.*?$(.*?)(?=^# \*\*Section 3:)", text, re.M | re.S)
    section3 = re.search(r"^# \*\*Section 3:.*?$(.*?)(?=^# \*\*Section 4:)", text, re.M | re.S)
    if not section2 or not section3:
        raise ValueError("Synced story cast sections missing")
    names = set()
    for name in re.findall(r"^\* \*\*([^:\n]+):(?:\*\*|[^\n]+\*\*\s*$)", section2.group(1), re.M):
        if " & " in name:
            joint = re.sub(r" \(Orlando\)$", "", name)
            names.update(joint.split(" & "))
        else:
            names.add(name)
    pets = re.search(r"Akita,\s*([A-Za-z]+),\s*and grey domestic cat,\s*([A-Za-z]+),", section2.group(1))
    boss = re.search(r"authority of ([A-Z][A-Za-z]+ [A-Z][A-Za-z]+)\.", section3.group(1))
    if not pets or not boss:
        raise ValueError("Synced story pets or antagonist not found")
    names.update(pets.groups())
    names.add(boss.group(1))
    return names

def validate(data, root=ROOT, schema=None):
    if schema is None:
        schema = strict_load(root / "docs/characters.schema.json")
    errors = schema_errors(data, schema)
    if errors:
        return errors
    by_id = {}
    owners = {}
    def claim(s, id):
        k = " ".join(s.casefold().split())
        prior = owners.get(k)
        if prior and prior != id:
            errors.append(f"{id}: ambiguous alias/name {s!r} also belongs to {prior}")
        owners[k] = id
    for ch in data["characters"]:
        id = ch["id"]
        if id in by_id:
            errors.append(f"Duplicate character id {id}")
        by_id[id] = ch
        for label in [id, ch["name"], *ch["aliases"]]:
            claim(label, id)
        m = ch["motion"]
        if not m["walkMps"] < m["jogMps"] < m["sprintMps"]:
            errors.append(f"{id}: walk < jog < sprint required")
        if m["blinkSeconds"]["min"] > m["blinkSeconds"]["max"]:
            errors.append(f"{id}: inverted blink bounds")
        w = ch["performance"]["web"]
        a,b,c = w["lodTriangles"]
        if not a > b > c:
            errors.append(f"{id}: decreasing LOD triangle budgets required")
        if (ch["kind"] == "quadruped") != (ch["tier"] == "animal"):
            errors.append(f"{id}: quadruped/animal rig tier mismatch")
        if ch["kind"] == "quadruped" and "quadruped" not in w["rig"].lower():
            errors.append(f"{id}: quadruped cannot use biped rig")
        if "fictional design" not in ch["design"]["identityPolicy"].lower():
            errors.append(f"{id}: missing original-fiction policy")
        for ref in ch["sourceRefs"]:
            rel = Path(ref.split("#",1)[0])
            if rel.is_absolute() or ".." in rel.parts or not (root / rel).is_file():
                errors.append(f"{id}: invalid local source ref {ref!r}")
    try:
        canonical = script_character_names(root)
    except (OSError, ValueError) as e:
        errors.append(f"Cannot verify authoritative story cast: {e}")
        canonical = set()
    actual = {ch["name"] for ch in data["characters"] if ch["sourceKind"] == "script-character"}
    if canonical != actual:
        errors.append(f"Script roster differs: missing={sorted(canonical-actual)}, unexpected={sorted(actual-canonical)}")
    if canonical != set(SCRIPT_CHARACTER_IDS.values()):
        errors.append("Authoritative cast changed: review stable ID mapping")
    for id, canonical_name in SCRIPT_CHARACTER_IDS.items():
        entry = by_id.get(id)
        if not entry or entry["name"] != canonical_name or entry["sourceKind"] != "script-character":
            errors.append(f"{id}: exact authoritative display name {canonical_name!r} required")
        elif not any(ref.startswith("docs/STORY_BIBLE.md#") for ref in entry["sourceRefs"]):
            errors.append(f"{id}: named script character must cite authoritative story")
    for id in ("ringo", "commuter", "stroller", "phone", "talker", "jogger", "customer"):
        if by_id.get(id, {}).get("sourceKind") != "runtime-only":
            errors.append(f"{id}: runtime-only profile is not a named story character")
    for id, name in (("brass","The Buffalo Brass"), ("rival","The Waste Ninjas")):
        ch = by_id.get(id, {})
        if ch.get("name") != name or ch.get("sourceKind") != "script-role":
            errors.append(f"{id}: script faction must retain exact name {name!r}")
    required = js_object_keys(root / "story_campaign.mjs","CAST") | js_object_keys(root / "world_sim.js","PERSONAS") | {"connor","ringo","sammy","lola","callahan"}
    missing = sorted(required - set(by_id))
    if missing:
        errors.append("Missing live campaign/ambient or named narrative roles: " + ", ".join(missing))
    for id in required & set(by_id):
        expected = "quadruped" if id in {"ringo","sammy","lola"} else "human"
        if by_id[id]["kind"] != expected:
            errors.append(f"{id}: expected {expected}")
    return errors

def main():
    data = strict_load(ROOT / "characters.json")
    errors = validate(data)
    if errors:
        raise SystemExit("\n".join(errors))
    print(f"Character registry valid: {len(data['characters'])} roles; complete campaign and ambient IDs")
if __name__ == "__main__":
    main()
