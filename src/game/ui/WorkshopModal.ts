import Phaser from 'phaser';
import Text from '../../locales/en.json';
import { GEAR_ITEMS } from '../data/catalog';
import { CHARACTERS, MOUNTS } from '../data/roster';
import { gameAudio } from '../utils/audio';
import { formatText } from '../utils/i18n';
import {
  MAX_UPGRADE_LEVEL,
  getUpgradeCost,
  loadRecords,
  saveRecords,
} from '../utils/storage';
import { FONT_FAMILY, THEME, createPillButton, drawFrostedPanel } from '../utils/ui';
import { PixelVfx } from '../vfx/PixelVfx';

export type WorkshopTab = 'upgrades' | 'outfits' | 'rides' | 'gear';

export function renderWorkshopModal(
  scene: Phaser.Scene,
  root: Phaser.GameObjects.Container,
  initialTab: WorkshopTab,
  onChanged: () => void,
  onClose: () => void,
): void {
  let activeTab: WorkshopTab = initialTab;

  const rebuild = () => {
    root.removeAll(true);
    const w = scene.cameras.main.width;
    const h = scene.cameras.main.height;
    const records = loadRecords();

    const backdrop = scene.add.graphics();
    backdrop.fillStyle(0x020617, 0.82);
    backdrop.fillRect(0, 0, w, h);
    const blockZone = scene.add.zone(w * 0.5, h * 0.5, w, h).setInteractive();
    root.add([backdrop, blockZone]);

    const panelW = Math.min(444, w - 20);
    const panelH = Math.min(680, h - 36);
    const px = w * 0.5 - panelW / 2;
    const py = h * 0.5 - panelH / 2;

    const panelGfx = scene.add.graphics();
    drawFrostedPanel(panelGfx, px, py, panelW, panelH, 22, THEME.gold, true);
    root.add(panelGfx);

    // Header + Live Coin/Gem balance
    const title = scene.add
      .text(w * 0.5, py + 28, Text.workshop.heading, {
        fontFamily: FONT_FAMILY,
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#fef08a',
        stroke: '#7f1d1d',
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    root.add(title);

    const balGfx = scene.add.graphics();
    balGfx.fillStyle(0x07142b, 0.9);
    balGfx.fillRoundedRect(w * 0.5 - 108, py + 48, 216, 26, 13);
    balGfx.lineStyle(1.5, THEME.frostBorder, 0.55);
    balGfx.strokeRoundedRect(w * 0.5 - 108, py + 48, 216, 26, 13);

    const cIcon = scene.add.image(w * 0.5 - 88, py + 61, 'ui_coin');
    cIcon.setDisplaySize(18, 18);
    const cTxt = scene.add
      .text(w * 0.5 - 74, py + 61, String(records.coins), {
        fontFamily: FONT_FAMILY,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#fef08a',
      })
      .setOrigin(0, 0.5);

    const gIcon = scene.add.image(w * 0.5 + 16, py + 61, 'ui_gem');
    gIcon.setDisplaySize(18, 18);
    const gTxt = scene.add
      .text(w * 0.5 + 30, py + 61, String(records.gems), {
        fontFamily: FONT_FAMILY,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#7dd3fc',
      })
      .setOrigin(0, 0.5);
    root.add([balGfx, cIcon, cTxt, gIcon, gTxt]);

    // 4 Illustrated Tab Pills
    const tabs: Array<{ id: WorkshopTab; label: string }> = [
      { id: 'upgrades', label: Text.workshop.tabUpgrades },
      { id: 'outfits', label: Text.workshop.tabOutfits },
      { id: 'rides', label: Text.workshop.tabRides },
      { id: 'gear', label: Text.workshop.tabGear },
    ];
    const tabGap = 6;
    const tabW = Math.floor((panelW - 32 - tabGap * 3) / 4);
    const tabY = py + 96;
    const tabStartX = px + 16 + tabW / 2;

    tabs.forEach((tab, i) => {
      const tx = tabStartX + i * (tabW + tabGap);
      const isSel = tab.id === activeTab;
      const tGfx = scene.add.graphics();
      tGfx.fillStyle(isSel ? THEME.crimson : 0x132c52, 1);
      tGfx.fillRoundedRect(tx - tabW / 2, tabY - 15, tabW, 30, 10);
      tGfx.lineStyle(2, isSel ? THEME.gold : 0x475569, 1);
      tGfx.strokeRoundedRect(tx - tabW / 2, tabY - 15, tabW, 30, 10);

      const tLbl = scene.add
        .text(tx, tabY, tab.label, {
          fontFamily: FONT_FAMILY,
          fontSize: '11px',
          fontStyle: 'bold',
          color: isSel ? '#fef08a' : '#cbd5e1',
        })
        .setOrigin(0.5);
      const tHit = scene.add.zone(tx, tabY, tabW, 32).setInteractive({ useHandCursor: true });
      tHit.on('pointerdown', () => {
        activeTab = tab.id;
        gameAudio.playSfx(scene, 'sfx_collect', 0.4, 1.1);
        rebuild();
      });
      root.add([tGfx, tLbl, tHit]);
    });

    const contentTop = py + 124;

    if (activeTab === 'upgrades') {
      const upgradeDefs: Array<{
        kind: 'slingshot' | 'glide' | 'income';
        title: string;
        statLabel: string;
        desc: string;
        iconKey: string;
        level: number;
        baseCost: number;
        accent: number;
      }> = [
        {
          kind: 'slingshot',
          title: Text.title.slingshotCard,
          statLabel: Text.workshop.statPower,
          desc: '+8% Launch Velocity per level',
          iconKey: 'slingshot',
          level: records.slingshotLevel,
          baseCost: 50,
          accent: THEME.crimson,
        },
        {
          kind: 'glide',
          title: Text.title.sledCard,
          statLabel: Text.workshop.statLift,
          desc: '+9% Glide Lift & +15 Boost Fuel',
          iconKey: 'mount_sledge',
          level: records.glideLevel,
          baseCost: 75,
          accent: THEME.iceCyan,
        },
        {
          kind: 'income',
          title: Text.title.incomeCard,
          statLabel: Text.workshop.statIncome,
          desc: '+25% Coins Earned per level',
          iconKey: 'ui_coin',
          level: records.incomeLevel,
          baseCost: 100,
          accent: THEME.gold,
        },
      ];

      const rowH = 122;
      const rowW = panelW - 32;
      upgradeDefs.forEach((u, idx) => {
        const cy = contentTop + rowH / 2 + idx * (rowH + 12);
        const card = scene.add.container(w * 0.5, cy);
        const bg = scene.add.graphics();
        drawFrostedPanel(bg, -rowW / 2, -rowH / 2, rowW, rowH, 16, u.accent, false, 0.94);

        const iconBg = scene.add.graphics();
        iconBg.fillStyle(0xdbeafe, 0.16);
        iconBg.fillRoundedRect(-rowW / 2 + 12, -40, 80, 80, 14);
        const icon = scene.add.image(-rowW / 2 + 52, 0, u.iconKey);
        icon.setDisplaySize(64, 64);

        const name = scene.add
          .text(-rowW / 2 + 104, -34, u.title, {
            fontFamily: FONT_FAMILY,
            fontSize: '16px',
            fontStyle: 'bold',
            color: '#fef08a',
          })
          .setOrigin(0, 0.5);

        const lvBadge = scene.add
          .text(rowW / 2 - 14, -34, formatText(Text.workshop.levelLabel, { lv: u.level, max: MAX_UPGRADE_LEVEL }), {
            fontFamily: FONT_FAMILY,
            fontSize: '12px',
            fontStyle: 'bold',
            color: '#7dd3fc',
          })
          .setOrigin(1, 0.5);

        const desc = scene.add
          .text(-rowW / 2 + 104, -12, u.desc, {
            fontFamily: FONT_FAMILY,
            fontSize: '11px',
            color: '#cbd5e1',
          })
          .setOrigin(0, 0.5);

        // Stat bar
        const barW = rowW - 224;
        const barX = -rowW / 2 + 104;
        const barY = 12;
        const barGfx = scene.add.graphics();
        barGfx.fillStyle(0x07142b, 0.95);
        barGfx.fillRoundedRect(barX, barY, barW, 12, 6);
        barGfx.fillStyle(u.accent, 1);
        barGfx.fillRoundedRect(barX, barY, Math.max(10, (barW * u.level) / MAX_UPGRADE_LEVEL), 12, 6);

        const cost = getUpgradeCost(u.baseCost, u.level);
        const isMax = u.level >= MAX_UPGRADE_LEVEL;
        const canAfford = records.coins >= cost;

        const btn = createPillButton(scene, {
          x: rowW / 2 - 58,
          y: 22,
          width: 96,
          height: 36,
          label: isMax ? Text.title.maxedBtn : String(cost),
          iconKey: isMax ? undefined : 'ui_coin',
          iconSize: 16,
          fillColor: isMax ? THEME.emeraldDark : canAfford ? THEME.emerald : THEME.slateMuted,
          borderColor: isMax ? 0x86efac : canAfford ? 0xa7f3d0 : 0x64748b,
          fontSize: 13,
          onClick: () => {
            if (isMax) return;
            const cur = loadRecords();
            if (cur.coins < cost) {
              gameAudio.playSfx(scene, 'sfx_hit', 0.4, 1.15);
              return;
            }
            const next = { ...cur, coins: cur.coins - cost };
            if (u.kind === 'slingshot') next.slingshotLevel += 1;
            else if (u.kind === 'glide') next.glideLevel += 1;
            else next.incomeLevel += 1;
            saveRecords(next);
            gameAudio.playSfx(scene, 'sfx_boost', 0.65, 1.1);
            PixelVfx.play(scene, 'collect-burst', w * 0.5, cy, { scale: 2, depth: 700 });
            onChanged();
            rebuild();
          },
        });

        card.add([bg, iconBg, icon, name, lvBadge, desc, barGfx, btn]);
        root.add(card);
      });
    } else if (activeTab === 'outfits') {
      const cols = 2;
      const cellGap = 10;
      const cellW = Math.floor((panelW - 32 - cellGap) / cols);
      const cellH = 98;
      const startX = px + 16 + cellW / 2;

      CHARACTERS.forEach((charDef, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const cx = startX + col * (cellW + cellGap);
        const cy = contentTop + cellH / 2 + row * (cellH + 8);
        const equipped = records.characterId === charDef.id;

        const card = createWorkshopItemCard(scene, {
          x: cx,
          y: cy,
          width: cellW,
          height: cellH,
          iconKey: charDef.textureKey,
          name: charDef.name,
          desc: charDef.perk,
          equipped,
          unlocked: true,
          accentColor: THEME.gold,
          onAction: () => {
            const cur = loadRecords();
            saveRecords({ ...cur, characterId: charDef.id });
            gameAudio.playSfx(scene, 'sfx_collect', 0.6, 1.15);
            PixelVfx.play(scene, 'collect-burst', cx, cy, { scale: 1, depth: 700 });
            onChanged();
            rebuild();
          },
        });
        root.add(card);
      });
    } else if (activeTab === 'rides') {
      const rowW = panelW - 32;
      const rowH = 84;
      MOUNTS.forEach((mountDef, idx) => {
        const cy = contentTop + rowH / 2 + idx * (rowH + 8);
        const equipped = records.mountId === mountDef.id;
        const card = createWorkshopItemCard(scene, {
          x: w * 0.5,
          y: cy,
          width: rowW,
          height: rowH,
          iconKey: mountDef.textureKey,
          name: mountDef.name,
          desc: mountDef.perk,
          equipped,
          unlocked: true,
          accentColor: THEME.iceCyan,
          onAction: () => {
            const cur = loadRecords();
            saveRecords({ ...cur, mountId: mountDef.id });
            gameAudio.playSfx(scene, 'sfx_collect', 0.6, 0.95);
            PixelVfx.play(scene, 'collect-burst', w * 0.5, cy, { scale: 1, depth: 700 });
            onChanged();
            rebuild();
          },
        });
        root.add(card);
      });
    } else {
      // Gear tab
      const rowW = panelW - 32;
      const rowH = 104;
      GEAR_ITEMS.forEach((gear, idx) => {
        const cy = contentTop + rowH / 2 + idx * (rowH + 10);
        const unlocked = records.unlockedGearIds.includes(gear.id);
        const equipped = records.equippedGearId === gear.id;
        const canAfford = records.coins >= gear.costCoins;

        const card = createWorkshopItemCard(scene, {
          x: w * 0.5,
          y: cy,
          width: rowW,
          height: rowH,
          iconKey: gear.iconKey,
          name: gear.name,
          desc: gear.description,
          equipped,
          unlocked,
          costCoins: gear.costCoins,
          canAfford,
          accentColor: gear.accentColor,
          onAction: () => {
            const cur = loadRecords();
            if (!cur.unlockedGearIds.includes(gear.id)) {
              if (cur.coins < gear.costCoins) {
                gameAudio.playSfx(scene, 'sfx_hit', 0.4, 1.15);
                return;
              }
              saveRecords({
                ...cur,
                coins: cur.coins - gear.costCoins,
                unlockedGearIds: [...cur.unlockedGearIds, gear.id],
                equippedGearId: gear.id,
              });
              gameAudio.playSfx(scene, 'sfx_deliver', 0.7);
              PixelVfx.play(scene, 'collect-burst', w * 0.5, cy, { scale: 2, depth: 700 });
            } else {
              saveRecords({ ...cur, equippedGearId: gear.id });
              gameAudio.playSfx(scene, 'sfx_collect', 0.6, 1.1);
            }
            onChanged();
            rebuild();
          },
        });
        root.add(card);
      });
    }

    const closeBtn = createPillButton(scene, {
      x: w * 0.5,
      y: py + panelH - 32,
      width: 164,
      height: 40,
      label: Text.title.closeModal,
      fillColor: THEME.panelInner,
      borderColor: THEME.frostBorder,
      fontSize: 15,
      onClick: () => {
        root.removeAll(true);
        onClose();
      },
    });
    root.add(closeBtn);
  };

  rebuild();
}

function createWorkshopItemCard(
  scene: Phaser.Scene,
  cfg: {
    x: number;
    y: number;
    width: number;
    height: number;
    iconKey: string;
    name: string;
    desc: string;
    equipped: boolean;
    unlocked: boolean;
    costCoins?: number;
    canAfford?: boolean;
    accentColor: number;
    onAction: () => void;
  },
): Phaser.GameObjects.Container {
  const c = scene.add.container(cfg.x, cfg.y);
  const bg = scene.add.graphics();
  drawFrostedPanel(
    bg,
    -cfg.width / 2,
    -cfg.height / 2,
    cfg.width,
    cfg.height,
    14,
    cfg.equipped ? THEME.gold : cfg.unlocked ? cfg.accentColor : 0x475569,
    false,
    cfg.equipped ? 0.98 : 0.88,
  );

  const iconSize = Math.min(54, cfg.height - 20);
  const iconX = -cfg.width / 2 + 34;
  const iconBox = scene.add.graphics();
  iconBox.fillStyle(0xdbeafe, 0.14);
  iconBox.fillRoundedRect(iconX - iconSize / 2 - 4, -iconSize / 2 - 4, iconSize + 8, iconSize + 8, 10);

  const icon = scene.add.image(iconX, 0, cfg.iconKey);
  icon.setDisplaySize(iconSize, iconSize);
  if (cfg.equipped) {
    icon.enableFilters();
    icon.filters.internal.addGlow(THEME.gold, 3, 0, 1);
  }

  const textX = iconX + iconSize / 2 + 12;
  const nameTxt = scene.add
    .text(textX, -18, cfg.name, {
      fontFamily: FONT_FAMILY,
      fontSize: '13px',
      fontStyle: 'bold',
      color: cfg.equipped ? '#fef08a' : '#ffffff',
    })
    .setOrigin(0, 0.5);

  const descTxt = scene.add
    .text(textX, 2, cfg.desc, {
      fontFamily: FONT_FAMILY,
      fontSize: '10px',
      color: '#bae6fd',
      wordWrap: { width: cfg.width - (textX + cfg.width / 2) - 86 },
    })
    .setOrigin(0, 0.5);

  c.add([bg, iconBox, icon, nameTxt, descTxt]);

  if (cfg.width > 240) {
    const btnLabel = cfg.equipped
      ? Text.workshop.equipped
      : cfg.unlocked
        ? Text.workshop.equip
        : String(cfg.costCoins ?? 0);
    const btn = createPillButton(scene, {
      x: cfg.width / 2 - 50,
      y: 0,
      width: 82,
      height: 32,
      label: btnLabel,
      iconKey: !cfg.unlocked ? 'ui_coin' : undefined,
      iconSize: 14,
      fillColor: cfg.equipped
        ? THEME.emeraldDark
        : cfg.unlocked
          ? THEME.iceCyan
          : cfg.canAfford
            ? THEME.emerald
            : THEME.slateMuted,
      borderColor: cfg.equipped ? 0x86efac : THEME.frostBorder,
      fontSize: 11,
      onClick: cfg.onAction,
    });
    c.add(btn);
  } else {
    const pill = scene.add
      .text(textX, 24, cfg.equipped ? Text.workshop.equipped : Text.workshop.equip, {
        fontFamily: FONT_FAMILY,
        fontSize: '10px',
        fontStyle: 'bold',
        color: cfg.equipped ? '#0f172a' : '#e0f2fe',
        backgroundColor: cfg.equipped ? '#facc15' : '#1e3a5f',
        padding: { x: 8, y: 2 },
      })
      .setOrigin(0, 0.5);
    const hit = scene.add.zone(0, 0, cfg.width, cfg.height).setInteractive({ useHandCursor: true });
    hit.on('pointerdown', cfg.onAction);
    c.add([pill, hit]);
  }

  return c;
}
