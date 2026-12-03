import json
from pathlib import Path
import runpy
import shutil
import sys
import tempfile
import types
import unittest
from unittest.mock import MagicMock, patch


class UnrealImportTests(unittest.TestCase):
    def test_spawn_uses_explicit_static_mesh_actor(self):
        source = Path(__file__).resolve().parent.parent / "tools" / "roc_import_ue5.py"
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / source.name
            shutil.copyfile(source, path)
            (path.parent / "manifest.json").write_text(json.dumps({"area":"downtown"}))
            fake = types.SimpleNamespace(
                EditorAssetLibrary=MagicMock(), Rotator=MagicMock(),
                EditorActorSubsystem=object(), StaticMeshActor=object(),
                StaticMeshComponent=object(), get_editor_subsystem=MagicMock())
            actor = fake.get_editor_subsystem.return_value.spawn_actor_from_class.return_value
            mesh = MagicMock()
            mesh.get_name.return_value = "Terrain"
            with patch.dict(sys.modules, {"unreal":fake}):
                module = runpy.run_path(str(path))
                self.assertIs(module["spawn"](mesh, "location"), actor)
            fake.get_editor_subsystem.return_value.spawn_actor_from_class.assert_called_once_with(
                fake.StaticMeshActor, "location", fake.Rotator.return_value)
            actor.get_component_by_class.return_value.set_static_mesh.assert_called_once_with(mesh)
            actor.set_actor_enable_collision.assert_called_once_with(True)
