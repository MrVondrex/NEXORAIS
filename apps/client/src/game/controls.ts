import type { PlayerInput } from '../../../../packages/shared/src/movement.js';

const LOOK_SENSITIVITY = 0.0024;
const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));

export class InputController {
  yaw = 0;
  pitch = 0;

  private readonly keys = new Set<string>();
  private pendingJump = false;
  private pendingDash = false;
  private movePointerId: number | null = null;
  private lookPointerId: number | null = null;
  private moveOrigin = { x: 0, y: 0 };
  private mobileMove = { x: 0, y: 0 };
  private previousLook = { x: 0, y: 0 };
  private readonly canvas: HTMLCanvasElement;
  private readonly stick: HTMLElement | null;
  private readonly jumpButton: HTMLButtonElement | null;
  private readonly dashButton: HTMLButtonElement | null;
  private sensitivity = 1;
  private firstCapturedMove = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.stick = document.getElementById('move-stick');
    this.jumpButton = document.getElementById('jump-button') as HTMLButtonElement | null;
    this.dashButton = document.getElementById('dash-button') as HTMLButtonElement | null;

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.clearInput);
    document.addEventListener('mousemove', this.onMouseMove);

    this.canvas.addEventListener('pointerdown', this.onCanvasPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);

    this.stick?.addEventListener('pointerdown', this.onStickPointerDown);
    this.jumpButton?.addEventListener('pointerdown', this.onJumpPointerDown);
    this.dashButton?.addEventListener('pointerdown', this.onDashPointerDown);
  }

  requestMouseCapture(): void {
    if (navigator.maxTouchPoints > 0) return;
    this.firstCapturedMove = true;
    void this.canvas.requestPointerLock();
  }

  setSensitivity(value: number): void {
    this.sensitivity = clamp(value, 0.45, 1.8);
  }

  read(): PlayerInput {
    const keyForward = Number(this.keys.has('KeyW') || this.keys.has('ArrowUp'))
      - Number(this.keys.has('KeyS') || this.keys.has('ArrowDown'));
    const keyStrafe = Number(this.keys.has('KeyD') || this.keys.has('ArrowRight'))
      - Number(this.keys.has('KeyA') || this.keys.has('ArrowLeft'));

    const forward = clamp(keyForward + this.mobileMove.y, -1, 1);
    const strafe = clamp(keyStrafe + this.mobileMove.x, -1, 1);
    const magnitude = Math.hypot(forward, strafe);
    const scale = magnitude > 1 ? 1 / magnitude : 1;
    const input: PlayerInput = {
      forward: forward * scale,
      strafe: strafe * scale,
      jump: this.pendingJump,
      dash: this.pendingDash,
      yaw: this.yaw,
      pitch: this.pitch,
    };
    this.pendingJump = false;
    this.pendingDash = false;
    return input;
  }

  destroy(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.clearInput);
    document.removeEventListener('mousemove', this.onMouseMove);
    this.canvas.removeEventListener('pointerdown', this.onCanvasPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    this.stick?.removeEventListener('pointerdown', this.onStickPointerDown);
    this.jumpButton?.removeEventListener('pointerdown', this.onJumpPointerDown);
    this.dashButton?.removeEventListener('pointerdown', this.onDashPointerDown);
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
    this.keys.add(event.code);
    if (event.code === 'Space' && !event.repeat) this.pendingJump = true;
    if ((event.code === 'ShiftLeft' || event.code === 'ShiftRight') && !event.repeat) this.pendingDash = true;
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.code);
  };

  private readonly onMouseMove = (event: MouseEvent): void => {
    if (document.pointerLockElement !== this.canvas) return;
    if (this.firstCapturedMove) {
      this.firstCapturedMove = false;
      // Some browsers send a cursor warp when pointer lock first centers the mouse.
      if (Math.hypot(event.movementX, event.movementY) > 160) return;
    }
    this.applyLookDelta(event.movementX, event.movementY);
  };

  private readonly onCanvasPointerDown = (event: PointerEvent): void => {
    if (event.pointerType !== 'touch' || event.clientX < window.innerWidth * 0.36) return;
    this.lookPointerId = event.pointerId;
    this.previousLook = { x: event.clientX, y: event.clientY };
  };

  private readonly onStickPointerDown = (event: PointerEvent): void => {
    event.preventDefault();
    this.movePointerId = event.pointerId;
    this.moveOrigin = { x: event.clientX, y: event.clientY };
    this.updateStick(event.clientX, event.clientY);
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  };

  private readonly onJumpPointerDown = (event: PointerEvent): void => {
    event.preventDefault();
    this.pendingJump = true;
  };

  private readonly onDashPointerDown = (event: PointerEvent): void => {
    event.preventDefault();
    this.pendingDash = true;
  };

  private readonly onPointerMove = (event: PointerEvent): void => {
    if (event.pointerId === this.movePointerId) {
      this.updateStick(event.clientX, event.clientY);
    }
    if (event.pointerId === this.lookPointerId) {
      this.applyLookDelta(event.clientX - this.previousLook.x, event.clientY - this.previousLook.y);
      this.previousLook = { x: event.clientX, y: event.clientY };
    }
  };

  private readonly onPointerUp = (event: PointerEvent): void => {
    if (event.pointerId === this.movePointerId) {
      this.movePointerId = null;
      this.mobileMove = { x: 0, y: 0 };
      this.renderStickPosition(0, 0);
    }
    if (event.pointerId === this.lookPointerId) this.lookPointerId = null;
  };

  private readonly clearInput = (): void => {
    this.keys.clear();
    this.pendingJump = false;
    this.pendingDash = false;
    this.mobileMove = { x: 0, y: 0 };
    this.movePointerId = null;
    this.lookPointerId = null;
    this.renderStickPosition(0, 0);
  };

  private applyLookDelta(deltaX: number, deltaY: number): void {
    this.yaw -= deltaX * LOOK_SENSITIVITY * this.sensitivity;
    this.pitch = clamp(this.pitch - deltaY * LOOK_SENSITIVITY * this.sensitivity, -1.18, 1.18);
  }

  private updateStick(clientX: number, clientY: number): void {
    const dx = clientX - this.moveOrigin.x;
    const dy = clientY - this.moveOrigin.y;
    const radius = 42;
    const length = Math.hypot(dx, dy);
    const scale = length > radius ? radius / length : 1;
    const x = (dx * scale) / radius;
    const y = (-dy * scale) / radius;
    this.mobileMove = { x, y };
    this.renderStickPosition(x, y);
  }

  private renderStickPosition(x: number, y: number): void {
    const knob = document.getElementById('stick-knob');
    if (!knob) return;
    knob.style.transform = `translate(${x * 42}px, ${-y * 42}px)`;
  }
}
