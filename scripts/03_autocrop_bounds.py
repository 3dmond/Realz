import gi
gi.require_version('Gimp', '3.0')
from gi.repository import Gimp

# ==============================================================================
# PADDING SETTING (in pixels)
# Adds transparent breathing room around the sticker edge so cut lines are visible.
# Recommended: 12 - 24 px (Default: 16 px)
# ==============================================================================
PADDING_PX = 16

images = Gimp.get_images()
if not images:
    print("[Step 3] No open images found in GIMP.")
else:
    processed_count = 0
    for image in images:
        layers = image.get_selected_layers()
        if not layers:
            layers = image.get_layers()
        if not layers:
            print(f"[Step 3] Warning: Image '{image.get_name()}' has no layers.")
            continue
        layer = layers[0]
        image.undo_group_start()
        try:
            # 1. Select the non-transparent content of the sticker
            image.select_item(Gimp.ChannelOps.REPLACE, layer)

            # 2. Query bounds natively (GIMP 3 API)
            bounds_res = Gimp.Selection.bounds(image)
            if len(bounds_res) == 5:
                non_empty, x1, y1, x2, y2 = bounds_res
            else:
                _, non_empty, x1, y1, x2, y2 = bounds_res

            # 3. Deselect
            Gimp.Selection.none(image)

            # 4. Calculate crop box with outer padding
            if non_empty:
                img_w = image.get_width()
                img_h = image.get_height()

                # Expand coordinates outwards by PADDING_PX, clamped to canvas limits
                pad_x1 = max(0, int(x1) - PADDING_PX)
                pad_y1 = max(0, int(y1) - PADDING_PX)
                pad_x2 = min(img_w, int(x2) + PADDING_PX)
                pad_y2 = min(img_h, int(y2) + PADDING_PX)

                crop_w = pad_x2 - pad_x1
                crop_h = pad_y2 - pad_y1

                if crop_w > 0 and crop_h > 0:
                    image.crop(crop_w, crop_h, pad_x1, pad_y1)
                    print(f"[Step 3] Cropped '{image.get_name()}' to {crop_w}x{crop_h}px (with {PADDING_PX}px padding).")
                    processed_count += 1
            else:
                print(f"[Step 3] Notice: No non-transparent content found in '{image.get_name()}'.")
        finally:
            image.undo_group_end()

    Gimp.displays_flush()
    print(f"[Step 3 Complete] Successfully cropped {processed_count} image(s) with {PADDING_PX}px padding.")
