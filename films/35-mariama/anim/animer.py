# Anime chaque image du film en clip vidéo (Wan 2.2 image->vidéo, espace Hugging Face gratuit).
import os, json, shutil, time
from gradio_client import Client, handle_file
D="films/35-mariama/anim"; O=D+"/clips"; os.makedirs(O,exist_ok=True)
P=json.load(open(D+"/plans.json"))
NEG="blurry, deformed, distorted face, extra fingers, text, watermark, static, cartoon, nudity"
SPACES=["zerogpu-aoti/wan2-2-fp8da-aoti-faster","multimodalart/wan2-1-fast"]
for tour in range(6):
    reste=[k for k in P if not os.path.exists(f"{O}/{k}.mp4")]
    if not reste: break
    for k in reste:
        for sp in SPACES:
            try:
                c=Client(sp)
                kw=dict(input_image=handle_file(f"{D}/{k}.jpg"),prompt=P[k],negative_prompt=NEG,duration_seconds=5,api_name="/generate_video")
                r=c.predict(**kw)
                p=r[0] if isinstance(r,(list,tuple)) else r
                if isinstance(p,dict): p=p.get("video") or p.get("path")
                shutil.copy(p,f"{O}/{k}.mp4"); print("OK",k,sp,flush=True); break
            except Exception as e:
                print("ECHEC",k,sp,repr(e)[:300],flush=True)
        os.system(f'git add {O} && git commit -qm "Clips animés : {k}" && git pull -q --rebase origin "$GITHUB_REF_NAME" && git push -q || true')
    if [k for k in P if not os.path.exists(f"{O}/{k}.mp4")]: print("pause quota",flush=True); time.sleep(600)
print("FIN", sorted(os.listdir(O)))
