//! Critically damped translation for orbit targets and moving subjects.
//! Position and velocity remain owned by the caller. No allocator or JS imports.
#![no_std]
/// Critically damped follow step, evaluated at the real frame interval.
/// Position and carried velocity are evaluated from the same initial state.
fn decay(x:f32)->f32{
    1.0/(1.0+x+x*x*(0.5+x*(1.0/6.0+x*(1.0/24.0+x/120.0))))
}
#[no_mangle]
pub extern "C" fn follow_position(p:f32,v:f32,goal:f32,w:f32,dt:f32)->f32 {
    let dt=dt.clamp(0.0,0.1);
    let w=w.max(0.0);
    let e=p-goal;
    goal+(e+(v+w*e)*dt)*decay(w*dt)
}
#[no_mangle]
pub extern "C" fn follow_velocity(p:f32,v:f32,goal:f32,w:f32,dt:f32)->f32 {
    let dt=dt.clamp(0.0,0.1);
    let w=w.max(0.0);
    (v-w*(v+w*(p-goal))*dt)*decay(w*dt)
}
#[no_mangle]
pub extern "C" fn spring_velocity(position:f32, velocity:f32, target:f32,
                                 frequency:f32, dt:f32) -> f32 {
    if dt <= 0.0 {return velocity}
    let h=if dt>0.05 {0.05} else {dt};
    let w=if frequency<0.0 {0.0} else {frequency};
    // Backward Euler integration of a unit mass, k=w², c=2w.
    (velocity + h*w*w*(target-position))/((1.0+h*w)*(1.0+h*w))
}
#[no_mangle]
pub extern "C" fn advance(position:f32,velocity:f32,dt:f32,low:f32,high:f32)->f32{
    let h = if dt > 0.05 {0.05} else if dt < 0.0 {0.0} else {dt};
    let p = position+velocity*h;
    if p < low {low} else if p>high {high} else {p}
}
