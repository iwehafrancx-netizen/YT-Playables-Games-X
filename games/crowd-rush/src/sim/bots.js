// The rival crowds. Each picks a goal a few times a second (run from anything
// bigger nearby, chase anything smaller, grab a power-up, or head for the
// thickest knot of grey people) and steers round buildings to get there.
// A chase never lasts long: after a few seconds a bot gives up on that crowd
// for a while, so a player who keeps running gets away.

const CHASE_TIME = 4; // seconds before a bot loses interest
const CHASE_HUMAN_TIME = 2.8;
const COOLDOWN = 7; // seconds before it will chase the same crowd again

const TRY = [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4, 2.1, -2.1, Math.PI];

export function think(world, c, dt) {
  const ai = c.ai;
  const i = c.leader;
  const x = world.x[i];
  const z = world.z[i];
  ai.t -= dt;
  ai.roamT = (ai.roamT ?? 0) - dt;
  if (ai.t <= 0) {
    ai.t = ai.t0 = 0.2 + world.rand() * 0.25;
    decide(world, c, x, z);
  }
  let dx = ai.tx - x;
  let dz = ai.tz - z;
  const d = Math.hypot(dx, dz);
  if (d < 1.5) {
    ai.roamT = 0;
    c.dirX = c.dirZ = 0;
    return;
  }
  dx /= d;
  dz /= d;
  // First heading near the one we want that isn't straight into a wall.
  const look = Math.min(5, d);
  for (const a of TRY) {
    const cs = Math.cos(a);
    const sn = Math.sin(a);
    const rx = dx * cs - dz * sn;
    const rz = dx * sn + dz * cs;
    if (world.city.clear(x, z, rx, rz, look)) {
      c.dirX = rx;
      c.dirZ = rz;
      return;
    }
  }
  c.dirX = -dx;
  c.dirZ = -dz;
}

function decide(world, c, x, z) {
  const ai = c.ai;
  const sense = 12 + Math.sqrt(c.size) * 1.5;
  let threat = null;
  let prey = null;
  let td = Infinity;
  let pd = Infinity;
  for (const o of world.crowds) {
    if (o === c || !o.alive) continue;
    const ox = world.x[o.leader];
    const oz = world.z[o.leader];
    const d = Math.hypot(ox - x, oz - z);
    const reach = sense + Math.sqrt(o.size) * 0.8;
    if (d > reach) continue;
    if (o.size > c.size * 1.05 && d < td) {
      threat = o;
      td = d;
    } else if (o.size < c.size * 0.85 && o.shield <= 0 && d < pd && d < (o.human ? 14 : reach) && !bored(world, ai, o)) {
      prey = o;
      pd = d;
    }
  }
  if (threat && world.rand() < ai.skill) {
    // Run directly away, a good long way.
    const ox = world.x[threat.leader];
    const oz = world.z[threat.leader];
    const l = td || 1;
    ai.tx = x + ((x - ox) / l) * 18;
    ai.tz = z + ((z - oz) / l) * 18;
    ai.mood = 'flee';
    return;
  }
  if (prey) {
    if (ai.prey !== prey.id) {
      ai.prey = prey.id;
      ai.chaseT = 0;
    }
    ai.chaseT += ai.t0 ?? 0.3;
    if (ai.chaseT > (prey.human ? CHASE_HUMAN_TIME : CHASE_TIME)) {
      (ai.ignore ??= {})[prey.id] = world.time + COOLDOWN;
      ai.prey = -1;
    } else {
      ai.tx = world.x[prey.leader];
      ai.tz = world.z[prey.leader];
      ai.mood = 'chase';
      return;
    }
  } else ai.prey = -1;
  for (const p of world.powerups) {
    if (Math.hypot(p.x - x, p.z - z) < 14) {
      ai.tx = p.x;
      ai.tz = p.z;
      ai.mood = 'power';
      return;
    }
  }
  if (ai.mood !== 'roam' || ai.roamT <= 0) {
    // Look at a few spots and head for the one with the most grey people.
    let best = null;
    let score = -Infinity;
    for (let k = 0; k < 6; k++) {
      const p = world.city.randomSpot(world.rand);
      const s = world.neutralsNear(p.x, p.z, 8) - Math.hypot(p.x - x, p.z - z) * 0.12;
      if (s > score) {
        score = s;
        best = p;
      }
    }
    ai.tx = best.x;
    ai.tz = best.z;
    ai.mood = 'roam';
    ai.roamT = 4 + world.rand() * 4;
  }
}

/** Has this bot recently given up on chasing `o`? */
function bored(world, ai, o) {
  return (ai.ignore?.[o.id] ?? 0) > world.time;
}
