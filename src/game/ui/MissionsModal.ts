import Phaser from 'phaser';
import Text from '../../locales/en.json';
import { MISSIONS, ROUTES } from '../data/catalog';
import { gameAudio } from '../utils/audio';
import { formatText } from '../utils/i18n';
import { loadRecords, saveRecords } from '../utils/storage';
import { FONT_FAMILY, THEME, createPillButton, drawFrostedPanel } from '../utils/ui';
import { PixelVfx } from '../vfx/PixelVfx';

export type MissionsTab = 'map' | 'missions';

export function renderMissionsModal(
  scene: Phaser.Scene,
  root: Phaser.GameObjects.Container,
  initialTab: MissionsTab,
  onChanged: () => void,
  onPlayRoute: () => void,
  onClose: () => void,
): void {
  let activeTab: MissionsTab = initialTab;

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
    const panelH = Math.min(660, h - 36);
    const px = w * 0.5 - panelW / 2;
    const py = h * 0.5 - panelH / 2;

    const panelGfx = scene.add.graphics();
    drawFrostedPanel(panelGfx, px, py, panelW, panelH, 22, THEME.iceCyan, true);
    root.add(panelGfx);

    const icon = scene.add.image(px + 38, py + 34, 'ui_compass');
    icon.setDisplaySize(40, 40);
    const title = scene.add
      .text(w * 0.5 + 10, py + 34, Text.missions.heading, {
        fontFamily: FONT_FAMILY,
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#fef08a',
        stroke: '#0f172a',
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    root.add([icon, title]);

    // 2 Tabs
    const tabs: Array<{ id: MissionsTab; label: string }> = [
      { id: 'map', label: Text.missions.tabMap },
      { id: 'missions', label: Text.missions.tabMissions },
    ];
    const tabW = Math.floor((panelW - 44) / 2);
    const tabY = py + 76;
    tabs.forEach((tab, idx) => {
      const tx = px + 18 + tabW / 2 + idx * (tabW + 8);
      const sel = tab.id === activeTab;
      const tGfx = scene.add.graphics();
      tGfx.fillStyle(sel ? THEME.crimson : 0x132c52, 1);
      tGfx.fillRoundedRect(tx - tabW / 2, tabY - 15, tabW, 30, 10);
      tGfx.lineStyle(2, sel ? THEME.gold : 0x475569, 1);
      tGfx.strokeRoundedRect(tx - tabW / 2, tabY - 15, tabW, 30, 10);
      const tLbl = scene.add
        .text(tx, tabY, tab.label, {
          fontFamily: FONT_FAMILY,
          fontSize: '12px',
          fontStyle: 'bold',
          color: sel ? '#fef08a' : '#cbd5e1',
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

    const contentTop = py + 110;

    if (activeTab === 'map') {
      // Connecting North Pole dotted flight line between routes
      const pathGfx = scene.add.graphics();
      pathGfx.lineStyle(4, THEME.gold, 0.45);
      const rowH = 104;
      const rowW = panelW - 32;
      for (let i = 0; i < ROUTES.length - 1; i++) {
        const y1 = contentTop + rowH / 2 + i * (rowH + 10);
        const y2 = contentTop + rowH / 2 + (i + 1) * (rowH + 10);
        pathGfx.strokeLineShape(new Phaser.Geom.Line(px + 44, y1, px + 44, y2));
      }
      root.add(pathGfx);

      ROUTES.forEach((route, idx) => {
        const cy = contentTop + rowH / 2 + idx * (rowH + 10);
        const unlocked = records.unlockedRoutes.includes(route.id);
        const selected = records.routeId === route.id;
        const canBuyGems = records.gems >= route.earlyUnlockGems;

        const c = scene.add.container(w * 0.5, cy);
        const bg = scene.add.graphics();
        drawFrostedPanel(
          bg,
          -rowW / 2,
          -rowH / 2,
          rowW,
          rowH,
          16,
          selected ? THEME.gold : unlocked ? route.accentColor : 0x475569,
          false,
          selected ? 0.98 : 0.88,
        );

        const nodeGfx = scene.add.graphics();
        nodeGfx.fillStyle(unlocked ? route.accentColor : 0x334155, 1);
        nodeGfx.fillCircle(-rowW / 2 + 28, 0, 14);
        nodeGfx.lineStyle(2.5, 0xffffff, 0.9);
        nodeGfx.strokeCircle(-rowW / 2 + 28, 0, 14);

        const num = scene.add
          .text(-rowW / 2 + 28, 0, String(idx + 1), {
            fontFamily: FONT_FAMILY,
            fontSize: '14px',
            fontStyle: 'bold',
            color: '#0f172a',
          })
          .setOrigin(0.5);

        const rName = scene.add
          .text(-rowW / 2 + 54, -22, route.name, {
            fontFamily: FONT_FAMILY,
            fontSize: '15px',
            fontStyle: 'bold',
            color: selected ? '#fef08a' : '#ffffff',
          })
          .setOrigin(0, 0.5);

        const rGoal = scene.add
          .text(
            -rowW / 2 + 54,
            2,
            formatText(Text.missions.routeGoal, { m: route.goalDistance, mult: route.coinMult }),
            {
              fontFamily: FONT_FAMILY,
              fontSize: '11px',
              color: '#bae6fd',
            },
          )
          .setOrigin(0, 0.5);

        const lockInfo = scene.add
          .text(
            -rowW / 2 + 54,
            24,
            unlocked
              ? selected
                ? Text.missions.selectedRoute
                : Text.missions.selectRoute
              : formatText(Text.missions.unlockNeed, { m: route.unlockDistance, gems: route.earlyUnlockGems }),
            {
              fontFamily: FONT_FAMILY,
              fontSize: '10px',
              fontStyle: 'bold',
              color: unlocked ? '#86efac' : '#fca5a5',
            },
          )
          .setOrigin(0, 0.5);

        const btn = createPillButton(scene, {
          x: rowW / 2 - 58,
          y: 0,
          width: 98,
          height: 36,
          label: selected
            ? Text.title.playButton
            : unlocked
              ? Text.missions.selectRoute
              : String(route.earlyUnlockGems),
          iconKey: !unlocked ? 'ui_gem' : undefined,
          iconSize: 15,
          fillColor: selected
            ? THEME.crimson
            : unlocked
              ? THEME.iceCyan
              : canBuyGems
                ? THEME.emerald
                : THEME.slateMuted,
          borderColor: selected ? THEME.gold : THEME.frostBorder,
          fontSize: 11,
          onClick: () => {
            const cur = loadRecords();
            if (!cur.unlockedRoutes.includes(route.id)) {
              if (cur.gems < route.earlyUnlockGems) {
                gameAudio.playSfx(scene, 'sfx_hit', 0.4, 1.15);
                return;
              }
              saveRecords({
                ...cur,
                gems: cur.gems - route.earlyUnlockGems,
                unlockedRoutes: [...cur.unlockedRoutes, route.id],
                routeId: route.id,
              });
              gameAudio.playSfx(scene, 'sfx_deliver', 0.7);
              PixelVfx.play(scene, 'collect-burst', w * 0.5, cy, { scale: 2, depth: 700 });
              onChanged();
              rebuild();
            } else if (selected) {
              root.removeAll(true);
              onPlayRoute();
            } else {
              saveRecords({ ...cur, routeId: route.id });
              gameAudio.playSfx(scene, 'sfx_collect', 0.6);
              onChanged();
              rebuild();
            }
          },
        });

        c.add([bg, nodeGfx, num, rName, rGoal, lockInfo, btn]);
        root.add(c);
      });
    } else {
      const rowH = 104;
      const rowW = panelW - 32;
      MISSIONS.forEach((m, idx) => {
        const cy = contentTop + rowH / 2 + idx * (rowH + 10);
        const curVal =
          m.id === 'm_deliver3'
            ? records.missions.deliveriesSingleRunBest
            : m.id === 'm_gifts10'
              ? records.missions.totalGifts
              : m.id === 'm_dist300'
                ? records.missions.bestDistance
                : records.missions.totalRings;
        const done = curVal >= m.target;
        const claimed = records.missions.claimedIds.includes(m.id);

        const c = scene.add.container(w * 0.5, cy);
        const bg = scene.add.graphics();
        drawFrostedPanel(
          bg,
          -rowW / 2,
          -rowH / 2,
          rowW,
          rowH,
          16,
          claimed ? THEME.emerald : done ? THEME.gold : THEME.frostBorder,
          false,
          0.92,
        );

        const mIcon = scene.add.image(-rowW / 2 + 34, 0, m.iconKey);
        mIcon.setDisplaySize(44, 44);

        const mName = scene.add
          .text(-rowW / 2 + 66, -24, m.name, {
            fontFamily: FONT_FAMILY,
            fontSize: '14px',
            fontStyle: 'bold',
            color: '#fef08a',
          })
          .setOrigin(0, 0.5);

        const mDesc = scene.add
          .text(-rowW / 2 + 66, -4, m.description, {
            fontFamily: FONT_FAMILY,
            fontSize: '11px',
            color: '#cbd5e1',
          })
          .setOrigin(0, 0.5);

        const progBarW = rowW - 186;
        const progBarX = -rowW / 2 + 66;
        const progBarY = 16;
        const ratio = Math.min(1, curVal / m.target);
        const pGfx = scene.add.graphics();
        pGfx.fillStyle(0x07142b, 0.95);
        pGfx.fillRoundedRect(progBarX, progBarY, progBarW, 12, 6);
        if (ratio > 0) {
          pGfx.fillStyle(done ? THEME.emerald : THEME.iceCyan, 1);
          pGfx.fillRoundedRect(progBarX, progBarY, Math.max(8, progBarW * ratio), 12, 6);
        }

        const pTxt = scene.add
          .text(
            progBarX + progBarW / 2,
            progBarY + 6,
            formatText(Text.missions.inProgress, { cur: Math.min(curVal, m.target), target: m.target }),
            { fontFamily: FONT_FAMILY, fontSize: '9px', fontStyle: 'bold', color: '#ffffff' },
          )
          .setOrigin(0.5);

        const btn = createPillButton(scene, {
          x: rowW / 2 - 54,
          y: 0,
          width: 90,
          height: 36,
          label: claimed
            ? Text.missions.claimed
            : done
              ? Text.missions.claim
              : `+${m.rewardCoins}`,
          iconKey: !claimed && !done ? 'ui_coin' : undefined,
          iconSize: 14,
          fillColor: claimed ? THEME.slateMuted : done ? THEME.emerald : THEME.panelInner,
          borderColor: claimed ? 0x64748b : done ? 0xa7f3d0 : THEME.gold,
          fontSize: 12,
          onClick: () => {
            if (!done || claimed) return;
            const cur = loadRecords();
            if (cur.missions.claimedIds.includes(m.id)) return;
            saveRecords({
              ...cur,
              coins: cur.coins + m.rewardCoins,
              gems: cur.gems + m.rewardGems,
              missions: {
                ...cur.missions,
                claimedIds: [...cur.missions.claimedIds, m.id],
              },
            });
            gameAudio.playSfx(scene, 'sfx_deliver', 0.75);
            PixelVfx.play(scene, 'collect-burst', w * 0.5, cy, { scale: 2, depth: 700 });
            onChanged();
            rebuild();
          },
        });

        c.add([bg, mIcon, mName, mDesc, pGfx, pTxt, btn]);
        root.add(c);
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
