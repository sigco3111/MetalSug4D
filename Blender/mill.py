# An open masonry shell. Real through-openings, arches, shattered lights and
# uneven roof trusses keep the upper floor legible from street and air.
part('Mill',(0,0,-6.2))
wall=Solid('Load-bearing brick walls • blasted return')
trim=Solid('Stone plinth • string course • lintels',.018,2)
windows=Solid('Recessed iron casements • remnants of glass')
arch=Solid('Radial voussoirs • chipped outer edge')
frame=Solid('Blackened timber • purlins • roof sheeting')
pipes=Solid('Drain pipes • cable loops',smooth=True)
rubble=Solid('Loose brick and soot')
# All dimensions are in metres. Glass and interior coal dust take their
# own materials so the relief shader affects only brick in WebGL.
def shard(x,y,z,w,h):
    windows.prism([(x-w,y-h),(x+w,y-h),(x+w,y+R(-h,h)),(x+R(-w,w),y+h),(x-w,y+R(0,h))],z,.013,rng.choice(glass))
def bay(x,y,front,damaged):
    dz=1 if front else -1
    z=dz*2.59
    def block(o,X,Y,w,h,depth,c,off=0):
        o.box((x+X,y+Y,z+off*dz),(w,h,depth),c)
    def brickwork(poly,off,d,mat,target=arch):
        target.prism([(x+i,y+j) for i,j in poly],z+off*dz,d,mat)
    # The opening has a low segmental arch and independent brick headers.
    block(wall,0,.318,2.48,.636,.41,brick[0])
    for s in (-1,1):
        block(wall,s*1.009,1.535,.462,1.80,.41,brick[0])
    block(trim,0,.606,1.857,.119,.615,cap,.042)
    for s in (-1,1):block(trim,s*.696,.512,.145,.123,.517,stone,.02)
    if not damaged:
        def top(i,r):
            a=(i/13-.5)*pi
            return (r*sin(a),2.436+.354*r/.778*cos(a))
        block(wall,0,2.862,2.48,.516,.41,brick[0])
        for j in range(13):
            p,q=top(j,.779),top(j+1,.779)
            brickwork([p,q,(q[0],2.812),(p[0],2.812)],0,.41,brick[0],wall)
            a,b=top(j+.026,.79),top(j+.973,.79)
            c,d=top(j+.977,1.001),top(j+.023,1.001)
            # Lift the outside row of voussoirs above the inner radius.
            brickwork([a,b,(c[0],c[1]+.15),(d[0],d[1]+.15)],.061,.476,rng.choice(brick))
        for s in (-1,1):
            block(wall,s*1.009,2.531,.462,.192,.41,brick[0])
            block(trim,s*.853,2.427,.247,.078,.532,stone,.039)
        block(windows,0,2.433,1.572,.067,.085,ox,-.093)
        for j in range(-1,2):
            block(windows,j*.356,2.57,.038,.362-.057*abs(j),.054,iron,-.109)
    for j in range(-2,3):
        if damaged and j==1: continue
        length=1.834 if not damaged else R(.68,1.93)
        block(windows,j*.372,.648+length*.5,.044,length,.072,iron,-.112)
    for j in range(3):
        if damaged and j==2:continue
        block(windows,0,1.071+j*.449,1.51,.046,.069,iron,-.116)
    for j in range(4):
        for k in range(4):
            if rng.random()<(.54 if damaged else .205):continue
            X=x-.559+k*.372
            Y=y+.871+j*.449
            if rng.random()<.51:shard(X,Y,z-.16*dz,.174,.211)
            else:windows.box((X,Y,z-.16*dz),(.343,.407,.014),rng.choice(glass[:4]))
    for j in range(13):
        s=rng.choice([-1,1])
        block(rubble,s*.891,.708+j*.132,.233,.106,.043,rng.choice(brick),.192)
    if not damaged and y<3.2:
        block(trim,0,3.069,2.485,.137,.63,cap,.018)
        block(trim,0,2.988,2.481,.048,.54,stone)
for d in (1,-1):
    for i,x in enumerate((-3.72,-1.24,1.24,3.72)):
        bay(x,0,d>0,False)
        damaged=(i==2 or (d==1 and i==3))
        if i!=2 or d==-1:bay(x,3.12,d>0,damaged)
        else:
            for j in range(7):
                w=2.48-.305*j
                wall.box((x-1.24+w*.5,3.199+j*.158,2.59),(w,.158,.414),brick[0])
        if not damaged:
            trim.box((x,6.215,d*2.59),(2.48,.16,.68),stone)
            trim.box((x,6.36,d*2.59),(2.53,.128,.789),cap)
            for j in range(7):
                trim.box((x-1+j*.33,6.094,d*2.856),(.127,.16,.136),brick[4])
        else:
            for k in range(2):
                for j in range(rng.randint(1,5)):
                    wall.box((x+(-1 if k else 1)*1.01,5.63+j*.16,2.59*d),(.46-j*.046,.16,.41),rng.choice(brick))
    for j in range(5):
        x=-4.96+j*2.48
        hh=6.22 if j<2 or d<0 else 4.5-(j==3)*1.18
        wall.box((x,hh*.5,2.744*d),(.321,hh,.363),brick[2])
        trim.box((x,.315,2.763*d),(.511,.632,.462),stone)
        trim.box((x,hh+.039,2.744*d),(.438,.1,.455),cap)
    # End gable with deeply inset loading doors and surviving upper light.
    x=d*4.95
    for s in (-1,1):
        wall.box((x,1.54,s*1.86),(.42,3.08,1.477),brick[0])
        wall.box((x,4.068,s*1.745),(.42,2.,1.72),brick[0])
        wall.box((x,5.537,s*2.02),(.42,.987,1.117),brick[0])
        for j in range(3):
            wall.box((x,5.15+j*.188,s*(1.15+j*.146)),(.421,.188,.652-j*.12),brick[0])
        trim.box((x+.052*d,1.39,s*1.127),(.504,2.78,.205),stone)
        for k in range(11):
            if s==1 and k<5:continue
            frame.box((x-.159*d,1.35,s*(.029+k*.098)),(.048,2.68,.094),wood)
        for h in (.31,2.318):
            frame.box((x-.079*d,h,s*.59),(.103,.137,.95),iron)
    trim.box((x,2.803,0),(.66,.295,2.69),cap)
    trim.box((x,3.049,0),(.56,.171,5.311),stone)
    wall.box((x,3.376,0),(.42,.55,2.98),brick[0])
    for i in range(5):
        windows.box((x-.113*d,4.363,(i-2)*.398),(.053,1.41,.053),ox)
    windows.box((x-.11*d,4.41,0),(.071,.062,1.66),iron)
    for i in range(10):
        le=R(.44,1.51)
        frame.box((x-.09*d,3.11+i*.11,1.35),(.055,.077,le),wood,(R(-.18,.12),0,0))
    for i in range(16):
        pipes.rod((x+d*.457,.67+i*.323,-2.19),(x+d*.457,.67+i*.323,-1.59),.023,iron,7)
    for z in (-2.18,-1.59):pipes.rod((x+d*.458,.16,z),(x+d*.458,6.27,z),.04,iron,8)
    for x in (-4.838,.14):
        if d==1 and x>0:continue
        pipes.hose([(x,.19,d*3.229),(x,.302,d*3.049),(x,.423,d*2.993),(x,5.72,d*2.993),(x,6.11,d*3.083)],.073,iron)
        for h in (.5,1.43,3.39,5.56):
            pipes.rod((x,h-.035,d*2.993),(x,h+.041,d*2.993),.089,rust,10)
# Scoured stone foundation descends below water level at the quay.
wall.box((0,-.672,0),(10.69,1.405,6.35),stone)
trim.box((0,-.036,0),(10.94,.195,6.565),cap)
for d in (-1,1):
    for k in range(8):
        x=-4.82+k*1.38
        wall.box((x,-.587,d*3.162),(.25,1.13,.32),stone)
        trim.box((x,.045,d*3.197),(.302,.157,.346),cap)
    for k in range(4):
        wall.box((d*5.27,-.58,-1.7+k*1.13),(.35,1.17,.34),stone)
# Burnt interior slabs, incomplete vents, bowed and missing roof sheets.
frame.box((0,.027,0),(10,.071,5.15),char)
for j in range(12):
    x=-4.65+j*.846
    if j!=7:frame.box((x,2.902,0),(.176,.31,5.34),char)
    if j>5 and j<10: continue
    frame.box((x,3.084,0),(.84,.14,5.03),wood)
    frame.box((x,6.121,0),(.141,.17,5.427),iron)
    for d in (-1,1):
        frame.box((x,6.758,d*1.299),(.156,.167,3.059),char,(d*.406,0,0))
        frame.box((x,6.42,d*.896),(.077,.11,1.887),iron,(d*.383,0,0))
        if j>4 and d==1:continue
        frame.box((x,6.882,d*1.312),(.855,.065,3.064),roof if j%3 else shale,(d*.406,0,0))
        for k in range(4):
            frame.box((x-.395+k*.21,6.928,d*1.316),(.032,.049,3.067),shale,(d*.406,0,0))
    frame.box((x,6.67,0),(.12,1.154,.137),iron)
for j in range(18):
    x=R(-.11,3.591)
    frame.box((x,R(2.63,3.37),R(-.4,1.34)),(.171,.135,R(1.24,3.41)),rng.choice([wood,char]),(R(-.86,.91),R(-.28,.38),R(-.13,.31)))
for j in range(76):
    x=R(-1,4.91)
    rubble.box((x,R(.037,.231),R(2.735,3.61)),(R(.178,.431),.155,.172),rng.choice(brick),(R(-.4,.34),R(-1.2,1.52),R(-.63,.75)))
# A tapered stack and the heavy iron restraint bands.
pipes.lathe((-3.13,.04,-1.26),(-3.13,10.46,-1.26),[(0,.775),(.53,.569),(.956,.395),(.963,.45),(.977,.452),(.982,.49),(1,.49),(1,.334),(.81,.334)],brick[2],24)
for j in range(7):
    y=6.87+j*.524
    pipes.rod((-3.13,y,-1.26),(-3.13,y+.063,-1.26),.537-j*.021,iron,24)
for o in (wall,windows,trim,arch,pipes,frame,rubble):o.bake()
