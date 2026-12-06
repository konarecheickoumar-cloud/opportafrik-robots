# Essai : quels générateurs gratuits savent animer une image (image -> vidéo) ?
import os, shutil, traceback, json, urllib.request
from gradio_client import Client, handle_file
D="films/35-mariama/anim"; os.makedirs(D+"/sortie",exist_ok=True)
img=D+"/port.jpg"
prompt="cinematic real video, fishing boats gently rocking on the sea at sunrise, people moving, waves, natural motion"
try: print("POLLINATIONS", urllib.request.urlopen("https://image.pollinations.ai/models",timeout=30).read()[:800])
except Exception as e: print("POLLINATIONS err",e)
ESSAIS=[
 ("Lightricks/ltx-video-distilled", None),
 ("zerogpu-aoti/wan2-2-fp8da-aoti-faster", None),
 ("multimodalart/wan2-1-fast", None),
 ("KingNish/ltx-video-distilled", None),
]
for space,_ in ESSAIS:
    try:
        c=Client(space)
        info=c.view_api(return_format="dict",print_info=False)
        eps=list(info.get("named_endpoints",{}).keys()); print("SPACE",space,"endpoints",eps)
        for ep,v in info["named_endpoints"].items():
            print(" ",ep,[ (p["parameter_name"],p.get("python_type",{}).get("type")) for p in v["parameters"]])
    except Exception as e:
        print("SPACE",space,"ERREUR",repr(e)[:300])
# tentative réelle : wan 2.2 rapide puis ltx
def essai(space, fn):
    try:
        c=Client(space); r=fn(c); print("RESULTAT",space,str(r)[:400])
        p=r[0] if isinstance(r,(list,tuple)) else r
        if isinstance(p,dict): p=p.get("video") or p.get("path")
        shutil.copy(p, f"{D}/sortie/{space.replace('/','_')}.mp4"); print("OK",space)
    except Exception as e: print("ECHEC",space,repr(e)[:500])
essai("zerogpu-aoti/wan2-2-fp8da-aoti-faster", lambda c:c.predict(input_image=handle_file(img),prompt=prompt,api_name="/generate_video"))
essai("multimodalart/wan2-1-fast", lambda c:c.predict(input_image=handle_file(img),prompt=prompt,api_name="/generate_video"))
essai("Lightricks/ltx-video-distilled", lambda c:c.predict(prompt=prompt,input_image_filepath=handle_file(img),mode="image-to-video",api_name="/image_to_video"))
