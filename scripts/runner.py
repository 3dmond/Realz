import os

SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else r"C:\Users\edmon\OneDrive\Documents\Realz\scripts"

def run(step):
    """Run a single step by number (1 to 7) without touching the clipboard."""
    mapping = {
        1: "01_ensure_alpha.py",
        2: "02_remove_background.py",
        3: "03_autocrop_bounds.py",
        4: "04_scale_300dpi.py",
        5: "05_tonal_pop_and_vibrancy.py",
        6: "06_unsharp_mask.py",
        "7a": "07a_export_webp.py",
        "7b": "07b_export_png.py",
        7: "07a_export_webp.py"
    }
    fname = mapping.get(step)
    if not fname:
        print(f"Unknown step '{step}'. Valid steps: 1, 2, 3, 4, 5, 6, 7a, 7b")
        return
    fpath = os.path.join(SCRIPTS_DIR, fname)
    if not os.path.exists(fpath):
        print(f"File not found: {fpath}")
        return
    with open(fpath, "r", encoding="utf-8") as f:
        code = f.read()
    exec(code, globals())

def run_pre():
    """Runs Step 1 (Alpha) and Step 2 (Remove Background) then pauses for manual editing."""
    print(">>> Running Step 1: Ensure Alpha...")
    run(1)
    print(">>> Running Step 2: Remove Background...")
    run(2)
    print("\n" + "="*60)
    print(">>> MANUAL CHECKPOINT:")
    print(">>> You can now make your manual edits on the GIMP canvas.")
    print(">>> (Use eraser, brush, retouch edges, etc.)")
    print(">>> When finished, type: run_post() to complete all remaining steps!")
    print("="*60 + "\n")

def run_post():
    """Runs Steps 3, 4, 5, 6, and 7 in sequence."""
    print(">>> Running Step 3: Autocrop bounds...")
    run(3)
    print(">>> Running Step 4: Scale 300 DPI...")
    run(4)
    print(">>> Running Step 5: Tonal Pop & Vibrancy...")
    run(5)
    print(">>> Running Step 6: Unsharp Mask...")
    run(6)
    print(">>> Running Step 7: Exporting...")
    run("7a")
    print("\n" + "="*60)
    print(">>> STICKER COMPLETE!")
    print("="*60 + "\n")
