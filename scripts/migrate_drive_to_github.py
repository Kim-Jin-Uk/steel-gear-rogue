#!/usr/bin/env python3
import glob, json, os, pathlib, subprocess

ROOT = pathlib.Path(__file__).resolve().parent.parent
os.chdir(ROOT)

bundle_order = [
    'project_bundle_v1.3.json',
    'project_bundle_v1.4.json',
    'obsidian/obsidian_raw_vault.json',
    'obsidian_raw_vault.json',
    '3d_assets/sgr00_3d_blender_and_viewer_bundle.json',
    'sgr00_3d_blender_and_viewer_bundle.json',
    '3d_assets/enemies_and_bosses_3d_blender_bundle.json',
    'enemies_and_bosses_3d_blender_bundle.json',
    'unity_and_github_repo_kit_v1.4.json',
    'GITHUB_MONOREPO_BOOTSTRAP.json'
]

unpacked = 0
for rel in bundle_order:
    p = ROOT / rel
    if p.exists():
        data = json.loads(p.read_text(encoding='utf-8'))
        for target, content in data.get('files', {}).items():
            out = ROOT / target
            out.parent.mkdir(parents=True, exist_ok=True)
            out.write_text(content, encoding='utf-8')
            unpacked += 1

# Move gameData json files cleanly into src/data/
for jf in glob.glob('**/gameData_v1.*.json', recursive=True):
    src_p = pathlib.Path(jf)
    dst_p = ROOT / 'src' / 'data' / src_p.name
    dst_p.parent.mkdir(parents=True, exist_ok=True)
    if src_p.resolve() != dst_p.resolve():
        dst_p.write_text(src_p.read_text(encoding='utf-8'), encoding='utf-8')

# Remove Google Drive exported .docx duplicates and temporary *bundle*.json wrappers
for pat in ['**/*.docx', '**/*bundle*.json', '**/obsidian_raw_vault.json', '**/unity_and_github_repo_kit_v1.4.json', 'GITHUB_MONOREPO_BOOTSTRAP.json']:
    for f in glob.glob(pat, recursive=True):
        try:
            os.remove(f)
        except OSError:
            pass

sh_script = ROOT / 'scripts' / 'publish_github_public.sh'
if sh_script.exists():
    os.chmod(sh_script, 0o755)

print(f'[OK] Clean GitHub monorepo assembled ({unpacked} files unpacked, Drive artifacts cleaned).')
