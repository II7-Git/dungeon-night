// Hue-shifted 6-tone ramps (dark -> light) shared by every baked sprite.
(function (DN) {
  'use strict';
  const R = (s, k = 'cloth') => ({ ramp: s.split(' '), k });
  DN.MAT = {
    void: R('#050409 #07060d #0a0811 #0d0b16 #120f1d #181425'),
    // metals
    steel: R('#05070c #121722 #252d3c #455166 #7b8797 #cfd3cf', 'metal'),
    dark: R('#050609 #10131a #20262f #3a434e #66717c #b9bdb4', 'metal'),
    gold: R('#0d0806 #2b1a0e #54381a #87622c #b99349 #ead08c', 'metal'),
    iron: R('#06070b #11141b #1e232c #333b45 #56616a #8d9797', 'metal'),
    bronze: R('#0b0705 #20140c #3d2a18 #644724 #8f6d3a #c9aa6c', 'metal'),
    blood: R('#0c0406 #220a10 #431219 #6d2026 #a0483d #d99a72', 'metal'),
    obsidian: R('#050509 #10111a #1f2130 #373b52 #60667f #adb2c6', 'metal'),
    // cloth, leather, organic
    crimson: R('#0b0307 #1f070f #3b0d19 #5f1724 #87303a #ae5a50'),
    navy: R('#04060e #0b1122 #152140 #22365f #3a5588 #6b88b4'),
    black: R('#050509 #0d0c14 #17151f #252231 #3b3649 #5c5569'),
    leather: R('#0a0706 #1d1310 #35241b #54392a #7a573e #a17e5b'),
    moss: R('#060908 #121916 #202c25 #35463a #566a50 #87966e'),
    violet: R('#08050f #150c24 #281744 #412768 #63458d #8f70b4'),
    bone: R('#0f0a0b #2c221f #54453a #86745d #b7a485 #e2d5b5'),
    flesh: R('#0e080a #271619 #48302c #704e42 #9c745e #c9a686'),
    pale: R('#0a0c12 #1c222b #36404a #596972 #87989a #bfccc2'),
    ivory: R('#110d0f #2d2527 #554a48 #85776b #b5a690 #e3d9c0'),
    marble: R('#0b0d13 #282c37 #555d69 #8f969b #c6c9c4 #f1eee1'),
    wood: R('#0a0607 #1e1312 #38241c #573b2a #7d5a3f #a5805a'),
    membrane: R('#0c0307 #21060d #400b14 #651620 #92322c #bd6242'),
    // stone per floor
    stone1: R('#080b10 #121920 #202a32 #35424b #546269 #87949a'),
    stone2: R('#0b0608 #1b1113 #301e1f #4b302e #6f4b44 #9f7869'),
    stone3: R('#080a10 #161b25 #2a313d #465060 #6f7a86 #a9b1b3'),
    stone4: R('#060609 #12111a #201d2a #332e41 #50495e #7c738a'),
    horn: R('#0a080b #1e191d #3b3237 #625557 #918176 #c8baa4'),
    clay: R('#0e0709 #28161a #4a2a26 #714636 #9e6d4e #cb9f78'),
    // emissive
    glowCyan: R('#0b4a5a #13808c #22b8b8 #5ce6d6 #a9fff0 #f0fffb', 'glow'),
    glowBlue: R('#123a7a #1f63b8 #38a0ee #7dd3fc #bfeaff #ffffff', 'glow'),
    glowRed: R('#4a0713 #8f1020 #dc2626 #f9703e #ffbf7a #fff3d6', 'glow'),
    glowGold: R('#5c2708 #a8570f #eb9b1f #ffcf4a #ffec9c #fffdec', 'glow'),
    glowViolet: R('#2c0b5e #5b1fae #9444ec #c07dff #e4bfff #fdf5ff', 'glow'),
    glowGreen: R('#0d3b22 #17733a #3ab54f #84e36b #ccf9a0 #fbffe6', 'glow'),
    glowWhite: R('#6b7a99 #a3b2c9 #d3dde8 #eef4f6 #ffffff #ffffff', 'glow')
  };
  DN.THEME = {
    // foe: colour of enemy magic, eyes and shots
    1: { name: '잊혀진 지하묘지', stone: 'stone1', flame: 'cyan', glow: '#2fd0c8', accent: '#5ce6d6', foe: '#5ce6d6', ambient: 'rgba(5,10,20,0.52)', banner: 'navy', stain: ['#1e3a33', '#28483a'], mortar: '#070b12' },
    2: { name: '핏빛 제단', stone: 'stone2', flame: 'red', glow: '#f0503a', accent: '#ff8a5c', foe: '#ff6b5a', ambient: 'rgba(16,4,9,0.50)', banner: 'crimson', stain: ['#3d0b16', '#541019'], mortar: '#0c0509' },
    3: { name: '빛을 잃은 성당', stone: 'stone3', flame: 'blue', glow: '#7dbdf0', accent: '#bfe0ff', foe: '#ffe08a', ambient: 'rgba(6,10,22,0.54)', banner: 'ivory', stain: ['#1a2233', '#262b3c'], mortar: '#070910', windows: true },
    4: { name: '심연의 왕좌', stone: 'stone4', flame: 'gold', glow: '#f0b040', accent: '#c07dff', foe: '#c07dff', ambient: 'rgba(7,4,16,0.55)', banner: 'violet', stain: ['#2b1450', '#3a1c66'], mortar: '#05040a' }
  };
  DN.RARITY = { Common: '#a8a8b0', Rare: '#4f9dff', Epic: '#b066ff', Legendary: '#ffc53d', Unique: '#ff4d4d' };
})(typeof window !== 'undefined' ? (window.DungeonNight = window.DungeonNight || {}) : (globalThis.DungeonNight = globalThis.DungeonNight || {}));
