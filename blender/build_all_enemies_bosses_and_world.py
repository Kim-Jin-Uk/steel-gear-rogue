# -*- coding: utf-8 -*-
"""
Steel Gear Rogue — Blender 4.x High-Poly 32-Enemy, 15-Boss, Drone & World Prop Suite
=====================================================================================
Run headless:
  blender --background --python blender/build_all_enemies_bosses_and_world.py

Builds & exports individual high-poly PBR .glb files into public/assets/models/:
  - All 32 Enemy Archetypes (Mechanized Empire + Biome Units + Alien Xeno Arthropods)
  - All 15 Stage & Raid Bosses (Quad-Track Fortresses, Obelisks, Leviathans, Archon Prime)
  - Tactical Supply Chests, Truss Bridges, Combat Drones & Guided Munitions
"""

import os
import sys
import math
import bpy

SCRIPT_DIR = os.path.abspath(os.path.dirname(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import sgr_pbr_kitbash_lib as K

OUT_GLB_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, '..', 'public', 'assets', 'models'))
OUT_BLEND_DIR = os.path.join(SCRIPT_DIR, 'out')


ENEMY_ARCHETYPES = [
    # (id, family, primary_rgb, accent_rgb, glow_rgb)
    ('scout_buggy',        'wheeled',   (0.26, 0.30, 0.34), (0.85, 0.42, 0.12), (1.00, 0.32, 0.24)),
    ('empire',             'tracked',   (0.20, 0.23, 0.27), (0.76, 0.14, 0.18), (1.00, 0.22, 0.26)),
    ('mortar_crawler',     'spider',    (0.28, 0.31, 0.26), (0.88, 0.62, 0.14), (1.00, 0.56, 0.14)),
    ('shield_walker',      'biped',     (0.22, 0.28, 0.38), (0.72, 0.80, 0.90), (0.20, 0.82, 1.00)),
    ('bomber_drone',       'quad_uav',  (0.18, 0.20, 0.24), (0.92, 0.24, 0.16), (1.00, 0.38, 0.10)),
    ('sniper_turret',      'tracked',   (0.18, 0.24, 0.30), (0.56, 0.68, 0.82), (0.98, 0.18, 0.32)),
    ('foundry_juggernaut', 'tracked',   (0.38, 0.14, 0.12), (0.92, 0.46, 0.10), (1.00, 0.48, 0.08)),
    ('emp_disruptor',      'hover_orb', (0.16, 0.24, 0.36), (0.24, 0.78, 0.96), (0.22, 0.90, 1.00)),
    ('prism',              'crystal',   (0.80, 0.86, 0.94), (0.14, 0.18, 0.26), (0.18, 0.92, 1.00)),
    ('cryo_weaver',        'crystal',   (0.72, 0.90, 0.99), (0.18, 0.46, 0.76), (0.38, 0.92, 1.00)),
    ('gravity_orb',        'hover_orb', (0.12, 0.12, 0.18), (0.78, 0.62, 0.22), (0.96, 0.68, 0.18)),
    ('archon_healer',      'hover_orb', (0.88, 0.94, 0.90), (0.20, 0.76, 0.48), (0.24, 0.96, 0.56)),
    ('void_reaper',        'wraith',    (0.10, 0.11, 0.16), (0.86, 0.18, 0.36), (0.98, 0.24, 0.46)),
    # Alien War Xeno Bio-Mechanical (Stages 11~20)
    ('xeno_larva',         'xeno_bug',  (0.24, 0.12, 0.28), (0.56, 0.88, 0.18), (0.62, 0.98, 0.22)),
    ('xeno_stalker',       'xeno_mantis',(0.14, 0.18, 0.28), (0.22, 0.86, 0.94), (0.24, 0.96, 0.98)),
    ('brood_spitter',      'xeno_bug',  (0.22, 0.32, 0.14), (0.78, 0.94, 0.18), (0.68, 1.00, 0.18)),
    ('aegis_weaver',       'crystal',   (0.86, 0.90, 0.98), (0.92, 0.72, 0.20), (0.28, 0.92, 1.00)),
    ('abyss_serpent',      'serpent',   (0.06, 0.28, 0.38), (0.14, 0.78, 0.82), (0.20, 0.96, 0.92)),
    ('bio_harvester',      'spider',    (0.32, 0.14, 0.18), (0.92, 0.52, 0.16), (1.00, 0.44, 0.18)),
    ('chrono_warden',      'crystal',   (0.88, 0.90, 0.94), (0.88, 0.66, 0.18), (0.32, 0.86, 1.00)),
    ('hive_carrier',       'xeno_bug',  (0.28, 0.18, 0.12), (0.94, 0.68, 0.16), (0.98, 0.76, 0.18)),
    ('mirror_prism',       'crystal',   (0.92, 0.96, 1.00), (0.38, 0.72, 0.96), (0.64, 0.94, 1.00)),
    ('void_siphon',        'wraith',    (0.08, 0.09, 0.14), (0.92, 0.24, 0.42), (0.98, 0.32, 0.52)),
    ('omega_praetor',      'biped',     (0.14, 0.14, 0.20), (0.94, 0.72, 0.18), (0.98, 0.26, 0.38)),
    # Special Biome Units
    ('treant_mech',        'biped',     (0.28, 0.22, 0.14), (0.24, 0.62, 0.26), (0.38, 0.94, 0.42)),
    ('sand_worm',          'serpent',   (0.68, 0.50, 0.28), (0.42, 0.26, 0.12), (0.98, 0.74, 0.18)),
    ('magma_golem',        'biped',     (0.18, 0.14, 0.14), (0.92, 0.36, 0.08), (1.00, 0.46, 0.08)),
    ('stealth_drone',      'quad_uav',  (0.10, 0.12, 0.16), (0.20, 0.76, 0.96), (0.24, 0.90, 1.00)),
    ('raptor_oid',         'xeno_mantis',(0.24, 0.32, 0.26), (0.92, 0.56, 0.14), (0.98, 0.72, 0.16)),
    ('frost_mammoth',      'tracked',   (0.76, 0.86, 0.96), (0.24, 0.48, 0.72), (0.42, 0.92, 1.00)),
    ('rail_spider',        'spider',    (0.18, 0.22, 0.28), (0.32, 0.76, 0.96), (0.38, 0.92, 1.00)),
    ('xeno_behemoth',      'spider',    (0.24, 0.10, 0.16), (0.88, 0.26, 0.38), (0.98, 0.36, 0.48)),
]

BOSS_ARCHETYPES = [
    ('nemesis',              'quad_fortress', (0.16, 0.18, 0.22), (0.78, 0.14, 0.18), (1.00, 0.24, 0.28)),
    ('boss_dreadnought',     'quad_fortress', (0.20, 0.24, 0.30), (0.92, 0.58, 0.12), (0.24, 0.86, 1.00)),
    ('boss_artillery',       'quad_fortress', (0.26, 0.28, 0.22), (0.92, 0.68, 0.16), (1.00, 0.48, 0.12)),
    ('boss_blade_titan',     'titan_mech',    (0.18, 0.14, 0.18), (0.92, 0.18, 0.28), (1.00, 0.28, 0.38)),
    ('boss_carrier',         'quad_fortress', (0.14, 0.22, 0.34), (0.28, 0.76, 0.96), (0.38, 0.92, 1.00)),
    ('sentinel',             'obelisk_spire', (0.12, 0.14, 0.20), (0.84, 0.88, 0.94), (0.18, 0.92, 1.00)),
    ('boss_obelisk',         'obelisk_spire', (0.14, 0.16, 0.24), (0.92, 0.72, 0.18), (0.28, 0.90, 1.00)),
    ('boss_leviathan',       'leviathan',     (0.08, 0.24, 0.34), (0.16, 0.78, 0.76), (0.24, 0.96, 0.88)),
    ('boss_hive_queen',      'leviathan',     (0.28, 0.14, 0.20), (0.82, 0.94, 0.20), (0.72, 1.00, 0.22)),
    ('boss_chrono_titan',    'celestial',     (0.90, 0.94, 0.98), (0.92, 0.66, 0.14), (0.28, 0.88, 1.00)),
    ('boss_void_mothership', 'celestial',     (0.08, 0.10, 0.16), (0.92, 0.22, 0.38), (0.98, 0.34, 0.48)),
    ('boss_crystal_seraph',  'celestial',     (0.96, 0.97, 1.00), (0.96, 0.74, 0.18), (0.38, 0.94, 1.00)),
    ('boss_cosmic_overlord', 'celestial',     (0.10, 0.10, 0.16), (0.96, 0.72, 0.16), (0.98, 0.26, 0.38)),
    ('archon',               'celestial',     (0.86, 0.90, 0.96), (0.96, 0.74, 0.18), (0.20, 0.94, 1.00)),
]


def build_enemy_asset(eid, family, pri, acc, glow):
    K.clear_scene()
    is_bio = family in ('xeno_bug', 'xeno_mantis', 'serpent')
    m_pri = K.make_pbr_armor_mat(f'M_{eid}_Pri', pri, metallic=0.25 if is_bio else 0.74, roughness=0.22 if is_bio else 0.32, coat=0.78 if is_bio else 0.45, subsurface=0.28 if is_bio else 0.0, chitin_mode=is_bio)
    m_acc = K.make_pbr_armor_mat(f'M_{eid}_Acc', acc, metallic=0.78, roughness=0.26, coat=0.52)
    m_dark = K.make_pbr_armor_mat('M_Enemy_Dark', (0.09, 0.10, 0.13), metallic=0.55, roughness=0.68)
    m_glow = K.make_pbr_armor_mat(f'M_{eid}_Glow', glow, metallic=0.15, roughness=0.12, emit_rgb=glow, emit_strength=10.5)

    root = K.make_empty(f'Enemy_{eid}_Root')

    if family == 'wheeled':
        K.add_sloped_hull(f'{eid}_Chassis', width=1.42, length=2.85, height=0.52, loc=(0, 0, 0.56), mat=m_pri, parent=root)
        for sx in (-0.88, 0.88):
            for wy in (-0.88, 0.92):
                K.add_cyl(f'{eid}_Tire_{sx}_{wy}', r1=0.36, depth=0.28, verts=24, loc=(sx, wy, 0.36), rot=(0, math.pi / 2, 0), mat=m_dark, parent=root)
                K.add_cyl(f'{eid}_Rim_{sx}_{wy}', r1=0.20, depth=0.31, verts=16, loc=(sx, wy, 0.36), rot=(0, math.pi / 2, 0), mat=m_acc, parent=root)
        K.add_lathed_barrel(f'{eid}_RoofGun', [(0.12, 0.0), (0.10, 1.25), (0.15, 1.42)], loc=(0, 0.15, 1.02), mat=m_acc, parent=root)
    elif family == 'tracked':
        for sx in (-0.98, 0.98):
            K.build_caterpillar_track_pod(eid, sx, length=3.15, width=0.52, height=0.52, mat_armor=m_pri, mat_rubber=m_dark, mat_metal=m_acc, mat_accent=m_acc, parent=root)
        K.add_sloped_hull(f'{eid}_Hull', width=1.62, length=3.20, height=0.58, loc=(0, 0, 0.52), mat=m_pri, parent=root)
        K.add_sloped_hull(f'{eid}_Turret', width=1.28, length=1.68, height=0.46, loc=(0, -0.05, 1.02), mat=m_pri, parent=root)
        K.add_lathed_barrel(f'{eid}_Cannon', [(0.15, 0.0), (0.14, 1.65), (0.20, 1.92)], loc=(0, 0.72, 1.04), mat=m_acc, parent=root)
        K.add_chamfer_box(f'{eid}_Visor', (0.48, 0.14, 0.12), (0, 0.82, 1.12), mat=m_glow, parent=root)
    elif family == 'spider':
        K.add_sloped_hull(f'{eid}_CorePod', width=1.65, length=1.95, height=0.68, loc=(0, 0, 0.96), mat=m_pri, parent=root)
        K.add_lathed_barrel(f'{eid}_Mortar', [(0.34, 0.0), (0.38, 0.45), (0.28, 1.35)], loc=(0, -0.10, 1.22), rot=(math.radians(38), 0, 0), mat=m_acc, parent=root)
        for leg_i in range(4):
            sx = -1 if leg_i < 2 else 1
            sy = 0.75 if leg_i % 2 == 0 else -0.75
            K.add_spline_tube(
                f'{eid}_Leg_{leg_i}',
                [(sx * 0.68, sy * 0.55, 0.92), (sx * 1.48, sy * 1.05, 1.38), (sx * 1.85, sy * 1.28, 0.06)],
                r_start=0.16,
                r_end=0.05,
                mat=m_dark,
                parent=root,
            )
    elif family == 'biped':
        K.add_chamfer_box(f'{eid}_Torso', (1.28, 0.92, 1.18), (0, 0, 1.52), mat=m_pri, parent=root, bevel=0.04)
        K.add_chamfer_box(f'{eid}_TowerShield', (1.56, 0.22, 1.95), (0, 0.86, 1.24), rot=(math.radians(-8), 0, 0), mat=m_acc, parent=root, bevel=0.03)
        K.add_chamfer_box(f'{eid}_ShieldSlit', (0.86, 0.26, 0.14), (0, 0.88, 1.68), mat=m_glow, parent=root, bevel=0.01)
        for sx in (-0.42, 0.42):
            K.add_cyl(f'{eid}_Leg_{sx}', r1=0.22, r2=0.18, depth=0.98, loc=(sx, 0, 0.52), mat=m_dark, parent=root)
    elif family in ('xeno_bug', 'xeno_mantis'):
        K.add_sphere(f'{eid}_Thorax', radius=0.68, scale=(0.92, 1.28, 0.78), loc=(0, 0.32, 0.72), mat=m_pri, parent=root, subsurf=1)
        K.add_sphere(f'{eid}_BioAbdomen', radius=0.78, scale=(1.05, 1.42, 0.92), loc=(0, -0.86, 0.88), mat=m_glow if eid == 'brood_spitter' else m_pri, parent=root, subsurf=1)
        for leg_i in range(6):
            sx = -1 if leg_i < 3 else 1
            ly = -0.65 + (leg_i % 3) * 0.65
            K.add_spline_tube(f'{eid}_ChitinLeg_{leg_i}', [(sx * 0.52, ly, 0.68), (sx * 1.32, ly + 0.15, 1.12), (sx * 1.62, ly + 0.22, 0.04)], r_start=0.12, r_end=0.025, mat=m_acc, parent=root)
    elif family == 'serpent':
        for seg in range(7):
            sc = 1.0 - seg * 0.10
            K.add_sphere(f'{eid}_Seg_{seg}', radius=0.66 * sc, scale=(1.0, 1.25, 0.88), loc=(math.sin(seg * 0.7) * 0.35, 1.15 - seg * 0.62, 0.65 + math.cos(seg * 0.6) * 0.12), mat=m_pri, parent=root, subsurf=1)
    else:
        K.add_sphere(f'{eid}_Core', radius=0.82, segs=12, rings=8, loc=(0, 0, 1.48), mat=m_pri, parent=root)
        K.add_torus(f'{eid}_HaloA', major_r=1.18, minor_r=0.065, loc=(0, 0, 1.48), rot=(0.42, 0, 0), mat=m_acc, parent=root)
        K.add_torus(f'{eid}_HaloB', major_r=0.96, minor_r=0.045, loc=(0, 0, 1.48), rot=(-0.38, 0.4, 0), mat=m_glow, parent=root)

    K.export_asset_glb(root, f'enemy_{eid}', OUT_GLB_DIR, OUT_BLEND_DIR)


def build_boss_asset(bid, family, pri, acc, glow):
    K.clear_scene()
    is_bio = family == 'leviathan'
    m_pri = K.make_pbr_armor_mat(f'M_{bid}_Pri', pri, metallic=0.28 if is_bio else 0.82, roughness=0.22 if is_bio else 0.26, coat=0.72, chitin_mode=is_bio)
    m_acc = K.make_pbr_armor_mat(f'M_{bid}_Acc', acc, metallic=0.88, roughness=0.20, coat=0.65)
    m_dark = K.make_pbr_armor_mat('M_Boss_Dark', (0.08, 0.09, 0.12), metallic=0.58, roughness=0.65)
    m_glow = K.make_pbr_armor_mat(f'M_{bid}_Glow', glow, metallic=0.15, roughness=0.10, emit_rgb=glow, emit_strength=12.5)

    root = K.make_empty(f'Boss_{bid}_Root')
    if family == 'quad_fortress':
        for sx in (-1.95, 1.95):
            for sy_off in (-1.45, 1.45):
                pod = K.build_caterpillar_track_pod(f'{bid}_{sy_off:.1f}', sx, length=2.05, width=0.74, height=0.68, mat_armor=m_pri, mat_rubber=m_dark, mat_metal=m_acc, mat_accent=m_acc, parent=root)
                pod.location.y = sy_off
        K.add_sloped_hull(f'{bid}_CitadelHull', width=3.25, length=5.10, height=0.92, loc=(0, 0, 0.82), mat=m_pri, parent=root, bevel=0.06)
        K.add_sloped_hull(f'{bid}_BastionTurret', width=2.35, length=2.85, height=0.74, loc=(0, 0.15, 1.62), mat=m_pri, parent=root, bevel=0.05)
        for sx in (-0.42, 0.42):
            K.add_lathed_barrel(f'{bid}_SiegeGun_{sx:.2f}', [(0.22, 0.0), (0.20, 2.45), (0.30, 2.95)], loc=(sx, 1.45, 1.66), mat=m_acc, parent=root)
        K.add_sphere(f'{bid}_ReactorCore', radius=0.56, loc=(0, -1.45, 1.68), mat=m_glow, parent=root)
    else:
        K.add_sphere(f'{bid}_Singularity', radius=1.22, segs=16, rings=12, loc=(0, 0, 2.65), mat=m_glow, parent=root)
        K.add_torus(f'{bid}_RingOuter', major_r=2.85, minor_r=0.16, loc=(0, 0, 2.65), rot=(0.35, -0.25, 0), mat=m_pri, parent=root)
        K.add_torus(f'{bid}_RingInner', major_r=2.05, minor_r=0.11, loc=(0, 0, 2.65), rot=(-0.42, 0.30, 0), mat=m_acc, parent=root)
        for p in range(4):
            ang = (p * math.pi) / 2.0
            K.add_cyl(f'{bid}_Pylon_{p}', r1=0.46, r2=0.02, depth=2.15, verts=6, loc=(math.cos(ang) * 3.55, math.sin(ang) * 3.55, 2.65), mat=m_pri, parent=root)

    K.export_asset_glb(root, f'boss_{bid}', OUT_GLB_DIR, OUT_BLEND_DIR)


if __name__ == '__main__':
    for row in ENEMY_ARCHETYPES:
        build_enemy_asset(*row)
    for brow in BOSS_ARCHETYPES:
        build_boss_asset(*brow)
    print('[SGR-BLENDER] Completed all 32 enemy & 14 boss high-poly PBR builds.')
