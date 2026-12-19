import type { CropRect } from './media-canvas';

export type AspectPreset = 'free' | '1:1' | '4:5' | '16:9' | '9:16';

const MIN_SIZE = 0.1;

function parseRatio(preset: AspectPreset): number | null {
  switch (preset) {
    case '1:1':
      return 1;
    case '4:5':
      return 4 / 5;
    case '16:9':
      return 16 / 9;
    case '9:16':
      return 9 / 16;
    case 'free':
    default:
      return null;
  }
}

export class CropController {
  private stage: HTMLElement;
  private box: HTMLElement;
  private onChange: (rect: CropRect) => void;
  private rect: CropRect = { x: 0, y: 0, w: 1, h: 1 };
  private aspect: AspectPreset = 'free';
  private mediaAspect = 1;
  private dragMode: 'move' | 'resize' | null = null;
  private startX = 0;
  private startY = 0;
  private startRect: CropRect = { x: 0, y: 0, w: 1, h: 1 };

  constructor(stage: HTMLElement, box: HTMLElement, onChange: (rect: CropRect) => void) {
    this.stage = stage;
    this.box = box;
    this.onChange = onChange;

    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.handlePointerMove = this.handlePointerMove.bind(this);
    this.handlePointerUp = this.handlePointerUp.bind(this);

    this.box.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    this.render();
  }

  public setMediaAspect(width: number, height: number): void {
    if (width > 0 && height > 0) {
      this.mediaAspect = width / height;
    }
    this.applyAspect(this.aspect, true);
  }

  public setAspect(preset: AspectPreset): void {
    this.aspect = preset;
    this.applyAspect(preset, true);
  }

  public reset(): void {
    this.rect = { x: 0, y: 0, w: 1, h: 1 };
    if (this.aspect !== 'free') {
      this.applyAspect(this.aspect, true);
    } else {
      this.render();
      this.onChange({ ...this.rect });
    }
  }

  public getRect(): CropRect {
    return { ...this.rect };
  }

  private applyAspect(preset: AspectPreset, center: boolean): void {
    const targetRatio = parseRatio(preset);
    if (!targetRatio) {
      this.render();
      this.onChange({ ...this.rect });
      return;
    }

    // Normalized crop box ratio: (w * mediaW) / (h * mediaH) = targetRatio => w / h = targetRatio / mediaAspect
    const normRatio = targetRatio / Math.max(0.01, this.mediaAspect);
    let w = 1;
    let h = 1;
    if (normRatio >= 1) {
      w = 1;
      h = 1 / normRatio;
    } else {
      h = 1;
      w = normRatio;
    }

    const x = center ? (1 - w) / 2 : Math.min(this.rect.x, 1 - w);
    const y = center ? (1 - h) / 2 : Math.min(this.rect.y, 1 - h);
    this.rect = {
      x: Math.max(0, x),
      y: Math.max(0, y),
      w: Math.max(MIN_SIZE, Math.min(1, w)),
      h: Math.max(MIN_SIZE, Math.min(1, h)),
    };
    this.render();
    this.onChange({ ...this.rect });
  }

  private handlePointerDown(event: PointerEvent): void {
    const target = event.target as HTMLElement | null;
    if (!target) return;
    event.preventDefault();
    this.dragMode = target.dataset.handle === 'se' ? 'resize' : 'move';
    this.startX = event.clientX;
    this.startY = event.clientY;
    this.startRect = { ...this.rect };
    this.box.setPointerCapture?.(event.pointerId);
  }

  private handlePointerMove(event: PointerEvent): void {
    if (!this.dragMode) return;
    const stageRect = this.stage.getBoundingClientRect();
    if (stageRect.width <= 0 || stageRect.height <= 0) return;

    const dx = (event.clientX - this.startX) / stageRect.width;
    const dy = (event.clientY - this.startY) / stageRect.height;

    if (this.dragMode === 'move') {
      const x = Math.max(0, Math.min(1 - this.startRect.w, this.startRect.x + dx));
      const y = Math.max(0, Math.min(1 - this.startRect.h, this.startRect.y + dy));
      this.rect = { ...this.startRect, x, y };
    } else {
      const maxW = 1 - this.startRect.x;
      const maxH = 1 - this.startRect.y;
      let w = Math.max(MIN_SIZE, Math.min(maxW, this.startRect.w + dx));
      let h = Math.max(MIN_SIZE, Math.min(maxH, this.startRect.h + dy));

      const targetRatio = parseRatio(this.aspect);
      if (targetRatio) {
        const normRatio = targetRatio / Math.max(0.01, this.mediaAspect);
        h = w / normRatio;
        if (h > maxH) {
          h = maxH;
          w = h * normRatio;
        }
        if (w > maxW) {
          w = maxW;
          h = w / normRatio;
        }
        if (h < MIN_SIZE) {
          h = MIN_SIZE;
          w = Math.min(maxW, h * normRatio);
        }
      }

      this.rect = { ...this.startRect, w, h };
    }

    this.render();
    this.onChange({ ...this.rect });
  }

  private handlePointerUp(): void {
    this.dragMode = null;
  }

  private render(): void {
    this.box.style.left = `${(this.rect.x * 100).toFixed(2)}%`;
    this.box.style.top = `${(this.rect.y * 100).toFixed(2)}%`;
    this.box.style.width = `${(this.rect.w * 100).toFixed(2)}%`;
    this.box.style.height = `${(this.rect.h * 100).toFixed(2)}%`;
  }

  public destroy(): void {
    this.box.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
  }
}
