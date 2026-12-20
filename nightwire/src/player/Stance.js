export class Stance {
  constructor() {
    this.crouch = false;
    this.sliding = false;
    this.height = 1.72;
    this.eye = 1.62;
    this.crouchBlend = 0; // 0 stand → 1 crouch
    this.slideBlend = 0;  // 0 upright → 1 low tactical slide
  }
  toggle() { this.set(!this.crouch); }
  set(on) {
    this.crouch = !!on;
  }
  /** Smooth frame-rate-independent stance transition (stand / crouch / tactical slide). */
  update(dt, sliding = false) {
    this.sliding = !!sliding;
    const k = 1 - Math.exp(-13 * Math.max(0, dt));
    const targetCrouch = (this.crouch || this.sliding) ? 1 : 0;
    const targetSlide = this.sliding ? 1 : 0;
    this.crouchBlend += (targetCrouch - this.crouchBlend) * k;
    this.slideBlend += (targetSlide - this.slideBlend) * (1 - Math.exp(-15 * Math.max(0, dt)));
    if (Math.abs(targetCrouch - this.crouchBlend) < 0.001) this.crouchBlend = targetCrouch;
    if (Math.abs(targetSlide - this.slideBlend) < 0.001) this.slideBlend = targetSlide;
    const targetH = this.sliding ? 1.02 : (1.72 - 0.54 * this.crouchBlend);
    const targetE = this.sliding ? 0.86 : (1.62 - 0.52 * this.crouchBlend);
    this.height += (targetH - this.height) * k;
    this.eye += (targetE - this.eye) * k;
  }
}
