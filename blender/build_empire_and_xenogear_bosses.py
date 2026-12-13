import bpy
import math
import os

# =============================================================================
# Steel Gear Rogue v1.3 — Enemy & Boss 3D Asset Pack Builder (Blender 3.x / 4.x)
# Builds 4 Separate Prefab Hierarchies matching Concept Turnaround Sheets:
#   1. Boss01_Empire_EisenhardtNemesis (Quad-track multi-turret fortress + Seed Core)
#   2. Enemy02_Xeno_PrismDrone (Floating octahedral diamond sentinel)
#   3. Boss03_Xeno_GravitonSentinel (Floating obelisk + anti-gravity halo + 4 wing blades)
#   4. FinalBoss_ArchonPrime (Octahedral singularity + 2 gyro rings + 4 orbiting pylons)
# =============================================================================

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)

def make_mat(name, base_rgb, metallic=0.82, roughness=0.35, emit_rgb=None, emit_str=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    if bsdf:
        bsdf.inputs['Base Color'].default_value = (*base_rgb, 1.0)
        bsdf.inputs['Metallic'].default_value = metallic
        bsdf.inputs['Roughness'].default_value = roughness
        if emit_rgb:
            if 'Emission Color' in bsdf.inputs:
                bsdf.inputs['Emission Color'].default_value = (*emit_rgb, 1.0)
            elif 'Emission' in bsdf.inputs:
                bsdf.inputs['Emission'].default_value = (*emit_rgb, 1.0)
            if 'Emission Strength' in bsdf.inputs:
                bsdf.inputs['Emission Strength'].default_value = emit_str
    return mat

mat_emp_steel = make_mat('MAT_Empire_CharcoalSteel', (0.16, 0.18, 0.21), 0.88, 0.38)
mat_emp_dark = make_mat('MAT_Empire_DarkTrack', (0.08, 0.09, 0.11), 0.50, 0.68)
mat_emp_red = make_mat('MAT_Empire_CrimsonTrim', (0.72, 0.12, 0.16), 0.65, 0.32, (0.85, 0.12, 0.18), 2.5)
mat_xeno_plat = make_mat('MAT_Xeno_Platinum', (0.82, 0.86, 0.92), 0.92, 0.18)
mat_xeno_obs = make_mat('MAT_Xeno_Obsidian', (0.10, 0.12, 0.18), 0.85, 0.22)
mat_cyan_glow = make_mat('MAT_Xeno_CyanCore', (0.12, 0.92, 1.00), 0.15, 0.10, (0.12, 0.92, 1.00), 10.0)
mat_gold_glow = make_mat('MAT_Archon_GoldSingularity', (1.00, 0.76, 0.20), 0.30, 0.12, (1.00, 0.76, 0.20), 11.0)

def add_bevel(obj, w=0.04, seg=2):
    bev = obj.modifiers.new(name='Bevel', type='BEVEL')
    bev.width = w
    bev.segments = seg
    bev.limit_method = 'ANGLE'

def box(name, size, loc, mat, parent, rot=(0,0,0), bev=0.04):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name; o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(mat)
    if bev > 0: add_bevel(o, bev)
    o.parent = parent
    return o

def cyl(name, r, d, loc, mat, parent, rot=(0,0,0), v=20):
    bpy.ops.mesh.primitive_cylinder_add(vertices=v, radius=r, depth=d, location=loc, rotation=rot)
    o = bpy.context.active_object; o.name = name
    o.data.materials.append(mat); o.parent = parent
    return o

def cone(name, r1, r2, d, loc, mat, parent, rot=(0,0,0), v=4):
    bpy.ops.mesh.primitive_cone_add(vertices=v, radius1=r1, radius2=r2, depth=d, location=loc, rotation=rot)
    o = bpy.context.active_object; o.name = name
    o.data.materials.append(mat); o.parent = parent
    return o

def torus(name, maj_r, min_r, loc, mat, parent, rot=(0,0,0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=maj_r, minor_radius=min_r, major_segments=36, minor_segments=12, location=loc, rotation=rot)
    o = bpy.context.active_object; o.name = name
    o.data.materials.append(mat); o.parent = parent
    return o

# -----------------------------------------------------------------------------
# 1. Boss01_Empire_EisenhardtNemesis (Origin X = -9.0)
# -----------------------------------------------------------------------------
b1 = bpy.data.objects.new('Boss01_Empire_EisenhardtNemesis', None)
b1.location = (-9.0, 0, 0); bpy.context.collection.objects.link(b1)

box('Nemesis_LowerHull', (3.20, 4.90, 0.85), (-9.0, 0, 0.72), mat_emp_steel, b1, bev=0.08)
box('Nemesis_UpperCitadel', (2.55, 3.60, 0.62), (-9.0, -0.15, 1.38), mat_emp_steel, b1, bev=0.06)
box('Nemesis_CrimsonStripe', (2.62, 0.45, 0.22), (-9.0, 1.45, 1.38), mat_emp_red, b1, bev=0.02)
box('Nemesis_SiegePlow', (3.95, 0.55, 0.78), (-9.0, 2.75, 0.52), mat_emp_steel, b1, rot=(math.radians(-22),0,0), bev=0.05)

for tag, sx, sy in (('FL',-1.95,1.45),('FR',1.95,1.45),('RL',-1.95,-1.45),('RR',1.95,-1.45)):
    box(f'Nemesis_TrackArmor_{tag}', (0.76, 1.92, 0.72), (-9.0+sx, sy, 0.68), mat_emp_steel, b1, bev=0.06)
    box(f'Nemesis_TrackBelt_{tag}', (0.64, 1.82, 0.82), (-9.0+sx, sy, 0.44), mat_emp_dark, b1, bev=0.08)

# Exposed Alien Seed Core in Rear Deck
cone('Nemesis_SeedCore_Top', 0.52, 0.0, 0.62, (-9.0, -1.35, 2.02), mat_cyan_glow, b1, v=4)
cone('Nemesis_SeedCore_Bot', 0.52, 0.0, 0.62, (-9.0, -1.35, 1.40), mat_cyan_glow, b1, rot=(math.pi,0,0), v=4)

# Main Citadel Turret + Twin Heavy Rail-Siege Cannons
b1_tur = bpy.data.objects.new('Nemesis_MainTurret_Pivot', None)
b1_tur.location = (-9.0, 0.25, 1.72); b1_tur.parent = b1; bpy.context.collection.objects.link(b1_tur)
cyl('Nemesis_TurretBody', 1.25, 0.68, (-9.0, 0.25, 2.04), mat_emp_steel, b1_tur, v=8)
for sx in (-0.34, 0.34):
    cyl(f'Nemesis_RailBarrel_{sx:.2f}', 0.15, 3.10, (-9.0+sx, 2.35, 2.06), mat_emp_steel, b1_tur, rot=(math.radians(90),0,0))
    cyl(f'Nemesis_CoreCoil_{sx:.2f}', 0.17, 0.24, (-9.0+sx, 1.65, 2.06), mat_cyan_glow, b1_tur, rot=(math.radians(90),0,0))

# 4 Corner Sub-Turrets
for idx, (sx, sy) in enumerate(((-1.05, 1.35),(1.05, 1.35),(-1.05, -0.85),(1.05, -0.85))):
    cyl(f'Nemesis_SubTurret_{idx}', 0.34, 0.34, (-9.0+sx, sy, 1.82), mat_emp_dark, b1, v=8)
    cyl(f'Nemesis_SubGun_{idx}', 0.06, 0.75, (-9.0+sx, sy+0.45, 1.84), mat_emp_red, b1, rot=(math.radians(90),0,0))

# -----------------------------------------------------------------------------
# 2. Enemy02_Xeno_PrismDrone (Origin X = -3.0)
# -----------------------------------------------------------------------------
e2 = bpy.data.objects.new('Enemy02_Xeno_PrismDrone', None)
e2.location = (-3.0, 0, 0); bpy.context.collection.objects.link(e2)
cone('Prism_UpperShell', 0.82, 0.0, 1.15, (-3.0, 0, 2.18), mat_xeno_plat, e2, v=4)
cone('Prism_LowerShell', 0.82, 0.0, 1.15, (-3.0, 0, 1.02), mat_xeno_obs, e2, rot=(math.pi,0,0), v=4)
torus('Prism_EquatorRing', 0.92, 0.055, (-3.0, 0, 1.60), mat_cyan_glow, e2)
cone('Prism_EyeCore', 0.32, 0.0, 0.45, (-3.0, 0.62, 1.60), mat_cyan_glow, e2, rot=(math.radians(-90),0,0), v=6)

# -----------------------------------------------------------------------------
# 3. Boss03_Xeno_GravitonSentinel (Origin X = 2.5)
# -----------------------------------------------------------------------------
b3 = bpy.data.objects.new('Boss03_Xeno_GravitonSentinel', None)
b3.location = (2.5, 0, 0); bpy.context.collection.objects.link(b3)
cone('Sentinel_SpireTop', 0.78, 0.18, 2.65, (2.5, 0, 2.85), mat_xeno_obs, b3, v=6)
cone('Sentinel_SpireBase', 0.78, 0.0, 1.25, (2.5, 0, 0.90), mat_xeno_plat, b3, rot=(math.pi,0,0), v=6)
torus('Sentinel_GravityHalo', 1.65, 0.08, (2.5, 0, 2.25), mat_cyan_glow, b3)
for i in range(4):
    ang = i * (math.pi / 2.0) + math.pi / 4.0
    wx, wy = 2.5 + math.cos(ang)*1.45, math.sin(ang)*1.45
    box(f'Sentinel_WingBlade_{i}', (0.14, 0.52, 1.95), (wx, wy, 2.30), mat_xeno_plat, b3, rot=(0, 0, ang), bev=0.02)

# -----------------------------------------------------------------------------
# 4. FinalBoss_ArchonPrime (Origin X = 9.5)
# -----------------------------------------------------------------------------
b4 = bpy.data.objects.new('FinalBoss_ArchonPrime', None)
b4.location = (9.5, 0, 0); bpy.context.collection.objects.link(b4)

# Singularity Octahedral Reactor Core
cone('Archon_CoreTop', 1.05, 0.0, 1.45, (9.5, 0, 3.52), mat_gold_glow, b4, v=4)
cone('Archon_CoreBot', 1.05, 0.0, 1.45, (9.5, 0, 2.08), mat_gold_glow, b4, rot=(math.pi,0,0), v=4)

# Interlocking Gyro Rings (Separate Pivots for Unity C# Rotation)
gyro_in = bpy.data.objects.new('Archon_GyroRing_Inner', None)
gyro_in.location = (9.5, 0, 2.80); gyro_in.parent = b4; bpy.context.collection.objects.link(gyro_in)
torus('Archon_InnerTorus', 1.95, 0.12, (9.5, 0, 2.80), mat_xeno_plat, gyro_in, rot=(math.radians(32), 0, 0))
torus('Archon_InnerCyanTrim', 1.80, 0.05, (9.5, 0, 2.80), mat_cyan_glow, gyro_in, rot=(math.radians(32), 0, 0))

gyro_out = bpy.data.objects.new('Archon_GyroRing_Outer', None)
gyro_out.location = (9.5, 0, 2.80); gyro_out.parent = b4; bpy.context.collection.objects.link(gyro_out)
torus('Archon_OuterTorus', 2.75, 0.16, (9.5, 0, 2.80), mat_xeno_obs, gyro_out, rot=(0, math.radians(-28), 0))

# 4 Orbiting Prism Laser Pylons
for i in range(4):
    ang = i * (math.pi / 2.0)
    px, py = 9.5 + math.cos(ang)*3.55, math.sin(ang)*3.55
    pylon = bpy.data.objects.new(f'Archon_OrbitPylon_{i}', None)
    pylon.location = (px, py, 2.80); pylon.parent = b4; bpy.context.collection.objects.link(pylon)
    cone(f'Pylon_Upper_{i}', 0.44, 0.0, 1.10, (px, py, 3.35), mat_xeno_plat, pylon, v=4)
    cone(f'Pylon_Lower_{i}', 0.44, 0.0, 1.35, (px, py, 2.12), mat_cyan_glow, pylon, rot=(math.pi,0,0), v=4)

out_dir = os.path.abspath(os.path.dirname(__file__) if '__file__' in globals() else '.')
glb_path = os.path.join(out_dir, 'enemies_and_bosses_pack.glb')
blend_path = os.path.join(out_dir, 'enemies_and_bosses_pack.blend')
try:
    bpy.ops.export_scene.gltf(filepath=glb_path, export_format='GLB')
    print('Exported Enemy & Boss GLB:', glb_path)
except Exception as e:
    print('GLB export skipped:', e)
try:
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    print('Saved Blend:', blend_path)
except Exception as e:
    print('Blend save skipped:', e)
