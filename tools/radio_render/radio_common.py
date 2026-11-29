"""Blender helpers the radio renders share (RADIOS-DESIGN §2.9): viewBox <-> world mapping, meshes from outlines,
physically based materials with authored wear, the museum studio and the one camera.

Runs inside Blender 4.2 LTS in CI only, never on the owner's Mac.
"""
import math
import os

import bmesh
import bpy
import numpy as np
from mathutils import Vector

import radio_geom as G

S = 0.00046          # metres per viewBox unit: the cathedral's 880-unit body is 40.5 cm wide
D = 2.4              # camera distance from the mapping plane (m); lens follows, so the plane maps 1:1
SHEEN = (6.0, 5.0)   # watts of the two reflection cards behind the camera (studio)


class Frame:
    """Maps viewBox (u, v) to world (x, z) on the mapping plane y = ym, and back through the camera."""

    def __init__(self, view, ground_v, ym):
        self.W, self.H = view
        self.ground_v = ground_v
        self.ym = ym
        self.ycam = ym - D
        self.zc = (ground_v - self.H / 2) * S

    def xz(self, u, v):
        return ((u - self.W / 2) * S, (self.ground_v - v) * S)

    def at_depth(self, u, v, y):
        """World (x, z) for a point at depth y that must project onto (u, v)."""
        k = (y - self.ycam) / (self.ym - self.ycam)
        x, z = self.xz(u, v)
        return x * k, self.zc + (z - self.zc) * k

    def uv(self, co):
        """Project a world point to viewBox units through the pinhole."""
        k = (self.ym - self.ycam) / (co[1] - self.ycam)
        x, z = co[0] * k, self.zc + (co[2] - self.zc) * k
        return x / S + self.W / 2, self.ground_v - z / S


def link(ob, coll=None):
    (coll or bpy.context.scene.collection).objects.link(ob)
    return ob


def world_outline(F, pts):
    out = [F.xz(u, v) for u, v in pts]
    # bmesh wants a consistent winding; screen v is flipped to world z, so reverse a clockwise-on-screen outline
    return out if G.area(pts) < 0 else out[::-1]


def prism(name, F, pts, y_front, depth, coll=None):
    """Extrude an outline (viewBox units) from y_front back by depth."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    vs = [bm.verts.new((x, y_front, z)) for x, z in world_outline(F, pts)]
    f = bm.faces.new(vs)
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    moved = [e for e in r["geom"] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=moved, vec=(0, depth, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(me)
    bm.free()
    return link(bpy.data.objects.new(name, me), coll)


def ring(name, F, outer, inner, y_front, depth):
    """The solid between two equal-length outlines (an inlay line, a band)."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    wo, wi = world_outline(F, outer), world_outline(F, inner)
    n = len(wo)
    front_o = [bm.verts.new((x, y_front, z)) for x, z in wo]
    front_i = [bm.verts.new((x, y_front, z)) for x, z in wi]
    back_o = [bm.verts.new((x, y_front + depth, z)) for x, z in wo]
    back_i = [bm.verts.new((x, y_front + depth, z)) for x, z in wi]
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new([front_o[i], front_o[j], front_i[j], front_i[i]])
        bm.faces.new([back_o[j], back_o[i], back_i[i], back_i[j]])
        bm.faces.new([front_o[j], front_o[i], back_o[i], back_o[j]])
        bm.faces.new([front_i[i], front_i[j], back_i[j], back_i[i]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(me)
    bm.free()
    return link(bpy.data.objects.new(name, me))


def tube(name, F, pts, y, radius, closed=False, res=6):
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = radius
    cu.bevel_resolution = res
    cu.use_fill_caps = True
    sp = cu.splines.new("POLY")
    sp.points.add(len(pts) - 1)
    for i, (u, v) in enumerate(pts):
        x, z = F.xz(u, v)
        sp.points[i].co = (x, y, z, 1)
    sp.use_cyclic_u = closed
    return link(bpy.data.objects.new(name, cu))


def bevel(ob, width, segs=4, angle=35, profile=0.5):
    m = ob.modifiers.new("bevel", "BEVEL")
    m.width = width
    m.segments = segs
    m.limit_method = "ANGLE"
    m.angle_limit = math.radians(angle)
    m.profile = profile
    m.use_clamp_overlap = True
    m.harden_normals = False
    return m


def cut(ob, cutters_coll):
    b = ob.modifiers.new("cut", "BOOLEAN")
    b.operation = "DIFFERENCE"
    b.operand_type = "COLLECTION"
    b.collection = cutters_coll
    b.solver = "EXACT"
    b.use_hole_tolerant = True
    for o in cutters_coll.objects:
        o.hide_render = True
        o.hide_viewport = True
        o["cutter"] = True
    return b


def smooth(ob, angle=40):
    for p in ob.data.polygons:
        p.use_smooth = True
    try:
        bpy.context.view_layer.objects.active = ob
        ob.select_set(True)
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle))
        ob.select_set(False)
    except Exception:
        pass


def cutters(name):
    c = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(c)
    return c


# ------------------------------------------------------------------ the knob, turned on a lathe


def knob(name, r_units, depth=0.020, flutes=16, teeth=72, pointer=True):
    """A Bakelite knob centered on its own origin, front face at y = 0, back against the panel at y = depth.

    Knurled skirt, fluted body, domed cap; rotationally symmetric except an optional pointer line, so a sprite
    of it turns true in 2D.
    """
    r = r_units * S
    H = depth
    prof = [  # (radius fraction, y from the front face, surface)
        (1.000, H, "knurl"), (1.000, H - 0.0010, "knurl"), (1.000, H - 0.0034, "knurl"), (0.985, H - 0.0043, "knurl"),
        (0.950, H - 0.0049, "plain"), (0.880, H - 0.0052, "plain"), (0.800, H - 0.0054, "flute"),
        (0.790, H - 0.0068, "flute"), (0.775, 0.0060, "flute"), (0.760, 0.0034, "flute"), (0.730, 0.0018, "flute"),
        (0.680, 0.0009, "plain"), (0.560, 0.00035, "plain"), (0.380, 0.0001, "plain"), (0.180, 0.0, "plain"),
    ]
    N = teeth * 4
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    rings = []
    for f, y, kind in prof:
        row = []
        for k in range(N):
            a = 2 * math.pi * k / N
            m = 1.0
            if kind == "knurl":
                m = 1 - 0.016 * abs(math.sin(a * teeth / 2)) ** 0.7
            elif kind == "flute":
                m = 1 - 0.075 * (0.5 + 0.5 * math.cos(a * flutes)) ** 5
            row.append(bm.verts.new((r * f * m * math.cos(a), y, r * f * m * math.sin(a))))
        rings.append(row)
    for i in range(len(rings) - 1):
        for k in range(N):
            j = (k + 1) % N
            bm.faces.new([rings[i][k], rings[i][j], rings[i + 1][j], rings[i + 1][k]])
    c = bm.verts.new((0, -0.00002, 0))
    for k in range(N):
        bm.faces.new([rings[-1][k], rings[-1][(k + 1) % N], c])
    back = bm.verts.new((0, H, 0))
    for k in range(N):
        bm.faces.new([rings[0][(k + 1) % N], rings[0][k], back])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(me)
    bm.free()
    ob = link(bpy.data.objects.new(name, me))
    for p in me.polygons:
        p.use_smooth = True
    parts = [ob]
    if pointer:
        pm = bpy.data.meshes.new(name + "_ptr")
        bm = bmesh.new()
        w, z0, z1 = r * 0.035, r * 0.22, r * 0.66
        bmesh.ops.create_cube(bm, size=1.0)
        for v in bm.verts:
            v.co.x *= w
            v.co.z = z0 + (v.co.z + 0.5) * (z1 - z0)
            v.co.y = -0.00012 + (v.co.y + 0.5) * 0.0008
        bm.to_mesh(pm)
        bm.free()
        po = link(bpy.data.objects.new(name + "_ptr", pm))
        po.parent = ob
        parts.append(po)
    return ob, parts


# ------------------------------------------------------------------ materials


def node_tree(mat):
    mat.use_nodes = True
    nt = mat.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    return nt


class NT:
    """Small builder over a material's node tree."""

    def __init__(self, name):
        self.mat = bpy.data.materials.new(name)
        self.nt = node_tree(self.mat)
        self.out = self.node("ShaderNodeOutputMaterial")
        self.bs = self.node("ShaderNodeBsdfPrincipled")
        self.link(self.bs.outputs[0], self.out.inputs["Surface"])

    def node(self, kind, **props):
        n = self.nt.nodes.new(kind)
        for k, v in props.items():
            setattr(n, k, v)
        return n

    def link(self, a, b):
        self.nt.links.new(a, b)

    def set(self, sock, v):
        if isinstance(v, (tuple, list)) and len(v) == 3 and sock.type == "RGBA":
            v = tuple(v) + (1.0,)
        if isinstance(v, (int, float, tuple, list)):
            sock.default_value = v
        else:
            self.link(v, sock)

    def math(self, op, a, b=None, clamp=False):
        m = self.node("ShaderNodeMath", operation=op, use_clamp=clamp)
        self.set(m.inputs[0], a)
        if b is not None:
            self.set(m.inputs[1], b)
        return m.outputs[0]

    def mix(self, a, b, fac, blend="MIX"):
        m = self.node("ShaderNodeMix", data_type="RGBA", blend_type=blend, clamp_result=True)
        self.set(m.inputs[0], fac)
        self.set(m.inputs[6], a)
        self.set(m.inputs[7], b)
        return m.outputs[2]

    def ramp(self, src, stops):
        r = self.node("ShaderNodeValToRGB")
        els = r.color_ramp.elements
        els[0].position, els[0].color = stops[0][0], _rgba(stops[0][1])
        els[1].position, els[1].color = stops[-1][0], _rgba(stops[-1][1])
        for pos, col in stops[1:-1]:
            e = els.new(pos)
            e.color = _rgba(col)
        self.link(src, r.inputs["Fac"])
        return r.outputs["Color"]

    def smooth(self, src, lo, hi):
        m = self.node("ShaderNodeMapRange", interpolation_type="SMOOTHSTEP", clamp=True)
        self.set(m.inputs["Value"], src)
        m.inputs["From Min"].default_value = lo
        m.inputs["From Max"].default_value = hi
        return m.outputs["Result"]

    def noise(self, scale, detail=2.0, rough=0.55, w=0.0, coord=None, distortion=0.0):
        """3D noise, in world space unless coord is given. w is a seed: it moves the field by a hashed offset of a
        metre or two (4D noise costs twice as much, and the finish asks for dozens of these)."""
        n = self.node("ShaderNodeTexNoise", noise_dimensions="3D")
        n.inputs["Scale"].default_value = scale
        n.inputs["Detail"].default_value = detail
        n.inputs["Roughness"].default_value = rough
        n.inputs["Distortion"].default_value = distortion
        # world space by default: an unlinked noise would use each object's own bounding box, which stretches it
        # along a long thin part (the base's streaks in R7b) and changes its scale from part to part
        src = coord if coord is not None else self.obj()
        h = lambda k: (math.sin((w + 1.0) * k) * 43758.5453) % 1.0 * 4.0 - 2.0
        sh = self.node("ShaderNodeVectorMath", operation="ADD")
        self.link(src, sh.inputs[0])
        sh.inputs[1].default_value = (h(12.9898), h(78.233), h(37.719))
        self.link(sh.outputs[0], n.inputs["Vector"])
        return n.outputs["Fac"]

    def add(self, *terms, clamp=False):
        out = terms[0]
        for k, t in enumerate(terms[1:]):
            out = self.math("ADD", out, t, clamp=clamp and k == len(terms) - 2)
        return out

    def mul(self, *terms):
        out = terms[0]
        for t in terms[1:]:
            out = self.math("MULTIPLY", out, t)
        return out

    def cracks(self, coord, width, randomness=1.0):
        """1 on the edges of a 2D Voronoi cell pattern over coord (already scaled: one cell per unit), 0 inside."""
        v = self.node("ShaderNodeTexVoronoi", feature="DISTANCE_TO_EDGE", voronoi_dimensions="2D")
        v.inputs["Scale"].default_value = 1.0
        v.inputs["Randomness"].default_value = randomness
        self.link(coord, v.inputs["Vector"])
        return self.math("SUBTRACT", 1.0, self.smooth(v.outputs["Distance"], 0.0, width))

    def lines(self, coord, width, w=0.0):
        """Hairlines along the long axis of a stretched coord: the mid contour of a two-octave noise."""
        n = self.noise(1.0, 1.0, 0.4, w, coord=coord)
        return self.math("SUBTRACT", 1.0, self.smooth(self.math("ABSOLUTE", self.math("SUBTRACT", n, 0.5)), 0.0, width))

    def geo(self):
        if not hasattr(self, "_geo"):
            self._geo = self.node("ShaderNodeNewGeometry")
        return self._geo

    def obj(self):
        """World position: every cabinet part is modeled in world coordinates, so this is the radio's own space."""
        return self.geo().outputs["Position"]

    def sep(self, vec):
        s = self.node("ShaderNodeSeparateXYZ")
        self.link(vec, s.inputs[0])
        return s.outputs

    def comb(self, x, y, z):
        c = self.node("ShaderNodeCombineXYZ")
        for i, v in enumerate((x, y, z)):
            self.set(c.inputs[i], v)
        return c.outputs[0]

    def image(self, path, vec, noncolor=False, ext="MIRROR", interp="Cubic"):
        im = self.node("ShaderNodeTexImage", extension=ext, interpolation=interp)
        im.image = bpy.data.images.load(path, check_existing=True)
        if noncolor:
            im.image.colorspace_settings.name = "Non-Color"
        self.link(vec, im.inputs["Vector"])
        return im


def _rgba(c):
    if isinstance(c, (int, float)):
        return (c, c, c, 1)
    return tuple(c) + (1,) * (4 - len(c))


def write_mask(name, arr):
    """An (H, W, 4) float array in [0, 1], row 0 at the top, as an in-memory float image read as data."""
    h, w, _ = arr.shape
    img = bpy.data.images.new(name, w, h, alpha=True, float_buffer=True)
    img.colorspace_settings.name = "Non-Color"
    img.alpha_mode = "CHANNEL_PACKED"
    img.pixels.foreach_set(np.ascontiguousarray(arr[::-1]).astype(np.float32).ravel())
    img.update()
    return img


# ------------------------------------------------------------------ value noise in numpy (wear masks)


def vnoise(shape, cell, rng):
    h, w = shape
    gh, gw = int(h / cell) + 3, int(w / cell) + 3
    g = rng.random((gh, gw)).astype(np.float32)
    ys = np.arange(h) / cell
    xs = np.arange(w) / cell
    y0 = ys.astype(int)
    x0 = xs.astype(int)
    fy = (ys - y0)[:, None]
    fx = (xs - x0)[None, :]
    fy = fy * fy * (3 - 2 * fy)
    fx = fx * fx * (3 - 2 * fx)
    a = g[y0][:, x0]
    b = g[y0][:, x0 + 1]
    c = g[y0 + 1][:, x0]
    d = g[y0 + 1][:, x0 + 1]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


def fbm(shape, cell, rng, octaves=4, gain=0.5):
    out = np.zeros(shape, np.float32)
    amp, tot = 1.0, 0.0
    for _ in range(octaves):
        out += amp * vnoise(shape, max(1.0, cell), rng)
        tot += amp
        amp *= gain
        cell /= 2.0
    return out / tot


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


# ------------------------------------------------------------------ studio and camera


def area_light(name, loc, power, size, color=(1, 1, 1), target=(0, 0, 0.22), shape="SQUARE", size_y=None):
    ld = bpy.data.lights.new(name, "AREA")
    ld.energy = power
    ld.shape = shape
    ld.size = size
    if size_y:
        ld.size_y = size_y
    ld.color = color
    ob = link(bpy.data.objects.new(name, ld))
    ob.location = loc
    d = Vector(target) - Vector(loc)
    ob.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    return ob


def studio(F, hdri, target_z):
    """A seamless grey sweep, a museum softbox from the upper left, a cool fill, a top light and a rim."""
    sweep = bpy.data.meshes.new("sweep")
    bm = bmesh.new()
    back = 1.2
    prof = [(y, 0.0) for y in (-4.0, back - 0.6)]
    for i in range(1, 16):
        a = math.pi / 2 * i / 16
        prof.append((back - 0.6 + 0.6 * math.sin(a), 0.6 - 0.6 * math.cos(a)))
    prof += [(back, 0.6), (back, 4.0)]
    row0 = [bm.verts.new((-4, y, z)) for y, z in prof]
    row1 = [bm.verts.new((4, y, z)) for y, z in prof]
    for i in range(len(prof) - 1):
        bm.faces.new([row0[i], row0[i + 1], row1[i + 1], row1[i]])
    bm.to_mesh(sweep)
    bm.free()
    sweep_ob = link(bpy.data.objects.new("sweep", sweep))
    for p in sweep.polygons:
        p.use_smooth = True
    sm = bpy.data.materials.new("sweep")
    sm.use_nodes = True
    p = sm.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (0.16, 0.16, 0.155, 1)
    p.inputs["Roughness"].default_value = 0.92
    sweep.materials.append(sm)

    t = (0, F.ym, target_z)
    # one soft key, close and to the upper left, so the light falls off across the front and down to the base
    area_light("key", (-1.0, F.ym - 0.8, 1.05), 54, 0.75, (1.0, 0.95, 0.88), t)
    area_light("fill", (1.4, F.ym - 1.25, 0.45), 2.0, 1.8, (0.90, 0.94, 1.0), t)
    area_light("top", (0.15, F.ym + 0.25, 1.7), 26, 1.0, (1, 1, 1), t)
    area_light("rim", (0.9, F.ym + 0.9, 0.9), 20, 0.6, (1.0, 0.97, 0.92), t)
    # what the finish reflects: two dim round cards behind the camera, up and to the left. A flat front seen
    # straight on mirrors only what is beside the lens, so without these the lacquer shows no sheen at all;
    # with them it carries a veil that fades toward the lower right and shows every smudge, check and rubbed patch
    zc = F.zc
    for nm, loc, power, dia in (("sheen", (-0.70, F.ycam - 0.30, zc + 0.70), SHEEN[0], 1.5),
                                ("sheen_wide", (-0.50, F.ycam - 0.30, zc + 0.60), SHEEN[1], 2.6)):
        ob = area_light(nm, loc, power, dia, (1.0, 0.97, 0.93), (loc[0] * 0.2, F.ym, zc + (loc[2] - zc) * 0.2), shape="DISK")
        ob.visible_camera = False

    world = bpy.data.worlds.new("w")
    bpy.context.scene.world = world
    world.use_nodes = True
    wn = world.node_tree
    env = wn.nodes.new("ShaderNodeTexEnvironment")
    env.image = bpy.data.images.load(hdri)
    wn.links.new(env.outputs["Color"], wn.nodes["Background"].inputs["Color"])
    wn.nodes["Background"].inputs["Strength"].default_value = 0.08
    return sweep_ob


def camera(F, w_px, h_px):
    cd = bpy.data.cameras.new("cam")
    cd.sensor_fit = "HORIZONTAL"
    cd.sensor_width = 36.0
    cd.lens = 36.0 * D / (F.W * S)
    # the frame's center is viewBox (W/2, h_units/2), where h_units follows the pixel height
    h_units = h_px * F.W / w_px
    cam = link(bpy.data.objects.new("cam", cd))
    cam.location = (0.0, F.ycam, (F.ground_v - h_units / 2) * S)
    cam.rotation_euler = (math.pi / 2, 0, 0)
    bpy.context.scene.camera = cam
    sc = bpy.context.scene
    sc.render.resolution_x = w_px
    sc.render.resolution_y = h_px
    sc.render.resolution_percentage = 100
    F.zc = cam.location.z
    return cam


def render_settings(samples):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = samples
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.01
    sc.cycles.use_denoising = True
    try:
        sc.cycles.denoiser = "OPENIMAGEDENOISE"
    except Exception:
        pass
    sc.cycles.max_bounces = 6
    sc.cycles.diffuse_bounces = 3
    sc.cycles.glossy_bounces = 3
    sc.cycles.transmission_bounces = 6
    sc.cycles.transparent_max_bounces = 8
    sc.cycles.sample_clamp_indirect = 8.0
    sc.cycles.seed = 7
    sc.view_settings.view_transform = "AgX"
    try:
        sc.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        pass
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.render.image_settings.color_depth = "16"


def strip(name, F, outer, inner, y_front, depth):
    """An open band between two equal-length polylines (an inlaid line that stops at the base)."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    wo, wi = [F.xz(u, v) for u, v in outer], [F.xz(u, v) for u, v in inner]
    n = len(wo)
    fo = [bm.verts.new((x, y_front, z)) for x, z in wo]
    fi = [bm.verts.new((x, y_front, z)) for x, z in wi]
    bo = [bm.verts.new((x, y_front + depth, z)) for x, z in wo]
    bi = [bm.verts.new((x, y_front + depth, z)) for x, z in wi]
    for i in range(n - 1):
        j = i + 1
        bm.faces.new([fo[i], fo[j], fi[j], fi[i]])
        bm.faces.new([fo[j], fo[i], bo[i], bo[j]])
        bm.faces.new([fi[i], fi[j], bi[j], bi[i]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(me)
    bm.free()
    return link(bpy.data.objects.new(name, me))


def slab(name, F, outer, holes, y_center, half, bevel_r, res=4):
    """A flat slab with holes, as a filled 2D curve: the curve's even-odd fill cuts every hole cleanly (no boolean),
    and its bevel rounds every edge, the holes' too. Stands in the XZ plane, faces -Y, centered at y_center."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "2D"
    cu.fill_mode = "BOTH"
    cu.extrude = max(0.0, half - bevel_r)
    cu.bevel_depth = bevel_r
    cu.bevel_resolution = res
    cu.offset = -bevel_r
    for pts in [outer] + list(holes):
        sp = cu.splines.new("POLY")
        sp.points.add(len(pts) - 1)
        for i, (u, v) in enumerate(pts):
            x, z = F.xz(u, v)
            sp.points[i].co = (x, z, 0, 1)
        sp.use_cyclic_u = True
        sp.use_smooth = True
    ob = link(bpy.data.objects.new(name, cu))
    ob.rotation_euler = (math.pi / 2, 0, 0)
    ob.location = (0, y_center, 0)
    return ob
