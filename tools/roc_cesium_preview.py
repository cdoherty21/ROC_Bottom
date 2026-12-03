"""Set up an editable third-person visualization test in an existing Cesium level.

Run from Unreal Editor (Tools > Execute Python Script). See docs/UNREAL_CESIUM_PREVIEW.md.
This creates original test geometry only. No Google tile downloads, exports or analysis
are performed by this script; streaming remains entirely within the Cesium plugin.
"""
import unreal

# The existing ROC Engine street-test spawn (world_detail.SPAWN, lon/lat).
SPAWN_LON = -77.6047
SPAWN_LAT = 43.1573
# An elevated, deliberately independent test deck, NOT surveyed road elevation.
DECK_HEIGHT_M = 250.0
DECK_SIZE_CM = 4000.0
DECK_LABEL = "ROC Liberty Pole - Preview Deck"
PAWN_LABEL = "ROC Liberty Pole - Preview Character"
FOLDER = "ROCBottom/Preview"
TAG = "ROCBottomCesiumPreview"
CHARACTER_PATHS = (
    "/Game/ThirdPerson/Blueprints/BP_ThirdPersonCharacter",
    "/Game/ThirdPersonBP/Blueprints/ThirdPersonCharacter",
)


def find_managed(actors, label):
    matches = [a for a in actors if a.get_actor_label() == label]
    if len(matches) > 1 or (matches and TAG not in [str(t) for t in matches[0].tags]):
        raise RuntimeError("Actor name conflict: " + label + ". Rename the existing actor.")
    return matches[0] if matches else None


def find_character_class():
    for path in CHARACTER_PATHS:
        if unreal.EditorAssetLibrary.does_asset_exist(path):
            cls = unreal.EditorAssetLibrary.load_blueprint_class(path)
            if cls:
                return cls
    raise RuntimeError(
        "Add the Third Person feature/content pack to this Unreal project, then rerun."
    )


def geographic_position(georef, height):
    local = georef.transform_longitude_latitude_height_position_to_unreal(
        unreal.Vector(SPAWN_LON, SPAWN_LAT, height))
    return unreal.MathLibrary.transform_location(georef.get_actor_transform(), local)


def place(subsystem, existing, cls, label, location):
    actor = existing
    if actor is None:
        actor = subsystem.spawn_actor_from_class(cls, location, unreal.Rotator())
        if actor is None:
            raise RuntimeError("Unable to create " + label)
        actor.set_actor_label(label)
        actor.set_folder_path(FOLDER)
        actor.set_editor_property("tags", [unreal.Name(TAG)])
    else:
        actor.set_actor_location(location, False, True)
    return actor


def hide_template_landscape(actors):
    """Hide the editor template's terrain in this visualization level."""
    count = 0
    for actor in actors:
        if actor.get_class().get_name() in ("Landscape", "LandscapeStreamingProxy"):
            # Mark persistent actor state for editor undo when exposed by UE.
            if hasattr(actor, "modify"):
                actor.modify()
            actor.set_actor_hidden_in_game(True)
            actor.set_actor_enable_collision(False)
            actor.set_is_temporarily_hidden_in_editor(True)
            count += 1
    return count


def main():
    subsystem = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
    editor = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem)
    if editor.get_game_world():
        raise RuntimeError("Stop Play in Editor before setting up the preview.")
    actors = subsystem.get_all_level_actors()
    georefs = [a for a in actors if a.get_class().get_name() == "CesiumGeoreference"]
    tiles = [a for a in actors if a.get_class().get_name() == "Cesium3DTileset"
             and a.get_editor_property("ion_asset_id") == 2275207]
    if len(georefs) != 1 or len(tiles) != 1:
        raise RuntimeError("Open the level with one CesiumGeoreference and one Google Photorealistic 3D Tiles actor.")
    georef = georefs[0]
    deck = find_managed(actors, DECK_LABEL)
    pawn = find_managed(actors, PAWN_LABEL)
    character = find_character_class()
    cube = unreal.EditorAssetLibrary.load_asset("/Engine/BasicShapes/Cube")
    if not cube:
        raise RuntimeError("The Unreal Engine basic cube asset is unavailable.")
    # Preserve the existing georeference, landscape assets, tileset and credentials.
    ground = geographic_position(georef, DECK_HEIGHT_M)
    deck_location = ground + unreal.Vector(0, 0, -25)
    pawn_location = ground + unreal.Vector(0, 0, 125)
    # Explicit original geometry keeps the spawn supported even during streaming.
    with unreal.ScopedEditorTransaction("ROC Liberty Pole visualization preview"):
        hidden = hide_template_landscape(actors)
        deck = place(subsystem, deck, unreal.StaticMeshActor, DECK_LABEL, deck_location)
        mesh = deck.get_component_by_class(unreal.StaticMeshComponent)
        mesh.set_static_mesh(cube)
        mesh.set_collision_profile_name("BlockAll")
        deck.set_actor_scale3d(unreal.Vector(DECK_SIZE_CM / 100.0, DECK_SIZE_CM / 100.0, 0.5))
        pawn = place(subsystem, pawn, character, PAWN_LABEL, pawn_location)
        pawn.set_editor_property("auto_possess_player", unreal.AutoReceiveInput.PLAYER0)
        # This is a visualization test. Use the independently authored deck for physics.
        tiles[0].set_actor_enable_collision(False)
        subsystem.set_selected_level_actors([pawn])
        editor.set_level_viewport_camera_info(
            ground + unreal.Vector(-2400, 0, 1400),
            unreal.Rotator(pitch=-28, yaw=0, roll=0),
        )
    unreal.log(f"ROC Bottom: hid {hidden} loaded template landscape actors. Deck ellipsoid height: {DECK_HEIGHT_M} m.")
    unreal.log("ROC Bottom: Liberty Pole preview ready. Save the level, press Play, and test WASD/mouse or gamepad on the original deck. Street collision and gameplay integration remain pending.")


if __name__ == "__main__":
    main()
