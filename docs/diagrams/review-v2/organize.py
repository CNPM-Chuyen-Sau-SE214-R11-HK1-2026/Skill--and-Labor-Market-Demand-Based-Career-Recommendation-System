from pathlib import Path

root = Path(__file__).parent
names = [f"{uc}-{kind}" for uc in ("uc01", "uc03", "uc04", "uc06", "uc08", "uc20", "uc25")
         for kind in ("activity", "sequence")]
for index, name in enumerate(names, 1):
    for extension, prefix in (("svg", "render-svg"), ("png", "render-png")):
        source = root / f"{prefix}-{index}.{extension}"
        target = root / f"{name}.{extension}"
        assert source.is_file() and source.stat().st_size > 1000, source
        source.replace(target)
print("Organized 14 SVG and 14 PNG diagrams")
