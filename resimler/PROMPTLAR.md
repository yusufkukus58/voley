# Blob Volley: resim promptları

## Durum

| Bölüm | Resim | Durum |
|---|---|---|
| A) Güç ikonları | 5 | ✅ bitti, oyunda |
| B) Lig rozetleri | 1 | ✅ bitti, oyunda |
| C) Kule | 2 | ✅ bitti, oyunda |
| D) Süper pozlar | 20 | ✅ bitti, oyunda |
| E) Açık sandıklar | 1 | ✅ bitti, oyunda |
| F) Yükleme ipuçları | 6 | ✅ bitti, oyunda |

**Hepsi bitti (18 Aralık 2026), bekleyen resim yok.** Promptlar, ileride birini yenilemek istersen diye duruyor.

## Ne yapacaksın

1. Gemini'yi aç (öncekileri yaptığın yer). **Her resim için yeni sohbet aç.**
2. Promptta "Ekle" yazan resmi `resimler/referans/` klasöründen yükle.
3. Promptu olduğu gibi yapıştır.
4. Çıkan resmi tam boy indir, promptun üstündeki adla `resimler/gelenler/` klasörüne koy. Uzantı (jpg, png) fark etmez.
5. Claude'a "resimleri koydum" yaz. Kesme, arka plan silme, küçültme ve oyuna koyma ondan.

## Sıra

1. Süper pozlar: önce en çok oynadığın kahramanlar (Mavi, Turuncu, Pembe…)
2. Açık sandıklar: tek resim, sandık açma anını çok güzelleştirir
3. Yükleme ipuçları: oyuna ilk giren her oyuncu görür

## Kontrol et, bozuksa tekrar ürettir

- Sandık sayfasında 3 sandık var mı, sıra doğru mu (bronz, altın, efsane), birbirine değen var mı?
- Arka plan düz tek renk mi? Üstünde yazı var mı?
- Pozdaki kahraman senin kahramanına benziyor mu? Benzemiyorsa aynı sohbette şunu yaz:

```text
The character changed. Keep exactly the same face, eyes, body shape, colors and outfit as in the attached image. Only change the pose and the effect.
```


## D) Süper pozlar (20 resim)

Kahraman süper gücünü patlatınca ekrana gelen poz.

### 1. Kaydet: `super_blue`

- **Ekle:** `referans/blue.jpg` (Mavi)
- **Boyut:** kare 1:1

```text
The attached image is my game character. Keep EXACTLY the same character: same face, same eyes, same body shape, same colors, same outfit and accessories, same glossy vinyl-toy 3D style.

Draw this same character in a dramatic super-power pose: both fists raised, chest out, growing into a giant, small sand rocks flying up around its feet. Confident determined face, dynamic low camera angle, whole body visible from head to feet, facing slightly to the right, strong rim light.

One square 1:1 image, the character and its effect fill most of the picture but do not touch the edges. Background: solid flat pure green background (#00FF00), one single even color, no gradient, no floor, no shadow on the background. No text, no letters, no other characters. Do not use bright green in the character or the effect.
```

### 2. Kaydet: `super_orange`

- **Ekle:** `referans/orange.jpg` (Turuncu)
- **Boyut:** kare 1:1

```text
The attached image is my game character. Keep EXACTLY the same character: same face, same eyes, same body shape, same colors, same outfit and accessories, same glossy vinyl-toy 3D style.

Draw this same character in a dramatic super-power pose: sprinting forward at extreme speed, leaning into the run, orange fire streaks trailing behind its feet. Confident determined face, dynamic low camera angle, whole body visible from head to feet, facing slightly to the right, strong rim light.

One square 1:1 image, the character and its effect fill most of the picture but do not touch the edges. Background: solid flat pure green background (#00FF00), one single even color, no gradient, no floor, no shadow on the background. No text, no letters, no other characters. Do not use bright green in the character or the effect.
```

### 3. Kaydet: `super_pink`

- **Ekle:** `referans/pink.jpg` (Pembe)
- **Boyut:** kare 1:1

```text
The attached image is my game character. Keep EXACTLY the same character: same face, same eyes, same body shape, same colors, same outfit and accessories, same glossy vinyl-toy 3D style.

Draw this same character in a dramatic super-power pose: blasting upward like a rocket with one fist to the sky, white smoke and orange flame shooting from under its feet. Confident determined face, dynamic low camera angle, whole body visible from head to feet, facing slightly to the right, strong rim light.

One square 1:1 image, the character and its effect fill most of the picture but do not touch the edges. Background: solid flat pure green background (#00FF00), one single even color, no gradient, no floor, no shadow on the background. No text, no letters, no other characters. Do not use bright green in the character or the effect.
```

### 4. Kaydet: `super_panda`

- **Ekle:** `referans/panda.jpg` (Panda)
- **Boyut:** kare 1:1

```text
The attached image is my game character. Keep EXACTLY the same character: same face, same eyes, same body shape, same colors, same outfit and accessories, same glossy vinyl-toy 3D style.

Draw this same character in a dramatic super-power pose: bouncing off a strongly bent bamboo stalk, one leg kicked out, bamboo leaves flying. Confident determined face, dynamic low camera angle, whole body visible from head to feet, facing slightly to the right, strong rim light.

One square 1:1 image, the character and its effect fill most of the picture but do not touch the edges. Background: solid flat pure magenta background (#FF00FF), one single even color, no gradient, no floor, no shadow on the background. No text, no letters, no other characters. Do not use magenta in the character or the effect.
```

### 5. Kaydet: `super_ninja`

- **Ekle:** `referans/ninja.jpg` (Ninja)
- **Boyut:** kare 1:1

```text
The attached image is my game character. Keep EXACTLY the same character: same face, same eyes, same body shape, same colors, same outfit and accessories, same glossy vinyl-toy 3D style.

Draw this same character in a dramatic super-power pose: low ninja dash, one arm forward and one back, dark blue shadow smoke and two faint shadow copies of itself behind it. Confident determined face, dynamic low camera angle, whole body visible from head to feet, facing slightly to the right, strong rim light.

One square 1:1 image, the character and its effect fill most of the picture but do not touch the edges. Background: solid flat pure green background (#00FF00), one single even color, no gradient, no floor, no shadow on the background. No text, no letters, no other characters. Do not use bright green in the character or the effect.
```

### 6. Kaydet: `super_robot`

- **Ekle:** `referans/robot.jpg` (Robot)
- **Boyut:** kare 1:1

```text
The attached image is my game character. Keep EXACTLY the same character: same face, same eyes, same body shape, same colors, same outfit and accessories, same glossy vinyl-toy 3D style.

Draw this same character in a dramatic super-power pose: one arm pointing forward, both eyes shooting thin cyan laser beams, a small glowing cyan target ring in front of it. Confident determined face, dynamic low camera angle, whole body visible from head to feet, facing slightly to the right, strong rim light.

One square 1:1 image, the character and its effect fill most of the picture but do not touch the edges. Background: solid flat pure green background (#00FF00), one single even color, no gradient, no floor, no shadow on the background. No text, no letters, no other characters. Do not use bright green in the character or the effect.
```

### 7. Kaydet: `super_pirate`

- **Ekle:** `referans/pirate.jpg` (Kaptan)
- **Boyut:** kare 1:1

```text
The attached image is my game character. Keep EXACTLY the same character: same face, same eyes, same body shape, same colors, same outfit and accessories, same glossy vinyl-toy 3D style.

Draw this same character in a dramatic super-power pose: one foot on a small black cannon that is firing, smoke and sparks, pointing forward like a captain giving the order. Confident determined face, dynamic low camera angle, whole body visible from head to feet, facing slightly to the right, strong rim light.

One square 1:1 image, the character and its effect fill most of the picture but do not touch the edges. Background: solid flat pure green background (#00FF00), one single even color, no gradient, no floor, no shadow on the background. No text, no letters, no other characters. Do not use bright green in the character or the effect.
```

### 8. Kaydet: `super_shark`

- **Ekle:** `referans/shark.jpg` (Köpekbalığı)
- **Boyut:** kare 1:1

```text
The attached image is my game character. Keep EXACTLY the same character: same face, same eyes, same body shape, same colors, same outfit and accessories, same glossy vinyl-toy 3D style.

Draw this same character in a dramatic super-power pose: surfing on top of a big curling blue wave, arms spread, water splashes everywhere. Confident determined face, dynamic low camera angle, whole body visible from head to feet, facing slightly to the right, strong rim light.

One square 1:1 image, the character and its effect fill most of the picture but do not touch the edges. Background: solid flat pure green background (#00FF00), one single even color, no gradient, no floor, no shadow on the background. No text, no letters, no other characters. Do not use bright green in the character or the effect.
```

### 9. Kaydet: `super_cowboy`

- **Ekle:** `referans/cowboy.jpg` (Kovboy)
- **Boyut:** kare 1:1

```text
The attached image is my game character. Keep EXACTLY the same character: same face, same eyes, same body shape, same colors, same outfit and accessories, same glossy vinyl-toy 3D style.

Draw this same character in a dramatic super-power pose: swinging a glowing golden lasso in a big circle above its head. Confident determined face, dynamic low camera angle, whole body visible from head to feet, facing slightly to the right, strong rim light.

One square 1:1 image, the character and its effect fill most of the picture but do not touch the edges. Background: solid flat pure green background (#00FF00), one single even color, no gradient, no floor, no shadow on the background. No text, no letters, no other characters. Do not use bright green in the character or the effect.
```

### 10. Kaydet: `super_yeti`

- **Ekle:** `referans/yeti.jpg` (Yeti)
- **Boyut:** kare 1:1

```text
The attached image is my game character. Keep EXACTLY the same character: same face, same eyes, same body shape, same colors, same outfit and accessories, same glossy vinyl-toy 3D style.

Draw this same character in a dramatic super-power pose: both hands pushed forward, firing a light blue freezing beam, ice crystals and snowflakes around it. Confident determined face, dynamic low camera angle, whole body visible from head to feet, facing slightly to the right, strong rim light.

One square 1:1 image, the character and its effect fill most of the picture but do not touch the edges. Background: solid flat pure green background (#00FF00), one single even color, no gradient, no floor, no shadow on the background. No text, no letters, no other characters. Do not use bright green in the character or the effect.
```

### 11. Kaydet: `super_wizard`

- **Ekle:** `referans/wizard.jpg` (Büyücü)
- **Boyut:** kare 1:1

```text
The attached image is my game character. Keep EXACTLY the same character: same face, same eyes, same body shape, same colors, same outfit and accessories, same glossy vinyl-toy 3D style.

Draw this same character in a dramatic super-power pose: floating slightly above the ground, both hands up, a purple magic circle without letters and swirling sparkles around it. Confident determined face, dynamic low camera angle, whole body visible from head to feet, facing slightly to the right, strong rim light.

One square 1:1 image, the character and its effect fill most of the picture but do not touch the edges. Background: solid flat pure green background (#00FF00), one single even color, no gradient, no floor, no shadow on the background. No text, no letters, no other characters. Do not use bright green in the character or the effect.
```

### 12. Kaydet: `super_astronaut`

- **Ekle:** `referans/astronaut.jpg` (Astronot)
- **Boyut:** kare 1:1

```text
The attached image is my game character. Keep EXACTLY the same character: same face, same eyes, same body shape, same colors, same outfit and accessories, same glossy vinyl-toy 3D style.

Draw this same character in a dramatic super-power pose: floating weightless and tilted, one fist forward, small moon rocks and stars orbiting around it. Confident determined face, dynamic low camera angle, whole body visible from head to feet, facing slightly to the right, strong rim light.

One square 1:1 image, the character and its effect fill most of the picture but do not touch the edges. Background: solid flat pure green background (#00FF00), one single even color, no gradient, no floor, no shadow on the background. No text, no letters, no other characters. Do not use bright green in the character or the effect.
```

### 13. Kaydet: `super_alien`

- **Ekle:** `referans/alien.jpg` (Uzaylı)
- **Boyut:** kare 1:1

```text
The attached image is my game character. Keep EXACTLY the same character: same face, same eyes, same body shape, same colors, same outfit and accessories, same glossy vinyl-toy 3D style.

Draw this same character in a dramatic super-power pose: arms raised, standing in a bright yellow light beam that comes down from a small silver flying saucer above its head. Confident determined face, dynamic low camera angle, whole body visible from head to feet, facing slightly to the right, strong rim light.

One square 1:1 image, the character and its effect fill most of the picture but do not touch the edges. Background: solid flat pure magenta background (#FF00FF), one single even color, no gradient, no floor, no shadow on the background. No text, no letters, no other characters. Do not use magenta in the character or the effect.
```

### 14. Kaydet: `super_phantom`

- **Ekle:** `referans/phantom.jpg` (Hayalet)
- **Boyut:** kare 1:1

```text
The attached image is my game character. Keep EXACTLY the same character: same face, same eyes, same body shape, same colors, same outfit and accessories, same glossy vinyl-toy 3D style.

Draw this same character in a dramatic super-power pose: spooky playful pose with both hands like claws, its lower body fading into swirling light blue mist, small blue ghost flames around it. Confident determined face, dynamic low camera angle, whole body visible from head to feet, facing slightly to the right, strong rim light.

One square 1:1 image, the character and its effect fill most of the picture but do not touch the edges. Background: solid flat pure green background (#00FF00), one single even color, no gradient, no floor, no shadow on the background. No text, no letters, no other characters. Do not use bright green in the character or the effect.
```

### 15. Kaydet: `super_dragon`

- **Ekle:** `referans/dragon.jpg` (Ejderha)
- **Boyut:** kare 1:1

```text
The attached image is my game character. Keep EXACTLY the same character: same face, same eyes, same body shape, same colors, same outfit and accessories, same glossy vinyl-toy 3D style.

Draw this same character in a dramatic super-power pose: roaring with its mouth wide open and breathing a big stream of fire, a burning meteor falling behind it. Confident determined face, dynamic low camera angle, whole body visible from head to feet, facing slightly to the right, strong rim light.

One square 1:1 image, the character and its effect fill most of the picture but do not touch the edges. Background: solid flat pure green background (#00FF00), one single even color, no gradient, no floor, no shadow on the background. No text, no letters, no other characters. Do not use bright green in the character or the effect.
```

### 16. Kaydet: `super_king`

- **Ekle:** `referans/king.jpg` (Kral)
- **Boyut:** kare 1:1

```text
The attached image is my game character. Keep EXACTLY the same character: same face, same eyes, same body shape, same colors, same outfit and accessories, same glossy vinyl-toy 3D style.

Draw this same character in a dramatic super-power pose: standing proudly with one hand raised, a big glowing golden royal shield of light in front of it. Confident determined face, dynamic low camera angle, whole body visible from head to feet, facing slightly to the right, strong rim light.

One square 1:1 image, the character and its effect fill most of the picture but do not touch the edges. Background: solid flat pure green background (#00FF00), one single even color, no gradient, no floor, no shadow on the background. No text, no letters, no other characters. Do not use bright green in the character or the effect.
```

### 17. Kaydet: `super_knight`

- **Ekle:** `referans/knight.jpg` (Şövalye)
- **Boyut:** kare 1:1

```text
The attached image is my game character. Keep EXACTLY the same character: same face, same eyes, same body shape, same colors, same outfit and accessories, same glossy vinyl-toy 3D style.

Draw this same character in a dramatic super-power pose: strong defensive stance, both arms forward, a shining wall of steel light rising in front of it, sparks on the ground. Confident determined face, dynamic low camera angle, whole body visible from head to feet, facing slightly to the right, strong rim light.

One square 1:1 image, the character and its effect fill most of the picture but do not touch the edges. Background: solid flat pure green background (#00FF00), one single even color, no gradient, no floor, no shadow on the background. No text, no letters, no other characters. Do not use bright green in the character or the effect.
```

### 18. Kaydet: `super_samurai`

- **Ekle:** `referans/samurai.jpg` (Samuray)
- **Boyut:** kare 1:1

```text
The attached image is my game character. Keep EXACTLY the same character: same face, same eyes, same body shape, same colors, same outfit and accessories, same glossy vinyl-toy 3D style.

Draw this same character in a dramatic super-power pose: fast sword-slash pose, a crescent of white and red lightning cutting through the air in front of it, cherry petals flying. Confident determined face, dynamic low camera angle, whole body visible from head to feet, facing slightly to the right, strong rim light.

One square 1:1 image, the character and its effect fill most of the picture but do not touch the edges. Background: solid flat pure green background (#00FF00), one single even color, no gradient, no floor, no shadow on the background. No text, no letters, no other characters. Do not use bright green in the character or the effect.
```

### 19. Kaydet: `super_dino`

- **Ekle:** `referans/dino.jpg` (Dino)
- **Boyut:** kare 1:1

```text
The attached image is my game character. Keep EXACTLY the same character: same face, same eyes, same body shape, same colors, same outfit and accessories, same glossy vinyl-toy 3D style.

Draw this same character in a dramatic super-power pose: stomping one foot on the ground and roaring, cracks in the ground and rocks jumping up, round shock waves. Confident determined face, dynamic low camera angle, whole body visible from head to feet, facing slightly to the right, strong rim light.

One square 1:1 image, the character and its effect fill most of the picture but do not touch the edges. Background: solid flat pure magenta background (#FF00FF), one single even color, no gradient, no floor, no shadow on the background. No text, no letters, no other characters. Do not use magenta in the character or the effect.
```

### 20. Kaydet: `super_zeus`

- **Ekle:** `referans/zeus.jpg` (Zeus)
- **Boyut:** kare 1:1

```text
The attached image is my game character. Keep EXACTLY the same character: same face, same eyes, same body shape, same colors, same outfit and accessories, same glossy vinyl-toy 3D style.

Draw this same character in a dramatic super-power pose: one arm raised to the sky holding a bright yellow lightning bolt, electric arcs all around its body. Confident determined face, dynamic low camera angle, whole body visible from head to feet, facing slightly to the right, strong rim light.

One square 1:1 image, the character and its effect fill most of the picture but do not touch the edges. Background: solid flat pure green background (#00FF00), one single even color, no gradient, no floor, no shadow on the background. No text, no letters, no other characters. Do not use bright green in the character or the effect.
```


## E) Açık sandıklar (1 resim)

Kapalı sandıklar oyunda zaten var. Bu resim sandığa dokununca kapağın açıldığı an için.

### 21. Kaydet: `sandik_acik`

- **Ekle:** `referans/sandik_bronz.png`, `referans/sandik_altin.png`, `referans/sandik_efsane.png` (üçünü birden)
- **Boyut:** yatay 3:2

```text
The three attached images are the treasure chests of my game: bronze (wood and copper), gold, and legendary (purple and gold with a crown and a blue gem). Keep EXACTLY the same chests: same shapes, same materials, same colors, same gems, same glossy 3D cartoon mobile-game style.

Create ONE landscape 3:2 image: a sprite sheet with the same three chests in one row, now OPEN. Order left to right: bronze, gold, legendary. Same size, same camera angle as the attached images, equal spacing, wide empty space between them, nothing touches.

Each lid is flipped wide open and bright magical light bursts up out of the chest: warm white light for bronze, golden light with a few gold coins jumping out for gold, purple and gold light with sparkles and a few small stars for legendary. The light stays close above the chest and does not touch the image edges.

Background: solid flat pure green background (#00FF00), one single even color, no gradient, no floor, no shadow on the background. No text, no letters, no numbers. Do not use bright green in the chests or the light.
```


## F) Yükleme ekranı ipuçları (6 resim)

Oyun açılırken yükleme çubuğunun üstünde bir ipucu resmi ve altında kısa bir yazı çıkar. Yazıyı oyun kendisi koyar, resimde yazı olmasın.

### 22. Kaydet: `ipucu_1` (manşet)

- **Ekle:** `referans/blue.jpg` (Mavi)
- **Boyut:** yatay 16:9

```text
The attached image is my game character. Keep EXACTLY the same character: same face, same eyes, same body shape, same colors, same outfit and accessories, same glossy vinyl-toy 3D style.

Create ONE landscape 16:9 image for a game loading screen: this same character on a sunny cartoon beach volleyball court, bumping the volleyball up with its belly and short arms, knees bent, the ball flying up above it, little sand puffs at its feet. Bright happy colors, soft warm light, the net and the sea in the background, slightly blurred palm trees at the sides. The character and the ball are clearly in the center and easy to read even when the image is small.

No text, no letters, no numbers, no logos, no user interface, no other characters.
```

### 23. Kaydet: `ipucu_2` (smaç)

- **Ekle:** `referans/blue.jpg` (Mavi)
- **Boyut:** yatay 16:9

```text
The attached image is my game character. Keep EXACTLY the same character: same face, same eyes, same body shape, same colors, same outfit and accessories, same glossy vinyl-toy 3D style.

Create ONE landscape 16:9 image for a game loading screen: this same character on a sunny cartoon beach volleyball court, jumping high next to the net and smashing the volleyball down hard with one arm, motion lines and a small shockwave behind the ball. Bright happy colors, soft warm light, the net and the sea in the background, slightly blurred palm trees at the sides. The character and the ball are clearly in the center and easy to read even when the image is small.

No text, no letters, no numbers, no logos, no user interface, no other characters.
```

### 24. Kaydet: `ipucu_3` (kusursuz smaç)

- **Ekle:** `referans/blue.jpg` (Mavi)
- **Boyut:** yatay 16:9

```text
The attached image is my game character. Keep EXACTLY the same character: same face, same eyes, same body shape, same colors, same outfit and accessories, same glossy vinyl-toy 3D style.

Create ONE landscape 16:9 image for a game loading screen: this same character on a sunny cartoon beach volleyball court, at the very top of a jump, hitting the ball exactly at the perfect moment, a bright yellow lightning flash and a golden ring of light around the ball. Bright happy colors, soft warm light, the net and the sea in the background, slightly blurred palm trees at the sides. The character and the ball are clearly in the center and easy to read even when the image is small.

No text, no letters, no numbers, no logos, no user interface, no other characters.
```

### 25. Kaydet: `ipucu_4` (süper güç)

- **Ekle:** `referans/blue.jpg` (Mavi)
- **Boyut:** yatay 16:9

```text
The attached image is my game character. Keep EXACTLY the same character: same face, same eyes, same body shape, same colors, same outfit and accessories, same glossy vinyl-toy 3D style.

Create ONE landscape 16:9 image for a game loading screen: this same character on a sunny cartoon beach volleyball court, powering up its super move, glowing blue energy aura around its whole body, small sand rocks floating up around it. Bright happy colors, soft warm light, the net and the sea in the background, slightly blurred palm trees at the sides. The character and the ball are clearly in the center and easy to read even when the image is small.

No text, no letters, no numbers, no logos, no user interface, no other characters.
```

### 26. Kaydet: `ipucu_5` (güç balonu)

- **Ekle:** `referans/blue.jpg` (Mavi)
- **Boyut:** yatay 16:9

```text
The attached image is my game character. Keep EXACTLY the same character: same face, same eyes, same body shape, same colors, same outfit and accessories, same glossy vinyl-toy 3D style.

Create ONE landscape 16:9 image for a game loading screen: this same character on a sunny cartoon beach volleyball court, touching a big shiny floating bubble with a glowing star inside above the court, the bubble popping into sparkles. Bright happy colors, soft warm light, the net and the sea in the background, slightly blurred palm trees at the sides. The character and the ball are clearly in the center and easy to read even when the image is small.

No text, no letters, no numbers, no logos, no user interface, no other characters.
```

### 27. Kaydet: `ipucu_6` (blok)

- **Ekle:** `referans/blue.jpg` (Mavi)
- **Boyut:** yatay 16:9

```text
The attached image is my game character. Keep EXACTLY the same character: same face, same eyes, same body shape, same colors, same outfit and accessories, same glossy vinyl-toy 3D style.

Create ONE landscape 16:9 image for a game loading screen: this same character on a sunny cartoon beach volleyball court, jumping at the net with both arms up, blocking a fast incoming ball so it bounces straight back down, a small impact flash on the ball. Bright happy colors, soft warm light, the net and the sea in the background, slightly blurred palm trees at the sides. The character and the ball are clearly in the center and easy to read even when the image is small.

No text, no letters, no numbers, no logos, no user interface, no other characters.
```


---

## ✅ Bitenler (oyunda, tekrar yapma)

### A) Güç ikonları (5 resim)

#### ✅ Kaydet: `ikon_1`

- **Ekle:** `referans/stil_ikon.png`
- **Boyut:** kare 1:1

```text
Use the attached image only as the STYLE reference: glossy 3D cartoon mobile-game icon, thick rounded chunky shapes, soft warm light from the top left, rich saturated colors, clean edges.

Create ONE square 1:1 image: a sprite sheet with exactly 16 different icons in a perfect 4 x 4 grid. All cells are the same size, every icon is centered in its cell, the same size as the others, fully visible, with wide empty space around it. No icon touches another icon.

Background: solid flat pure magenta background (#FF00FF), one single even color, no gradient, no floor, no shadow on the background. No grid lines, no frames, no circles or tiles behind the icons. No text, no letters, no numbers. Do not use magenta or hot pink inside the icons.

The icons, in this exact order, left to right, top to bottom:
1. a small red brick wall
2. a bare cartoon foot stomping
3. an open raised hand, palm forward
4. a running shoe with speed lines
5. two bold orange fast-forward arrows pointing right
6. a coiled spring with two upward arrows
7. a white feather
8. a blue arrow diving down into sand
9. a green bamboo stalk with leaves
10. a red and white lifebuoy
11. a stretchy blue rubber blob character bending sideways
12. a white dash cloud with speed streaks
13. two identical blue blob characters side by side
14. a dark grey smoke cloud
15. a calculator with blank buttons
16. a green full battery
```

#### ✅ Kaydet: `ikon_2`

- **Ekle:** `referans/stil_ikon.png`
- **Boyut:** kare 1:1

```text
Use the attached image only as the STYLE reference: glossy 3D cartoon mobile-game icon, thick rounded chunky shapes, soft warm light from the top left, rich saturated colors, clean edges.

Create ONE square 1:1 image: a sprite sheet with exactly 16 different icons in a perfect 4 x 4 grid. All cells are the same size, every icon is centered in its cell, the same size as the others, fully visible, with wide empty space around it. No icon touches another icon.

Background: solid flat pure magenta background (#FF00FF), one single even color, no gradient, no floor, no shadow on the background. No grid lines, no frames, no circles or tiles behind the icons. No text, no letters, no numbers. Do not use magenta or hot pink inside the icons.

The icons, in this exact order, left to right, top to bottom:
1. an electric plug with a spark
2. a brown money bag with gold coins
3. a black iron cannonball
4. a red dynamite bundle with a burning fuse
5. a smiling blue shark head
6. a blue spiral whirlpool
7. a sea wave with a rising sun behind it
8. a joker playing card with a jester hat, no letters
9. a tied lasso rope
10. a brown cowboy hat
11. a shiny ice cube
12. a cloud dropping snowflakes
13. a fluffy white fur coat
14. three soap bubbles
15. an open purple spell book with sparkles
16. a golden compass
```

#### ✅ Kaydet: `ikon_3`

- **Ekle:** `referans/stil_ikon.png`
- **Boyut:** kare 1:1

```text
Use the attached image only as the STYLE reference: glossy 3D cartoon mobile-game icon, thick rounded chunky shapes, soft warm light from the top left, rich saturated colors, clean edges.

Create ONE square 1:1 image: a sprite sheet with exactly 16 different icons in a perfect 4 x 4 grid. All cells are the same size, every icon is centered in its cell, the same size as the others, fully visible, with wide empty space around it. No icon touches another icon.

Background: solid flat pure magenta background (#FF00FF), one single even color, no gradient, no floor, no shadow on the background. No grid lines, no frames, no circles or tiles behind the icons. No text, no letters, no numbers. Do not use magenta or hot pink inside the icons.

The icons, in this exact order, left to right, top to bottom:
1. a yellow crescent moon
2. a red and white rocket
3. a green alien head with big dark eyes
4. a flashlight with a bright light beam
5. a blob face with a finger on its lips, shushing
6. a frightened screaming face
7. a lively orange flame
8. an erupting volcano
9. a red dragon head
10. a golden crown with gems
11. a steel shield with a gold border
12. a cyan diamond
13. two crossed swords
14. a grey castle tower with a flag
15. a short dagger
16. a red and white target with an arrow in the center
```

#### ✅ Kaydet: `ikon_4`

- **Ekle:** `referans/stil_ikon.png`
- **Boyut:** kare 1:1

```text
Use the attached image only as the STYLE reference: glossy 3D cartoon mobile-game icon, thick rounded chunky shapes, soft warm light from the top left, rich saturated colors, clean edges.

Create ONE square 1:1 image: a sprite sheet with exactly 16 different icons in a perfect 4 x 4 grid. All cells are the same size, every icon is centered in its cell, the same size as the others, fully visible, with wide empty space around it. No icon touches another icon.

Background: solid flat pure magenta background (#FF00FF), one single even color, no gradient, no floor, no shadow on the background. No grid lines, no frames, no circles or tiles behind the icons. No text, no letters, no numbers. Do not use magenta or hot pink inside the icons.

The icons, in this exact order, left to right, top to bottom:
1. a yellow lightning bolt
2. a thick green dinosaur scale plate, armor-like
3. a red megaphone with sound waves
4. a dark storm cloud with rain and lightning
5. a lightning bolt striking the ground with a shock ring
6. a flexed muscular cartoon arm
7. a black ninja mask with a red headband
8. a round black bomb with a lit fuse
9. a light blue snowflake
10. a burning meteor with a fire trail
11. a big blue curling wave with foam
12. a silver flying saucer with a blue dome
13. a cute white ghost
14. a green T-Rex head with open mouth
15. an orange comic explosion burst
16. a blue sports sneaker
```

#### ✅ Kaydet: `ikon_5`

- **Ekle:** `referans/stil_ikon.png`
- **Boyut:** kare 1:1

```text
Use the attached image only as the STYLE reference: glossy 3D cartoon mobile-game icon, thick rounded chunky shapes, soft warm light from the top left, rich saturated colors, clean edges.

Create ONE square 1:1 image: a sprite sheet with exactly 16 different icons in a perfect 4 x 4 grid. All cells are the same size, every icon is centered in its cell, the same size as the others, fully visible, with wide empty space around it. No icon touches another icon.

Background: solid flat pure magenta background (#FF00FF), one single even color, no gradient, no floor, no shadow on the background. No grid lines, no frames, no circles or tiles behind the icons. No text, no letters, no numbers. Do not use magenta or hot pink inside the icons.

The icons, in this exact order, left to right, top to bottom:
1. a golden star
2. two long stretchy arms reaching upward
3. a red boxing glove
4. a hand holding a gold coin
5. a green frog jumping on a spring
6. a frozen shivering blue face
7. a snail with a spiral shell
8. a tiny ant under a magnifying glass
9. a red balloon
10. a white, yellow and blue volleyball
11. a grey boulder
12. two identical gold coins stacked, with a sparkle
13. a folded treasure map with a red dashed path
14. a blue globe with network lines
15. a tall stone tower with a flag on top
16. a wall calendar with blank squares
```

### B) Lig rozetleri (1 resim)

#### ✅ Kaydet: `lig`

- **Ekle:** `referans/stil_ikon.png`
- **Boyut:** yatay 3:2

```text
Use the attached image only as the STYLE reference: glossy 3D cartoon mobile-game look, thick rounded shapes, soft warm light from the top left.

Create ONE 3:2 landscape image: a sprite sheet with exactly 6 league badges in a 3 x 2 grid (3 columns, 2 rows). Same size, centered in equal cells, wide empty space between them, nothing touches. Each badge is a shield emblem with a volleyball in the middle, and each one looks richer than the one before.

Background: solid flat pure magenta background (#FF00FF), one single even color, no gradient, no floor, no shadow on the background. No text, no letters, no numbers, no grid lines. Do not use magenta or hot pink inside the badges.

Exact order, left to right, top to bottom:
1. Bronze: simple bronze shield, no decoration
2. Silver: polished silver shield with two small wings
3. Gold: golden shield with laurel leaves
4. Diamond: icy blue crystal shield with diamonds around it
5. Champion: royal purple shield with a golden crown and golden wings
6. Legend: red and gold shield with a golden trident behind it, flames and big golden wings
```

### C) Kule (2 resim)

#### ✅ Kaydet: `kule`

- **Ekle:** `referans/stil_ikon.png`
- **Boyut:** dik 2:3

```text
Use the attached image only as the STYLE reference: glossy 3D cartoon mobile-game look, thick rounded shapes, soft warm light.

Create ONE portrait 2:3 image: a single very tall fantasy challenge tower, full height visible, centered, slightly seen from below. Round stone tower with many floors that gets more dangerous toward the top: sandy beach stones and palm leaves at the bottom, purple banners and torches in the middle, glowing lava cracks and dragon horns near the top, and a golden volleyball trophy shining on the roof. A spiral staircase winds around it.

Background: solid flat pure green background (#00FF00), one single even color, no gradient, no floor, no shadow on the background. The tower does not touch the image edges. No text, no letters, no numbers, no characters.
```

#### ✅ Kaydet: `kule_arka`

- **Ekle:** hiçbir şey
- **Boyut:** yatay 16:9

```text
Create ONE landscape 16:9 image, a background painting for a mobile game, soft stylized 3D cartoon look.

Night sky high above the clouds, seen from the top of a giant tower: deep violet and navy sky, soft glowing moon, stars, big fluffy purple clouds at the bottom, a few small floating stone islands with torches far away at the left and right edges.

The center of the image stays calm, dark and empty because game cards will be placed there. No text, no letters, no characters, no tower, no frames.
```
