# Rendus photo-réalistes d'un article (Blender / Cycles), à partir de son fichier STL.
# Usage : blender -b -P scripts/rendus/scene.py -- <stl> <sortie_dossier> <slug> <couleur_hex> <nom_couleur> [plans]
# Images : <sortie>/<slug>-<nom_couleur>-<plan>.webp. Lancer tous les articles : node scripts/rendus/tout.mjs
# Plans : packshot, bureau, casque (séparés par des virgules). Unités : mètres (STL en mm × 0,001).
import bpy, bmesh, sys, math, os
from mathutils import Matrix, Vector

argv = sys.argv[sys.argv.index("--") + 1 :]
STL, OUT, SLUG, COLOR, CKEY = argv[0], argv[1], argv[2], argv[3], argv[4]
SHOTS = (argv[5] if len(argv) > 5 else "packshot,bureau").split(",")
SIZE = int(os.environ.get("RENDU_TAILLE", "1200"))
SAMPLES = int(os.environ.get("RENDU_ECHANTILLONS", "160"))


def hex_rgb(h):
    h = h.lstrip("#")
    srgb = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb) + (1,)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for backend in ("HIP", "OPTIX", "CUDA", "METAL", "ONEAPI"):
        try:
            prefs.compute_device_type = backend
            prefs.get_devices()
            gpus = [d for d in prefs.devices if d.type != "CPU"]
            if gpus:
                for d in prefs.devices:
                    d.use = d.type != "CPU"
                sc.cycles.device = "GPU"
                print("Rendu sur", backend, [d.name for d in gpus])
                break
        except Exception:
            pass
    sc.cycles.samples = SAMPLES
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 8
    sc.render.resolution_x = sc.render.resolution_y = SIZE
    sc.render.image_settings.file_format = "WEBP"
    sc.render.image_settings.quality = 88
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    return sc


def mat(name, color, rough=0.5, metal=0.0, coat=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = color
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Coat Weight"].default_value = coat
    return m


def node(m, kind, loc=(0, 0)):
    n = m.node_tree.nodes.new(kind)
    n.location = loc
    return n


def link(m, a, b):
    m.node_tree.links.new(a, b)


# PLA imprimé : légèrement satiné, avec les fines lignes de couches (0,2 mm) en relief.
def pla(color):
    m = mat("PLA", hex_rgb(color), rough=0.42)
    b = m.node_tree.nodes["Principled BSDF"]
    tc = node(m, "ShaderNodeTexCoord", (-900, 0))
    sep = node(m, "ShaderNodeSeparateXYZ", (-700, 0))
    link(m, tc.outputs["Object"], sep.inputs[0])
    wave = node(m, "ShaderNodeMath", (-500, 0))
    wave.operation = "MULTIPLY"
    wave.inputs[1].default_value = 2 * math.pi / 0.0002
    link(m, sep.outputs["Z"], wave.inputs[0])
    sin = node(m, "ShaderNodeMath", (-300, 0))
    sin.operation = "SINE"
    link(m, wave.outputs[0], sin.inputs[0])
    bump = node(m, "ShaderNodeBump", (-100, -200))
    bump.inputs["Strength"].default_value = 0.08
    bump.inputs["Distance"].default_value = 0.00004
    link(m, sin.outputs[0], bump.inputs["Height"])
    link(m, bump.outputs["Normal"], b.inputs["Normal"])
    return m


# Bois (noyer / chêne) procédural : veines étirées + nœuds, vernis mat.
def wood(dark=True):
    base = (0.16, 0.075, 0.035, 1) if dark else (0.42, 0.24, 0.12, 1)
    vein = (0.07, 0.03, 0.012, 1) if dark else (0.22, 0.11, 0.05, 1)
    m = mat("Bois", base, rough=0.48, coat=0.15)
    b = m.node_tree.nodes["Principled BSDF"]
    tc = node(m, "ShaderNodeTexCoord", (-1200, 0))
    mp = node(m, "ShaderNodeMapping", (-1000, 0))
    mp.inputs["Scale"].default_value = (0.35, 6.0, 1.0)
    link(m, tc.outputs["Object"], mp.inputs[0])
    noise = node(m, "ShaderNodeTexNoise", (-800, 0))
    noise.inputs["Scale"].default_value = 3.0
    noise.inputs["Detail"].default_value = 8.0
    noise.inputs["Distortion"].default_value = 3.5
    link(m, mp.outputs[0], noise.inputs["Vector"])
    w = node(m, "ShaderNodeTexWave", (-600, 0))
    w.wave_type = "RINGS"
    w.inputs["Scale"].default_value = 16.0
    w.inputs["Distortion"].default_value = 9.0
    w.inputs["Detail"].default_value = 4.0
    link(m, noise.outputs["Color"], w.inputs["Vector"])
    ramp = node(m, "ShaderNodeValToRGB", (-350, 0))
    ramp.color_ramp.elements[0].color = vein
    ramp.color_ramp.elements[1].color = base
    ramp.color_ramp.elements[0].position = 0.25
    link(m, w.outputs["Fac"], ramp.inputs[0])
    link(m, ramp.outputs[0], b.inputs["Base Color"])
    bump = node(m, "ShaderNodeBump", (-150, -250))
    bump.inputs["Strength"].default_value = 0.12
    link(m, w.outputs["Fac"], bump.inputs["Height"])
    link(m, bump.outputs["Normal"], b.inputs["Normal"])
    return m


def plaster(color=(0.62, 0.6, 0.56, 1)):
    m = mat("Mur", color, rough=0.95)
    b = m.node_tree.nodes["Principled BSDF"]
    n = node(m, "ShaderNodeTexNoise", (-500, -200))
    n.inputs["Scale"].default_value = 180
    n.inputs["Detail"].default_value = 12
    bump = node(m, "ShaderNodeBump", (-200, -200))
    bump.inputs["Strength"].default_value = 0.04
    link(m, n.outputs["Fac"], bump.inputs["Height"])
    link(m, bump.outputs["Normal"], b.inputs["Normal"])
    return m


def leather():
    m = mat("Similicuir", (0.018, 0.018, 0.02, 1), rough=0.55)
    b = m.node_tree.nodes["Principled BSDF"]
    v = node(m, "ShaderNodeTexVoronoi", (-500, -200))
    v.inputs["Scale"].default_value = 900
    bump = node(m, "ShaderNodeBump", (-200, -200))
    bump.inputs["Strength"].default_value = 0.25
    link(m, v.outputs["Distance"], bump.inputs["Height"])
    link(m, bump.outputs["Normal"], b.inputs["Normal"])
    return m


def smooth(o, bevel=0.0, sub=0):
    bpy.context.view_layer.objects.active = o
    if bevel:
        md = o.modifiers.new("Bevel", "BEVEL")
        md.width = bevel
        md.segments = 3
        md.limit_method = "ANGLE"
    if sub:
        md = o.modifiers.new("Sub", "SUBSURF")
        md.levels = md.render_levels = sub
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def box(name, size, loc, material, bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(material)
    return smooth(o, bevel)


def cyl(name, r, depth, loc, material, rot=(0, 0, 0), bevel=0.0, verts=96):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc, rotation=rot)
    o = bpy.context.object
    o.name = name
    o.data.materials.append(material)
    return smooth(o, bevel)


def torus(name, R, r, loc, material, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=96, minor_segments=32, location=loc, rotation=rot)
    o = bpy.context.object
    o.name = name
    o.data.materials.append(material)
    return smooth(o)


def import_product(color):
    bpy.ops.wm.stl_import(filepath=STL)
    o = bpy.context.selected_objects[0]
    o.name = "Article"
    o.data = o.data.copy()
    # STL : sommets en double et normales parfois inversées (arêtes noires au rendu). On répare.
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0001)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()
    o.data.transform(Matrix.Scale(0.001, 4))
    xs = [v.co for v in o.data.vertices]
    lo = Vector((min(v.x for v in xs), min(v.y for v in xs), min(v.z for v in xs)))
    hi = Vector((max(v.x for v in xs), max(v.y for v in xs), max(v.z for v in xs)))
    o.data.transform(Matrix.Translation(-Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))))
    o.location = (0, 0, 0)
    dims = hi - lo
    bpy.context.view_layer.objects.active = o
    # Pièce faite de plusieurs blocs qui se chevauchent (organiseur…) : on la fond en un seul volume.
    bm = bmesh.new()
    bm.from_mesh(o.data)
    parts, seen = 0, set()
    for v in bm.verts:
        if v.index in seen:
            continue
        parts += 1
        stack = [v]
        while stack:
            x = stack.pop()
            if x.index in seen:
                continue
            seen.add(x.index)
            stack.extend(e.other_vert(x) for e in x.link_edges)
    bm.free()
    if parts > 1:
        rm = o.modifiers.new("Fusion", "REMESH")
        rm.mode = "VOXEL"
        rm.voxel_size = max(dims) / 700
        bpy.ops.object.modifier_apply(modifier=rm.name)
    o.data.materials.append(pla(color))
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(30))
    return o, dims


# Tube en arc dans le plan XZ (centre à la hauteur cz), section ovale : rw dans le plan, rd en profondeur.
def arch(name, R, rw, rd, cz, a0, a1, material, sub=0, n=96, m=24):
    verts, faces = [], []
    for i in range(n + 1):
        a = a0 + (a1 - a0) * i / n
        cx, cz_ = math.cos(a), math.sin(a)
        for j in range(m):
            b = 2 * math.pi * j / m
            r = R + rw * math.cos(b)
            verts.append((r * cx, rd * math.sin(b), cz + r * cz_))
    for i in range(n):
        for j in range(m):
            k = i * m + j
            faces.append((k, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j))
    faces.append(tuple(range(m))[::-1])
    faces.append(tuple(n * m + j for j in range(m)))
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    me.materials.append(material)
    return smooth(o, sub=sub)


# Casque audio posé sur le crochet en arc (sommet du crochet à la hauteur h).
def headset(h):
    shell = mat("Coque", (0.02, 0.02, 0.022, 1), rough=0.62)
    metal = mat("Metal", (0.6, 0.6, 0.62, 1), rough=0.22, metal=1.0)
    pad = leather()
    R, t = 0.088, 0.007
    cz = h + t - R + 0.0012
    # Arceau : bande en arc (section ovale), coussin en similicuir dessous.
    arch("Arceau", R, t, 0.019, cz, 0, math.pi, shell, sub=1)
    arch("CoussinArceau", R - t - 0.0045, 0.005, 0.017, cz, math.radians(38), math.radians(142), pad, sub=1)
    for s in (-1, 1):
        box("Glissiere", (0.005, 0.012, 0.05), (s * R, 0, cz - 0.026), metal, bevel=0.0015)
        cyl("Pivot", 0.006, 0.012, (s * R, 0, cz - 0.052), metal, rot=(0, math.pi / 2, 0))
        cup = cyl("Ecouteur", 0.043, 0.032, (s * (R - 0.004), 0, cz - 0.098), shell, rot=(0, math.pi / 2, 0), bevel=0.008)
        cup.scale = (1.12, 0.92, 1)
        cyl("Logo", 0.03, 0.0008, (s * (R + 0.0122), 0, cz - 0.098), metal, rot=(0, math.pi / 2, 0))
        p = torus("Coussinet", 0.031, 0.0125, (s * (R - 0.03), 0, cz - 0.098), pad, rot=(0, math.pi / 2, 0))
        p.scale = (1.12, 0.92, 1)
        smooth(p, sub=1)


def area(name, loc, target, size, power, color=(1, 1, 1)):
    bpy.ops.object.light_add(type="AREA", location=loc)
    l = bpy.context.object
    l.name = name
    l.data.shape = "RECTANGLE"
    l.data.size, l.data.size_y = size
    l.data.energy = power
    l.data.color = color
    d = Vector(target) - Vector(loc)
    l.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    return l


def world(strength=0.6, hdri="interior.exr", visible=False):
    w = bpy.data.worlds.new("Monde")
    bpy.context.scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    env = nt.nodes.new("ShaderNodeTexEnvironment")
    env.image = bpy.data.images.load(os.path.join(bpy.utils.system_resource("DATAFILES"), "studiolights", "world", hdri))
    bg = nt.nodes["Background"]
    bg.inputs["Strength"].default_value = strength
    nt.links.new(env.outputs["Color"], bg.inputs["Color"])
    w.cycles_visibility.camera = visible


def camera(loc, target, lens=70, focus=None, fstop=None):
    bpy.ops.object.camera_add(location=loc)
    c = bpy.context.object
    c.data.lens = lens
    d = Vector(target) - Vector(loc)
    c.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    if focus is not None:
        c.data.dof.use_dof = True
        c.data.dof.focus_distance = focus
        c.data.dof.aperture_fstop = fstop
    bpy.context.scene.camera = c
    return c


# Fond studio : sol et fond blanc cassé, même matière (l'arête se perd dans le flou de la lumière).
def studio_set():
    light = sum(hex_rgb(COLOR)[:3]) / 3 > 0.5
    m = mat("Fond", (0.3, 0.295, 0.285, 1) if light else (0.8, 0.79, 0.77, 1), rough=0.9)
    box("Sol", (8, 8, 0.01), (0, 0, -0.005), m)
    box("FondMur", (8, 0.01, 4), (0, -1.6, 2), m)
    world(0.15, "studio.exr")


def desk_set(dims, props=True):
    top = box("Plateau", (2.4, 1.2, 0.03), (0, 0.25, -0.015), wood(dark=True), bevel=0.003)
    wall = box("Mur", (6, 0.05, 3), (0, -0.55, 1.5), plaster())
    # Fenêtre hors champ à gauche : grande lumière chaude, plus un rebond doux à droite.
    area("Fenetre", (-1.6, 0.6, 1.1), (0, 0, 0.12), (1.4, 1.8), 220, (1.0, 0.95, 0.88))
    area("Rebond", (1.4, 1.0, 0.7), (0, 0, 0.1), (1.5, 1.5), 25, (0.9, 0.95, 1.0))
    world(0.12, "interior.exr")
    if not props:
        return
    # Écran et clavier en arrière-plan (flous à l'image), mug, plante, carnet.
    dark = mat("PlastiqueNoir", (0.02, 0.02, 0.022, 1), rough=0.35)
    screen = mat("Ecran", (0.01, 0.01, 0.012, 1), rough=0.1)
    em = screen.node_tree.nodes["Principled BSDF"]
    em.inputs["Emission Color"].default_value = (0.35, 0.45, 0.6, 1)
    em.inputs["Emission Strength"].default_value = 0.25
    box("Ecran", (0.62, 0.025, 0.36), (0.18, -0.38, 0.34), dark, bevel=0.004)
    box("Dalle", (0.6, 0.002, 0.34), (0.18, -0.366, 0.34), screen)
    box("Pied", (0.05, 0.05, 0.16), (0.18, -0.4, 0.08), dark, bevel=0.004)
    box("Socle", (0.22, 0.16, 0.008), (0.18, -0.38, 0.004), dark, bevel=0.003)
    kb = box("Clavier", (0.36, 0.12, 0.018), (0.3, 0.02, 0.009), mat("Clavier", (0.75, 0.74, 0.72, 1), rough=0.5), bevel=0.003)
    kb.rotation_euler.z = math.radians(-6)
    ceramic = mat("Ceramique", (0.85, 0.83, 0.79, 1), rough=0.18)
    cyl("Mug", 0.042, 0.095, (-dims.x / 2 - 0.12, 0.06, 0.0475), ceramic, bevel=0.003)
    cyl("Cafe", 0.039, 0.002, (-dims.x / 2 - 0.12, 0.06, 0.082), mat("Cafe", (0.05, 0.025, 0.012, 1), rough=0.05))
    pot = cyl("Pot", 0.06, 0.11, (-0.42, -0.3, 0.055), mat("Pot", (0.55, 0.3, 0.2, 1), rough=0.8), bevel=0.005)
    leaf = mat("Feuille", (0.05, 0.16, 0.05, 1), rough=0.55)
    for i in range(14):
        a = i * 2.39
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.05, location=(-0.42 + math.cos(a) * 0.05, -0.3 + math.sin(a) * 0.05, 0.16 + (i % 5) * 0.035))
        lf = bpy.context.object
        lf.scale = (1.0, 0.35, 0.12)
        lf.rotation_euler = (math.radians(35), 0, a)
        lf.data.materials.append(leaf)
        smooth(lf)
    nb = box("Carnet", (0.148, 0.21, 0.012), (dims.x / 2 + 0.16, 0.14, 0.006), mat("Couverture", (0.06, 0.12, 0.1, 1), rough=0.7), bevel=0.002)
    nb.rotation_euler.z = math.radians(18)


def render(name):
    bpy.context.scene.render.filepath = os.path.join(OUT, f"{SLUG}-{CKEY}-{name}.webp")
    bpy.ops.render.render(write_still=True)
    print("Image :", bpy.context.scene.render.filepath)


# Cadrage : la pièce (et le casque s'il y en a un) remplit l'image, vue de trois quarts.
# Pièce plate (organiseur, clips…) : vue plus plongeante.
def frame(dims, lens, focus=False, extra=0.0, side=1):
    r = max(0.5 * dims.length, extra)
    flat = dims.z < 0.6 * max(dims.x, dims.y)
    fov = 2 * math.atan(18 / lens)
    dist = r / math.sin(fov / 2) * 1.12
    elev = math.radians(38 if flat else 16)
    az = math.radians(28) * side
    target = Vector((0, 0, dims.z * (0.35 if flat else 0.48)))
    loc = target + Vector((math.sin(az) * math.cos(elev), math.cos(az) * math.cos(elev), math.sin(elev))) * dist
    c = camera(tuple(loc), tuple(target), lens=lens, focus=dist if focus else None, fstop=max(2.8, min(5.6, dist * 6)))
    c.data.clip_start = dist * 0.02
    c.data.clip_end = 50


for shot in SHOTS:
    reset()
    product, dims = import_product(COLOR)
    h = dims.z
    casque = SLUG == "support-casque"
    if shot == "packshot":
        studio_set()
        if casque:
            headset(h)
        area("Cle", (-0.9, 0.9, 1.0), (0, 0, h / 2), (1.2, 1.2), 70)
        area("Contre", (0.8, -0.6, 0.9), (0, 0, h / 2), (1.0, 0.6), 45)
        area("Remplissage", (1.0, 1.2, 0.4), (0, 0, h / 2), (1.5, 1.5), 15)
        frame(dims, 85, extra=0.12 if casque else 0.0)
    elif shot == "bureau":
        desk_set(dims)
        frame(dims, 75, focus=True)
    elif shot == "casque":
        desk_set(dims)
        headset(h)
        frame(dims, 70, focus=True, extra=0.125, side=-1)
    render(shot)
