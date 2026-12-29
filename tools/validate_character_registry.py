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
