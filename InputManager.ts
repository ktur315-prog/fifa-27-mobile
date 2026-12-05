export type ActionTrigger =
  | 'pass'
  | 'through'
  | 'lob'
  | 'shootRelease'
  | 'tackle'
  | 'switchPlayer'
  | 'skill'
  | 'cycleCamera'
  | 'pause';

export class InputManager {
  private keys = new Set<string>();
  private virtualStick = { x: 0, y: 0 };
  private virtualSprint = false;
  private virtualShootHeld = false;
  private shootCharge = 0;
  private isShootKeyHeld = false;
  private pendingTriggers: ActionTrigger[] = [];

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.repeat) return;
    this.keys.add(e.code);

    switch (e.code) {
      case 'KeyJ':
        this.pendingTriggers.push('pass');
        break;
      case 'KeyK':
        this.pendingTriggers.push('through');
        break;
      case 'KeyI':
        this.pendingTriggers.push('lob');
        break;
      case 'KeyL':
        this.isShootKeyHeld = true;
        this.shootCharge = 0.22;
        break;
      case 'Space':
        e.preventDefault();
        this.pendingTriggers.push('tackle');
        break;
      case 'KeyQ':
        this.pendingTriggers.push('switchPlayer');
        break;
      case 'KeyE':
        this.pendingTriggers.push('skill');
        break;
      case 'KeyC':
        this.pendingTriggers.push('cycleCamera');
        break;
      case 'Escape':
        this.pendingTriggers.push('pause');
        break;
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
    if (e.code === 'KeyL' && this.isShootKeyHeld) {
      this.isShootKeyHeld = false;
      this.pendingTriggers.push('shootRelease');
    }
  };

  private onBlur = () => {
    this.keys.clear();
    this.isShootKeyHeld = false;
    this.virtualShootHeld = false;
    this.shootCharge = 0;
  };

  public attach(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  public detach(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
  }

  public setVirtualStick(x: number, y: number): void {
    this.virtualStick.x = x;
    this.virtualStick.y = y;
  }

  public setVirtualSprint(active: boolean): void {
    this.virtualSprint = active;
  }

  public setVirtualShoot(held: boolean): void {
    if (held && !this.virtualShootHeld) {
      this.virtualShootHeld = true;
      this.shootCharge = 0.25;
    } else if (!held && this.virtualShootHeld) {
      this.virtualShootHeld = false;
      this.pendingTriggers.push('shootRelease');
    }
  }

  public triggerVirtualAction(action: ActionTrigger): void {
    this.pendingTriggers.push(action);
  }

  public update(dt: number): void {
    if (this.isShootKeyHeld || this.virtualShootHeld) {
      this.shootCharge = Math.min(1, this.shootCharge + dt * 1.45);
    }
  }

  /**
   * Returns raw directional input in screen space:
   * x: -1 (left) to +1 (right)
   * y: -1 (down) to +1 (up)
   */
  public getMoveVector(): { x: number; y: number } {
    let x = this.virtualStick.x;
    let y = this.virtualStick.y;

    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y -= 1;

    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  public isSprinting(): boolean {
    return this.virtualSprint || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }

  public isChargingShot(): boolean {
    return this.isShootKeyHeld || this.virtualShootHeld;
  }

  public getShotCharge(): number {
    return this.shootCharge;
  }

  public consumeShotCharge(): number {
    const val = Math.max(0.25, this.shootCharge);
    this.shootCharge = 0;
    return val;
  }

  public consumeTriggers(): ActionTrigger[] {
    if (this.pendingTriggers.length === 0) return [];
    const list = [...this.pendingTriggers];
    this.pendingTriggers.length = 0;
    return list;
  }
}
