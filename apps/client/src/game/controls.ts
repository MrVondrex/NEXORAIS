import {finger,touchMode} from './mobile.js';
import type { PlayerInput } from '../../../../packages/shared/src/movement.js';

const LOOK_SENSITIVITY = 0.0024;
const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));

export class InputController {
  yaw = 0;
  onAction: (action:'fire'|'release'|'menu'|'next'|'buy'|'reload'|'focus')=>void=()=>{};
  private shotId:number|null=null;
  private tapOrigin={x:0,y:0,time:0};
  private lastLeftTap=-1000;
  private holdTimer=0;
  private moved=false;
  pitch = 0;

  private readonly keys = new Set<string>();
  private pendingJump = false;
  private pendingDash = false;
  private movePointerId: number | null = null;
  private buttonLook: {id:number; x:number; y:number} | null = null;
  private readonly actionBar = document.getElementById('touch-controls');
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

    this.actionBar?.addEventListener('pointerdown', this.onActionButtonDown);
    this.actionBar?.addEventListener('lostpointercapture', this.endButtonLook);
    this.canvas.addEventListener('pointerdown', this.onCanvasPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);

    this.stick?.addEventListener('pointerdown', this.onStickPointerDown);
    this.jumpButton?.addEventListener('pointerdown', this.onJumpPointerDown);
    this.dashButton?.addEventListener('pointerdown', this.onDashPointerDown);
  }

  requestMouseCapture(): void {
    if (touchMode || !this.canvas.requestPointerLock) return;
    this.firstCapturedMove = true;
    void this.canvas.requestPointerLock()?.catch(()=>{});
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
    this.actionBar?.removeEventListener('pointerdown', this.onActionButtonDown);
    this.actionBar?.removeEventListener('lostpointercapture', this.endButtonLook);
    this.canvas.removeEventListener('pointerdown', this.onCanvasPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    this.stick?.removeEventListener('pointerdown', this.onStickPointerDown);
    this.jumpButton?.removeEventListener('pointerdown', this.onJumpPointerDown);
    this.dashButton?.removeEventListener('pointerdown', this.onDashPointerDown);
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if ((event.target as HTMLElement)?.closest('input,textarea,select') || !document.querySelector('#ui-root.session-active')) return;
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
    if (event.pointerType !== 'touch') return;
    event.preventDefault();
    const p=finger(event);
    this.canvas.setPointerCapture(event.pointerId);
    if (p.fy<.19 && p.fx<.15) {this.onAction('menu');return}
    if (p.fy<.19 && p.fx>.85) {this.startButtonLook(event);this.onAction('buy');return}
    if (p.fx<.43) {
      if(this.movePointerId!==null){this.pendingJump=true;return}
      if(performance.now()-this.lastLeftTap<270)this.pendingDash=true;
      this.lastLeftTap=performance.now();
      this.movePointerId=event.pointerId;
      this.moveOrigin=p;
      this.updateStick(p.x,p.y);
      return;
    }
    if(p.fy>.81&&p.fx<.56){this.startButtonLook(event);this.onAction('next');return}
    if(p.fy>.81&&p.fx<.69){this.startButtonLook(event);this.onAction('reload');return}
    if(p.fy<.19&&p.fx>.69){this.startButtonLook(event);this.onAction('focus');return}
    if(this.lookPointerId!==null){this.pendingJump=true;return}
    this.lookPointerId=event.pointerId;
    this.previousLook=p;
    this.tapOrigin={x:p.x,y:p.y,time:performance.now()};this.moved=false;
    const shoot=()=>{
      this.shotId=event.pointerId;
      this.onAction('fire');
    };
    if(p.fx>.79&&p.fy>.6)shoot();
    else this.holdTimer=window.setTimeout(()=>{if(!this.moved&&this.lookPointerId===event.pointerId)shoot()},185);
  };

  private readonly onStickPointerDown = (event: PointerEvent): void => {
    event.preventDefault();
    this.movePointerId = event.pointerId;
    const p=finger(event);
    this.moveOrigin = p;
    this.updateStick(p.x,p.y);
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

  private startButtonLook(event: PointerEvent): void {
    if (this.buttonLook) return;
    const {x,y} = finger(event);
    this.buttonLook = {id:event.pointerId,x,y};
  }

  private readonly onActionButtonDown = (event: PointerEvent): void => {
    if (event.pointerType !== 'touch' || !(event.target instanceof Element)) return;
    const button = event.target.closest('button');
    if (!button || button.id === 'pause-touch') return;
    button.setPointerCapture(event.pointerId);
    this.startButtonLook(event);
  };

  private readonly endButtonLook = (event: PointerEvent): void => {
    if (this.buttonLook?.id === event.pointerId) this.buttonLook = null;
  };

  private turnByTouch(dx:number, dy:number):void {
    const speed=Math.max(1.4,Math.min(3,1050/Math.min(innerWidth,innerHeight)));
    this.applyLookDelta(dx*speed,dy*speed*.78);
  }

  private readonly onPointerMove = (event: PointerEvent): void => {
    if (this.buttonLook?.id === event.pointerId) {
      const {x,y} = finger(event);
      if (this.lookPointerId === null) this.turnByTouch(x-this.buttonLook.x,y-this.buttonLook.y);
      this.buttonLook = {id:event.pointerId,x,y};
      return;
    }
    if(event.pointerId!==this.movePointerId&&event.pointerId!==this.lookPointerId)return;
    const p=finger(event);
    if (event.pointerId===this.movePointerId) this.updateStick(p.x,p.y);
    if (event.pointerId===this.lookPointerId) {
      const len=Math.hypot(p.x-this.tapOrigin.x,p.y-this.tapOrigin.y);
      if(len>7)this.moved=true;
      this.turnByTouch(p.x-this.previousLook.x,p.y-this.previousLook.y);
      this.previousLook=p;
    }
  };

  private readonly onPointerUp = (event: PointerEvent): void => {
    this.endButtonLook(event);
    if (event.pointerId === this.movePointerId) {
      this.movePointerId = null;
      this.mobileMove = { x: 0, y: 0 };
      this.renderStickPosition(0, 0);
    }
    if (event.pointerId === this.lookPointerId) {
      clearTimeout(this.holdTimer);
      if(event.type==='pointerup'&&this.shotId===null&&!this.moved&&performance.now()-this.tapOrigin.time<250) this.onAction('fire');
      else if(event.type==='pointerup'&&this.shotId===null&&this.tapOrigin.y-this.previousLook.y>56&&performance.now()-this.tapOrigin.time<220)this.pendingJump=true;
      this.onAction('release');this.shotId=null;
      this.lookPointerId=null;
    }
  };

  readonly clearInput = (): void => {
    this.buttonLook=null;
    clearTimeout(this.holdTimer);this.shotId=null;this.onAction('release');
    this.keys.clear();
    this.pendingJump = false;
    this.pendingDash = false;
    this.mobileMove = { x: 0, y: 0 };
    this.movePointerId = null;
    this.lookPointerId = null;
    this.renderStickPosition(0, 0);
  };

  applyLookDelta(deltaX: number, deltaY: number): void {
    this.yaw -= deltaX * LOOK_SENSITIVITY * this.sensitivity;
    this.pitch = clamp(this.pitch - deltaY * LOOK_SENSITIVITY * this.sensitivity, -1.18, 1.18);
  }

  private updateStick(clientX: number, clientY: number): void {
    const dx = clientX - this.moveOrigin.x;
    const dy = clientY - this.moveOrigin.y;
    const radius = clamp(Math.min(innerWidth,innerHeight)*.13,36,74);
    const length = Math.hypot(dx, dy);
    const scale = length < 4 ? 0 : length > radius ? radius / length : 1;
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
