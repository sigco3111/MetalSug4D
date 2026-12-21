# Armoured embrasure, curved protective curb and rotating rangefinder.
part('Fort',(3.79,0,2.16))
concrete=paint('Limestone aggregate','9d9587',0,.89)
plate=Solid('Cast-in-place curb • radial formwork',.018,2)
scope=Solid('Observation cupola • optics',smooth=True)
gear=Solid('Guard rail • hinged shutter • conduit',.006,2)
def polar(angle,rad,y):
    return (-.542+rad*cos(angle),y,-.176+rad*sin(angle))
for i in range(12):
    t=i*pi/6
    if i in [0,1,11,9]:continue
    for k in range(3):
        a=t+.016+k*.164
        b=a+.16
        plate.add([polar(v,r,y) for y in (2.266,2.445+.014*sin(8*t)) for v,r in [(a,.51),(a,.72),(b,.72),(b,.51)]],
            [(0,1,2,3),(4,5,6,7),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)],concrete if i%3 else stone)
    gear.rod(polar(t,.625,2.421),polar(t,.625,2.469),.028,iron,6)
for s in (-1,1):
    # Steel hold-downs, double hinge barrels and a seam below the overhang.
    gear.box((1.693,1.601,s*.566),(.202,.093,1.13),iron)
    for i in range(4):
        z=(.097+.281*i)*s
        gear.rod((1.755,1.604,z),(1.808,1.604,z),.027,steel,6)
    gear.box((1.68,1.26,s*1.141),(.143,.63,.105),iron)
    gear.box((1.721,1.27,s*1.135),(.081,.443,.085),dark)
    for y in (1.17,1.379):
        gear.rod((1.744,y,s*1.132),(1.78,y,s*1.132),.03,steel,6)
    z=1.228*s
    scope.hose([(-1.17,2.255,z),(-1.17,2.397,z),(-1.14,2.419,z),(-.64,2.419,z),(-.61,2.391,z),(-.61,2.25,z)],.026,iron)
    for i in range(8):
        x=-1.072+i*.294
        gear.box((x,2.298,s*1.34),(.146,.022,.062),iron)
        for k in (-1,1):
            gear.rod((x+k*.042,2.287,s*1.34),(x+k*.042,2.333,s*1.34),.016,steel,6)
    scope.hose([(.4,2.325,.16*s),(.64,2.334,.16*s),(.838,2.329,.225*s),(.938,2.328,.414*s),(.935,2.293,.7*s)],.019,ox)
    # Embedded rounded sand-filled bag shapes on exposed near corners.
    for k in range(3):
        x=1.255-.398*k
        rings=[]
        for h,sx in [(0,.74),(.026,.94),(.093,1),(.168,.89),(.183,.61)]:
            rings.append([(x+.214*sx*sp(cos(tau*j/12),.61),2.28+h+.008*cos(tau*j/12+k*4),
                            s*(1.149+.148*sx*sp(sin(tau*j/12),.64)+.047*k)) for j in range(12)])
        scope.rows(rings,khaki)
        scope.hose(rings[2]+[rings[2][0]],.006,saddle,5)
scope.lathe((.467,2.273,.016),(.467,2.725,.016),
   [(0,.206),(.12,.231),(.19,.231),(.237,.187),(.685,.187),(.728,.215),(.856,.215),(.926,.18),(1,.107)],dark,28)
scope.lathe((.467,2.418,.016),(.467,2.591,.016),[(0,.198),(.28,.211),(.85,.211),(1,.202)],ox,24)
for j in range(6):
    ang=tau*j/6
    gear.box((.467+.207*cos(ang),2.513,.016+.207*sin(ang)),(.026,.086,.149),glass[4],(0,-ang,0))
    gear.box((.467+.221*cos(ang),2.569,.016+.221*sin(ang)),(.061,.018,.163),olive2,(0,-ang,0))
plate.bake();scope.bake();gear.bake()
