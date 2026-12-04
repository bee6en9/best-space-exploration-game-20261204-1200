// Keyboard + mouse input, read once per frame. The ship steers with keys
// (W thrust, A/D turn, S brake, E scan) and with the mouse (hold to thrust
// toward the cursor); the on-screen SCAN button is a mouse target too.
// Actions are edge-triggered and consumed by takeActions(), so a press
// fires once no matter how long the frame took.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;
export const ACTION_RESTART = 8;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let mouseDown = false;
  let mouseX = 0;
  let mouseY = 0;
  let scanClicked = false;
  let scanHitTest = null; // (clientX, clientY) => true when the point is on the SCAN button

  function press(code) {
    if (code === 'KeyE') actions |= ACTION_SCAN;
    if (code === 'Space' || code === 'Enter') actions |= ACTION_CONFIRM;
    if (code === 'KeyP' || code === 'Escape') actions |= ACTION_PAUSE;
    if (code === 'KeyR') actions |= ACTION_RESTART;
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    press(event.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', (event) => {
    mouseX = event.clientX;
    mouseY = event.clientY;
    // A tap on the SCAN button scans instead of thrusting.
    if (scanHitTest !== null && scanHitTest(event.clientX, event.clientY)) {
      scanClicked = true;
      return;
    }
    mouseDown = true;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    mouseX = event.clientX;
    mouseY = event.clientY;
  });
  canvas.addEventListener('pointerup', () => { mouseDown = false; });
  canvas.addEventListener('pointercancel', () => { mouseDown = false; });

  function held(...codes) {
    return codes.some((code) => keys.has(code));
  }

  return {
    /** -1 left, 0 still, 1 right, from keys or from the mouse cursor's side. */
    steerAngle(shipAngle, screenPos) {
      if (held('KeyA', 'ArrowLeft')) return -1;
      if (held('KeyD', 'ArrowRight')) return 1;
      if (mouseDown && screenPos) {
        const dx = mouseX - screenPos.x;
        const dy = mouseY - screenPos.y;
        if (Math.hypot(dx, dy) > 24) {
          let diff = Math.atan2(dy, dx) - shipAngle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          if (Math.abs(diff) > 0.12) return diff > 0 ? 1 : -1;
        }
      }
      return 0;
    },
    thrusting() {
      return held('KeyW', 'ArrowUp') || mouseDown;
    },
    braking() {
      return held('KeyS', 'ArrowDown');
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** True once when the SCAN button was tapped; consumes the tap. */
    takeScanClick() {
      const clicked = scanClicked;
      scanClicked = false;
      return clicked;
    },
    setScanHitTest(fn) {
      scanHitTest = fn;
    },
    /** Last mouse position in CSS pixels, for the SCAN button hit test. */
    mouse() {
      return { x: mouseX, y: mouseY, down: mouseDown };
    },
  };
}
