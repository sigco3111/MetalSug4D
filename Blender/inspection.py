"""Put art in context with unmodified runtime parts. Not part of mesh export."""
import gzip
registry=DIR.parent/'build'/'studio'/'registry.gz'
if not registry.exists():
    raise FileNotFoundError('Run node Blender/assembly.cjs before building the workshop')
# Mesh vertices are in the space of their animation bone. Reference pieces
# retain transform and material slots so that mounting clearances can be seen.
def matrix(p):
    return Matrix.Translation(blender(p))
basis=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
scale=Matrix.Diagonal((1.,1.,1.,1.))
pose={'hero':matrix((-1.14,0,2.24)),'slug':matrix((0,0,0)),'heli':matrix((2.7,6.16,-.89)) @ Matrix.Rotation(2.42,4,'Z'),'gun':matrix((-.21,.69,2.8)) @ Matrix.Rotation(-.43,4,'Z') @ Matrix.Diagonal((1.65,1.65,1.65,1))}
pose['bunker']=matrix((4.17,0,1.45)) @ Matrix.Rotation(-2.3,4,'Z')
for obj in modules['Fort'].objects:obj.matrix_world=pose['bunker']
slots={}
for tag in pose:
    c=bpy.data.collections.new('Alignment • '+tag)
    scene.collection.children.link(c)
    slots[tag]=c
mats={}
def match_mat(metal):
    if metal in mats:return mats[metal]
    mat=bpy.data.materials.new('Rest pose • %.2f'%metal)
    mat.use_nodes=True
    tree=mat.node_tree
    bsdf=tree.nodes.get('Principled BSDF')
    attr=tree.nodes.new('ShaderNodeVertexColor')
    attr.layer_name='Enamel'
    tree.links.new(attr.outputs['Color'],bsdf.inputs['Base Color'])
    bsdf.inputs['Metallic'].default_value=metal
    bsdf.inputs['Roughness'].default_value=.91-metal*.72
    mats[metal]=mat
    return mat
with gzip.open(registry,'rb') as f:
    while head:=f.read(20):
        count,size,nix,n,metal=struct.unpack('<4If',head)
        tag,bone=f.read(count).decode().split('/')
        geo=bpy.data.meshes.new(tag+' • '+bone)
        pos=[(x,-z,y) for x,y,z in struct.iter_unpack('<3f',f.read(size*12))]
        normals=[(x,-z,y) for x,y,z in struct.iter_unpack('<3f',f.read(size*12))]
        col=[(r,g,b,1) for r,g,b in struct.iter_unpack('<3f',f.read(size*12))]
        indices=list(struct.iter_unpack('<3I',f.read(nix*4)))
        geo.from_pydata(pos,[],indices)
        geo.update()
        geo.shade_smooth()
        geo.normals_split_custom_set_from_vertices(normals)
        layer=geo.color_attributes.new(name='Enamel',domain='POINT',type='FLOAT_COLOR')
        layer.data.foreach_set('color',[x for color in col for x in color])
        geo.materials.append(match_mat(metal))
        for i in range(n):
            m=Matrix(list(struct.iter_unpack('<4f',f.read(64)))).transposed()
            obj=bpy.data.objects.new(tag+' • '+bone,geo)
            slots[tag].objects.link(obj)
            obj.matrix_world=pose[tag] @ basis @ m @ basis.transposed()
            if (tag,bone) in [('hero','body'),('gun','recoil'),('heli','body')]:
                kind={'gun':'Feed','hero':'Webbing','heli':'Turbines'}[tag]
                for fitted in modules[kind].objects:
                    fitted.matrix_world=obj.matrix_world
# FPS arms are available separately in the viewport and hidden for the
# presentation render. They are modelled in camera coordinates.
slots['gun'].hide_render=True
slots['gun'].hide_viewport=True
modules['Feed'].hide_render=True
modules['Feed'].hide_viewport=True
collection=bpy.data.collections.new('Workshop • ground and case')
scene.collection.children.link(collection)
offset=Vector((0,0,0))
floor=Solid('Inspection deck',.026,2)
floor.box((0,-.218,-3.38),(26,.425,21),stone)
floor.bake()
# Viewport and Cycles have a real brick node network as well. WebGL uses
# measured relief in metres and its own filtered version of this bond.
for mat in brick:
    tree=mat.node_tree
    def node(key):
        return tree.nodes.new('ShaderNode'+key)
    tex=node('TexBrick')
    coord=node('TexCoord')
    tree.links.new(coord.outputs['UV'],tex.inputs['Vector'])
    tex.inputs['Color1'].default_value=mat.diffuse_color
    tex.inputs['Color2'].default_value=tuple(e*.66 for e in mat.diffuse_color[:3])+(1.,)
    tex.inputs['Mortar'].default_value=(.141,.102,.072,1)
    for key,value in [('Scale',1),('Brick Width',.35),('Row Height',.156),('Mortar Size',.006),('Mortar Smooth',.012)]:
        tex.inputs[key].default_value=value
    bump=node('Bump')
    bump.inputs['Distance'].default_value=.022
    bump.invert=True
    b=tree.nodes['Principled BSDF']
    tree.links.new(tex.outputs['Fac'],bump.inputs['Height'])
    tree.links.new(bump.outputs['Normal'],b.inputs['Normal'])
    tree.links.new(tex.outputs['Color'],b.inputs['Base Color'])
    tex.location=(-450,250)
    coord.location=(-690,230)
    bump.location=(-160,-220)
