"""blender -b --factory-startup --python-exit-code 1 -P model/build.py -- <ring|shells|base|source>

The three assemblies are independent, so model/build.mjs runs them side by side.
"source" writes the editable VESPER-02.blend with every part still separate.
"""
import sys
from pathlib import Path
here = Path(__file__).resolve().parent
sys.path.insert(0, str(here))
import kit, ring, shells, base
import bpy

what = sys.argv[sys.argv.index('--')+1]
out = here/'build'
out.mkdir(exist_ok=True)
font = str(here/'build'/'vesper.ttf')
kit.reset()
groups = {'ring': ring, 'shells': shells, 'base': base}
for name, module in groups.items():
    if what in (name, 'source'):
        module.build(font)

if what == 'source':
    kit.report()
    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type == 'VIEW_3D':
            area.spaces.active.clip_start = .0005
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(here.parent/'VESPER-02.blend'), compress=True)
else:
    for c in kit.components.values():
        kit.bake_occlusion(c)
        kit.join_by_material(c)
    kit.report()
    kit.export(str(out/(what+'.glb')))
print('DONE', what)
