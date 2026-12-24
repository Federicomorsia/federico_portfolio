"""
Rigenera public/loader/face-vN.webp, la sequenza di fotogrammi del loading.

Uso (dalla cartella del progetto):
  /Applications/Blender.app/Contents/MacOS/Blender -b reference/head_splat_v3.blend \
    --python scripts/render-loader-face.py -- public/loader/face-v2.webp

Lo script stampa i valori da copiare in src/components/IntroLoader.tsx
(FACE_SRC, FRAMES, COLS, ROWS, FRAME_W, FRAME_H). Cambia sempre nome al file:
è in cache "per sempre" nei browser.
"""
import bpy, math, sys, os, tempfile
import numpy as np
from mathutils import Matrix

OUT = sys.argv[-1]
N = 46              # fotogrammi: uno ogni 4° (il componente sfuma tra uno e l'altro)
CENTER = -18        # gradi: rotazione a cui la testa è frontale
AMP = 90            # gradi verso ciascun lato: da profilo sinistro a profilo destro
COLS = 7            # fotogrammi per riga nella griglia (un WebP non supera 16383 px)
SCALE_PCT = int(os.environ.get("SCALE_PCT", 28))  # % della risoluzione della camera (1080x1350)
QUALITY = int(os.environ.get("QUALITY", 70))

scn = bpy.context.scene
turntable = bpy.data.objects["Turntable"]
if turntable.animation_data:
    turntable.animation_data.action = None   # l'animazione a 360° salvata nel file
turntable.rotation_euler.z = -0.258
head = bpy.data.objects["Head_Splat"]
base = head.matrix_world.copy()

scn.render.resolution_percentage = SCALE_PCT
scn.render.film_transparent = True
scn.render.image_settings.file_format = "PNG"
scn.render.image_settings.color_mode = "RGBA"

tmp = tempfile.mkdtemp()
frames = []
for i in range(N):
    angle = CENTER - AMP + 2 * AMP * i / (N - 1)
    head.matrix_world = Matrix.Rotation(math.radians(angle), 4, "Z") @ base
    path = os.path.join(tmp, f"{i:02d}.png")
    scn.render.filepath = path
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(path)
    w, h = img.size
    frames.append(np.array(img.pixels[:], np.float32).reshape(h, w, 4))

# Ritaglio comune: solo l'area occupata dalla testa in almeno un fotogramma
alpha = np.max([f[..., 3] for f in frames], axis=0)
ys, xs = np.where(alpha > 0.02)
y0, y1 = max(ys.min() - 2, 0), min(ys.max() + 3, h)
x0, x1 = max(xs.min() - 2, 0), min(xs.max() + 3, w)
crops = [f[y0:y1, x0:x1] for f in frames]
fh, fw = crops[0].shape[:2]
ROWS = math.ceil(N / COLS)
sheet = np.zeros((ROWS * fh, COLS * fw, 4), np.float32)
for i, c in enumerate(crops):
    r, col = divmod(i, COLS)
    # Blender salva le righe dal basso: la prima riga di fotogrammi va in fondo all'array
    y = (ROWS - 1 - r) * fh
    sheet[y:y + fh, col * fw:(col + 1) * fw] = c

# Lo splat lascia molti puntini semitrasparenti che pesano tantissimo:
# si eliminano i quasi invisibili e si riduce la trasparenza a 9 livelli.
al = sheet[..., 3]
al[al < 0.15] = 0
al[:] = np.round(al * 8) / 8
sheet[..., :3] *= (al[..., None] > 0)

out = bpy.data.images.new("sprite", sheet.shape[1], sheet.shape[0], alpha=True)
out.pixels = sheet.ravel()
out.filepath_raw = OUT
out.file_format = "WEBP"
out.save(quality=QUALITY)   # save() e non save_render(): niente doppia gestione colore
print(f"FRAMES = {N}; COLS = {COLS}; ROWS = {ROWS}; FRAME_W = {fw}; FRAME_H = {fh}  -> {OUT}")
