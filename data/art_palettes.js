// Hue-shifted 6-tone ramps (dark -> light) shared by every baked sprite.
(function (DN) {
  'use strict';
  const R = (s, k = 'cloth') => ({ ramp: s.split(' '), k });
  DN.MAT = {
    void: R('#050409 #07060d #0a0811 #0d0b16 #120f1d #181425'),
    // metals
    steel: R('#12121d #252a3e #434c66 #6f7b93 #a9b3bd #f0ead6', 'metal'),
    dark: R('#0d0b14 #1b1a29 #2e2f44 #4a4f68 #747f96 #b9c4cc', 'metal'),
    gold: R('#26110f #572c17 #915719 #cc8f30 #f0cc66 #fff5c4', 'metal'),
    iron: R('#0f0d13 #211e27 #38343f #57525c #827c80 #bdb4ab', 'metal'),
    bronze: R('#1a0f14 #3b211f #643a27 #935e35 #c39055 #ecd193', 'metal'),
    blood: R('#17060f #380a18 #651420 #9a2529 #d14c3d #f59a6c', 'metal'),
    obsidian: R('#08060e #15101f #251c38 #3d2f5a #66528c #a899cf', 'metal'),
    // cloth, leather, organic
    crimson: R('#1b0815 #390d20 #661827 #8f2530 #b83c37 #d8674a'),
    navy: R('#0b0a1a #161a35 #243056 #38507c #5a7ca3 #93b6c6'),
    black: R('#09070f #13101b #1f1b2a #2f2a3c #453f53 #665f72'),
    leather: R('#150b10 #2d1819 #4b2a20 #6f432b #9a663f #c79760'),
    moss: R('#0b1014 #17231f #28392b #425636 #687a48 #98a566'),
    violet: R('#100820 #221040 #3d1d6b #6034a0 #8f5bd0 #c79bf2'),
    bone: R('#241a21 #4a3a3a #7a6757 #ab9878 #d6c7a0 #f6eed2'),
    flesh: R('#1d1019 #3f2129 #6b3c3a #97604f #c18d6c #e6bd94'),
    pale: R('#161726 #2c3246 #4c5a6c #788c93 #a9bcb6 #dce8d6'),
    ivory: R('#221823 #4c3a47 #82696a #b69c8d #dfcdb0 #fbf4da'),
    wood: R('#160c10 #2e1a18 #4d2e20 #72482c #9c6d40 #c59b61'),
    membrane: R('#12040c #2d0712 #520d18 #7f1d1d #b23a26 #e2703a'),
    // stone per floor
    stone1: R('#0c1119 #1a2430 #2c3a47 #455762 #677c82 #97aca6'),
    stone2: R('#13090f #28141b #442429 #663a38 #8c5b50 #b88b74'),
    stone3: R('#08070f #14111f #231e34 #38304f #574a72 #8573a0'),
    clay: R('#1c0e14 #3e1f20 #69382a #965a37 #c28750 #e6bd7e'),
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
    1: { name: '잊혀진 지하묘지', stone: 'stone1', flame: 'cyan', glow: '#2fd0c8', accent: '#5ce6d6', ambient: 'rgba(5,10,20,0.52)', banner: 'navy', stain: ['#1e3a33', '#28483a'], mortar: '#070b12' },
    2: { name: '핏빛 제단', stone: 'stone2', flame: 'red', glow: '#f0503a', accent: '#ff8a5c', ambient: 'rgba(16,4,9,0.50)', banner: 'crimson', stain: ['#3d0b16', '#541019'], mortar: '#0c0509' },
    3: { name: '심연의 왕좌', stone: 'stone3', flame: 'gold', glow: '#f0b040', accent: '#c07dff', ambient: 'rgba(7,4,16,0.55)', banner: 'violet', stain: ['#2b1450', '#3a1c66'], mortar: '#05040a' }
  };
  DN.RARITY = { Common: '#a8a8b0', Rare: '#4f9dff', Epic: '#b066ff', Unique: '#ffc53d', Legendary: '#ff4d4d' };
})(typeof window !== 'undefined' ? (window.DungeonNight = window.DungeonNight || {}) : (globalThis.DungeonNight = globalThis.DungeonNight || {}));
