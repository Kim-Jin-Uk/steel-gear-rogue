# -*- coding: utf-8 -*-
"""
Steel Gear Rogue — Blender 4.x High-Poly 13-Chassis, Exo-Pilot & Weapon/Transcend Builder
=========================================================================================
Run headless:
  blender --background --python blender/build_all_13_chassis_and_weapons.py

Builds & exports individual high-poly PBR .glb files into public/assets/models/:
  - All 13 Player Chassis (Vanguard, Rhino Bastion, Shark Tank, Fenrir Wolfhound,
    Desert Scorpion, Goliath Carrier, Ignis Salamander, Stealth Phantom, Aegis Paladin,
    Nemesis Prime, Azure Astral Dragon, Chronos Arc Titan, Omega Seraphim)
  - 3D Mecha-Commander Exo-Suit Pilot (pilot_commander.glb)
  - 7-Attribute Main Ordnance Barrels + UR++ Raid Overdrive Barrel + 7 Transcend Modules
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

CHASSIS_SPECS = {
    'vanguard':        dict(hover=False, wide=False, sleek=False, body=(0.24, 0.30, 0.20), sub=(0.12, 0.14, 0.13), trim=(0.38, 0.42, 0.36), crown=(0.82, 0.62, 0.18), glow=(0.20, 0.92, 0.55)),
    'rhino_bastion':   dict(hover=False, wide=True,  sleek=False, body=(0.32, 0.38, 0.45), sub=(0.14, 0.18, 0.24), trim=(0.56, 0.63, 0.71), crown=(0.92, 0.58, 0.08), glow=(0.22, 0.74, 0.98)),
    'shark':           dict(hover=False, wide=False, sleek=True,  body=(0.08, 0.13, 0.22), sub=(0.05, 0.07, 0.11), trim=(0.20, 0.28, 0.40), crown=(0.74, 0.82, 0.92), glow=(0.14, 0.86, 0.98)),
    'wolfhound':       dict(hover=False, wide=False, sleek=True,  body=(0.86, 0.92, 0.99), sub=(0.09, 0.17, 0.30), trim=(0.39, 0.46, 0.55), crown=(0.96, 0.98, 1.00), glow=(0.38, 0.91, 0.99)),
    'scorpion_king':   dict(hover=False, wide=False, sleek=False, body=(0.71, 0.33, 0.04), sub=(0.11, 0.10, 0.09), trim=(0.28, 0.11, 0.02), crown=(0.95, 0.76, 0.10), glow=(0.64, 0.90, 0.21)),
    'goliath_carrier': dict(hover=False, wide=True,  sleek=False, body=(0.14, 0.23, 0.34), sub=(0.06, 0.09, 0.16), trim=(0.28, 0.34, 0.42), crown=(0.96, 0.62, 0.06), glow=(0.38, 0.91, 0.99)),
    'salamander':      dict(hover=False, wide=False, sleek=False, body=(0.60, 0.11, 0.11), sub=(0.11, 0.10, 0.09), trim=(0.28, 0.05, 0.05), crown=(0.96, 0.62, 0.06), glow=(0.99, 0.48, 0.14)),
    'stealth_phantom': dict(hover=True,  wide=False, sleek=True,  body=(0.08, 0.10, 0.14), sub=(0.04, 0.05, 0.08), trim=(0.18, 0.22, 0.29), crown=(0.22, 0.74, 0.98), glow=(0.22, 0.74, 0.98)),
    'aegis_paladin':   dict(hover=False, wide=False, sleek=False, body=(0.96, 0.97, 0.99), sub=(0.12, 0.23, 0.54), trim=(0.78, 0.83, 0.89), crown=(0.96, 0.66, 0.12), glow=(0.99, 0.88, 0.28)),
    'nemesis_prime':   dict(hover=True,  wide=True,  sleek=True,  body=(0.07, 0.08, 0.12), sub=(0.56, 0.07, 0.16), trim=(0.82, 0.85, 0.91), crown=(0.96, 0.68, 0.12), glow=(0.98, 0.24, 0.38), graf=(0.98, 0.24, 0.38)),
    'astral_dragon':   dict(hover=True,  wide=False, sleek=True,  body=(0.05, 0.48, 0.55), sub=(0.03, 0.16, 0.23), trim=(0.08, 0.72, 0.65), crown=(0.98, 0.75, 0.14), glow=(0.14, 0.86, 0.96)),
    'chronos_titan':   dict(hover=True,  wide=True,  sleek=False, body=(0.94, 0.96, 0.98), sub=(0.06, 0.09, 0.16), trim=(0.20, 0.25, 0.33), crown=(0.92, 0.58, 0.08), glow=(0.22, 0.74, 0.98)),
    'omega_seraphim':  dict(hover=True,  wide=False, sleek=False, body=(1.00, 0.97, 0.96), sub=(0.53, 0.07, 0.22), trim=(0.99, 0.80, 0.83), crown=(0.98, 0.75, 0.14), glow=(0.98, 0.32, 0.45)),
}


def build_chassis_highpoly(cid, spec):
    K.clear_scene()
    is_legend = cid in ('astral_dragon', 'chronos_titan', 'omega_seraphim')
    chitin = cid in ('astral_dragon', 'scorpion_king')

    m_body = K.make_pbr_armor_mat(f'M_{cid}_Body', spec['body'], metallic=0.68, roughness=0.28, coat=0.62, chitin_mode=chitin)
    m_sub = K.make_pbr_armor_mat(f'M_{cid}_Sub', spec['sub'], metallic=0.62, roughness=0.38, coat=0.35)
    m_trim = K.make_pbr_armor_mat(f'M_{cid}_Trim', spec['trim'], metallic=0.78, roughness=0.26, coat=0.45)
    m_crown = K.make_pbr_armor_mat(f'M_{cid}_Crown', spec['crown'], metallic=0.92, roughness=0.18, coat=0.72)
    m_gun = K.make_pbr_armor_mat('M_Common_Gunmetal', (0.20, 0.23, 0.27), metallic=0.88, roughness=0.28, coat=0.25)
    m_rub = K.make_pbr_armor_mat('M_Common_Rubber', (0.08, 0.09, 0.11), metallic=0.08, roughness=0.88, coat=0.05)
    m_white = K.make_pbr_armor_mat('M_Common_IvoryFang', (0.96, 0.97, 0.99), metallic=0.35, roughness=0.20, coat=0.65)
    m_glow = K.make_pbr_armor_mat(f'M_{cid}_Glow', spec['glow'], metallic=0.15, roughness=0.12, emit_rgb=spec['glow'], emit_strength=11.0)

    root = K.make_empty(f'Chassis_{cid}_Root')
    pod_x = 1.48 if spec['wide'] else (1.16 if spec['sleek'] else 1.28)
    hull_w = 2.38 if spec['wide'] else (1.84 if spec['sleek'] else 2.08)
    hull_l = 4.65 if cid == 'astral_dragon' else (4.55 if cid == 'goliath_carrier' else (4.25 if spec['sleek'] else 4.05))

    # 1. Propulsion Assemblies
    for sx in (-pod_x, pod_x):
        if spec['hover']:
            K.build_hover_nacelle(cid, sx, length=hull_l * 0.94, mat_armor=m_body, mat_sub=m_sub, mat_glow=m_glow, mat_crown=m_crown if is_legend else m_trim, parent=root)
        else:
            K.build_caterpillar_track_pod(cid, sx, length=hull_l * 0.96, width=0.68, height=0.64, mat_armor=m_body, mat_rubber=m_rub, mat_metal=m_gun, mat_accent=m_crown, parent=root)

    # 2. Compound Multi-Angle Sloped Main Hull + Engine Louvers + Tow Shackles
    K.add_sloped_hull(f'{cid}_MainHull', width=hull_w, length=hull_l, height=0.72, nose_slope=0.62, tail_slope=0.38, loc=(0, 0.05, 0.58), mat=m_body, parent=root, bevel=0.045)
    K.add_sloped_hull(f'{cid}_UpperGlacis', width=hull_w * 0.82, length=hull_l * 0.72, height=0.24, nose_slope=0.45, tail_slope=0.30, loc=(0, -0.08, 1.02), mat=m_sub, parent=root, bevel=0.03)
    # Asymmetric Two-Tone Racing / Graffiti Livery Armor Bands (Breaks monotone hull color)
    m_graf = K.make_pbr_armor_mat(f'M_{cid}_GraffitiAccent', spec.get('graf', spec['glow']), metallic=0.25, roughness=0.34, coat=0.55, emit_rgb=spec['glow'], emit_strength=1.8)
    K.add_chamfer_box(f'{cid}_LiveryStripePrimary', (hull_w * 0.22, hull_l * 0.78, 0.035), (-hull_w * 0.22, 0.12, 1.15), rot=(0, 0, 0.08), mat=m_graf, parent=root, bevel=0.008)
    K.add_chamfer_box(f'{cid}_LiveryStripeSecondary', (hull_w * 0.09, hull_l * 0.72, 0.035), (-hull_w * 0.06, 0.14, 1.155), rot=(0, 0, 0.08), mat=m_crown, parent=root, bevel=0.006)
    for sx in (-1, 1):
        K.add_chamfer_box(f'{cid}_FlankGraffitiPanel_{sx}', (0.04, hull_l * 0.56, 0.34), (sx * (hull_w * 0.51), 0.10, 0.72), mat=m_graf, parent=root, bevel=0.006)
    for l_idx in range(5):
        K.add_chamfer_box(f'{cid}_EngineLouver_{l_idx}', (hull_w * 0.58, 0.12, 0.05), (0, -hull_l * 0.24 - l_idx * 0.18, 1.15), mat=m_gun, parent=root, bevel=0.01)

    # Rear Quad/Twin Afterburner Nozzles
    tx_list = (-0.74, -0.28, 0.28, 0.74) if (is_legend or spec['sleek']) else (-0.58, 0.58)
    for idx, tx in enumerate(tx_list):
        K.add_lathed_barrel(
            f'{cid}_Thruster_{idx}',
            [(0.24, 0.0), (0.26, 0.16), (0.20, 0.34), (0.23, 0.46), (0.14, 0.46)],
            steps=24,
            loc=(tx, -hull_l * 0.50, 0.58),
            rot=(0, 0, math.pi),
            mat=m_gun,
            parent=root,
        )
        K.add_cyl(f'{cid}_FlameCore_{idx}', r1=0.14, r2=0.01, depth=0.95, verts=18, loc=(tx, -hull_l * 0.50 - 0.65, 0.58), rot=(math.pi / 2, 0, 0), mat=m_glow, parent=root)

    # 3. Independent 360-Degree Turret + Cupola Periscopes + Smoke Launchers + Lathed Barrel
    turret = K.make_empty('Turret_Pivot', loc=(0, -0.18 if cid == 'goliath_carrier' else 0.05, 1.14), parent=root)
    tur_w = 1.36 if cid == 'goliath_carrier' else (1.78 if is_legend else 1.64)
    K.add_sloped_hull(f'{cid}_TurretShell', width=tur_w, length=2.18, height=0.56, nose_slope=0.52, tail_slope=0.34, loc=(0, 0, 0.26), mat=m_body, parent=turret, bevel=0.04)
    K.add_cyl(f'{cid}_CmdCupola', r1=0.34, r2=0.30, depth=0.18, verts=24, loc=(-0.28, -0.24, 0.64), mat=m_sub, parent=turret)
    K.add_chamfer_box(f'{cid}_FCSOptic', (0.42, 0.26, 0.16), (0.34, 0.54, 0.62), mat=m_glow, parent=turret, bevel=0.015)
    for sx in (-1, 1):
        for sg in range(3):
            K.add_cyl(f'{cid}_SmokeTube_{sx}_{sg}', r1=0.045, depth=0.28, verts=12, loc=(sx * (tur_w * 0.54), 0.18 + sg * 0.12, 0.34), rot=(-math.radians(52), 0, sx * -0.25), mat=m_gun, parent=turret)

    weapon_sock = K.make_empty('Weapon_Socket', loc=(0, 0.86, 0.28), parent=turret)
    K.add_chamfer_box(f'{cid}_Mantlet', (0.62, 0.66, 0.42), (0, 0, 0), mat=m_sub, parent=weapon_sock, bevel=0.03)
    K.add_lathed_barrel(
        f'{cid}_MainOrdnance',
        [(0.19, 0.15), (0.18, 0.85), (0.24, 0.95), (0.24, 1.38), (0.16, 1.46), (0.15, 2.28), (0.25, 2.34), (0.25, 2.66), (0.11, 2.66)],
        steps=32,
        loc=(0, 0, 0),
        mat=m_gun,
        parent=weapon_sock,
    )
    K.add_torus(f'{cid}_BarrelCoil', major_r=0.20, minor_r=0.035, loc=(0, 1.72, 0), rot=(math.pi / 2, 0, 0), mat=m_glow, parent=weapon_sock)

    # 4. Signature Archetype Sculptures
    if cid == 'shark':
        K.add_sloped_hull('Shark_ProwSnout', width=1.82, length=1.42, height=0.54, nose_slope=0.82, tail_slope=0.15, loc=(0, 2.15, 0.56), mat=m_body, parent=root, bevel=0.035)
        for t_i in range(-4, 5):
            K.add_cyl(f'Shark_UpperFang_{t_i}', r1=0.065, r2=0.005, depth=0.28, verts=8, loc=(t_i * 0.16, 2.66, 0.44), rot=(math.pi * 0.92, 0, 0), mat=m_white, parent=root)
        K.add_chamfer_box('Shark_DorsalFin', (0.12, 1.15, 0.72), (0, -0.55, 0.95), rot=(-0.38, 0, 0), mat=m_sub, parent=turret, bevel=0.02)
    elif cid == 'rhino_bastion':
        for sx in (-1, 1):
            K.add_chamfer_box(f'Rhino_Dozer_{sx}', (1.64, 0.30, 0.82), (sx * 0.76, 2.28, 0.48), rot=(-0.22, 0, sx * -0.20), mat=m_crown, parent=root, bevel=0.03)
        K.add_spline_tube('Rhino_SiegeHorn', [(0, 2.15, 0.46), (0, 2.68, 0.62), (0, 3.18, 0.96)], r_start=0.26, r_end=0.03, mat=m_trim, parent=root)
    elif cid == 'wolfhound':
        K.add_sloped_hull('Wolf_Snout', width=1.24, length=1.52, height=0.44, nose_slope=0.76, tail_slope=0.18, loc=(0, 2.22, 0.64), mat=m_body, parent=root, bevel=0.03)
        for fx in (-0.38, -0.20, 0.20, 0.38):
            K.add_cyl(f'Wolf_Fang_{fx:.2f}', r1=0.065, r2=0.004, depth=0.38, verts=8, loc=(fx, 2.82, 0.52), rot=(math.pi * 0.92, 0, 0), mat=m_white, parent=root)
        for sx in (-1.62, 1.62):
            for zy in (-0.88, 0.78):
                K.add_torus(f'Wolf_VTOL_{sx:.1f}_{zy:.1f}', major_r=0.45, minor_r=0.06, loc=(sx, zy, 0.78), mat=m_crown, parent=root)
                K.add_torus(f'Wolf_VTOLGlow_{sx:.1f}_{zy:.1f}', major_r=0.38, minor_r=0.035, loc=(sx, zy, 0.74), mat=m_glow, parent=root)
    elif cid == 'scorpion_king':
        for sx in (-1, 1):
            K.add_spline_tube(f'Scorp_ClawArm_{sx}', [(sx * 1.05, 1.65, 0.54), (sx * 1.48, 2.38, 0.58), (sx * 1.18, 3.12, 0.56)], r_start=0.20, r_end=0.12, mat=m_crown, parent=root)
            K.add_cyl(f'Scorp_Pincer_{sx}', r1=0.16, r2=0.01, depth=0.85, verts=6, loc=(sx * 1.05, 3.45, 0.56), rot=(-math.pi / 2, 0, sx * 0.28), mat=m_glow, parent=root)
        K.add_spline_tube(
            'Scorp_StingerTail',
            [(0, -1.55, 0.96), (0, -2.18, 1.55), (0, -2.28, 2.35), (0, -1.72, 3.05), (0, -0.75, 3.22), (0, 0.15, 2.95)],
            r_start=0.28,
            r_end=0.09,
            mat=m_body,
            parent=root,
        )
        K.add_sphere('Scorp_VenomBulb', radius=0.26, loc=(0, 0.22, 2.92), mat=m_glow, parent=root)
    elif cid == 'goliath_carrier':
        for sx in (-1.58, 1.58):
            K.add_chamfer_box(f'Goliath_FlightDeck_{sx:.1f}', (0.98, 4.92, 0.20), (sx, 0.14, 1.08), mat=m_body, parent=root, bevel=0.025)
            K.add_chamfer_box(f'Goliath_Catapult_{sx:.1f}', (0.12, 4.35, 0.04), (sx, 0.18, 1.20), mat=m_glow, parent=root, bevel=0.008)
        K.add_chamfer_box('Goliath_IslandTower', (0.62, 1.24, 0.92), (0.96, -0.78, 1.64), mat=m_sub, parent=root, bevel=0.03)
        K.add_chamfer_box('Goliath_PhasedRadar', (0.88, 0.12, 0.24), (0.96, -0.86, 2.36), mat=m_crown, parent=root, bevel=0.015)
    elif cid == 'salamander':
        K.add_chamfer_box('Sala_MagmaPlow', (2.48, 0.46, 0.58), (0, 2.18, 0.50), mat=m_glow, parent=root, bevel=0.03)
        for sx in (-0.68, 0.68):
            for zy in (-1.02, -1.64):
                K.add_cyl(f'Sala_NapalmTank_{sx:.1f}_{zy:.1f}', r1=0.26, depth=0.98, verts=24, loc=(sx, zy, 1.26), rot=(0, math.pi / 2, 0), mat=m_crown, parent=root)
    elif cid == 'stealth_phantom':
        for sx in (-1, 1):
            K.add_chamfer_box(f'Phantom_DeltaWing_{sx}', (1.95, 2.45, 0.09), (sx * 1.72, -0.24, 0.64), rot=(0.04, sx * -0.08, sx * -0.46), mat=m_body, parent=root, bevel=0.02)
        K.add_sphere('Phantom_PhaseCore', radius=0.34, segs=8, rings=6, loc=(0, -0.32, 1.18), mat=m_glow, parent=turret)
    elif cid == 'aegis_paladin':
        for sx in (-1.66, 1.66):
            K.add_chamfer_box(f'Paladin_ShieldWing_{sx:.1f}', (0.16, 1.92, 1.34), (sx, 0.32, 0.98), rot=(0, 0, sx * -0.22), mat=m_body, parent=root, bevel=0.025)
            K.add_chamfer_box(f'Paladin_CrossV_{sx:.1f}', (0.22, 0.22, 1.38), (sx, 0.32, 0.98), rot=(0, 0, sx * -0.22), mat=m_crown, parent=root, bevel=0.015)
            K.add_chamfer_box(f'Paladin_CrossH_{sx:.1f}', (0.22, 1.96, 0.22), (sx, 0.32, 0.98), rot=(0, 0, sx * -0.22), mat=m_crown, parent=root, bevel=0.015)
        K.add_torus('Paladin_Halo', major_r=0.94, minor_r=0.06, loc=(0, -0.18, 1.22), mat=m_crown, parent=turret)
    elif cid == 'nemesis_prime':
        # Redesigned Split-Scythe Catamaran Stealth Dreadnought (Replaces vertical stick funnels)
        K.add_sphere('Nemesis_SingularityCore', radius=0.26, segs=12, rings=10, loc=(0, 2.02, 0.64), mat=m_glow, parent=root)
        K.add_torus('Nemesis_CoreRing', major_r=0.34, minor_r=0.04, loc=(0, 2.02, 0.64), rot=(math.pi / 2, 0, 0), mat=m_crown, parent=root)
        for sx in (-1, 1):
            K.add_sloped_hull(f'Nemesis_CatamaranProw_{sx}', width=0.68, length=1.82, height=0.44, nose_slope=0.82, tail_slope=0.22, loc=(sx * 0.84, 2.08, 0.58), rot=(0, 0, sx * -0.08), mat=m_body, parent=root, bevel=0.03)
            K.add_spline_tube(f'Nemesis_ReaperScythe_{sx}', [(sx * 0.92, 1.95, 0.56), (sx * 1.46, 2.75, 0.54), (sx * 1.06, 3.52, 0.50)], r_start=0.16, r_end=0.015, mat=m_trim, parent=root)
            K.add_sloped_hull(f'Nemesis_OutriggerPod_{sx}', width=0.56, length=3.45, height=0.36, nose_slope=0.72, tail_slope=0.45, loc=(sx * 1.72, -0.05, 0.56), mat=m_sub, parent=root, bevel=0.025)
            for w in range(2):
                K.add_chamfer_box(f'Nemesis_GullwingCowl_{sx}_{w}', (1.58 - w * 0.28, 0.68, 0.08), (sx * (1.28 + w * 0.34), -0.45 - w * 0.36, 0.64 + w * 0.22), rot=(0.18, sx * (0.34 - w * 0.14), sx * -0.48), mat=m_sub if w == 0 else m_body, parent=turret, bevel=0.018)
            K.add_chamfer_box(f'Nemesis_RailShroud_{sx}', (0.16, 2.55, 0.18), (sx * 0.24, 1.42, 0.04), mat=m_body, parent=weapon_sock, bevel=0.018)
        K.add_torus('Archon_GyroRing_Outer', major_r=1.18, minor_r=0.055, loc=(0, -0.34, 1.12), rot=(0.24, 0, 0), mat=m_glow, parent=turret)
    elif cid == 'astral_dragon':
        K.add_sloped_hull('Dragon_HeadProw', width=1.36, length=1.48, height=0.48, nose_slope=0.68, tail_slope=0.20, loc=(0, 2.42, 0.72), mat=m_body, parent=root, bevel=0.035)
        K.add_sphere('Dragon_ThunderPearl', radius=0.28, loc=(0, 3.28, 0.74), mat=m_glow, parent=root)
        for sx in (-1, 1):
            K.add_spline_tube(f'Dragon_Antler_{sx}', [(sx * 0.42, -0.25, 0.65), (sx * 0.72, -0.95, 1.28), (sx * 0.98, -1.65, 1.82)], r_start=0.14, r_end=0.02, mat=m_crown, parent=turret)
            K.add_spline_tube(f'Dragon_Whisker_{sx}', [(sx * 0.56, 2.85, 0.68), (sx * 1.28, 3.35, 0.72), (sx * 1.88, 3.05, 0.92)], r_start=0.045, r_end=0.01, mat=m_crown, parent=root)
            for w in range(3):
                K.add_chamfer_box(f'Dragon_Wing_{sx}_{w}', (1.72 - w * 0.22, 0.42, 0.09), (sx * (1.72 + w * 0.16), -0.15 - w * 0.42, 0.94 + w * 0.24), rot=(0.16, sx * (0.28 - w * 0.12), sx * -0.44), mat=m_crown if w == 0 else m_trim, parent=root, bevel=0.018)
    elif cid == 'chronos_titan':
        for sx in (-1.74, 1.74):
            K.add_torus(f'Chronos_FlankCog_{sx:.1f}', major_r=0.68, minor_r=0.09, loc=(sx, -0.12, 0.74), rot=(0, math.pi / 2, 0), mat=m_crown, parent=root)
        K.add_torus('Chronos_AstrolabeOuter', major_r=1.56, minor_r=0.085, loc=(0, -0.42, 1.52), rot=(0.42, 0, 0), mat=m_crown, parent=turret)
        K.add_torus('Chronos_AstrolabeInner', major_r=1.12, minor_r=0.055, loc=(0, -0.42, 1.52), rot=(-0.32, 0, 0), mat=m_glow, parent=turret)
    elif cid == 'omega_seraphim':
        for sx in (-1, 1):
            for w in range(3):
                K.add_chamfer_box(f'Seraph_WingSpar_{sx}_{w}', (2.15 - w * 0.20, 0.22, 0.14), (sx * (1.75 + w * 0.14), -0.18 - w * 0.32, 1.08 + w * 0.34), rot=(0.18, sx * (0.48 - w * 0.26), sx * -0.30), mat=m_crown, parent=root, bevel=0.02)
                K.add_chamfer_box(f'Seraph_WingBlade_{sx}_{w}', (1.98 - w * 0.18, 0.72, 0.06), (sx * (1.82 + w * 0.14), -0.48 - w * 0.32, 0.98 + w * 0.34), rot=(0.18, sx * (0.48 - w * 0.26), sx * -0.30), mat=m_glow, parent=root, bevel=0.012)
        K.add_torus('Seraph_SolarHalo', major_r=1.26, minor_r=0.075, loc=(0, -0.38, 1.62), rot=(0.28, 0, 0), mat=m_crown, parent=turret)

    K.export_asset_glb(root, f'chassis_{cid}', OUT_GLB_DIR, OUT_BLEND_DIR)


def build_pilot_highpoly():
    K.clear_scene()
    m_suit = K.make_pbr_armor_mat('M_Pilot_Suit', (0.16, 0.20, 0.26), metallic=0.45, roughness=0.52, coat=0.25)
    m_plate = K.make_pbr_armor_mat('M_Pilot_Armor', (0.28, 0.36, 0.26), metallic=0.72, roughness=0.28, coat=0.55)
    m_visor = K.make_pbr_armor_mat('M_Pilot_Visor', (0.14, 0.86, 0.98), metallic=0.92, roughness=0.08, coat=0.95, emit_rgb=(0.14, 0.86, 0.98), emit_strength=6.5)
    m_gold = K.make_pbr_armor_mat('M_Pilot_Trim', (0.92, 0.68, 0.16), metallic=0.90, roughness=0.20, coat=0.65)

    root = K.make_empty('Pilot_MechaCommander_Root')
    K.add_chamfer_box('Pilot_ChestRig', (0.64, 0.42, 0.72), (0, 0, 1.18), mat=m_plate, parent=root, bevel=0.04)
    K.add_sphere('Pilot_ReactorCore', radius=0.11, loc=(0, 0.22, 1.24), mat=m_visor, parent=root)
    K.add_chamfer_box('Pilot_Jetpack', (0.48, 0.26, 0.56), (0, -0.28, 1.22), mat=m_suit, parent=root, bevel=0.03)
    K.add_sphere('Pilot_HelmetShell', radius=0.28, scale=(0.95, 1.06, 1.02), loc=(0, 0.02, 1.76), mat=m_plate, parent=root, subsurf=1)
    K.add_sphere('Pilot_VisorGlass', radius=0.24, scale=(0.92, 0.85, 0.58), loc=(0, 0.12, 1.76), mat=m_visor, parent=root, subsurf=1)
    for sx in (-1, 1):
        K.add_chamfer_box(f'Pilot_Pauldron_{sx}', (0.26, 0.34, 0.24), (sx * 0.44, 0, 1.44), rot=(0, sx * 0.24, 0), mat=m_gold, parent=root, bevel=0.03)
        K.add_cyl(f'Pilot_UpperArm_{sx}', r1=0.11, r2=0.09, depth=0.44, loc=(sx * 0.46, 0.04, 1.12), mat=m_suit, parent=root)
        K.add_chamfer_box(f'Pilot_Gauntlet_{sx}', (0.18, 0.22, 0.38), (sx * 0.48, 0.14, 0.78), rot=(-0.35, 0, 0), mat=m_plate, parent=root, bevel=0.02)
        K.add_cyl(f'Pilot_Thigh_{sx}', r1=0.14, r2=0.12, depth=0.52, loc=(sx * 0.18, 0, 0.62), mat=m_suit, parent=root)
        K.add_chamfer_box(f'Pilot_GreaveBoot_{sx}', (0.22, 0.32, 0.48), (sx * 0.19, 0.04, 0.24), mat=m_plate, parent=root, bevel=0.025)

    K.export_asset_glb(root, 'pilot_commander', OUT_GLB_DIR, OUT_BLEND_DIR)


if __name__ == '__main__':
    for cid, cspec in CHASSIS_SPECS.items():
        build_chassis_highpoly(cid, cspec)
    build_pilot_highpoly()
    print('[SGR-BLENDER] Completed all 13 high-poly chassis + pilot builds.')
