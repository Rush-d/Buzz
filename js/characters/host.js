'use strict';
// The presenter.

function presenter(parent) {
  const m = castPack.meta,
    root = group(parent),
    body = group(root),
    head = group(body, 0, 2.27, -0.02),
    crown = group(head, 0, 0.55, 0.08),
    rig = face(crown, 4, {
      skin: faces12[4][0],
      hair: faces12[4][1],
      name: 'host',
      eye: m.eye,
      brow: m.brow,
      trim: castPart('trim'),
      build: V(...m.nose),
    });
  crown.scale.setScalar(m.scale);
  const joints = jointed(root, body),
    { arms } = joints;
  {
    const arm = arms[0],
      { hand } = arm;
    const mic = (arm.mic = group(hand)),
      cable = group(mic);
    mesh(mic, castPart('mic'), tailored);
    arc(cable, 0x15151e, 0.016, [
      [0, -0.28, 0],
      [0.01, -0.42, 0.02],
      [0.1, -0.66, -0.06],
      [0.04, -0.95, -0.1],
      [0.14, -1.3, -0.06],
      [0.1, -1.7, -0.02],
    ]);
    // The show's buzzer: dome on top, one bar per answer colour.
    const pad = (arm.pad = group(hand)),
      shell = fired('pad', () =>
        sculpt(
          (x, y, z) => {
            const t = clamp01((y + 0.28) / 0.5),
              hw = 0.082 + 0.035 * t * t * (3 - 2 * t),
              q = [Math.abs(x) - hw + 0.05, Math.abs(y - 0.06) - 0.34 + 0.06, Math.abs(z) - 0.055 + 0.045];
            return Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0), Math.max(q[2], 0)) + Math.min(Math.max(...q), 0) - 0.05;
          },
          [-0.17, -0.34, -0.1],
          [0.17, 0.46, 0.1],
          0.028
        )
      );
    mesh(pad, shell, 0xd3ccc6);
    mesh(pad, new T.CylinderGeometry(0.098, 0.104, 0.035, 24), 0x8f8a88, 0, 0.3, 0.055).rotation.x = pi / 2;
    ball(pad, 0xf01d2e, 0, 0.3, 0.072, 0.083, 0.083, 0.062);
    for (let k = 0; k < 4; k++)
      mesh(
        pad,
        new T.CapsuleGeometry(0.024, 0.095, 4, 10),
        [0x2f9bff, 0xff8127, 0x2fd16c, 0xffd52f][k],
        0,
        0.166 - k * 0.066,
        0.054
      ).rotation.z = pi / 2;
    bake(pad);
    pad.scale.setScalar(1.22);
  }
  const { frame } = joints.wear(castPart('body'));
  root.traverse(o => {
    if (o.isMesh) o.castShadow = o.receiveShadow = true;
  });
  const light = new T.MeshBasicMaterial({ color: gold }),
    { disposeFace } = rig;
  return {
    group: root,
    body,
    head,
    arms,
    desk: group(root),
    light,
    host: true,
    i: 4,
    seat: 4,
    ...rig,
    disposeFace() {
      disposeFace();
      frame.dispose();
    },
  };
}
// Two-bone reach shared by everyone.
function reach({ s, upper, lower, hand }, wide, wrist, pole = V(s * 0.42, -0.92, -0.29)) {
  const { up, low, shoulder: at } = castPack.meta,
    shoulder = V((at[0] + wide) * s, at[1], at[2]),
    d = wrist.clone().sub(shoulder),
    l = Math.min(d.length(), (up + low) * 0.985);
  d.normalize();
  wrist.copy(shoulder).addScaledVector(d, l);
  pole.addScaledVector(d, -pole.dot(d)).normalize();
  const along = (l * l + up * up - low * low) / (2 * l),
    elbow = shoulder
      .clone()
      .addScaledVector(d, along)
      .addScaledVector(pole, Math.sqrt(Math.max(0, up * up - along * along)));
  aimLimb(upper, shoulder, elbow, up);
  aimLimb(lower, elbow, wrist, low);
  hand.position.copy(wrist);
}
// Palm open on one side and the prop on the other.
function poseHost(p, t, motion, talk, glance, turn) {
  const show = p.title;
  for (const { s, upper, lower, hand, mic, pad } of p.arms) {
    let wrist, x, y;
    if (s > 0) {
      wrist = show
        ? V(0.9, 1.43 + 0.03 * motion * sin(1.7 * t), 0.44)
        : V(0.66 - 0.05 * talk, 1.44 + 0.05 * talk + 0.02 * motion * sin(3 * t), 0.6);
      const axis = (show ? V(0.3, 1, 0.1) : V(-0.3 + 0.05 * talk, 1, 0.16)).normalize(),
        back = V(0.84, 0, 0.54);
      back.addScaledVector(axis, -back.dot(axis)).normalize();
      x = axis.negate();
      y = V().crossVectors(back, x);
    } else {
      const sway = motion * sin(t * 1.29),
        beat = motion * talk * sin(t * 4.1);
      wrist = V(-1.0 - 0.05 * sway, 1.3 + 0.07 * motion * sin(t * 1.97) + 0.06 * beat + 0.1 * turn + 0.1 * glance, 0.4);
      y = V(0.86, -0.06 - 0.12 * beat - 0.15 * glance, -0.42).normalize();
      x = V(0.04, 0.8, -0.58 + 0.12 * sway);
      x.addScaledVector(y, -x.dot(y)).normalize();
    }
    hand.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, V().crossVectors(x, y)));
    hand.scale.setScalar(1.1);
    reach({ s, upper, lower, hand }, 0, wrist);
    for (const prop of [mic, pad])
      if (prop) {
        // Keep the prop's face toward the camera while its shaft runs through the fist.
        prop.visible = prop === (show ? pad : mic);
        const axis = V(-s, 0, 0),
          front = V(0, 0, 1).applyQuaternion(hand.quaternion.clone().invert());
        front.addScaledVector(axis, -front.dot(axis)).normalize();
        prop.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(V().crossVectors(axis, front), axis, front));
        prop.position.set(prop === mic ? -0.04 : -0.25, -0.17, -0.085);
      }
  }
}
