"""
Extracts all 20 official Angkasa character figures + full model sheet WebP
from Lembar_Model_Karakter_Burung_Angkasa.png using exterior 4-connected
flood-fill alpha matting so cream feathers & interior eye whites stay intact.
"""
from collections import deque
from pathlib import Path
from PIL import Image

SRC = Path('/home/antigravity/upload/c2ac6d01-bcaf-481f-be29-e5990275b7b5/Lembar_Model_Karakter_Burung_Angkasa.png')
OUT_DIR = Path('/home/antigravity/angkasa-character-bible/src/assets/sprites')
OUT_DIR.mkdir(parents=True, exist_ok=True)

TURNAROUND_CROPS = {
    'turn_front': (14, 52, 265, 433),
    'turn_3q_front': (268, 52, 488, 433),
    'turn_side': (491, 52, 668, 433),
    'turn_back': (670, 52, 901, 433),
    'turn_3q_back': (903, 52, 1082, 433),
}

POSE_CROPS = {
    'pose_welcome': (4, 538, 255, 852),
    'pose_pointing': (256, 540, 444, 852),
    'pose_jumping': (444, 526, 675, 852),
    'pose_thinking': (675, 540, 834, 852),
    'pose_thumbsup': (834, 536, 1020, 852),
    'pose_running': (1020, 582, 1206, 852),
}

EXPR_CROPS = {
    'expr_happy': (1094, 45, 1236, 179),
    'expr_excited': (1242, 45, 1380, 179),
    'expr_surprised': (1386, 45, 1532, 179),
    'expr_thinking': (1094, 216, 1236, 360),
    'expr_wink': (1242, 216, 1380, 360),
    'expr_laughing': (1386, 216, 1532, 360),
    'expr_sad': (1094, 402, 1236, 545),
    'expr_angry': (1242, 402, 1380, 545),
    'expr_sleepy': (1386, 402, 1532, 545),
}


def is_bg_pixel(r: int, g: int, b: int) -> bool:
    mn = min(r, g, b)
    mx = max(r, g, b)
    # Neutral pure white studio sheet background (cream feathers have R-B >= 16)
    return mn >= 241 and (mx - mn) <= 10


def flood_fill_matte(crop: Image.Image) -> Image.Image:
    rgba = crop.convert('RGBA')
    w, h = rgba.size
    px = rgba.load()

    visited = bytearray(w * h)
    q = deque()

    def push(x: int, y: int):
        idx = y * w + x
        if visited[idx]:
            return
        r, g, b, _ = px[x, y]
        if is_bg_pixel(r, g, b):
            visited[idx] = 1
            q.append((x, y))

    # Seed ONLY from outer perimeter borders
    for x in range(w):
        push(x, 0)
        push(x, h - 1)
    for y in range(h):
        push(0, y)
        push(w - 1, y)

    # 4-connected BFS flood fill
    while q:
        x, y = q.popleft()
        if x > 0:
            push(x - 1, y)
        if x + 1 < w:
            push(x + 1, y)
        if y > 0:
            push(x, y - 1)
        if y + 1 < h:
            push(x, y + 1)

    # Apply transparent alpha to visited background pixels
    for y in range(h):
        for x in range(w):
            if visited[y * w + x]:
                r, g, b, _ = px[x, y]
                px[x, y] = (r, g, b, 0)

    # Also soften isolated neutral-white interior pockets between legs/arms?
    # Note: Keep eye whites untouched! Instead only smooth 1-px edge halo touching background
    updates = []
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            if visited[y * w + x]:
                continue
            touches_bg = (
                visited[(y - 1) * w + x]
                or visited[(y + 1) * w + x]
                or visited[y * w + (x - 1)]
                or visited[y * w + (x + 1)]
            )
            if not touches_bg:
                continue
            r, g, b, a = px[x, y]
            mn = min(r, g, b)
            mx = max(r, g, b)
            if mn >= 224 and (mx - mn) <= 16:
                lum = (r + g + b) / 3.0
                new_a = int(max(0, min(255, (246.0 - lum) * 12.0)))
                # Nudge RGB slightly toward average non-bg neighbor to eliminate white fringe
                nr = ng = nb = nc = 0
                for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    nx, ny = x + dx, y + dy
                    if not visited[ny * w + nx]:
                        rr, gg, bb, _ = px[nx, ny]
                        if min(rr, gg, bb) < 220:
                            nr += rr
                            ng += gg
                            nb += bb
                            nc += 1
                if nc > 0 and new_a > 0:
                    updates.append((x, y, int(nr / nc), int(ng / nc), int(nb / nc), new_a))
                else:
                    updates.append((x, y, r, g, b, new_a))

    for x, y, r, g, b, a in updates:
        px[x, y] = (r, g, b, a)

    return rgba


def remove_small_components(rgba: Image.Image, min_area: int = 800, clear_shadow: bool = True) -> Image.Image:
    w, h = rgba.size
    px = rgba.load()

    if clear_shadow:
        # Remove light neutral-gray floor shadows at the bottom 6% of the sprite
        shadow_y = int(h * 0.90)
        for y in range(shadow_y, h):
            for x in range(w):
                r, g, b, a = px[x, y]
                if a > 0 and min(r, g, b) >= 165 and (max(r, g, b) - min(r, g, b)) <= 22:
                    px[x, y] = (r, g, b, 0)

    seen = bytearray(w * h)
    for y in range(h):
        for x in range(w):
            idx = y * w + x
            if seen[idx] or px[x, y][3] == 0:
                continue
            comp = []
            q = deque([(x, y)])
            seen[idx] = 1
            while q:
                cx, cy = q.popleft()
                comp.append((cx, cy))
                for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    nx, ny = cx + dx, cy + dy
                    if 0 <= nx < w and 0 <= ny < h:
                        nidx = ny * w + nx
                        if not seen[nidx] and px[nx, ny][3] > 0:
                            seen[nidx] = 1
                            q.append((nx, ny))
            if len(comp) < min_area:
                for cx, cy in comp:
                    r, g, b, _ = px[cx, cy]
                    px[cx, cy] = (r, g, b, 0)
    return rgba


def trim_and_place(rgba: Image.Image, canvas_w=None, canvas_h=None, bottom_pad=10) -> Image.Image:
    bbox = rgba.getbbox()
    if not bbox:
        return rgba
    trimmed = rgba.crop(bbox)
    tw, th = trimmed.size
    if canvas_w is None or canvas_h is None:
        return trimmed

    # Normalize onto uniform canvas with feet bottom-aligned and centered horizontally
    canvas = Image.new('RGBA', (canvas_w, canvas_h), (0, 0, 0, 0))
    # Compute horizontal center of mass across lower torso/feet for steady 360° pivot
    px = trimmed.load()
    total_w = 0
    cx_sum = 0
    for y in range(int(th * 0.25), th):
        for x in range(tw):
            if px[x, y][3] > 60:
                cx_sum += x
                total_w += 1
    com_x = int(cx_sum / total_w) if total_w else tw // 2

    paste_x = canvas_w // 2 - com_x
    paste_x = max(2, min(canvas_w - tw - 2, paste_x))
    paste_y = canvas_h - bottom_pad - th
    canvas.paste(trimmed, (paste_x, paste_y), trimmed)
    return canvas


def main():
    img = Image.open(SRC).convert('RGB')
    print(f'Loaded source sheet: {img.size}')

    # Save full model sheet as WebP for fast, reliable Vite ES module bundling
    sheet_path = OUT_DIR / 'model_sheet.webp'
    img.save(sheet_path, format='WEBP', quality=94)
    print(f'Saved {sheet_path.name} ({sheet_path.stat().st_size // 1024} KB)')

    for name, box in TURNAROUND_CROPS.items():
        crop = img.crop(box)
        matted = flood_fill_matte(crop)
        cleaned = remove_small_components(matted, min_area=900, clear_shadow=True)
        normalized = trim_and_place(cleaned, canvas_w=300, canvas_h=400, bottom_pad=12)
        out = OUT_DIR / f'{name}.png'
        normalized.save(out, format='PNG', optimize=True)
        print(f'Saved {out.name}: {normalized.size}')

    for name, box in POSE_CROPS.items():
        crop = img.crop(box)
        matted = flood_fill_matte(crop)
        cleaned = remove_small_components(matted, min_area=900, clear_shadow=True)
        trimmed = trim_and_place(cleaned, canvas_w=280, canvas_h=340, bottom_pad=10)
        out = OUT_DIR / f'{name}.png'
        trimmed.save(out, format='PNG', optimize=True)
        print(f'Saved {out.name}: {trimmed.size}')

    for name, box in EXPR_CROPS.items():
        crop = img.crop(box)
        matted = flood_fill_matte(crop)
        # Keep floating comic accents (yellow sparkles, exclamation, blue Zzz >= 35px)
        cleaned = remove_small_components(matted, min_area=35, clear_shadow=False)
        trimmed = trim_and_place(cleaned, canvas_w=160, canvas_h=160, bottom_pad=8)
        out = OUT_DIR / f'{name}.png'
        trimmed.save(out, format='PNG', optimize=True)
        print(f'Saved {out.name}: {trimmed.size}')


if __name__ == '__main__':
    main()
