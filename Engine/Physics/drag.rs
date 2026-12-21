//! Damped constant acceleration with linear drag over one positive time step.
//! Used for hot casings and lightweight windborne fragments.
#![no_std]
#[no_mangle]
pub extern "C" fn drag_step(v: f32, accel: f32, drag: f32, dt: f32) -> f32 {
    // A [2/2] Pade step of exp(-drag*dt), accurate for fixed game ticks.
    let x = drag * dt;
    v + (accel - drag * v) * dt / (1.0 + x * 0.5 + x * x / 12.0)
}
