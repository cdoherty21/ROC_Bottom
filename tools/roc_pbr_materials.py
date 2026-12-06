"""Replace FBX-imported ROC materials with simple opaque PBR material instances.

Unreal's Interchange FBX import turns Blender's Principled materials into Phong-style
materials (Shininess/SpecularColor) and drops roughness, so flat dark roads, ground and
trees render glossy and mirror the sky (the "blue water" streets). This swaps each imported
``M_ROC_*`` slot for an instance of one shared master (texture x tint, roughness, metallic)
using the same values as tools/blender_build.py. Source geometry and textures are unchanged.
"""
import re

MASTER = "/Game/ROCGenerated/Shared/M_ROC_SurfacePBR"
WHITE = "/Engine/EngineResources/WhiteSquareTexture"

# name -> (linear RGB tint, roughness, metallic); keep in step with tools/blender_build.py.
FLAT = {
    "M_ROC_Ground": ((0.36, 0.42, 0.29), 1.0, 0.0),
    "M_ROC_Roof": ((0.42, 0.41, 0.38), 0.9, 0.0),
    "M_ROC_Architectural_Trim": ((0.58, 0.56, 0.52), 0.62, 0.0),
    "M_ROC_Recessed_Glazing": ((0.12, 0.19, 0.24), 0.22, 0.45),
    "M_ROC_Tree": ((0.18, 0.32, 0.14), 0.95, 0.0),
    "M_ROC_parking": ((0.18, 0.18, 0.17), 0.9, 0.0),
    "M_ROC_sidewalk": ((0.62, 0.59, 0.54), 0.9, 0.0),
    "M_ROC_road": ((0.10, 0.10, 0.10), 0.9, 0.0),
    "M_ROC_yellow": ((0.9, 0.65, 0.12), 0.9, 0.0),
    "M_ROC_white": ((0.9, 0.9, 0.85), 0.9, 0.0),
    "M_ROC_bike": ((0.16, 0.45, 0.18), 0.9, 0.0),
    "M_ROC_crosswalk": ((0.9, 0.9, 0.85), 0.9, 0.0),
}
NOT_COLOR = re.compile(r"(_n|_normal|normal|_r|rough|_orm|_arm|mask)$", re.I)


def surface(name):
    """(tint, roughness, metallic, uses_texture) for an imported ROC material name."""
    if name in FLAT:
        tint, rough, metal = FLAT[name]
        return tint, rough, metal, True
    if name == "M_ROC_Facade_glass":
        return (1.0, 1.0, 1.0), 0.3, 0.3, True
    if name.startswith("M_ROC_Facade_"):
        return (1.0, 1.0, 1.0), 0.85, 0.0, True
    if name.startswith("M_ROC_Ortho_"):
        return (1.0, 1.0, 1.0), 0.95, 0.0, True
    return (1.0, 1.0, 1.0), 0.9, 0.0, True


def color_texture(textures):
    for tex in textures:
        if not NOT_COLOR.search(tex.get_name()):
            return tex
    return None


class Surfaces:
    def __init__(self, u):
        self.u = u
        self.lib = u.EditorAssetLibrary
        self.edit = u.MaterialEditingLibrary
        self.tools = u.AssetToolsHelpers.get_asset_tools()
        self.instances = {}
        self.master = self.lib.load_asset(MASTER) if self.lib.does_asset_exist(MASTER) else self.create_master()

    def create_master(self):
        u, edit = self.u, self.edit
        folder, name = MASTER.rsplit("/", 1)
        mat = self.tools.create_asset(name, folder, u.Material, u.MaterialFactoryNew())
        tex = edit.create_material_expression(mat, u.MaterialExpressionTextureSampleParameter2D, -600, 0)
        tex.set_editor_property("parameter_name", "Color")
        tex.set_editor_property("texture", self.lib.load_asset(WHITE))
        tint = edit.create_material_expression(mat, u.MaterialExpressionVectorParameter, -600, 250)
        tint.set_editor_property("parameter_name", "Tint")
        tint.set_editor_property("default_value", u.LinearColor(1, 1, 1, 1))
        mul = edit.create_material_expression(mat, u.MaterialExpressionMultiply, -300, 100)
        edit.connect_material_expressions(tex, "RGB", mul, "A")
        edit.connect_material_expressions(tint, "", mul, "B")
        edit.connect_material_property(mul, "", u.MaterialProperty.MP_BASE_COLOR)
        for i, (param, value, prop) in enumerate((("Roughness", 0.9, u.MaterialProperty.MP_ROUGHNESS),
                                                  ("Metallic", 0.0, u.MaterialProperty.MP_METALLIC))):
            node = edit.create_material_expression(mat, u.MaterialExpressionScalarParameter, -300, 300 + 120 * i)
            node.set_editor_property("parameter_name", param)
            node.set_editor_property("default_value", value)
            edit.connect_material_property(node, "", prop)
        edit.recompile_material(mat)
        self.lib.save_loaded_asset(mat)
        return mat

    def instance(self, old, folder):
        key = old.get_path_name()
        if key in self.instances:
            return self.instances[key]
        u, edit = self.u, self.edit
        name = old.get_name()
        path = folder + "/PBR/" + name
        if self.lib.does_asset_exist(path):
            mi = self.lib.load_asset(path)
        else:
            tint, rough, metal, textured = surface(name)
            # Look the texture up before creating anything, so a failure leaves no blank asset.
            tex = color_texture(self.textures(old)) if textured else None
            mi = self.tools.create_asset(name, folder + "/PBR", u.MaterialInstanceConstant,
                                         u.MaterialInstanceConstantFactoryNew())
            try:
                self.configure(mi, name, tex, tint, rough, metal)
            except Exception:
                self.lib.delete_asset(path)
                raise
        self.instances[key] = mi
        return mi

    def textures(self, old):
        """Textures an imported material uses. Interchange makes instances of its Phong master,
        which carry textures as parameter values; get_used_textures accepts only Materials."""
        if isinstance(old, self.u.MaterialInstance):
            values = old.get_editor_property("texture_parameter_values") or []
            return [v.parameter_value for v in values if v.parameter_value]
        return list(self.edit.get_used_textures(old))

    def configure(self, mi, name, tex, tint, rough, metal):
        u, edit = self.u, self.edit
        edit.set_material_instance_parent(mi, self.master)
        if tex:
            # Blender's image overrides the base colour, so leave the tint white.
            edit.set_material_instance_texture_parameter_value(mi, "Color", tex)
            tint = (1.0, 1.0, 1.0)
        elif name not in FLAT:
            tint = (0.5, 0.5, 0.5)  # a textured ROC material whose image was not imported
        edit.set_material_instance_vector_parameter_value(mi, "Tint", u.LinearColor(*tint, 1.0))
        edit.set_material_instance_scalar_parameter_value(mi, "Roughness", rough)
        edit.set_material_instance_scalar_parameter_value(mi, "Metallic", metal)
        self.lib.save_loaded_asset(mi)

    def apply(self, mesh):
        """Swap every imported M_ROC_* material slot on a StaticMesh asset; return the count."""
        folder = mesh.get_path_name().rsplit("/", 1)[0]
        changed = 0
        for index, slot in enumerate(mesh.get_editor_property("static_materials")):
            old = slot.material_interface
            # Interchange imports these as instances of its Phong master, not plain Materials.
            if (not isinstance(old, self.u.MaterialInterface) or not old.get_name().startswith("M_ROC_")
                    or "/PBR/" in old.get_path_name() or old.get_path_name().startswith(MASTER)):
                continue
            mesh.set_material(index, self.instance(old, folder))
            changed += 1
        return changed
