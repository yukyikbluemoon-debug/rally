# Dustline Rally (เวอร์ชันครอบครัว)

เกมแรลลี่ภาพพิกเซลเล่นบนเบราว์เซอร์ ทั้งเกมอยู่ในไฟล์ `index.html` ไฟล์เดียว เล่นได้ทั้งบนคอมและมือถือ

**เล่นได้ที่:** https://yukyikbluemoon-debug.github.io/rally/

## เครดิต

- **เกมต้นฉบับ:** [*Dustline Rally*](https://claude.ai/artifact/LBxDPoTQBmTgztAWUWUQBp) สร้างและแชร์ไว้เป็น Claude artifact โดยผู้สร้างต้นฉบับ ลิขสิทธิ์ของงานต้นฉบับเป็นของผู้สร้างเดิม
- **เวอร์ชันนี้:** Kiat ดัดแปลงและเพิ่มเติมไว้เล่นกับลูก โดยมี Claude ช่วยเขียนโค้ด

เวอร์ชันนี้ไม่ได้ใช้เชิงพาณิชย์ ไม่ขาย และไม่มีโฆษณา ถ้าคุณเป็นเจ้าของต้นฉบับและอยากให้แก้เครดิตหรือนำออก แจ้งได้ที่ [Issues](https://github.com/yukyikbluemoon-debug/rally/issues)

## สิ่งที่เพิ่มจากต้นฉบับ

- เมนูภาษาไทย
- โหมดให้บอทขับ
- ด่านแรลลี่เพิ่มและยาวขึ้น
- สนามวนรอบและสนาม Grand Prix แข่งกับคู่แข่ง 3 คัน
- รถใหม่ และระบบอัปเกรด 5 ขั้น
- ไนโตร
- สภาพรถ 4 อย่าง: ความร้อน ยาง ช่วงล่าง และน้ำมัน พร้อมจุดซ่อมและพิท
- อากาศเปลี่ยนระหว่างแข่ง และการเลือกยาง
- โหมด Rally Raid: 7 วัน 7 ประเทศ
- ปุ่มสำหรับมือถือทั้งแนวตั้งและแนวนอน

---

*English:* A family, non-commercial remix of **[Dustline Rally](https://claude.ai/artifact/LBxDPoTQBmTgztAWUWUQBp)**, a browser rally game originally made and shared as a Claude artifact by its original author, who keeps all rights to the original work. If you are the original author and would like the credit changed or this copy taken down, please open an issue.

## Grand Prix track shapes

The eight Grand Prix layouts are traced from real circuit outlines in [bacinger/f1-circuits](https://github.com/bacinger/f1-circuits) (MIT licence, © Tomislav Bacinger), then scaled to 1.9–4.2 km and reshaped for the game's cars (tighter corners, a minimum radius, room between the parts of the track).

## File layout

The game used to be one big HTML file. It is now split so each part can be changed on its own:

| Path | What is in it |
|---|---|
| `index.html` | the page: menus, HUD and buttons, and the list of scripts |
| `css/style.css` | all styling |
| `js/00_util.js` | maths, random numbers, colours |
| `js/10_vox.js`, `js/12_stack.js`, `js/13_models.js` | voxel models and how they are drawn |
| `js/11_cars.js` | the cars, the workshop cars, and the numbers shown for each car |
| `js/20_tracks.js`, `js/21_scripts.js` | road surfaces, how a stage script becomes a road, pace notes |
| `js/22_countries.js`, `js/23_pars.js` | countries, rally stages, circuits and Grand Prix layouts, Rally Raid |
| `js/30_world.js` | ground, water and scenery |
| `js/40_sim.js` | car physics, upgrades, stage runs, the robot driver |
| `js/50_render.js` | the frame renderer |
| `js/60_audio.js`, `js/61_voice.js` | synthesised sound and the recorded co-driver |
| `js/65_career.js` | saved progress and championship rules |
| `js/70_ui.js` | menus, HUD and input |
| `js/80_rivals.js` | circuit rivals, Grand Prix rules, tow and nitro, car condition, weather, qualifying |
| `js/85_thai.js` | Thai translations |
| `js/90_main.js`, `js/95_cover.js`, `js/99_gallery.js` | the game loop, the share picture, the gallery |

The scripts are plain (not modules) and load in the order listed in `index.html`, sharing one global scope. Each starts with `'use strict';`.

To make the single self-contained file (for the Claude artifact, or to send someone to play offline):

```
python3 tools/build.py        # writes dist/Dustline Rally.html
```

## Car numbers

Each car's spec sheet (top speed, horsepower, weight) follows a real car of its kind: `CAR_SPEC` in `js/11_cars.js`. The world is drawn small, so the speedometer and the spec sheet show `SPD_SHOW` (1.5) times the speed the car covers ground at in the game. Top speed and pull are worked out from the sheet, so a car that is faster on paper is faster on the road.
