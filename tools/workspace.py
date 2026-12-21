"""Run with Blender --background --factory-startup --python tools/workspace.py."""
import math
from pathlib import Path
import bpy
from mathutils import Euler, Quaternion, Vector

root = Path(__file__).resolve().parents[1]
out = root / "public/studio"
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
pi = math.pi

ivory, paper, sand = "fff1d8", "fffdfa", "e5b882"
oak, walnut, clay = "cf8750", "854830", "b95432"
ink, hair, navy = "2a3041", "241c23", "253659"
blue, sky, mint = "345bc6", "90bcf1", "6ec4ae"
orange, gold, skin = "fa6227", "ffb636", "f3ac79"
leaf, forest = "75b841", "317358"
materials = {}
parts = []


def material(color):
    if color not in materials:
        m = bpy.data.materials.new(color)
        m.use_nodes = True
        rgb = tuple((int(color[i:i+2], 16) / 255) ** 2.2 for i in (0, 2, 4))
        m.diffuse_color = (*rgb, 1)
        bsdf = m.node_tree.nodes.get("Principled BSDF")
        bsdf.inputs["Base Color"].default_value = m.diffuse_color
        bsdf.inputs["Roughness"].default_value = .72
        materials[color] = m
    return materials[color]


def shape(color, bevel=0, smooth=True):
    ob = bpy.context.object
    ob.data.materials.append(material(color))
    if bevel:
        mod = ob.modifiers.new("Rounded edges", "BEVEL")
        mod.width, mod.segments = bevel, 3
        mod.harden_normals = True
        ob.modifiers.new("Normals", "WEIGHTED_NORMAL")
    if smooth:
        for poly in ob.data.polygons:
            poly.use_smooth = True
    parts.append(ob)
    return ob


def box(c, p, size, r=.035, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=p, rotation=rot)
    ob = bpy.context.object
    for v in ob.data.vertices:
        v.co = [a*b for a, b in zip(v.co, size)]
    return shape(c, r, r > 0)


def oval(c, p, radii, rot=(0, 0, 0), n=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=n, ring_count=n//2, location=p, rotation=rot)
    ob = shape(c)
    ob.scale = radii
    return ob


def rod(c, a, b, r, end=None, n=16):
    a, b = Vector(a), Vector(b)
    bpy.ops.mesh.primitive_cone_add(vertices=n, radius1=r, radius2=r if end is None else end,
        depth=(a-b).length, location=(a+b)/2, rotation=(b-a).to_track_quat("Z", "Y").to_euler())
    return shape(c, min(.015, r*.2) if r > .045 else 0, r > .045)


def pack(name, pivot=(0, 0, 0)):
    bpy.ops.object.select_all(action="DESELECT")
    for ob in parts:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.convert(target="MESH")
    bpy.ops.object.join()
    ob = bpy.context.object
    ob.name = name
    scene.cursor.location = pivot
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    parts.clear()
    return ob


def export(name, objects):
    bpy.ops.object.select_all(action="DESELECT")
    for ob in objects:
        ob.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(out / (name+".glb")), use_selection=True,
        export_texcoords=False, export_animation_mode="ACTIONS", export_merge_animation="NLA_TRACK",
        export_frame_range=True)


def plant(x, y, z, s):
    def pt(a, b, h):
        return x+a*s, y+b*s, z+h*s
    rod(ivory, pt(0,0,0), pt(0,0,.64), .34*s, .44*s, 24)
    rod(paper, pt(0,0,.52), pt(0,0,.67), .47*s, n=24)
    rod(walnut, pt(0,0,.66), pt(0,0,.68), .39*s)
    for i in range(11):
        a = i*2.4
        h = .84 + i*.078
        tilt = 1.05 - .087*i
        d = h*math.sin(tilt)*.54
        oval([forest, leaf, "539d58"][i%3], pt(math.cos(a)*d, math.sin(a)*d, .66+h*math.cos(tilt)*.48),
             (.105*s, .24*s, .56*h*s), (0, tilt, a), 12)


# Geometric woven rug and trestle desk.
box("ffc052", (0,-.35,.045), (5.65,3.94,.09), .044)
for size, c, z in [((5.41,3.7),ivory,.09), ((5.28,3.57),orange,.096), ((5.18,3.47),"e88a39",.102)]:
    box(c, (0,-.35,z), (*size,.006), 0)
for x in [-2.12, 2.12]:
    for y in [-.24,.91]:
        rod(oak, (x*1.05,y,.1), (x,y,1.63), .085,.115)
    box(walnut, (x,.33,1.45), (.15,1.4,.2))
box(oak, (0,.32,1.58), (4.98,1.83,.19), .092)
box(ivory, (0,.32,1.65), (5,1.86,.135), .065)
for x in [-1.05,.79]:
    box(ink,(x,.8,1.755),(.68,.42,.062))
    box(ink,(x,.91,2.01),(.14,.12,.58))
    box(ink,(x,.79,2.51),(1.79,.155,1.13),.075)
    box("475472",(x,.702,2.51),(1.68,.018,.956),.008)
    oval(mint,(x+.72,.699,2.003),(.02,.012,.012))
box(navy,(-.34,-.19,1.74),(1.78,.71,.032),.016)
box(paper,(-.46,-.17,1.785),(1.2,.43,.075))
for j in range(4):
    for i in range(12):
        if j == 0 and 3 < i < 9:
            continue
        box(orange if i==0 and j==3 else sky if i in (0,11) else ivory,
            (-.99+.096*i,-.31+.094*j,1.833),(.079,.072,.033),0)
oval(paper,(.35,-.12,1.82),(.105,.16,.069))
# Balanced task light, ceramic cup and pencil pot.
rod(navy,(-2.08,.37,1.72),(-2.08,.37,1.8),.26)
rod(navy,(-2.08,.37,1.8),(-2.48,.47,2.64),.044)
rod(navy,(-2.48,.47,2.64),(-2.17,.24,3.12),.044)
oval(gold,(-2.48,.47,2.64),(.097,)*3)
rod(orange,(-2.14,.2,3.15),(-2.01,-.025,2.86),.11,.29,24)
oval(ivory,(-2.01,-.025,2.84),(.19,.19,.115))
rod(blue,(-1.65,-.19,1.72),(-1.65,-.19,2.02),.14)
rod(walnut,(-1.65,-.19,2.02),(-1.65,-.19,2.027),.12)
bpy.ops.mesh.primitive_torus_add(major_radius=.09,minor_radius=.026,major_segments=16,minor_segments=8,
    location=(-1.5,-.19,1.88),rotation=(pi/2,0,0))
shape(blue)
rod(gold,(-2.18,-.24,1.72),(-2.18,-.24,2.01),.145)
for i,c in enumerate([orange,navy,mint,ivory]):
    rod(c,(-2.18,-.24,1.8),(-2.33+i*.095,-.28+i*.03,2.24+i%2*.11),.025)
# Floating books, pin board and wall clock.
box(oak,(-1.87,1.49,3.57),(2,.54,.125))
for i,c in enumerate([blue,ivory,orange,gold,navy]):
    h = [.61,.72,.55,.65,.59][i]
    x = -2.62+i*.17
    box(c,(x,1.44,3.63+h/2),(.159,.33,h),.015)
    box(paper,(x,1.27,3.78),(.1,.01,.032),0)
plant(-1.34,1.45,3.64,.36)
box(oak,(.14,1.59,3.97),(1.78,.116,1.15),.057)
box("d7a879",(.14,1.515,3.97),(1.64,.05,1.02),.024)
for x,z,c,t in [(-.22,4.04,paper,-.1),(.47,3.89,sky,.15)]:
    box(c,(x,1.47,z),(.57,.018,.68),.008,(0,t,0))
    oval(orange,(x,1.43,z+.26),(.059,.047,.059))
    for k in range(3):
        box(navy,(x,1.453,z+.095-k*.095),(.32-k*.04,.008,.022),0,(0,t,0))
rod(navy,(2.01,1.59,3.8),(2.01,1.39,3.8),.424,n=40)
rod(ivory,(2.01,1.39,3.8),(2.01,1.376,3.8),.365,n=40)
for dx,dz in [(-.155,.12),(.19,.21)]:
    rod(ink,(2.01,1.35,3.8),(2.01+dx,1.35,3.8+dz),.025)
oval(orange,(2.01,1.32,3.8),(.045,)*3)
plant(3.04,.45,.022,.82)
# Drawing canister and rolled plans.
rod(blue,(-2.76,.1,.02),(-2.76,.1,.9),.33)
for i,(x,y) in enumerate([(-2.95,0),(-2.7,-.02),(-2.68,.23)]):
    z = 1.38+i*.23
    rod(paper,(x,y,.55),(x,y,z),.103)
    rod(sand,(x,y,z),(x,y,z+.006),.078)
    rod(orange,(x,y,1.08),(x,y,1.17),.108)
room = pack("Studio")

# Keep the rolling chair with the avatar so both use one animation clock.
for i in range(5):
    a = i*2*pi/5+pi/10
    x,y = -.43+.625*math.cos(a),-1.35+.625*math.sin(a)
    rod(ink,(-.43,-1.35,.4),(x,y,.26),.06)
    oval(ink,(x,y,.198),(.094,)*3)
rod(ink,(-.43,-1.35,.29),(-.43,-1.35,1.04),.115)
box(navy,(-.43,-1.28,1.04),(1.14,.97,.224),.11)
box(ink,(-.43,-1.69,1.42),(.19,.14,.82))
box(blue,(-.43,-1.798,1.69),(1.24,.244,.93),.12,(-.12,0,0))
box(navy,(-.43,-1.927,1.57),(.35,.041,.091),.02)
chair = pack("Chair",(-.43,-1.35,1.04))

# Reversible desk plush. The GLB keeps the two fabrics separate for the flip.
pink, aqua = "ff91bd", "72d8f4"
for i in range(8):
    a = (i+.5)*pi/4
    leg = oval(pink,(.364*math.cos(a),.364*math.sin(a),.135),
               (.239,.14,.126),(0,.19,a),20)
    leg.data.materials.append(material(aqua))
    for face in leg.data.polygons:
        if face.center.z < -.22:
            face.material_index = 1
oval(aqua,(0,0,.11),(.34,.34,.09))
oval(pink,(0,0,.194),(.395,.395,.14))
oval(pink,(0,0,.416),(.364,.352,.308),n=32)
for side in [-1,1]:
    oval("211d2b",(side*.138,-.31,.49),(.047,.03,.061),(0,0,side*.38))
    oval(paper,(side*.138+.012,-.335,.514),(.013,.008,.016),n=12)
def smile(t):
    return (.054*math.cos(t),-.35,.464-.039*math.sin(t))

for i in range(10):
    rod("211d2b",smile(i*pi/10),smile((i+1)*pi/10),.009,n=8)
plush = pack("Plush")
plush.location = (2.071,.866,1.721)
plush.scale = (.92,)*3
plush.rotation_euler.z = .51
export("workspace",[room,plush])

box(paper,(1.42,-.077,1.736),(1.46,.926,.026),.01)
for a,b in [((.79,.166),(.79,-.38)),((.79,-.38),(1.25,-.38)),((1.25,-.38),(.79,.166))]:
    rod(gold,(*a,1.77),(*b,1.77),.025)
rod(orange,(2.19,-.44,1.775),(2.28,.19,1.775),.031)
rod(sand,(2.28,.19,1.775),(2.295,.27,1.775),.031,.002)
plan = pack("Draft")
export("blueprint",[plan])
# The web version projects the configured SVG onto this sheet instead.
for x,y,w,h in [(1.42,-.08,1.17,.71),(1.19,.063,.71,.412),(1.77,.063,.46,.412),(1.66,-.29,.65,.295)]:
    for k in (-1,1):
        box(blue,(x+k*w/2,y,1.752),(.014,h,.004),0)
        box(blue,(x,y+k*h/2,1.752),(w,.014,.004),0)
pack("PosterDrawing")

# Clothing follows each joint's axis. The rings give the fabric room to fold
# above a cuff or hem without changing the length of the limb.
def garment(color, start, end, rings, depth=1):
    axis = Vector(end)-Vector(start)
    count = 24
    vertices = [(r*math.cos(i*2*pi/count),depth*r*math.sin(i*2*pi/count),t*axis.length)
                for t,r in rings for i in range(count)]
    faces = []
    for row in range(len(rings)-1):
        for i in range(count):
            a,b = row*count+i,row*count+(i+1)%count
            faces.append((a,b,b+count,a+count))
    faces.extend([tuple(reversed(range(count))),tuple(range(len(vertices)-count,len(vertices)))])
    mesh = bpy.data.meshes.new("Fabric")
    mesh.from_pydata(vertices,[],faces)
    ob = bpy.data.objects.new("Fabric",mesh)
    scene.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    ob.location = start
    ob.rotation_euler = axis.to_track_quat("Z","Y").to_euler()
    shape(color)


# Rigid toy joints, with the soles resting on the top of the rug at z=.105.
hoodie, rib, lining = "854451","60313e","a05960"
denim, seam, canvas = "354057","29334a","262436"
hips = Vector((-.43,-1.36,1.263))
limbs = {}
arm_dirs = {}
for sign,side in [(-1,"L"),(1,"R")]:
    x = hips.x + sign*.3
    hip = (x,-1.36,1.263)
    knee = (x,-.49,1.19)
    ankle = (x,-.29,.423)
    rod(denim,hip,knee,.246,.226)
    oval(denim,hip,(.24,)*3)
    thigh = pack("Thigh"+side,hip)
    oval(denim,knee,(.228,)*3)
    garment(denim,knee,ankle,[(0,.227),(.34,.232),(.70,.242),(.80,.237),
        (.85,.253),(.92,.256),(.98,.241),(1.03,.244)])
    rod(seam,(x,-.295,.448),(x,-.284,.403),.245,.242)
    shin = pack("Shin"+side,knee)
    box(canvas,(x,-.222,.29),(.382,.574,.269),.115)
    box(ivory,(x,-.18,.167),(.402,.676,.124),.054)
    oval(ivory,(x,.073,.257),(.194,.106,.105))
    for j in range(3):
        box(paper,(x,-.082+j*.052,.44-j*.026),(.194,.025,.019),.008,(-.40,0,(-1)**j*.13))
    shoe = pack("Shoe"+side,ankle)
    shoulder = (-.43+sign*.518,-1.24,1.968)
    elbow = (-.43+sign*.725,-.86,1.865)
    wrist = (-.43+sign*.312,-.436,1.985)
    arm_dirs[sign] = (Vector(elbow)-Vector(shoulder),Vector(wrist)-Vector(elbow))
    oval(hoodie,shoulder,(.215,)*3)
    rod(hoodie,shoulder,elbow,.216,.20)
    oval(hoodie,elbow,(.20,)*3)
    upper = pack("Arm"+side,shoulder)
    garment(hoodie,elbow,wrist,[(0,.197),(.22,.206),(.52,.185),(.68,.169),
        (.75,.176),(.81,.168),(.87,.134)])
    rod(rib,Vector(elbow).lerp(Vector(wrist),.84),wrist,.134,.121)
    oval(skin,(-.43+sign*.292,-.338,1.98),(.143,.163,.102))
    sleeve = pack("Sleeve"+side,elbow)
    limbs[sign] = (thigh,shin,shoe,upper,sleeve)

oval(denim,hips,(.502,.286,.206))
# Layered tee, dropped shoulders, pocket and folded hood.
garment(paper,(-.43,-1.25,1.19),(-.43,-1.25,1.355),[(0,.508),(.14,.534),(1,.51)],.76)
garment(rib,(-.43,-1.25,1.285),(-.43,-1.25,1.42),[(0,.514),(.18,.536),(1,.55)],.76)
garment(hoodie,(-.43,-1.25,1.36),(-.43,-1.25,2.20),
    [(0,.52),(.045,.572),(.13,.595),(.28,.58),(.53,.566),(.73,.555),(.89,.483),(1,.33)],.76)
oval(hoodie,(-.43,-.852,1.526),(.351,.081,.13),n=24)
oval(rib,(-.43,-1.364,2.025),(.543,.278,.25),n=24)
oval(hoodie,(-.43,-1.338,2.099),(.567,.304,.229),n=24)
oval(lining,(-.43,-1.242,2.135),(.526,.348,.161),n=24)
for sign in [-1,1]:
    top = (-.43+sign*.158,-.905,2.093)
    mid = (-.43+sign*.185,-.833,1.972)
    tip = (-.43+sign*.205,-.83,1.899+sign*.013)
    rod(ivory,top,mid,.015,n=8)
    rod(ivory,mid,tip,.015,n=8)
    oval(gold,tip,(.022,.022,.036),n=12)
# Curve the varsity lettering around the chest.
for i,letter in enumerate("CODE"):
    x = (1.5-i)*.159
    y = .76*math.sqrt(.566**2-x*x)
    bpy.ops.object.text_add(location=(-.43+x,-1.237+y,1.768-.62*x*x),
        rotation=(pi/2,0,pi-math.atan(.76**2*x/y)))
    label = bpy.context.object
    label.data.body = letter
    label.data.align_x = label.data.align_y = "CENTER"
    label.data.size, label.data.offset, label.data.extrude = .204,.005,.004
    label.data.resolution_u = 4
    label.data.materials.append(material(ivory))
    parts.append(label)
body = pack("Designer",hips)
pivot = (-.43,-1.22,2.18)
for sign in [-1,1]:
    x = -.43+sign*.228
    oval(ink,(x,-.623,2.658),(.039,.03,.068))
    oval(paper,(x-.01,-.594,2.684),(.012,)*3,n=12)
eyes = pack("Eyes",(-.43,-.623,2.658))
oval(skin,(-.43,-1.165,2.66),(.61,.579,.585),n=32)
oval(hair,(-.43,-1.337,2.851),(.683,.646,.639),n=32)
for i in range(5):
    a = i*pi/4
    oval(hair,(-.43+math.cos(a)*.456,-1.255+math.sin(a)*.459,3.02+.079*math.sin(2*a)),(.263,.265,.3))
for sign in [-1,1]:
    x = -.43+sign*.228
    oval("e67356",(x+sign*.108,-.707,2.553),(.067,.032,.04))
    oval(navy,(-.43+sign*.645,-1.19,2.761),(.145,.301,.313))
    oval(ivory,(-.43+sign*.747,-1.19,2.761),(.095,.244,.256))
    oval(gold,(-.43+sign*.828,-1.19,2.761),(.024,.117,.12))
curve = bpy.data.curves.new("Headband","CURVE")
curve.dimensions, curve.bevel_depth, curve.bevel_resolution = '3D', .069, 3
arc = curve.splines.new("POLY")
arc.points.add(32)
for i, point in enumerate(arc.points):
    t = i*pi/32
    point.co = (-.43+.725*math.cos(t),-1.235,2.767+.803*math.sin(t),1)
curve.materials.append(material(ivory))
band = bpy.data.objects.new("Headband",curve)
scene.collection.objects.link(band)
parts.append(band)
def grin(t):
    return (-.43+.096*math.cos(t),-.606,2.553-.053*math.sin(t))
for i in range(10):
    rod(ink,grin(i*pi/10),grin((i+1)*pi/10),.014,n=8)
head = pack("Head",pivot)
eyes.parent = head
eyes.location -= head.location
# The browser steers this neutral pivot toward the camera during the greeting.
look = bpy.data.objects.new("Look",None)
scene.collection.objects.link(look)
look.location = pivot
head.parent = look
head.location = (0,0,0)
avatar = [body,look,head,eyes,chair,*limbs[-1],*limbs[1]]


def save_clip(ob, name):
    anim = ob.animation_data
    track = anim.nla_tracks.new()
    track.name = name
    track.strips.new(name,1,anim.action)
    track.mute = True
    anim.action = None


scene.frame_start, scene.frame_end = 1, 133
scene.render.fps = 24
for ob in avatar:
    ob.rotation_mode = "QUATERNION"
for frame, angle in [(1,-.06),(30,-.06),(56,.19),(78,.19),(97,-.06)]:
    head.rotation_quaternion = Euler((angle*.36,0,angle)).to_quaternion()
    head.keyframe_insert(data_path="rotation_quaternion",frame=frame)
save_clip(head,"Typing")
for sign,parts_by_side in limbs.items():
    sleeve = parts_by_side[-1]
    for f in range(1,98,6):
        sleeve.rotation_quaternion = Quaternion((1,0,0),.055*sign*math.cos((f-1)*pi/6))
        sleeve.keyframe_insert(data_path="rotation_quaternion",frame=f)
    save_clip(sleeve,"Typing")


def ease(t, start, end):
    v = max(0,min(1,(t-start)/(end-start)))
    return v*v*(3-2*v)


def key(ob, frame, pos=None, rot=None):
    if pos is not None:
        ob.location = pos
        ob.keyframe_insert(data_path="location",frame=frame)
    if rot is not None:
        if rot.dot(ob.rotation_quaternion) < 0:
            rot.negate()
        ob.rotation_quaternion = rot
        ob.keyframe_insert(data_path="rotation_quaternion",frame=frame)


def stretch(frame):
    seconds = (frame-1)/scene.render.fps
    t = min(seconds,5.5-seconds)
    roll = ease(t,.05,.5)
    stand = ease(t,.48,1.01)
    turn = ease(t,.87,1.56)
    reach = ease(t,2.03,2.52)
    angle = .51-pi
    slide = ease(t,.67,1.36)
    clear = ease(t,.55,.79)*(1-ease(t,1.04,1.33))
    key(chair,frame,(-.43-1.27*slide,-1.35-.24*roll-.165*clear,1.04),
        Quaternion((0,0,1),-.29*slide))

    # Pull each foot in, then step around the seat. Solve the knee between
    # the moving pelvis and planted ankle, keeping both segment lengths fixed.
    root = hips + Vector((.81*ease(t,.83,1.57),-.24*roll+.32*stand-.36*ease(t,.72,1.22),
        .77*stand-.055*math.sin(pi*turn)+.038*reach))
    # Allow room for the oversized sleeves as the shoulders turn past the desk.
    root.y -= .10*math.sin(pi*turn)
    yaw = Quaternion((0,0,1),angle*turn)
    thigh_dir, shin_dir = Vector((0,.87,-.073)), Vector((0,.20,-.767))
    feet = {}
    for sign in limbs:
        pull = ease(t,.05 if sign==1 else .22,.51 if sign==1 else .69)
        step = ease(t,.85,1.24) if sign==1 else ease(t,1.15,1.58)
        foot = Vector((-.43+sign*.3,-.29-.48*pull,.423))
        foot = foot.lerp(Vector((.38-sign*.3,-1.64-sign*.172,.423)),step)
        foot.x += .19*math.sin(pi*step) if sign==1 else 0
        foot.z += .04*math.sin(pi*pull)+.16*math.sin(pi*step)
        feet[sign] = foot
        key(limbs[sign][2],frame,foot,Quaternion((0,0,1),step*(angle+sign*.09)))
        offset = (root + yaw @ Vector((sign*.3,0,0))-foot).xy
        height = math.sqrt((thigh_dir.length+shin_dir.length-.01)**2-offset.length_squared)
        root.z = min(root.z,foot.z+height)

    lean = -.25*math.sin(pi*ease(t,.28,.99))+.08*reach
    torso = yaw @ Euler((lean,.10*math.sin((seconds-2.75)*4)*reach,.24*turn)).to_quaternion()
    key(body,frame,root,torso)
    key(look,frame,root+torso @ Vector((0,.14,.917+.055*turn)))
    face = ease(t,.78,1.49)
    nod = .08*math.sin(pi*ease(t,1.54,1.94))
    key(head,frame,rot=Euler((-.022+.42*face+lean*.55-nod+.095*reach,
        -.095*face+.135*reach,-.06+(angle+.06)*face)).to_quaternion())
    blink = math.sin(pi*ease(seconds,1.65,1.86))
    eyes.scale.z = 1-.86*max(blink,ease(t,2.29,2.54))
    eyes.keyframe_insert(data_path="scale",frame=frame)

    for sign,(thigh,shin,shoe,upper,sleeve) in limbs.items():
        hip = root + yaw @ Vector((sign*.3,0,0))
        line = feet[sign]-hip
        d = line.length
        along = (thigh_dir.length_squared-shin_dir.length_squared+d*d)/(2*d)
        forward = yaw @ Vector((0,1,0))
        bend = (forward-forward.project(line)).normalized()
        knee = hip + line*(along/d) + bend*math.sqrt(max(0,thigh_dir.length_squared-along*along))
        key(thigh,frame,hip,thigh_dir.rotation_difference(knee-hip))
        key(shin,frame,knee,shin_dir.rotation_difference(feet[sign]-knee))

        # Hands leave the keyboard before the chair moves, then sweep out and up.
        free = ease(t,0,.4)
        lift = ease(t,1.94,2.53)
        arc = math.sin(pi*lift)
        shoulder = root + torso @ Vector((sign*(.518+.085*lift),.12+.16*lift,.705+.14*lift))
        a,b = arm_dirs[sign]
        arm = a.lerp(Vector((sign*(.23+.35*(1-stand)),.005,-.48)),free)
        arm = arm.lerp(Vector((sign*.47,.16,.4)),lift) + Vector((sign*.23*arc,0,0))
        lower = ease(t,.28,.56)
        fore = b.lerp(Vector((sign*.065,.256,-.501)),lower)
        fore.x += sign*.13*math.sin(pi*lower)
        fore.z += .22*math.sin(pi*free)
        fore = fore.lerp(Vector((sign*.12,.12,.573)),lift) + Vector((sign*.32*arc,.21*arc,0))
        elbow = shoulder+torso @ (arm.normalized()*a.length)
        key(upper,frame,shoulder,torso @ a.rotation_difference(arm))
        rest = Quaternion((1,0,0),.055*sign*(1-free))
        key(sleeve,frame,elbow,torso @ b.rotation_difference(fore) @ rest)


for f in range(1,scene.frame_end+1):
    stretch(f)
for ob in avatar:
    save_clip(ob,"Stretch")
scene.frame_set(1)
export("avatar",avatar)

# The same project screens are embedded as small web textures for offline viewing.
for x,key,path in [(-1.05,"nuvia",root/"public/images/nuvia/nuvia01.png"),
                   (.79,"studio",root.parent/"blog-assets/images/blog/article/solo-2d-game-development-retrospective/advanced/world-studio/01-tile-palette-and-map-5e05130972.png")]:
    dest = out / (key+".webp")
    if path.exists():
        image = bpy.data.images.load(str(path))
        image.scale(512,288)
        scene.render.image_settings.file_format = 'WEBP'
        scene.render.image_settings.quality = 87
        image.save_render(str(dest))
    image = bpy.data.images.load(str(dest))
    bpy.ops.mesh.primitive_plane_add(size=1, location=(x,.689,2.51), rotation=(pi/2,0,0))
    screen = bpy.context.object
    screen.scale = (1.66,.934,1)
    m = material("fafbfc" if x<0 else "fcfbfa")
    nodes = m.node_tree.nodes
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = image
    m.node_tree.links.new(tex.outputs[0],nodes.get("Principled BSDF").inputs["Base Color"])
    screen.data.materials.append(m)

# Match the transparent wall behind the shelf, pin board and clock in Three.js.
bpy.ops.mesh.primitive_plane_add(size=1, location=(0,1.66,3.9), rotation=(pi/2,0,0))
wall = bpy.context.object
wall.scale = (8,3.4,1)
wall.visible_shadow = wall.visible_diffuse = wall.visible_glossy = False
shade = bpy.data.materials.new("Wall shadow")
nodes, links = shade.node_tree.nodes, shade.node_tree.links
occlusion = nodes.new("ShaderNodeAmbientOcclusion")
occlusion.inputs["Distance"].default_value = .48
fade = nodes.new("ShaderNodeMapRange")
fade.inputs["To Min"].default_value = .72
transparent = nodes.new("ShaderNodeBsdfTransparent")
links.new(occlusion.outputs["AO"],fade.inputs["Value"])
links.new(fade.outputs["Result"],transparent.inputs["Color"])
links.new(transparent.outputs[0],nodes.get("Material Output").inputs["Surface"])
wall.data.materials.append(shade)

scene.render.engine = 'CYCLES'
scene.cycles.samples = 6
scene.cycles.use_denoising = True
scene.world = bpy.data.worlds.new("Skylight")
scene.world.color = (.64,.66,.78)
for p,power in [((-4,-4,8),880),((5,2,6),530)]:
    bpy.ops.object.light_add(type="AREA",location=p)
    light = bpy.context.object
    light.rotation_euler = (Vector((0,0,1.5))-light.location).to_track_quat("-Z","Y").to_euler()
    light.data.energy, light.data.size = power, 5
bpy.ops.object.camera_add(location=(5,-9,6.65))
scene.camera = bpy.context.object
scene.camera.rotation_euler = (Vector((0,0,2))-scene.camera.location).to_track_quat("-Z","Y").to_euler()
scene.camera.data.type = 'ORTHO'
scene.camera.data.ortho_scale = 8.3
scene.render.film_transparent = True
scene.render.resolution_x, scene.render.resolution_y = 1200, 990
scene.render.image_settings.file_format = 'WEBP'
scene.render.image_settings.color_mode = 'RGBA'
scene.render.filepath = str(out/"workspace.webp")
bpy.ops.render.render(write_still=True)
