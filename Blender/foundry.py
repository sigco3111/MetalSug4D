"""Generate editable, metrically scaled art for the outpost, and a WebGL mesh pack.
Blender 5.x, background or Text Editor. Run in factory startup, not an open project.
"""
import os, sys, math, struct, random, json, time
import bpy, bmesh
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
from math import sin, cos, tau, pi, sqrt
from pathlib import Path

DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(DIR))
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
rng = random.Random(571)
R = rng.uniform
swatches, modules = {}, {}
# Helpers accept (forward, up, right) in metres. Blender is right-handed Z-up.
def blender(p):
    return Vector((p[0], -p[2], p[1]))
def game(p):
    return (p.x, p.z, -p.y)
def linear(c):
    return c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
def paint(label, hx, metal=0., rough=.86):
    col = bytes.fromhex(hx)
    mat = bpy.data.materials.new(label)
    mat.diffuse_color = tuple(linear(x/255) for x in col) + (1.,)
    mat.use_nodes = True
    b = mat.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = mat.diffuse_color
    mat.metallic = b.inputs['Metallic'].default_value = metal
    mat.roughness = b.inputs['Roughness'].default_value = rough
    swatches[mat] = (*col,round(255*metal),round(255*rough))
    return mat
ox = paint("Blued steel",'343332',.76,.36)
steel = paint("Polished edges",'9b9382',.77,.33)
iron = paint("Manganese steel",'53504b',.72,.5)
black = paint("Graphite",'191919',.32,.45)
olive = paint("Baked enamel",'686850',.45,.48)
olive2 = paint("Dust olive",'817b5d',.38,.57)
dark = paint("Oxide undercoat",'454638',.45,.56)
rust = paint("Rain oxidation",'864928',.42,.72)
bronze = paint("Bearing bronze",'a27b43',.64,.45)
brass = paint("Cartridge",'d19743',.78,.32)
copper = paint("Drawn copper",'b4693c',.7,.38)
cream = paint("Service paint",'d5c9a5',.14,.63)
stone = paint("Spalled cement",'867969')
cap = paint("Pale stone coping",'a79982')
wood = paint("Smoked pine",'614834')
brick = [paint('Kiln brick %02d'%i, v) for i,v in enumerate(['88533b','9d6244','774330','744838','ab704f','8a5e47','774c38'])]
shale = paint("Slate",'504e47',.13,.65)
roof = paint("Galvanized roofing",'706d65',.51,.56)
char = paint("Carbonised timber",'302921')
glass = [paint("Sooted glass %02d"%i,v,.32,.23) for i,v in enumerate(['292f31','454a48','222426','434748','647074'])]
leather = paint('Oil tanned leather','482e19',0,.64)
saddle = paint('Reinforced hides','775032',0,.71)
khaki = paint('Cotton duck','796143',0,.95)
def part(key, shift=(0,0,0)):
    global collection, offset
    collection = bpy.data.collections.new(key)
    scene.collection.children.link(collection)
    modules[key] = collection
    offset = blender(shift)
class Solid:
    def __init__(self, name, bevel=0, segments=2, smooth=False):
        self.name, self.bevel, self.segments, self.smooth = name,bevel,segments,smooth
        self.v, self.faces, self.mat = [], [], []
    def add(self, points, faces, mat):
        start=len(self.v)
        self.v.extend(blender(p) for p in points)
        self.faces.extend(tuple(i+start for i in f) for f in faces)
        self.mat.extend([mat]*len(faces))
    def rows(self, rings, mat, close=True):
        n=len(rings[0])
        faces=[]
        for i in range(len(rings)-1):
            for k in range(n):
                j=(k+1)%n
                faces.append((i*n+k,i*n+j,i*n+j+n,i*n+k+n))
        if close:
            faces.extend([tuple(reversed(range(n))), tuple(range((len(rings)-1)*n,len(rings)*n))])
        self.add([a for row in rings for a in row],faces,mat)
    def prism(self, poly, z, depth, mat):
        self.rows([[(x,y,d) for x,y in poly] for d in (z-depth*.5,z+depth*.5)],mat)
    def box(self, p, size, mat, angles=(0,0,0)):
        x,y,z=[f*.5 for f in size]
        m=Matrix.Translation(Vector(p))
        for axis,a in zip('XYZ',angles):
            if a: m=m @ Matrix.Rotation(a,4,axis)
        self.rows([[m@Vector((i*x,j*y,k*z)) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]] for k in (-1,1)],mat)
    def rod(self,p,q,r,mat,n=12,r2=None):
        a,b=Vector(p),Vector(q)
        u=(b-a).normalized()
        t=u.orthogonal().normalized()
        v=u.cross(t)
        self.rows([[center+rad*(cos(tau*i/n)*t+sin(tau*i/n)*v) for i in range(n)] for center,rad in [(a,r),(b,r if r2==None else r2)]],mat)
    def lathe(self,p,q,profile,mat,n=24):
        a,b=Vector(p),Vector(q)
        u=(b-a).normalized()
        t=u.orthogonal().normalized()
        v=u.cross(t)
        self.rows([[a+(b-a)*x+r*(cos(tau*i/n)*t+sin(tau*i/n)*v) for i in range(n)] for x,r in profile],mat)
    def hose(self, path, r, mat, n=9):
        path=list(map(Vector,path))
        rings=[]
        for i,p in enumerate(path):
            d=(path[min(i+1,len(path)-1)]-path[max(i-1,0)]).normalized()
            if i==0: t=d.orthogonal().normalized()
            v=d.cross(t).normalized()
            t=v.cross(d)
            rings.append([p+r*(cos(tau*j/n)*t+sin(tau*j/n)*v) for j in range(n)])
        self.rows(rings,mat)
    def bake(self):
        mesh=bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.v,[],self.faces)
        slots=list(dict.fromkeys(self.mat))
        for m in slots: mesh.materials.append(m)
        for p,m in zip(mesh.polygons,self.mat):
            p.material_index=slots.index(m)
            p.use_smooth=self.smooth
        edit=bmesh.new()
        edit.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(edit, faces=list(edit.faces))
        # Explicit hard edges preserve the profile of bores and flat end caps.
        if self.smooth:
            for edge in edit.edges:
                if edge.is_manifold and edge.calc_face_angle(0)>.9: edge.smooth=False
        edit.to_mesh(mesh)
        edit.free()
        mesh.update()
        uv=mesh.uv_layers.new(name="Workshop metres")
        for poly in mesh.polygons:
            dominant=max(range(3),key=lambda j:abs(poly.normal[j]))
            for li in poly.loop_indices:
                v=mesh.vertices[mesh.loops[li].vertex_index].co
                uv.data[li].uv=(v[1] if dominant==0 else v[0],v[1] if dominant==2 else v[2])
        ob=bpy.data.objects.new(self.name,mesh)
        collection.objects.link(ob)
        ob.location=offset
        if self.bevel:
            mod=ob.modifiers.new('Machined radius','BEVEL')
            mod.width, mod.segments = self.bevel,self.segments
            mod.limit_method='ANGLE'
            mod.angle_limit=.62
            mod.harden_normals=True
            mod.use_clamp_overlap=True
            normals=ob.modifiers.new('Weighted flats','WEIGHTED_NORMAL')
            normals.keep_sharp=True
        return ob

def save_assets():
    bpy.context.view_layer.update()
    deps=bpy.context.evaluated_depsgraph_get()
    stream=bytearray(b'FDR1')
    manifest={}
    for key,c in [*modules.items(),('MillFar',modules['Mill'])]:
        # Use exactly the same silhouette for the far version. Skip rubble,
        # drain pipes under 15 cm and sub-pixel bevels on the stonework.
        if key=='MillFar':
            meshes=[ob.data for ob in c.objects if not ob.name.startswith('Loose brick')]
        else:
            meshes=[ob.evaluated_get(deps).data for ob in c.objects]
        raw,faces=[],[]
        for m in meshes:
            off=len(raw)
            raw.extend(v.co.copy() for v in m.vertices)
            faces.extend(tuple(off+i for i in p.vertices) for p in m.polygons)
        tree=BVHTree.FromPolygons(raw,faces)
        # Short hemisphere samples baked in model space. Self-occlusion stays
        # attached to each rotating subassembly even in the low graphics tier.
        extent=max(abs(v) for p in raw for v in p)
        unit=extent/32760
        length=min(.85,extent*.19)
        eps=max(.00007,length*.003)
        verts,indices,cache=bytearray(),[],{}
        for m in meshes:
            m.calc_loop_triangles()
            nrm=m.corner_normals
            for tri in m.loop_triangles:
                mat=m.materials[tri.material_index].original
                col=swatches[mat]
                if mat.name.startswith('Kiln brick'):
                    col=(*col[:3],1,col[4])
                for loop in tri.loops:
                    p=m.vertices[m.loops[loop].vertex_index].co
                    n=nrm[loop].vector
                    pos=tuple(round(x/unit) for x in game(p))
                    normal=tuple(round(x*127) for x in game(n))
                    idx=cache.get((pos,normal,col))
                    if idx==None:
                        idx=len(cache)
                        cache[(pos,normal,col)]=idx
                        origin=p+n*eps
                        side=n.orthogonal().normalized()
                        up=n.cross(side)
                        occ=0.
                        for i in range(6):
                            theta=i*2.39996
                            d=(n*((i+1)/7.)+side*cos(theta)*.77+up*sin(theta)*.77).normalized()
                            hit=tree.ray_cast(origin,d,length)[3]
                            if hit!=None: occ+=1.-hit/length
                        ao=1.-min(.5,occ*.092)
                        verts+=struct.pack('<3h3b5B',*pos,*normal,*(round(v*ao) for v in col[:3]),*col[3:])
                    indices.append(idx)
        stream+=struct.pack('<16sfII',key.encode(),unit,len(cache),len(indices))
        stream+=verts
        stream+=struct.pack('<%d%s'%(len(indices),'H' if len(cache)<65536 else 'I'),*indices)
        manifest[key]={'objects':len(meshes),'vertices':len(cache),'triangles':len(indices)//3,
           'bounds_m':[[round(f(v[i] for v in map(game,raw)),4) for i in range(3)] for f in (min,max)]}
        print(key,manifest[key],flush=True)
    (DIR.parent/'src'/'foundry.bin').write_bytes(stream)
    (DIR/'geometry.json').write_text(json.dumps(manifest,indent=2))
    exec(compile((DIR/'inspection.py').read_text(encoding='utf8'),'inspection.py','exec'),globals())
    scene.render.engine='CYCLES'
    scene.cycles.samples=14
    scene.cycles.use_denoising=True
    scene.render.resolution_x,scene.render.resolution_y=1600,900
    scene.world=bpy.data.worlds.new('Steel grey sky')
    scene.world.color=(.56,.659,.76)
    bpy.ops.object.light_add(type='SUN', location=(0,0,12))
    light=bpy.context.object
    light.rotation_euler=(.725,-.64,-.23)
    light.data.energy=3.2
    light.data.angle=.067
    bpy.ops.object.camera_add(location=(-10.6,-15.1,6.2))
    cam=scene.camera=bpy.context.object
    cam.rotation_euler=(Vector((0,1.8,3.52))-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.lens=33.7
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.overlay.show_overlays=False
            area.spaces.active.shading.color_type='MATERIAL'
            area.spaces.active.region_3d.view_perspective='CAMERA'
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(DIR/'Outpost.blend'),compress=True)
    if '--proof' in sys.argv:
        scene.render.filepath=str(DIR.parent/'Studio'/'workshop.png')
        bpy.ops.render.render(write_still=True)

if __name__=='__main__':
    start=time.perf_counter()
    for fname in ['arsenal.py','mill.py','fort.py']:
        exec(compile((DIR/fname).read_text(encoding='utf8'),fname,'exec'))
    save_assets()
    print('Generation time',round(time.perf_counter()-start,2),'seconds')
