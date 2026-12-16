import Phaser from 'phaser';

export interface ButtonConfig {
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  fillColor: number;
  borderColor: number;
  textColor?: string;
  fontSize?: number;
  onClick: () => void;
}

export function createPillButton(scene: Phaser.Scene, cfg: ButtonConfig): Phaser.GameObjects.Container {
  const container = scene.add.container(cfg.x, cfg.y).setDepth(200);

  const shadow = scene.add.graphics();
  shadow.fillStyle(0x091224, 0.55);
  shadow.fillRoundedRect(-cfg.width / 2, -cfg.height / 2 + 5, cfg.width, cfg.height, 16);

  const bg = scene.add.graphics();
  const drawBg = (fill: number, border: number) => {
    bg.clear();
    bg.fillStyle(fill, 1);
    bg.fillRoundedRect(-cfg.width / 2, -cfg.height / 2, cfg.width, cfg.height, 16);
    bg.lineStyle(3, border, 1);
    bg.strokeRoundedRect(-cfg.width / 2, -cfg.height / 2, cfg.width, cfg.height, 16);
  };
  drawBg(cfg.fillColor, cfg.borderColor);

  const text = scene.add
    .text(0, 0, cfg.label, {
      fontFamily: `'Trebuchet MS', 'Segoe UI', sans-serif`,
      fontSize: `${cfg.fontSize ?? 22}px`,
      fontStyle: 'bold',
      color: cfg.textColor ?? '#ffffff',
      stroke: '#1b1026',
      strokeThickness: 4,
    })
    .setOrigin(0.5);

  const hitZone = scene.add
    .zone(0, 0, cfg.width, cfg.height)
    .setInteractive({ useHandCursor: true });

  container.add([shadow, bg, text, hitZone]);

  hitZone.on('pointerover', () => {
    drawBg(Phaser.Display.Color.ValueToColor(cfg.fillColor).brighten(16).color, 0xfff3b0);
    scene.tweens.add({
      targets: container,
      y: cfg.y - 3,
      duration: 120,
      ease: 'Quad.easeOut',
    });
  });

  hitZone.on('pointerout', () => {
    drawBg(cfg.fillColor, cfg.borderColor);
    scene.tweens.add({
      targets: container,
      y: cfg.y,
      duration: 120,
      ease: 'Quad.easeOut',
    });
  });

  hitZone.on('pointerdown', () => {
    scene.tweens.add({
      targets: container,
      y: cfg.y + 2,
      duration: 70,
      yoyo: true,
      ease: 'Quad.easeInOut',
      onComplete: () => cfg.onClick(),
    });
  });

  return container;
}

export function createScrollingSky(scene: Phaser.Scene, depth = 0, overscan = 1): {
  bgA: Phaser.GameObjects.Image;
  bgB: Phaser.GameObjects.Image;
  update: (scrollDelta: number, viewWidth: number, viewHeight: number) => void;
} {
  const cam = scene.cameras.main;
  const tex = scene.textures.get('bg_winter_sky').getSourceImage();
  const aspect = tex && tex.height > 0 ? tex.width / tex.height : 16 / 9;
  const displayHeight = Math.ceil(cam.height * overscan);
  const displayWidth = Math.max(Math.ceil(cam.width * overscan), Math.ceil(displayHeight * aspect));
  const yPos = -Math.floor((displayHeight - cam.height) / 2);

  const bgA = scene.add.image(0, yPos, 'bg_winter_sky').setOrigin(0, 0).setScrollFactor(0).setDepth(depth);
  const bgB = scene.add.image(displayWidth, yPos, 'bg_winter_sky').setOrigin(0, 0).setScrollFactor(0).setDepth(depth);
  bgA.setDisplaySize(displayWidth, displayHeight);
  bgB.setDisplaySize(displayWidth, displayHeight);

  let offset = 0;

  return {
    bgA,
    bgB,
    update(scrollDelta: number, viewWidth: number, viewHeight: number) {
      const targetH = Math.ceil(viewHeight * overscan);
      const targetW = Math.max(Math.ceil(viewWidth * overscan), Math.ceil(targetH * aspect));
      const targetY = -Math.floor((targetH - viewHeight) / 2);
      const baseLeft = -Math.floor((viewWidth * (overscan - 1)) / 2);
      if (Math.abs(bgA.displayWidth - targetW) > 1 || Math.abs(bgA.displayHeight - targetH) > 1) {
        bgA.setDisplaySize(targetW, targetH);
        bgB.setDisplaySize(targetW, targetH);
      }
      bgA.y = targetY;
      bgB.y = targetY;
      offset = (offset + scrollDelta) % targetW;
      if (offset < 0) offset += targetW;
      bgA.x = baseLeft - offset;
      bgB.x = baseLeft + targetW - offset;
    },
  };
}
