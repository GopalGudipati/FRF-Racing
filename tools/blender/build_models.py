"""FRF original low-poly game assets. Run Blender 4.x headless:
blender --background --factory-startup --python tools/blender/build_models.py -- --out client/models
Blender metres, Z up and -Y forward; glTF exporter maps to Y up, +Z forward.
"""
import argparse
import math
import pathlib
import sys
import bpy
from mathutils import Vector

ROOT = pathlib.Path(__file__).resolve().parents[2]
parser = argparse.ArgumentParser()
parser.add_argument('--out', default=str(ROOT / 'client/models'))
args = parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
OUT = pathlib.Path(args.out).resolve()
OUT.mkdir(parents=True, exist_ok=True)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = 'METRIC'

def material(name, color, metallic=0, roughness=.5, emission=0):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    m.use_nodes = True
    bs = m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value = (*color, 1)
    bs.inputs['Metallic'].default_value = metallic
    bs.inputs['Roughness'].default_value = roughness
    if name == 'Paint':
        bs.inputs['Coat Weight'].default_value = 1.0
        bs.inputs['Coat Roughness'].default_value = .075
    if emission:
        bs.inputs['Emission Color'].default_value = (*color, 1)
        bs.inputs['Emission Strength'].default_value = emission
    return m

def active(o):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o

def finish(o, mat, bevel=0, smooth=False):
    active(o)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if mat:
        o.data.materials.append(mat)
    if bevel:
        mod = o.modifiers.new('Light-catching bevel', 'BEVEL')
        mod.width = bevel
        mod.segments = 1
        mod.limit_method = 'ANGLE'
        bpy.ops.object.modifier_apply(modifier=mod.name)
    for p in o.data.polygons:
        p.use_smooth = smooth
    return o

def box(name, loc, size, mat, bevel=.035):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o=bpy.context.object; o.name=name; o.scale=size
    return finish(o,mat,bevel)

def cylinder(name, loc, radius, depth, mat, vertices=12, rotation=(0,0,0), bevel=0, radius2=None):
    if radius2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=loc, rotation=rotation)
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=vertices, radius1=radius, radius2=radius2, depth=depth, location=loc, rotation=rotation)
    o=bpy.context.object; o.name=name
    return finish(o,mat,bevel,True)

def mesh(name, verts, faces, mat, smooth=False):
    data=bpy.data.meshes.new(name)
    data.from_pydata(verts,[],faces); data.update()
    o=bpy.data.objects.new(name,data); bpy.context.collection.objects.link(o)
    if mat: data.materials.append(mat)
    for p in data.polygons:p.use_smooth=smooth
    return o

def join(name, parts):
    # Join only stationary parts or parts of one wheel. Wheels remain independent.
    if not parts: raise ValueError(name)
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts:o.select_set(True)
    bpy.context.view_layer.objects.active=parts[0]
    bpy.ops.object.join()
    o=parts[0];o.name=name
    return o

def loft(name, sections, mat, subdiv=1):
    # Front/rear profile rings with distinct shoulders and sculpted side sills.
    half=[(0,1),(.38,.99),(.72,.92),(.92,.80),(1,.58),(.98,.34),(.84,.10),(.45,.015),(0,0)]
    ring=half+ [(-x,h) for x,h in reversed(half[1:-1])]
    verts=[(x*w,-z,b+(t-b)*h) for z,w,b,t in sections for x,h in ring]
    n=len(ring);faces=[]
    for j in range(len(sections)-1):
        for i in range(n):
            a=j*n+i;b=j*n+(i+1)%n
            faces.append((a,a+n,b+n,b))
    faces.append(tuple(range(n)))
    faces.append(tuple(reversed(range((len(sections)-1)*n,len(sections)*n))))
    o=mesh(name,verts,faces,mat,True); active(o)
    if subdiv:
        mod=o.modifiers.new('Sculpted panel curvature','SUBSURF')
        mod.levels=subdiv;mod.render_levels=subdiv
        bpy.ops.object.modifier_apply(modifier=mod.name)
    return o

def wheel_arch(body, track):
    # Four actual Boolean wheel recesses; no wheel is embedded in a solid block.
    for x in (-track,track):
        for z in (-1.45,1.45):
            cutter=cylinder('Temporary wheel well',(x,-z,.40),.455,.66,None,24,(0,math.pi/2,0))
            active(body)
            mod=body.modifiers.new('Wheel arch cut','BOOLEAN');mod.operation='DIFFERENCE';mod.solver='EXACT';mod.object=cutter
            bpy.ops.object.modifier_apply(modifier=mod.name)
            bpy.data.objects.remove(cutter,do_unlink=True)
    # The modifier leaves real cut edges; a small bevel catches specular light.
    active(body)
    mod=body.modifiers.new('Wheel arch edge bevel','BEVEL');mod.width=.012;mod.segments=1;mod.limit_method='ANGLE';mod.angle_limit=.55
    bpy.ops.object.modifier_apply(modifier=mod.name)

def make_wheel(x,z,mat_tire,mat_rim,mat_dark,label):
    p=(x,-z,.40); side=1 if x>0 else -1
    tire=cylinder('Tire',p,.4,.32,mat_tire,16,(0,math.pi/2,0),.035)
    face=cylinder('Alloy rim',(x+side*.168,-z,.40),.287,.025,mat_dark,16,(0,math.pi/2,0),0)
    hub=cylinder('Hub',(x+side*.187,-z,.40),.09,.026,mat_rim,10,(0,math.pi/2,0),0)
    bits=[tire,face,hub]
    for k in range(6):
        a=k*math.pi/3
        o=box('Forged spoke',(x+side*.185,-z+math.sin(a)*.16,.40+math.cos(a)*.16),(.035,.052,.175),mat_rim,0)
        o.rotation_euler.x=-a
        bits.append(o)
    w=join('Wheel_'+label,bits)
    # Bake rotations into the mesh, leaving a clean spin axis and exact origin.
    active(w);bpy.ops.object.transform_apply(location=False,rotation=True,scale=True)
    return w

SPORT=[(-2.28,.76,.34,.70),(-2.19,.91,.25,.79),(-1.84,1.02,.20,.87),(-1.45,1.04,.20,.94),(-.85,.99,.22,.85),(-.22,.94,.23,.84),(.52,.97,.22,.79),(1.10,1.04,.20,.84),(1.45,1.04,.20,.87),(1.90,.96,.22,.76),(2.35,.82,.25,.63),(2.53,.61,.32,.51),(2.56,.55,.34,.49)]
MUSCLE=[(-2.46,.76,.32,.75),(-2.36,1.04,.24,.86),(-1.75,1.10,.20,.98),(-1.45,1.10,.21,.99),(-.62,1.04,.23,.93),(.32,1.03,.22,.90),(1.45,1.10,.2,.98),(2.15,1.07,.23,.85),(2.50,.84,.28,.74),(2.53,.79,.33,.70)]
SEDAN=[(-2.30,.79,.34,.74),(-2.17,.94,.25,.83),(-1.45,1.00,.21,.90),(-.75,.98,.2,.88),(.2,.95,.21,.82),(1.45,.99,.20,.90),(2.12,.91,.23,.78),(2.32,.77,.29,.70)]
HATCH=[(-2.18,.78,.29,.86),(-2.05,.94,.22,.94),(-1.45,.98,.21,.96),(-.65,.94,.2,.93),(.2,.93,.21,.85),(1.45,.99,.20,.90),(2.03,.89,.24,.73),(2.18,.76,.29,.65)]
CABINS={
'sport':[(-1.66,.56,.64,.78),(-1.20,.78,.68,1.10),(-.62,.73,.71,1.34),(.20,.69,.70,1.32),(.85,.78,.67,.84)],
'muscle':[(-1.88,.73,.78,.92),(-1.55,.79,.80,1.25),(-1.06,.77,.82,1.46),(-.15,.76,.80,1.44),(.52,.85,.78,.93)],
'sedan':[(-1.88,.67,.78,.91),(-1.46,.81,.77,1.27),(-.82,.82,.79,1.48),(.43,.79,.79,1.49),(1.05,.82,.75,.91)],
'hatch':[(-1.82,.78,.82,1.18),(-1.55,.81,.82,1.48),(-.85,.81,.80,1.55),(.35,.78,.80,1.50),(1.02,.79,.76,.90)]
}
def panel(name, surface, mat, x0, x1, z0, z1, nx=4, nz=16):
    # Project an original trim/decal onto the actual sculpted surface.
    bpy.context.view_layer.update()
    verts=[]; faces=[]
    for j in range(nz+1):
        z=z0+(z1-z0)*j/nz
        for i in range(nx+1):
            x=x0+(x1-x0)*i/nx
            hit,loc,_,_=surface.ray_cast(Vector((x,-z,3)),Vector((0,0,-1)))
            if not hit: raise RuntimeError('Projection missed '+name)
            verts.append((loc.x,loc.y,loc.z+.009))
    for j in range(nz):
        for i in range(nx):
            a=j*(nx+1)+i;b=a+nx+1
            faces.append((a,b,b+1,a+1))
    return mesh(name,verts,faces,mat,True)

def car(kind):
    reset()
    style='sedan' if kind=='police' else kind
    police=kind=='police'
    track=1.08 if style=='muscle' else .98
    sections={'sport':SPORT,'muscle':MUSCLE,'sedan':SEDAN,'hatch':HATCH}[style]
    rear=sections[0][0]; front=sections[-1][0]
    paint=material('Paint',(.93,.22,.035) if style=='sport' else (.69,.75,.80),.55,.18)
    glass=material('Glass',(.014,.023,.034),0,.095)
    dark=material('Trim',(.025,.03,.038),0,.49)
    alloy=material('Alloy',(.54,.60,.65),1,.23)
    tire=material('Rubber',(.013,.015,.017),0,.94)
    head=material('Headlight',(.85,.94,1),0,.13,.7)
    tail=material('TailLight',(.70,.018,.027),0,.165,1.0)
    body=loft('Body',sections,paint,1)
    wheel_arch(body,track)
    cabin=loft('Cabin',CABINS[style],glass,1)
    roof_range={'sport':(-.78,.12),'muscle':(-1.27,-.32),'sedan':(-1.09,.16),'hatch':(-1.37,.12)}[style]
    panel('PaintedRoof',cabin,paint,-.44,.44,*roof_range,nx=6,nz=10)
    accent=material('Livery',(.96,.74,.12),0,.32)
    panel('LiveryStripe',body,accent,-.23,.23,rear+.20,front-.20)
    for i,x in enumerate((-.30,.30)):
        panel('LiveryTwin'+str(i),body,accent,x-.09,x+.09,rear+.20,front-.20,nx=3)
    trim=[]; lights=[]; tails=[]; metal=[]
    for s in (-1,1):
        trim.append(box('Sill',(s*(track-.06),0,.30),(.11,2.28,.15),dark,.035))
        trim.append(box('Intake',(s*.56,-(front-.13),.43),(.43,.16,.14),dark,.025))
        trim.append(box('Rear vent',(s*.46,-(rear+.11),.45),(.56,.16,.17),dark,.025))
        mirror=box('Mirror',(s*(track+.03),-.44,1.02 if style!='sport' else .90),(.29,.25,.12),paint,.055)
        mirror.rotation_euler.z=s*.18
        lights.append(box('LED head',(s*.57,-(front-.065),.60 if style!='sport' else .51),(.46,.14,.078),head,.025))
        tails.append(box('LED tail',(s*.56,-(rear+.055),.66 if style!='sport' else .60),(.58,.14,.072),tail,.025))
        metal.append(cylinder('Exhaust',(s*.55,-(rear+.02),.34),.105,.22,alloy,12,(math.pi/2,0,0),.012))
    trim.append(box('Low splitter',(0,-(front-.19),.24),(1.62,.40,.10),dark,.035))
    trim.append(box('Rear diffuser',(0,-(rear+.13),.28),(1.59,.44,.13),dark,.035))
    for x in (-.52,-.26,0,.26,.52):
        trim.append(box('Diffuser fin',(x,-(rear+.05),.24),(.055,.44,.16),dark,.012))
    if style in ('sport','muscle'):
        h=1.13 if style=='sport' else 1.31
        trim.append(box('Rear wing',(0,-(rear+.32),h),(2.04,.50,.11),dark,.035))
        for s in (-1,1):
            trim.append(box('Wing pylon',(s*.63,-(rear+.32),h-.22),(.10,.26,.43),dark,.018))
    for side in (-1,1):
        box('LiverySide'+str(side),(side*(track-.005),0,.34),(.028,1.80,.10),accent,.006)
    if style in ('sport','muscle'):
        box('LiverySpoiler',(0,-(rear+.32),h+.065),(1.30,.24,.025),accent,.006)
    if police:
        blue=material('PoliceBlue',(.015,.12,1),0,.145,2)
        red=material('PoliceRed',(1,.025,.015),0,.155,2)
        trim.append(box('Lightbar frame',(0,.38,1.53),(1.14,.32,.095),dark,.035))
        box('PoliceBlue',(-.29,.38,1.61),(.53,.27,.12),blue,.035)
        box('PoliceRed',(.29,.38,1.61),(.53,.27,.12),red,.035)
        for s in (-1,1):
            trim.append(box('Patrol door panel',(s*.97,0,.58),(.055,1.28,.25),dark,.018))
    join('AeroTrim',trim);join('Headlights',lights);join('TailLights',tails);join('Exhausts',metal)
    for x,side in ((-track,'L'),(track,'R')):
        front_wheel=make_wheel(x,1.45,tire,alloy,dark,'F'+side)
        rear_wheel=front_wheel.copy();rear_wheel.data=front_wheel.data;rear_wheel.name='Wheel_R'+side
        rear_wheel.location.y=1.45;bpy.context.collection.objects.link(rear_wheel)
    export(kind)

def hotel(kind, wide=12, height=16, depth=10):
    reset()
    ivory=material('Stone',(.79,.70,.55),0,.89)
    accent=material('DecoAccent',(.23,.50,.56) if kind=='hotel' else (.76,.35,.19),0,.66)
    glass=material('WindowGlass',(.025,.055,.075),0,.115)
    warm=material('Sconce',(.96,.55,.22),0,.29,1.3)
    mass=[]; bands=[]; win=[]; lamps=[]
    mass.append(box('Main stepped facade',(0,0,height*.42),(wide,depth,height*.84),ivory,.20))
    mass.append(box('Upper setback',(0,.25,height*.89),(wide*.69,depth*.76,height*.18),ivory,.16))
    mass.append(box('Crown tower',(0,.25,height*1.02),(wide*.30,depth*.52,height*.18),accent,.15))
    for zz in (.65,height*.28,height*.52,height*.77,height*.85,height*.97):
        w=wide if zz<height*.84 else wide*.70
        d=depth if zz<height*.84 else depth*.78
        bands.append(box('Horizontal cornice',(0,0,zz),(w+.24,d+.24,.19),accent,.065))
    for face in (-1,1):
        for floor in range(1,6):
            z=1.1+floor*height*.116
            for x in (-wide*.34,-wide*.17,0,wide*.17,wide*.34):
                win.append(box('Recessed window',(x,face*(depth/2+.025),z),(wide*.105,.08,height*.075),glass,0))
        for s in (-1,1):
            bands.append(box('Vertical pilaster',(s*wide*.44,face*(depth/2+.06),height*.45),(.20,.19,height*.71),accent,.035))
    for s in (-1,1):
        for floor in range(1,6):
            for y in (-depth*.30,0,depth*.30):
                win.append(box('Side window',(s*(wide/2+.025),y,1.1+floor*height*.116),(.08,depth*.13,height*.075),glass,0))
    # Recessed entrance with canopy and decorative wall lights.
    win.append(box('Lobby doors',(0,-depth/2-.06,1.2),(wide*.28,.13,2.4),glass,.06))
    bands.append(box('Marquee',(0,-depth/2-.58,2.6),(wide*.39,1.3,.24),accent,.09))
    for s in (-1,1):
        lamps.append(box('Warm entrance sconce',(s*wide*.20,-depth/2-.12,2.15),(.18,.18,.6),warm,.035))
    join('Architecture',mass+bands+win+lamps)
    export(kind)

def palm():
    reset()
    bark=material('Bark',(.35,.22,.12),0,.96)
    leaf=material('Frond',(.08,.29,.09),0,.73)
    tip=material('NewGrowth',(.19,.43,.10),0,.58)
    trunk=[]
    for i in range(12):
        z=.24+i*.44;x=.12*math.sin(i*.19)
        trunk.append(cylinder('Trunk ring',(x,0,z),.19-i*.005,.48,bark,8,bevel=0,radius2=.18-i*.005))
    join('Palm trunk',trunk)
    leaves=[]
    for i in range(8):
        a=i*math.tau/8; verts=[]; faces=[]
        for j in range(7):
            t=j/6; r=2.2*t; h=5.24+.57*math.sin(t*math.pi)-.75*t*t
            w=.36*math.sin(math.pi*t)**.65+.025
            for side in (-1,1):
                verts.append((.12+r*math.cos(a)+side*w*math.sin(a),r*math.sin(a)-side*w*math.cos(a),h))
            if j<6:faces.append((j*2,j*2+1,j*2+3,j*2+2))
        o=mesh('Curved frond',verts,faces,leaf if i%2 else tip,True)
        o.data.materials[0].use_backface_culling=False
        leaves.append(o)
    join('Palm canopy',leaves)
    export('palm')

def streetlight():
    reset()
    metal=material('Pole',(.14,.19,.23),1,.37)
    glass=material('Lamp',(.98,.76,.39),0,.205,2.0)
    parts=[cylinder('Pedestal',(0,0,.13),.29,.26,metal,12,bevel=.03),
           cylinder('Tapered pole',(0,0,2.27),.12,4.28,metal,12,bevel=.016,radius2=.075)]
    elbow=[(0,0,4.30),(0,-.26,4.63),(0,-.68,4.80),(0,-1.10,4.80)]
    for a,b in zip(elbow,elbow[1:]):
        va,vb=Vector(a),Vector(b);d=vb-va
        o=cylinder('Curved arm',(va+vb)/2,.075,d.length+.065,metal,10,bevel=.008)
        o.rotation_euler=d.to_track_quat('Z','Y').to_euler();parts.append(o)
    parts.append(box('Fixture',(0,-1.15,4.78),(.38,.72,.17),metal,.075))
    parts.append(box('Emissive lens',(0,-1.15,4.68),(.29,.48,.075),glass,.035))
    join('Street light',parts);export('streetlight')

def export(name):
    path=OUT/(name+'.glb')
    # Built-in glTF exporter, no downloaded mesh, texture, or add-on.
    bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',export_yup=True,
        export_materials='EXPORT',export_normals=True,export_texcoords=True,
        export_animations=False,export_cameras=False,export_lights=False)
    print('FRF_EXPORTED',path.name,path.stat().st_size,flush=True)

for kind in ('sport','muscle','sedan','hatch','police'):
    car(kind)
hotel('hotel',12,16,10)
hotel('hotel-tower',10,20,9)
palm()
streetlight()
