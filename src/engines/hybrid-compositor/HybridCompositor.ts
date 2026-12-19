import { render2DSceneToCanvas } from '@/src/engines/renderer-2d/PixiStage2DEngine';
import { ThreeStage3DEngine } from '@/src/engines/renderer-3d/ThreeStage3DEngine';
import type { AssetRecord, CharacterProfile, SceneData } from '@/src/types/studio';

export class HybridCompositor {
  private offscreen3DHost: HTMLDivElement | null = null;
  private engine3D: ThreeStage3DEngine | null = null;

  initOffscreen3D(width: number, height: number): void {
    if (this.engine3D) return;
    this.offscreen3DHost = document.createElement('div');
    this.offscreen3DHost.style.width = `${width}px`;
    this.offscreen3DHost.style.height = `${height}px`;
    this.offscreen3DHost.style.position = 'fixed';
    this.offscreen3DHost.style.left = '-9999px';
    this.offscreen3DHost.style.top = '-9999px';
    this.offscreen3DHost.style.pointerEvents = 'none';
    document.body.appendChild(this.offscreen3DHost);

    this.engine3D = new ThreeStage3DEngine();
    this.engine3D.mount(this.offscreen3DHost, { transparent: true, interactive: false });
  }

  async compositeSceneFrame(
    targetCanvas: HTMLCanvasElement,
    scene: SceneData,
    localTime: number,
    assets: AssetRecord[],
    characters: CharacterProfile[],
    options: { renderSubtitles?: boolean } = {},
  ): Promise<void> {
    const { width, height } = targetCanvas;
    const ctx = targetCanvas.getContext('2d');
    if (!ctx) return;

    // Wait for fonts before drawing text (Section XXI)
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }

    const has3D = scene.mode === '3d' || scene.mode === 'hybrid' || scene.objects.some((o) => o.dimension === '3d');

    // 1. Render background + 2D layer (without subtitles yet so 3D can sit properly in hybrid)
    render2DSceneToCanvas(ctx, width, height, scene, localTime, assets, characters, {
      renderSubtitles: !has3D && options.renderSubtitles !== false,
    });

    // 2. Render 3D layer and composite on top of 2D background
    if (has3D) {
      this.initOffscreen3D(width, height);
      if (this.engine3D) {
        await this.engine3D.syncScene(scene, assets, characters, localTime);
        const canvas3D = this.engine3D.renderFrame(width, height);
        if (canvas3D) {
          ctx.drawImage(canvas3D, 0, 0, width, height);
        }
      }
      // Draw subtitles on top of composited 2D + 3D
      if (options.renderSubtitles !== false) {
        const activeDlgs = scene.dialogues.filter(
          (d) => localTime >= d.startTime && localTime <= d.startTime + d.duration,
        );
        if (activeDlgs.length > 0) {
          const dlg = activeDlgs[0];
          const scaleToStage = Math.min(width / 1920, height / 1080);
          const ox = (width - 1920 * scaleToStage) / 2;
          const oy = (height - 1080 * scaleToStage) / 2;
          ctx.save();
          ctx.translate(ox, oy);
          ctx.scale(scaleToStage, scaleToStage);
          ctx.fillStyle = 'rgba(11, 13, 18, 0.84)';
          ctx.beginPath();
          ctx.roundRect(260, 910, 1400, 110, 14);
          ctx.fill();
          ctx.strokeStyle = 'rgba(245, 158, 11, 0.5)';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = '#fbbf24';
          ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(dlg.characterName, 960, 948);
          ctx.fillStyle = '#f8fafc';
          ctx.font = '500 30px "DM Sans", sans-serif';
          ctx.fillText(dlg.text, 960, 992, 1320);
          ctx.restore();
        }
      }
    }
  }

  dispose(): void {
    this.engine3D?.dispose();
    this.engine3D = null;
    if (this.offscreen3DHost && this.offscreen3DHost.parentNode) {
      this.offscreen3DHost.parentNode.removeChild(this.offscreen3DHost);
    }
    this.offscreen3DHost = null;
  }
}
