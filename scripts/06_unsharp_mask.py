import gi
gi.require_version('Gimp', '3.0')
from gi.repository import Gimp

# GIMP UI -> GEGL property mapping:
# - "Radius"    -> 'std-dev'   (Default: 3.0)
# - "Amount"    -> 'scale'     (Default: 0.5)
# - "Threshold" -> 'threshold' (Default: 0.0)
RADIUS = 3.0
AMOUNT = 0.5
THRESHOLD = 0.0

images = Gimp.get_images()
processed_count = 0
for image in images:
    layers = image.get_selected_layers()
    if not layers:
        layers = image.get_layers()
    if not layers:
        continue
    layer = layers[0]
    image.undo_group_start()
    try:
        filt = Gimp.DrawableFilter.new(layer, "gegl:unsharp-mask", "Sharpen")
        if filt:
            config = filt.get_config()
            if config:
                config.set_property('std-dev', RADIUS)
                config.set_property('scale', AMOUNT)
                config.set_property('threshold', THRESHOLD)
            filt.update()
            layer.merge_filter(filt)
            print(f"[Step 6] Sharpened '{image.get_name()}' (Radius: {RADIUS}, Amount: {AMOUNT}, Threshold: {THRESHOLD}).")
    finally:
        image.undo_group_end()
    processed_count += 1

Gimp.displays_flush()
print(f"[Step 6 Complete] Finalized and sharpened {processed_count} image(s).")
