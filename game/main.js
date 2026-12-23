// Boot and frame loop.
(function (DN) {
  'use strict';
  const S = DN.state, G = DN.Game; let last = 0;
  DN.frame = raw => { G.update(raw); DN.Render.draw(Math.min(raw, 0.05)); DN.UI.update(); DN.TitleMusic.tick(S.state === 'MENU', S.time); if (S.currentRoom && S.state !== 'MENU') DN.Audio.score(S.currentFloor, S.activeBoss ? 'boss' : S.enemies.length ? 'fight' : 'calm'); };
  const loop = now => { requestAnimationFrame(loop); const raw = Math.max(0, (now - last) / 1000); last = now; if (!DN.manual) DN.frame(raw); };
  DN.boot = () => { const cv = document.getElementById('view'); G.loadMeta(); DN.Render.init(cv); DN.UI.init(); DN.Core.Input.attach(cv, document.getElementById('stage')); requestAnimationFrame(t => { last = t; loop(t); }); };
  DN.boot();
})(window.DungeonNight = window.DungeonNight || {});
