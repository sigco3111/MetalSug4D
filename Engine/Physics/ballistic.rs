//! Constant-acceleration travel, with optional first ground contact for visual debris.
#![no_std]

#[no_mangle]
pub extern "C" fn ballistic(position: f32, velocity: f32, gravity: f32, dt: f32) -> f32 {
    position + (velocity - 0.5 * gravity * dt) * dt
}

/// Time of the downward crossing within this step, or dt if there is no impact.
#[no_mangle]
pub extern "C" fn impact_time(height: f32, vy: f32, gravity: f32, dt: f32) -> f32 {
    if ballistic(height, vy, gravity, dt) >= 0.0 { return dt; }
    if height <= 0.0 && vy <= 0.0 { return 0.0; }
    let (mut lo, mut hi) = (0.0, dt);
    for _ in 0..10 {
        let mid = (lo + hi) * 0.5;
        if ballistic(height, vy, gravity, mid) > 0.0 { lo = mid } else { hi = mid }
    }
    hi
}
