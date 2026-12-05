# Theme colors (all themes, light and dark)

Generated from `src/theme/themes/*.theme.tsx` (same data as `tokens.json`). Every theme fills the
same 67 semantic roles; see `tokens.md` for what each role is for.
CSS variable = `--io-` + role in kebab-case (`surfaceSoft` -> `--io-surface-soft`).

| Theme | id | order | Icon stroke | Flourish | Radius | Display font |
|---|---|---|---|---|---|---|
| Tropical Jungle | `jungle` | 0 | 1.8 | leaf | base | Bricolage Grotesque 800 |
| Classic Slate | `classic` | 10 | 1.8 | none | card 14, sheet 24, lg 12 | Bricolage Grotesque 800 |
| Desert Dunes | `desert` | 20 | 1.8 | leaf | base | Bricolage Grotesque 800 |
| Christmas Eve | `christmas` | 30 | 1.8 | leaf | base | Bricolage Grotesque 800 |
| Tet 2027 | `tet2027` | 40 | 1.8 | none | base | Bricolage Grotesque 800 |
| Summer Beach | `beach` | 50 | 1.9 | shell | base | Bricolage Grotesque 800 |
| Noir & Gold | `luxury` | 60 | 1.5 | diamond | card 12, sheet 18, lg 10 | Playfair Display 700 |
| Cosmic Voyage | `cosmos` | 70 | 1.8 | sparkle | base | Bricolage Grotesque 800 |

## Tropical Jungle (`jungle`)

Deep canopy greens, moss, and hibiscus blooms. Source: `src/theme/themes/jungle.theme.tsx`.

| Role | Light | Dark |
|---|---|---|
| shell | `#F2F5EC` | `#0B1611` |
| background | `#F2F5EC` | `#0B1611` |
| surface | `#FFFFFC` | `#122219` |
| surfaceRaised | `#FFFFFF` | `#16291F` |
| surfaceSoft | `#EBF1E3` | `#183024` |
| surfaceSunken | `#E4ECDA` | `#0E1C15` |
| control | `#E3EBD8` | `#1B3428` |
| controlStrong | `#CFDCC1` | `#28473A` |
| border | `#DDE6D2` | `#203C2E` |
| borderStrong | `#C2D1B3` | `#30573F` |
| divider | `#E7EEDF` | `#1A3226` |
| text | `#142A1E` | `#E6F2E8` |
| muted | `#5E7466` | `#90AA98` |
| subtle | `#3D5546` | `#BFD4C4` |
| placeholder | `#94A69A` | `#5C7A66` |
| accent | `#1E6B45` | `#63D394` |
| accentStrong | `#134F31` | `#8EE6B2` |
| accentSoft | `#DCEEDF` | `#173C29` |
| onAccent | `#F6FFF8` | `#05200F` |
| highlight | `#E4572E` | `#FF9A5C` |
| highlightSoft | `#FCE5DA` | `#3E2416` |
| onHighlight | `#FFFFFF` | `#2A1206` |
| income | `#1C7A4A` | `#63D394` |
| incomeSoft | `#DCF0E2` | `#173C29` |
| expense | `#C2364E` | `#FF7D91` |
| expenseSoft | `#FBE3E7` | `#3D1A22` |
| neutral | `#3D5546` | `#BFD4C4` |
| neutralSoft | `#E3EBD8` | `#1B3428` |
| warning | `#B26B0B` | `#F2C14E` |
| warningSoft | `#FBEBCD` | `#3A2F12` |
| debtReceivable | `#B26B0B` | `#F2C14E` |
| debtReceivableSoft | `#FBEBCD` | `#3A2F12` |
| debtPayable | `#7D4AA8` | `#C9A2F0` |
| debtPayableSoft | `#EEE3F7` | `#2E2140` |
| danger | `#C2364E` | `#FF7D91` |
| dangerSoft | `#FBE3E7` | `#3D1A22` |
| dangerText | `#94233A` | `#FFB5C1` |
| sync | `#0D7A80` | `#55D2CB` |
| syncSoft | `#D8F0EF` | `#0F3634` |
| onSignal | `#FFFFFF` | `#FFFFFF` |
| selection | `#DCEEDF` | `#173C29` |
| segmentTrack | `#E3EBD8` | `#183024` |
| segmentActive | `#1E6B45` | `#63D394` |
| onSegmentActive | `#F6FFF8` | `#05200F` |
| heroStart | `#1B5E3C` | `#123A27` |
| heroEnd | `#2F8455` | `#1D5A3B` |
| onHero | `#F5FCF4` | `#EEFBF1` |
| onHeroMuted | `rgba(245, 252, 244, 0.74)` | `rgba(238, 251, 241, 0.7)` |
| heroChip | `rgba(245, 252, 244, 0.14)` | `rgba(238, 251, 241, 0.1)` |
| onHeroPositive | `#9EF5B8` | `#8EE6B2` |
| onHeroNegative | `#FF8F8F` | `#FF8F8F` |
| tabBar | `rgba(255, 255, 252, 0.97)` | `rgba(18, 34, 25, 0.97)` |
| tabBarBorder | `#D6E1CA` | `#24432F` |
| tabActive | `#1E6B45` | `#63D394` |
| tabActiveBackground | `#DCEEDF` | `#173C29` |
| tabInactive | `#6F8476` | `#7F9A88` |
| overlay | `rgba(14, 33, 22, 0.38)` | `rgba(2, 10, 6, 0.66)` |
| confirmOverlay | `rgba(14, 33, 22, 0.46)` | `rgba(2, 10, 6, 0.72)` |
| floatingSurface | `rgba(255, 255, 252, 0.97)` | `rgba(22, 41, 31, 0.97)` |
| floatingBorder | `rgba(160, 182, 148, 0.5)` | `rgba(70, 110, 85, 0.5)` |
| bottomCueStart | `rgba(255, 255, 252, 0)` | `rgba(18, 34, 25, 0)` |
| bottomCueEnd | `#FFFFFC` | `#122219` |
| categoryStroke | `#FFFFFC` | `#122219` |
| shadow | `#1A3A26` | `#000000` |
| frosted | `rgba(255, 255, 250, 0.55)` | `rgba(18, 34, 25, 0.55)` |
| heroFrosted | `rgba(245, 252, 244, 0.16)` | `rgba(238, 251, 241, 0.1)` |
| blurBackdrop | `rgba(14, 33, 22, 0.22)` | `rgba(2, 10, 6, 0.4)` |
| categoryPalette | `#1E6B45` `#C2364E` `#B26B0B` `#7D4AA8` `#0D7A80` `#E4572E` `#4F7D2A` `#A33E7A` `#2F6F9E` `#8A6A1F` | `#63D394` `#FF7D91` `#F2C14E` `#C9A2F0` `#55D2CB` `#FF9A5C` `#A8D86A` `#F08BC8` `#7DB8F0` `#E0BE6A` |
| art (leafDeep / leaf / leafLight / flower / flowerAlt) | `#174E33` `#2D7A4E` `#69AE79` `#E2477A` `#F2973A` | `#0C2A1B` `#1F5A3A` `#3E8A5C` `#E2557F` `#E8913A` |
| art backdropOpacity / heroOpacity | 0.55 / 0.55 | 0.9 / 0.6 |

## Classic Slate (`classic`)

The original slate and teal, calm and minimal. Source: `src/theme/themes/classic.theme.tsx`.

| Role | Light | Dark |
|---|---|---|
| shell | `#F8FAFC` | `#0B1120` |
| background | `#F8FAFC` | `#0B1120` |
| surface | `#FFFFFF` | `#111827` |
| surfaceRaised | `#FFFFFF` | `#162032` |
| surfaceSoft | `#F1F5F9` | `#1E293B` |
| surfaceSunken | `#EEF2F7` | `#0F172A` |
| control | `#E2E8F0` | `#1E293B` |
| controlStrong | `#CBD5E1` | `#334155` |
| border | `#E2E8F0` | `#263449` |
| borderStrong | `#CBD5E1` | `#475569` |
| divider | `#EEF2F7` | `#1C2738` |
| text | `#0F172A` | `#F8FAFC` |
| muted | `#64748B` | `#94A3B8` |
| subtle | `#475569` | `#CBD5E1` |
| placeholder | `#94A3B8` | `#64748B` |
| accent | `#0F766E` | `#2DD4BF` |
| accentStrong | `#115E59` | `#5EEAD4` |
| accentSoft | `#E6F6F3` | `#123B38` |
| onAccent | `#FFFFFF` | `#042F2E` |
| highlight | `#0369A1` | `#38BDF8` |
| highlightSoft | `#E0F2FE` | `#082F49` |
| onHighlight | `#FFFFFF` | `#04202F` |
| income | `#047857` | `#34D399` |
| incomeSoft | `#E3F7EE` | `#0F3A2C` |
| expense | `#B91C1C` | `#F87171` |
| expenseSoft | `#FEE2E2` | `#451A1A` |
| neutral | `#334155` | `#CBD5E1` |
| neutralSoft | `#E2E8F0` | `#1E293B` |
| warning | `#A16207` | `#FBBF24` |
| warningSoft | `#FEF3C7` | `#3A2E10` |
| debtReceivable | `#A16207` | `#FBBF24` |
| debtReceivableSoft | `#FEF3C7` | `#3A2E10` |
| debtPayable | `#6D28D9` | `#A78BFA` |
| debtPayableSoft | `#EDE4FD` | `#2A2147` |
| danger | `#B91C1C` | `#F87171` |
| dangerSoft | `#FEE2E2` | `#451A1A` |
| dangerText | `#991B1B` | `#FCA5A5` |
| sync | `#0369A1` | `#38BDF8` |
| syncSoft | `#E0F2FE` | `#082F49` |
| onSignal | `#FFFFFF` | `#FFFFFF` |
| selection | `#E6F6F3` | `#123B38` |
| segmentTrack | `#EEF2F7` | `#1E293B` |
| segmentActive | `#0F766E` | `#2DD4BF` |
| onSegmentActive | `#FFFFFF` | `#042F2E` |
| heroStart | `#0F766E` | `#0F3E3A` |
| heroEnd | `#0E9488` | `#115E59` |
| onHero | `#FFFFFF` | `#F0FDFA` |
| onHeroMuted | `rgba(255, 255, 255, 0.76)` | `rgba(240, 253, 250, 0.72)` |
| heroChip | `rgba(255, 255, 255, 0.16)` | `rgba(240, 253, 250, 0.12)` |
| onHeroPositive | `#A7F3D0` | `#6EE7B7` |
| onHeroNegative | `#FF9E9E` | `#FCA5A5` |
| tabBar | `rgba(255, 255, 255, 0.97)` | `rgba(17, 24, 39, 0.97)` |
| tabBarBorder | `#E2E8F0` | `#263449` |
| tabActive | `#0F766E` | `#2DD4BF` |
| tabActiveBackground | `#E6F6F3` | `#123B38` |
| tabInactive | `#64748B` | `#94A3B8` |
| overlay | `rgba(15, 23, 42, 0.35)` | `rgba(2, 6, 23, 0.68)` |
| confirmOverlay | `rgba(15, 23, 42, 0.42)` | `rgba(2, 6, 23, 0.72)` |
| floatingSurface | `rgba(255, 255, 255, 0.97)` | `rgba(17, 24, 39, 0.97)` |
| floatingBorder | `rgba(148, 163, 184, 0.45)` | `rgba(100, 116, 139, 0.45)` |
| bottomCueStart | `rgba(255, 255, 255, 0)` | `rgba(17, 24, 39, 0)` |
| bottomCueEnd | `#FFFFFF` | `#111827` |
| categoryStroke | `#FFFFFF` | `#111827` |
| shadow | `#0F172A` | `#000000` |
| frosted | `rgba(255, 255, 255, 0.55)` | `rgba(17, 24, 39, 0.55)` |
| heroFrosted | `rgba(255, 255, 255, 0.16)` | `rgba(240, 253, 250, 0.1)` |
| blurBackdrop | `rgba(15, 23, 42, 0.2)` | `rgba(2, 6, 23, 0.42)` |
| categoryPalette | `#2563EB` `#059669` `#DC2626` `#7C3AED` `#EA580C` `#0891B2` `#BE123C` `#4D7C0F` `#9333EA` `#0F766E` | `#60A5FA` `#34D399` `#F87171` `#A78BFA` `#FB923C` `#22D3EE` `#FB7185` `#A3E635` `#C084FC` `#2DD4BF` |
| art (leafDeep / leaf / leafLight / flower / flowerAlt) | `#115E59` `#0F766E` `#5EEAD4` `#0369A1` `#A16207` | `#042F2E` `#115E59` `#2DD4BF` `#38BDF8` `#FBBF24` |
| art backdropOpacity / heroOpacity | 0.7 / 0.22 | 0.8 / 0.24 |

## Desert Dunes (`desert`)

Warm sand, terracotta, cactus blooms and sunset skies. Source: `src/theme/themes/desert.theme.tsx`.

| Role | Light | Dark |
|---|---|---|
| shell | `#F7EFE3` | `#15100D` |
| background | `#F7EFE3` | `#15100D` |
| surface | `#FFFBF5` | `#211913` |
| surfaceRaised | `#FFFFFF` | `#271E17` |
| surfaceSoft | `#F2E6D6` | `#2B211A` |
| surfaceSunken | `#EDDFCB` | `#1A1410` |
| control | `#EEDFCB` | `#30251C` |
| controlStrong | `#E0CBB0` | `#45362A` |
| border | `#EADBC6` | `#35291F` |
| borderStrong | `#D8C2A4` | `#4D3B2D` |
| divider | `#F0E4D3` | `#2C2219` |
| text | `#3A2416` | `#F5E9DC` |
| muted | `#8A6C55` | `#B39C86` |
| subtle | `#5E4433` | `#DCC8B4` |
| placeholder | `#B59B84` | `#7D6957` |
| accent | `#B4532A` | `#F09A5C` |
| accentStrong | `#8F3D1B` | `#F7B886` |
| accentSoft | `#F7E0D2` | `#3D2618` |
| onAccent | `#FFF8F1` | `#2A1205` |
| highlight | `#D98C1F` | `#F2C14E` |
| highlightSoft | `#FBEBCF` | `#3A2F12` |
| onHighlight | `#FFFFFF` | `#2A1D05` |
| income | `#4F7A3A` | `#A6D27E` |
| incomeSoft | `#E4EED9` | `#26331A` |
| expense | `#B83A2E` | `#FF8A7A` |
| expenseSoft | `#F8DFD9` | `#3F1C17` |
| neutral | `#5E4433` | `#DCC8B4` |
| neutralSoft | `#EEDFCB` | `#30251C` |
| warning | `#B7770F` | `#F2C14E` |
| warningSoft | `#FAEACB` | `#3A2F12` |
| debtReceivable | `#B7770F` | `#F2C14E` |
| debtReceivableSoft | `#FAEACB` | `#3A2F12` |
| debtPayable | `#7A4E9A` | `#CFA6EE` |
| debtPayableSoft | `#EEE2F4` | `#30223F` |
| danger | `#B83A2E` | `#FF8A7A` |
| dangerSoft | `#F8DFD9` | `#3F1C17` |
| dangerText | `#8C2419` | `#FFC0B5` |
| sync | `#2E7A82` | `#6FD0D6` |
| syncSoft | `#D9EEEF` | `#12363A` |
| onSignal | `#FFFFFF` | `#FFFFFF` |
| selection | `#F7E0D2` | `#3D2618` |
| segmentTrack | `#EEDFCB` | `#2B211A` |
| segmentActive | `#B4532A` | `#F09A5C` |
| onSegmentActive | `#FFF8F1` | `#2A1205` |
| heroStart | `#7E2E15` | `#2B1A2E` |
| heroEnd | `#BE5E2B` | `#6A3524` |
| onHero | `#FFF8EE` | `#FBEFE3` |
| onHeroMuted | `rgba(255, 248, 238, 0.76)` | `rgba(251, 239, 227, 0.72)` |
| heroChip | `rgba(255, 248, 238, 0.16)` | `rgba(251, 239, 227, 0.1)` |
| onHeroPositive | `#CDF59E` | `#B9E58F` |
| onHeroNegative | `#FFA898` | `#FF9C8C` |
| tabBar | `rgba(255, 251, 245, 0.97)` | `rgba(33, 25, 19, 0.97)` |
| tabBarBorder | `#E6D3BA` | `#3A2C21` |
| tabActive | `#B4532A` | `#F09A5C` |
| tabActiveBackground | `#F7E0D2` | `#3D2618` |
| tabInactive | `#9A7B63` | `#9C8570` |
| overlay | `rgba(58, 36, 22, 0.36)` | `rgba(8, 5, 3, 0.66)` |
| confirmOverlay | `rgba(58, 36, 22, 0.44)` | `rgba(8, 5, 3, 0.72)` |
| floatingSurface | `rgba(255, 251, 245, 0.97)` | `rgba(39, 30, 23, 0.97)` |
| floatingBorder | `rgba(200, 170, 135, 0.5)` | `rgba(110, 85, 65, 0.5)` |
| bottomCueStart | `rgba(255, 251, 245, 0)` | `rgba(33, 25, 19, 0)` |
| bottomCueEnd | `#FFFBF5` | `#211913` |
| categoryStroke | `#FFFBF5` | `#211913` |
| shadow | `#5A3418` | `#000000` |
| frosted | `rgba(255, 250, 242, 0.55)` | `rgba(33, 25, 19, 0.55)` |
| heroFrosted | `rgba(60, 20, 8, 0.24)` | `rgba(251, 239, 227, 0.1)` |
| blurBackdrop | `rgba(58, 36, 22, 0.2)` | `rgba(8, 5, 3, 0.4)` |
| categoryPalette | `#B4532A` `#4F7A3A` `#B7770F` `#7A4E9A` `#2E7A82` `#C2412F` `#8A6A2F` `#A34A6E` `#3F6E9E` `#6E8B3D` | `#F09A5C` `#A6D27E` `#F2C14E` `#CFA6EE` `#6FD0D6` `#FF8A7A` `#E0BE6A` `#F08BB4` `#8FB8F0` `#C7D27E` |
| art (leafDeep / leaf / leafLight / flower / flowerAlt) | `#3F6234` `#5E8A48` `#93B275` `#E2557A` `#F0913A` | `#1E1712` `#466B3A` `#6E9257` `#E8648A` `#E5894A` |
| art backdropOpacity / heroOpacity | 0.7 / 0.85 | 0.95 / 0.9 |

## Christmas Eve (`christmas`)

Pine, cranberry and gold over fresh snow. Source: `src/theme/themes/christmas.theme.tsx`.

| Role | Light | Dark |
|---|---|---|
| shell | `#F5F7F4` | `#0B1413` |
| background | `#F5F7F4` | `#0B1413` |
| surface | `#FFFFFF` | `#111E1C` |
| surfaceRaised | `#FFFFFF` | `#152522` |
| surfaceSoft | `#EEF2EE` | `#182A26` |
| surfaceSunken | `#E6ECE7` | `#0D1917` |
| control | `#E4EBE5` | `#1C302B` |
| controlStrong | `#CFDAD1` | `#2A453D` |
| border | `#E0E7E1` | `#1E352F` |
| borderStrong | `#C6D3C9` | `#2E4D44` |
| divider | `#EBF0EC` | `#182C27` |
| text | `#16261D` | `#EEF4EF` |
| muted | `#5F7167` | `#93ABA0` |
| subtle | `#3B5045` | `#C6D8CD` |
| placeholder | `#97A69C` | `#5E7A6E` |
| accent | `#17553A` | `#F0C14E` |
| accentStrong | `#0E3E29` | `#F7D684` |
| accentSoft | `#DDEDE2` | `#3A3115` |
| onAccent | `#FFFFFF` | `#271D04` |
| highlight | `#C8961E` | `#F0C14E` |
| highlightSoft | `#FBF0D2` | `#3A3115` |
| onHighlight | `#FFFFFF` | `#271D04` |
| income | `#1F7A4A` | `#6FD39A` |
| incomeSoft | `#DCF0E3` | `#173B29` |
| expense | `#C0283A` | `#FF7B86` |
| expenseSoft | `#FADDE1` | `#3F1A20` |
| neutral | `#3B5045` | `#C6D8CD` |
| neutralSoft | `#E4EBE5` | `#1C302B` |
| warning | `#B7800F` | `#F0C14E` |
| warningSoft | `#FBEECD` | `#3A3115` |
| debtReceivable | `#B7800F` | `#F0C14E` |
| debtReceivableSoft | `#FBEECD` | `#3A3115` |
| debtPayable | `#6C4AA6` | `#C3A4F0` |
| debtPayableSoft | `#ECE4F7` | `#2C2140` |
| danger | `#C0283A` | `#FF7B86` |
| dangerSoft | `#FADDE1` | `#3F1A20` |
| dangerText | `#931A2A` | `#FFB8C0` |
| sync | `#1F6F8B` | `#62C6E0` |
| syncSoft | `#DAEDF4` | `#103441` |
| onSignal | `#FFFFFF` | `#FFFFFF` |
| selection | `#DDEDE2` | `#3A3115` |
| segmentTrack | `#E4EBE5` | `#182A26` |
| segmentActive | `#17553A` | `#F0C14E` |
| onSegmentActive | `#FFFFFF` | `#271D04` |
| heroStart | `#0E4430` | `#0E3A2A` |
| heroEnd | `#1F6E49` | `#1C5E43` |
| onHero | `#FFF8F2` | `#FFF8EC` |
| onHeroMuted | `rgba(255, 248, 242, 0.78)` | `rgba(255, 248, 236, 0.72)` |
| heroChip | `rgba(255, 248, 242, 0.16)` | `rgba(255, 248, 236, 0.1)` |
| onHeroPositive | `#B8F5C9` | `#9AF0BE` |
| onHeroNegative | `#FF9A9A` | `#FF9AA4` |
| tabBar | `rgba(255, 255, 255, 0.97)` | `rgba(17, 30, 28, 0.97)` |
| tabBarBorder | `#D9E3DC` | `#223B34` |
| tabActive | `#17553A` | `#F0C14E` |
| tabActiveBackground | `#DDEDE2` | `#3A3115` |
| tabInactive | `#6B7D72` | `#86A094` |
| overlay | `rgba(16, 30, 22, 0.36)` | `rgba(2, 8, 6, 0.66)` |
| confirmOverlay | `rgba(16, 30, 22, 0.44)` | `rgba(2, 8, 6, 0.72)` |
| floatingSurface | `rgba(255, 255, 255, 0.97)` | `rgba(21, 37, 34, 0.97)` |
| floatingBorder | `rgba(160, 180, 165, 0.5)` | `rgba(70, 105, 92, 0.5)` |
| bottomCueStart | `rgba(255, 255, 255, 0)` | `rgba(17, 30, 28, 0)` |
| bottomCueEnd | `#FFFFFF` | `#111E1C` |
| categoryStroke | `#FFFFFF` | `#111E1C` |
| shadow | `#1B2E22` | `#000000` |
| frosted | `rgba(255, 255, 255, 0.55)` | `rgba(17, 30, 28, 0.55)` |
| heroFrosted | `rgba(255, 248, 242, 0.16)` | `rgba(255, 248, 236, 0.1)` |
| blurBackdrop | `rgba(16, 30, 22, 0.2)` | `rgba(2, 8, 6, 0.4)` |
| categoryPalette | `#17553A` `#C0283A` `#C8961E` `#6C4AA6` `#1F6F8B` `#D2553A` `#5E7F2E` `#A3346E` `#2F5E9E` `#8A6A1F` | `#F0C14E` `#FF7B86` `#6FD39A` `#C3A4F0` `#62C6E0` `#FF9E6E` `#B4D86A` `#F08BC8` `#8FB8F0` `#E0BE6A` |
| art (leafDeep / leaf / leafLight / flower / flowerAlt) | `#16452D` `#2B6B45` `#4E9A62` `#D7263D` `#E8B23A` | `#0F2C20` `#2F7A4E` `#4FA36D` `#E5384F` `#F2C14E` |
| art backdropOpacity / heroOpacity | 0.9 / 0.7 | 0.55 / 0.65 |

## Tet 2027 (`tet2027`)

Year of the Goat: lucky red, gold, mai and dao blossoms. Source: `src/theme/themes/tet.theme.tsx`.

| Role | Light | Dark |
|---|---|---|
| shell | `#FFF6EC` | `#180C0B` |
| background | `#FFF6EC` | `#180C0B` |
| surface | `#FFFCF7` | `#231312` |
| surfaceRaised | `#FFFFFF` | `#2A1715` |
| surfaceSoft | `#FBEEDC` | `#2E1A17` |
| surfaceSunken | `#F7E6CF` | `#1C0F0E` |
| control | `#F6E6D0` | `#34201B` |
| controlStrong | `#EBD2B0` | `#4A2E26` |
| border | `#F1E0C9` | `#3A231E` |
| borderStrong | `#E2C7A2` | `#55352B` |
| divider | `#F6EADA` | `#2F1B18` |
| text | `#3A1512` | `#FBEDE4` |
| muted | `#8A5F52` | `#BC9A8C` |
| subtle | `#62362C` | `#E2C9BC` |
| placeholder | `#B8968A` | `#836457` |
| accent | `#A8650A` | `#F2C14E` |
| accentStrong | `#7E4A05` | `#F7D684` |
| accentSoft | `#FBECCB` | `#3E2F12` |
| onAccent | `#FFFFFF` | `#2A1B03` |
| highlight | `#C8102E` | `#FF6B6B` |
| highlightSoft | `#FBDDE0` | `#3F1A1A` |
| onHighlight | `#FFFFFF` | `#2A0808` |
| income | `#2E7D46` | `#7DD39A` |
| incomeSoft | `#DFF1E3` | `#1A3624` |
| expense | `#C8102E` | `#FF7676` |
| expenseSoft | `#FBDDE0` | `#401A1A` |
| neutral | `#62362C` | `#E2C9BC` |
| neutralSoft | `#F6E6D0` | `#34201B` |
| warning | `#B7770F` | `#F2C14E` |
| warningSoft | `#FAEACB` | `#3E2F12` |
| debtReceivable | `#B7770F` | `#F2C14E` |
| debtReceivableSoft | `#FAEACB` | `#3E2F12` |
| debtPayable | `#7A3E9A` | `#D2A6F0` |
| debtPayableSoft | `#F0E2F4` | `#33213F` |
| danger | `#C8102E` | `#FF7676` |
| dangerSoft | `#FBDDE0` | `#401A1A` |
| dangerText | `#940B21` | `#FFBDBD` |
| sync | `#2B6F8F` | `#6CC3E0` |
| syncSoft | `#DCEDF4` | `#123441` |
| onSignal | `#FFFFFF` | `#FFFFFF` |
| selection | `#FBECCB` | `#3E2F12` |
| segmentTrack | `#F6E6D0` | `#2E1A17` |
| segmentActive | `#A8650A` | `#F2C14E` |
| onSegmentActive | `#FFFFFF` | `#2A1B03` |
| heroStart | `#4A0910` | `#4E0B12` |
| heroEnd | `#8E1620` | `#951B22` |
| onHero | `#FFF7E8` | `#FFF4E2` |
| onHeroMuted | `rgba(255, 247, 232, 0.8)` | `rgba(255, 244, 226, 0.74)` |
| heroChip | `rgba(255, 247, 232, 0.16)` | `rgba(255, 244, 226, 0.1)` |
| onHeroPositive | `#B9F2A2` | `#A8EDBE` |
| onHeroNegative | `#FF8A80` | `#FF9A8F` |
| tabBar | `rgba(255, 252, 247, 0.97)` | `rgba(35, 19, 18, 0.97)` |
| tabBarBorder | `#EDD9BE` | `#432A24` |
| tabActive | `#A8650A` | `#F2C14E` |
| tabActiveBackground | `#FBECCB` | `#3E2F12` |
| tabInactive | `#9A7466` | `#A88676` |
| overlay | `rgba(58, 21, 18, 0.36)` | `rgba(10, 3, 3, 0.66)` |
| confirmOverlay | `rgba(58, 21, 18, 0.44)` | `rgba(10, 3, 3, 0.72)` |
| floatingSurface | `rgba(255, 252, 247, 0.97)` | `rgba(42, 23, 21, 0.97)` |
| floatingBorder | `rgba(210, 175, 140, 0.5)` | `rgba(120, 80, 65, 0.5)` |
| bottomCueStart | `rgba(255, 252, 247, 0)` | `rgba(35, 19, 18, 0)` |
| bottomCueEnd | `#FFFCF7` | `#231312` |
| categoryStroke | `#FFFCF7` | `#231312` |
| shadow | `#5A1A12` | `#000000` |
| frosted | `rgba(255, 250, 242, 0.55)` | `rgba(35, 19, 18, 0.55)` |
| heroFrosted | `rgba(46, 5, 9, 0.3)` | `rgba(30, 3, 6, 0.32)` |
| blurBackdrop | `rgba(58, 21, 18, 0.2)` | `rgba(10, 3, 3, 0.4)` |
| categoryPalette | `#C8102E` `#A8650A` `#2E7D46` `#7A3E9A` `#2B6F8F` `#D9531E` `#8A6A1F` `#B83C78` `#3E5EA8` `#6E8B3D` | `#FF7676` `#F2C14E` `#7DD39A` `#D2A6F0` `#6CC3E0` `#FF9E6E` `#E0BE6A` `#F08BC8` `#8FB8F0` `#B4D86A` |
| art (leafDeep / leaf / leafLight / flower / flowerAlt) | `#2F5E25` `#4E8A3A` `#7DB35E` `#F28AA8` `#F4B400` | `#24461C` `#4A8236` `#6FA552` `#E9799A` `#F4B400` |
| art backdropOpacity / heroOpacity | 0.85 / 0.9 | 0.95 / 0.7 |

## Summer Beach (`beach`)

Sand, turquoise waves, sunshine, palms and seashells. Source: `src/theme/themes/beach.theme.tsx`.

| Role | Light | Dark |
|---|---|---|
| shell | `#FAF0DA` | `#0B1619` |
| background | `#FAF0DA` | `#0B1619` |
| surface | `#FFFDF7` | `#122228` |
| surfaceRaised | `#FFFFFF` | `#16292F` |
| surfaceSoft | `#F6EAD0` | `#182D33` |
| surfaceSunken | `#F1E2C4` | `#0E1C20` |
| control | `#F3E6CB` | `#1C343B` |
| controlStrong | `#E6D2AA` | `#2A4951` |
| border | `#EEDDBA` | `#1F3840` |
| borderStrong | `#DEC594` | `#2E4D55` |
| divider | `#F4E8CF` | `#1A3036` |
| text | `#0E3A48` | `#E7F4F3` |
| muted | `#557D87` | `#8FB0B1` |
| subtle | `#24525E` | `#C4DCDC` |
| placeholder | `#9AAFAF` | `#5E7F82` |
| accent | `#0397A8` | `#4FD3D9` |
| accentStrong | `#027A88` | `#8BE6EA` |
| accentSoft | `#D3F1F3` | `#11393E` |
| onAccent | `#FFFFFF` | `#04252A` |
| highlight | `#FF7A59` | `#FF9B7D` |
| highlightSoft | `#FFE2D8` | `#3D2219` |
| onHighlight | `#FFFFFF` | `#2A0E05` |
| income | `#1E8A5A` | `#7FDFA0` |
| incomeSoft | `#DAF0E3` | `#163526` |
| expense | `#D9483B` | `#FF8A7E` |
| expenseSoft | `#FBE0DC` | `#3E1C19` |
| neutral | `#2F5258` | `#C4DCDC` |
| neutralSoft | `#E6EEEC` | `#1C343B` |
| warning | `#C2800F` | `#F5C55A` |
| warningSoft | `#FBEDCF` | `#3A3014` |
| debtReceivable | `#C2800F` | `#F5C55A` |
| debtReceivableSoft | `#FBEDCF` | `#3A3014` |
| debtPayable | `#6A55B8` | `#B9A6FF` |
| debtPayableSoft | `#E9E4F7` | `#2A2448` |
| danger | `#D9483B` | `#FF8A7E` |
| dangerSoft | `#FBE0DC` | `#3E1C19` |
| dangerText | `#A12A1F` | `#FFC2B9` |
| sync | `#2A8FD8` | `#7DB8FF` |
| syncSoft | `#DCE9F7` | `#142B47` |
| onSignal | `#FFFFFF` | `#FFFFFF` |
| selection | `#D3F1F3` | `#11393E` |
| segmentTrack | `#F3E6CB` | `#182D33` |
| segmentActive | `#0397A8` | `#4FD3D9` |
| onSegmentActive | `#FFFFFF` | `#04252A` |
| heroStart | `#1B7FC7` | `#0B3552` |
| heroEnd | `#0798A6` | `#0B6674` |
| onHero | `#FFFFFF` | `#EAF8F8` |
| onHeroMuted | `rgba(255, 255, 255, 0.86)` | `rgba(234, 248, 248, 0.72)` |
| heroChip | `rgba(255, 255, 255, 0.2)` | `rgba(234, 248, 248, 0.1)` |
| onHeroPositive | `#D2FFDE` | `#95EDB3` |
| onHeroNegative | `#FFDCD2` | `#FF9E92` |
| tabBar | `rgba(255, 253, 247, 0.97)` | `rgba(18, 34, 40, 0.97)` |
| tabBarBorder | `#EEDDBA` | `#213C44` |
| tabActive | `#0397A8` | `#4FD3D9` |
| tabActiveBackground | `#D3F1F3` | `#11393E` |
| tabInactive | `#7C9497` | `#7B9A9D` |
| overlay | `rgba(19, 52, 59, 0.36)` | `rgba(2, 8, 10, 0.66)` |
| confirmOverlay | `rgba(19, 52, 59, 0.44)` | `rgba(2, 8, 10, 0.72)` |
| floatingSurface | `rgba(255, 254, 250, 0.97)` | `rgba(22, 41, 47, 0.97)` |
| floatingBorder | `rgba(175, 198, 194, 0.55)` | `rgba(80, 120, 125, 0.5)` |
| bottomCueStart | `rgba(255, 254, 250, 0)` | `rgba(18, 34, 40, 0)` |
| bottomCueEnd | `#FFFDF7` | `#122228` |
| categoryStroke | `#FFFDF7` | `#122228` |
| shadow | `#134650` | `#000000` |
| frosted | `rgba(255, 253, 247, 0.55)` | `rgba(18, 34, 40, 0.55)` |
| heroFrosted | `rgba(0, 50, 80, 0.22)` | `rgba(234, 248, 248, 0.1)` |
| blurBackdrop | `rgba(19, 52, 59, 0.2)` | `rgba(2, 8, 10, 0.4)` |
| categoryPalette | `#0397A8` `#FF7A59` `#E09A12` `#1E9A62` `#2A8FD8` `#E2507A` `#7A5FD0` `#B07A3A` `#27B5C9` `#F2B33D` | `#4FD3D9` `#FF9B7D` `#F5C55A` `#7FDFA0` `#7DB8FF` `#FF8AB0` `#B9A6FF` `#E0BE6A` `#6FC3E0` `#F7D774` |
| art (leafDeep / leaf / leafLight / flower / flowerAlt) | `#2E7046` `#47985A` `#F2876A` `#F28B7A` `#FFC83A` | `#0F2A22` `#2E6B4A` `#FF9B7D` `#FF8F86` `#F2E6C2` |
| art backdropOpacity / heroOpacity | 0.85 / 0.9 | 0.95 / 0.9 |

## Noir & Gold (`luxury`)

Black and gold, marble veins, art deco and elegant serif type. Source: `src/theme/themes/luxury.theme.tsx`.

| Role | Light | Dark |
|---|---|---|
| shell | `#F6F3EE` | `#0B0A08` |
| background | `#F6F3EE` | `#0B0A08` |
| surface | `#FFFEFB` | `#151410` |
| surfaceRaised | `#FFFFFF` | `#1B1914` |
| surfaceSoft | `#F4F0E8` | `#1E1C17` |
| surfaceSunken | `#E9E4D9` | `#100F0C` |
| control | `#ECE7DC` | `#23211B` |
| controlStrong | `#D9D1C1` | `#36322A` |
| border | `#E6D9B8` | `#2E2818` |
| borderStrong | `#C9B37E` | `#4A3E22` |
| divider | `#F1EADB` | `#201E18` |
| text | `#14120F` | `#F4ECDA` |
| muted | `#75705F` | `#A79E88` |
| subtle | `#3F3B32` | `#D9CFB8` |
| placeholder | `#A9A291` | `#6E6756` |
| accent | `#1A1814` | `#D9B65E` |
| accentStrong | `#000000` | `#EBCF85` |
| accentSoft | `#F3EBD6` | `#2C2516` |
| onAccent | `#EBCF85` | `#17130A` |
| highlight | `#A8822E` | `#E8CF8A` |
| highlightSoft | `#F4EAD0` | `#2E2817` |
| onHighlight | `#FFFDF9` | `#17130A` |
| income | `#2E6B4E` | `#A6CF9E` |
| incomeSoft | `#DDEEE2` | `#17301F` |
| expense | `#9E2F2A` | `#E8968C` |
| expenseSoft | `#F5DEDB` | `#3A1A17` |
| neutral | `#3F3B32` | `#D9CFB8` |
| neutralSoft | `#ECE7DC` | `#23211B` |
| warning | `#A8782A` | `#E6BE5A` |
| warningSoft | `#F4EAD0` | `#352C14` |
| debtReceivable | `#A8782A` | `#E6BE5A` |
| debtReceivableSoft | `#F4EAD0` | `#352C14` |
| debtPayable | `#34506E` | `#9DB4D6` |
| debtPayableSoft | `#E1E7EE` | `#1C2633` |
| danger | `#A8322D` | `#E8968C` |
| dangerSoft | `#F5DEDB` | `#3A1A17` |
| dangerText | `#7E1F1B` | `#FFC1BA` |
| sync | `#2E5E8C` | `#8FBDF0` |
| syncSoft | `#DCE6F0` | `#16283D` |
| onSignal | `#FFFFFF` | `#FFFFFF` |
| selection | `#F0E6CC` | `#2C2516` |
| segmentTrack | `#ECE7DC` | `#1E1C17` |
| segmentActive | `#1A1814` | `#D9B65E` |
| onSegmentActive | `#EBCF85` | `#17130A` |
| heroStart | `#0E0D0B` | `#050505` |
| heroEnd | `#2E2920` | `#2A2418` |
| onHero | `#F7EEDA` | `#F7EEDA` |
| onHeroMuted | `rgba(247, 238, 218, 0.7)` | `rgba(247, 238, 218, 0.7)` |
| heroChip | `rgba(235, 207, 133, 0.14)` | `rgba(217, 182, 94, 0.14)` |
| onHeroPositive | `#C3DBA8` | `#C3DBA8` |
| onHeroNegative | `#EBA295` | `#EBA295` |
| tabBar | `rgba(255, 253, 249, 0.97)` | `rgba(21, 20, 16, 0.97)` |
| tabBarBorder | `#E6D9B8` | `#3A3220` |
| tabActive | `#E6C97A` | `#14120F` |
| tabActiveBackground | `#14120F` | `#D9B65E` |
| tabInactive | `#8E8775` | `#8A826E` |
| overlay | `rgba(20, 18, 14, 0.38)` | `rgba(0, 0, 0, 0.68)` |
| confirmOverlay | `rgba(20, 18, 14, 0.46)` | `rgba(0, 0, 0, 0.74)` |
| floatingSurface | `rgba(255, 253, 249, 0.97)` | `rgba(27, 25, 20, 0.97)` |
| floatingBorder | `rgba(190, 170, 120, 0.45)` | `rgba(217, 182, 94, 0.32)` |
| bottomCueStart | `rgba(255, 253, 249, 0)` | `rgba(21, 20, 16, 0)` |
| bottomCueEnd | `#FFFDF9` | `#151410` |
| categoryStroke | `#FFFDF9` | `#151410` |
| shadow | `#2A2418` | `#000000` |
| frosted | `rgba(255, 252, 246, 0.55)` | `rgba(21, 20, 16, 0.55)` |
| heroFrosted | `rgba(0, 0, 0, 0.25)` | `rgba(247, 238, 218, 0.08)` |
| blurBackdrop | `rgba(20, 18, 14, 0.2)` | `rgba(0, 0, 0, 0.42)` |
| categoryPalette | `#A8822E` `#3A352B` `#8A6534` `#B8964F` `#5E584A` `#7A5A2A` `#C2A35E` `#4A4335` `#96793F` `#6F6656` | `#D9B65E` `#EBD9A8` `#B8935A` `#C9B8A0` `#E6C97A` `#A88A5A` `#F3E2B3` `#9C927C` `#CBA968` `#D8CBB0` |
| art (leafDeep / leaf / leafLight / flower / flowerAlt) | `#1A1814` `#B8923A` `#C9A54A` `#8E2C3B` `#1F6B52` | `#0B0A08` `#D9B65E` `#D9B65E` `#C25468` `#3FA37E` |
| art backdropOpacity / heroOpacity | 0.9 / 0.95 | 1 / 0.95 |

## Cosmic Voyage (`cosmos`)

Deep space, ringed planets, stars and glowing nebulae. Source: `src/theme/themes/cosmos.theme.tsx`.

| Role | Light | Dark |
|---|---|---|
| shell | `#F4F3FB` | `#07081A` |
| background | `#F4F3FB` | `#07081A` |
| surface | `#FEFDFF` | `#10122B` |
| surfaceRaised | `#FFFFFF` | `#151834` |
| surfaceSoft | `#EEEBFA` | `#171A38` |
| surfaceSunken | `#E7E4F6` | `#0B0D22` |
| control | `#EAE7F7` | `#1C1F40` |
| controlStrong | `#D5D0EE` | `#2C3060` |
| border | `#E3DFF3` | `#1F2246` |
| borderStrong | `#CBC4E8` | `#30346A` |
| divider | `#EEEBF8` | `#191C3C` |
| text | `#1A1640` | `#ECEBFF` |
| muted | `#6C6890` | `#9C9BC6` |
| subtle | `#3A3566` | `#CFCDF0` |
| placeholder | `#A19DC0` | `#615F8E` |
| accent | `#5A45D6` | `#9D8CFF` |
| accentStrong | `#4331B0` | `#C0B4FF` |
| accentSoft | `#E5E0FB` | `#262056` |
| onAccent | `#FFFFFF` | `#120C3A` |
| highlight | `#D6458F` | `#FF7AC6` |
| highlightSoft | `#FBE0EE` | `#3E1838` |
| onHighlight | `#FFFFFF` | `#2A0620` |
| income | `#1F8A6A` | `#78E0B0` |
| incomeSoft | `#D8F0E7` | `#123329` |
| expense | `#D33F55` | `#FF8296` |
| expenseSoft | `#FADDE2` | `#3E1626` |
| neutral | `#3A3566` | `#CFCDF0` |
| neutralSoft | `#EAE7F7` | `#1C1F40` |
| warning | `#B8760F` | `#F5C25A` |
| warningSoft | `#FAEBCF` | `#382D12` |
| debtReceivable | `#B8760F` | `#F5C25A` |
| debtReceivableSoft | `#FAEBCF` | `#382D12` |
| debtPayable | `#2E73C2` | `#7DB7FF` |
| debtPayableSoft | `#DCE8F7` | `#152A4A` |
| danger | `#D33F55` | `#FF8296` |
| dangerSoft | `#FADDE2` | `#3E1626` |
| dangerText | `#A0233A` | `#FFC0CB` |
| sync | `#148AA0` | `#6FE0F0` |
| syncSoft | `#D6EFF3` | `#0F3340` |
| onSignal | `#FFFFFF` | `#FFFFFF` |
| selection | `#E5E0FB` | `#262056` |
| segmentTrack | `#EAE7F7` | `#171A38` |
| segmentActive | `#5A45D6` | `#9D8CFF` |
| onSegmentActive | `#FFFFFF` | `#120C3A` |
| heroStart | `#130F36` | `#0A0A24` |
| heroEnd | `#43288A` | `#33196A` |
| onHero | `#F3F0FF` | `#F1EEFF` |
| onHeroMuted | `rgba(243, 240, 255, 0.74)` | `rgba(241, 238, 255, 0.72)` |
| heroChip | `rgba(243, 240, 255, 0.14)` | `rgba(241, 238, 255, 0.1)` |
| onHeroPositive | `#A6F0C6` | `#8FF0C0` |
| onHeroNegative | `#FFA3B5` | `#FF9AAE` |
| tabBar | `rgba(254, 253, 255, 0.97)` | `rgba(16, 18, 43, 0.97)` |
| tabBarBorder | `#DDD8F0` | `#23264E` |
| tabActive | `#5A45D6` | `#9D8CFF` |
| tabActiveBackground | `#E5E0FB` | `#262056` |
| tabInactive | `#8A86AA` | `#7F7EAD` |
| overlay | `rgba(20, 16, 50, 0.38)` | `rgba(2, 2, 12, 0.68)` |
| confirmOverlay | `rgba(20, 16, 50, 0.46)` | `rgba(2, 2, 12, 0.74)` |
| floatingSurface | `rgba(254, 253, 255, 0.97)` | `rgba(21, 24, 52, 0.97)` |
| floatingBorder | `rgba(170, 160, 215, 0.45)` | `rgba(110, 100, 190, 0.45)` |
| bottomCueStart | `rgba(254, 253, 255, 0)` | `rgba(16, 18, 43, 0)` |
| bottomCueEnd | `#FEFDFF` | `#10122B` |
| categoryStroke | `#FEFDFF` | `#10122B` |
| shadow | `#1E1650` | `#000000` |
| frosted | `rgba(252, 251, 255, 0.55)` | `rgba(16, 18, 43, 0.55)` |
| heroFrosted | `rgba(10, 6, 40, 0.25)` | `rgba(241, 238, 255, 0.1)` |
| blurBackdrop | `rgba(20, 16, 50, 0.2)` | `rgba(2, 2, 12, 0.42)` |
| categoryPalette | `#5A45D6` `#D6458F` `#148AA0` `#B8760F` `#1F8A6A` `#2E73C2` `#8B3FC4` `#E0663A` `#3F5BD6` `#B0428A` | `#9D8CFF` `#FF7AC6` `#6FE0F0` `#F5C25A` `#78E0B0` `#7DB7FF` `#C88BFF` `#FF9F70` `#8FA2FF` `#F08BD0` |
| art (leafDeep / leaf / leafLight / flower / flowerAlt) | `#2B1F78` `#7462E6` `#E8A93A` `#D6458F` `#F2B84B` | `#1E1760` `#7B68F0` `#F5C25A` `#FF7AC6` `#F5C25A` |
| art backdropOpacity / heroOpacity | 0.9 / 0.95 | 1 / 0.95 |

