# Filme le vrai site opportafrik.com comme sur un téléphone : une image tous les
# quelques pixels de défilement (les menus fixes restent justes), plus une recherche tapée.
import asyncio, json, os, re
from playwright.async_api import async_playwright
BASE = "https://www.opportafrik.com"
OUT = "sortie"
os.makedirs(OUT, exist_ok=True)
info = {}
async def shots(page, name, step=28, maxpx=2600):
    d = f"{OUT}/{name}"; os.makedirs(d, exist_ok=True)
    await page.wait_for_timeout(1500)
    h = await page.evaluate("document.documentElement.scrollHeight - innerHeight")
    ys = list(range(0, int(min(h, maxpx)), step))
    for i, y in enumerate(ys):
        await page.evaluate(f"window.scrollTo(0,{y})"); await page.wait_for_timeout(60)
        await page.screenshot(path=f"{d}/{i:04d}.jpg", type="jpeg", quality=92)
    await page.evaluate("window.scrollTo(0,0)")
    info[name] = {"url": page.url, "images": len(ys), "step": step}
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={"width": 412, "height": 915}, device_scale_factor=1080/412,
                                  is_mobile=True, has_touch=True, locale="fr-FR",
                                  user_agent="Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36")
        await ctx.add_init_script("""
          try{localStorage.setItem('oa_a2hs',String(Date.now()+9e9));localStorage.setItem('oa_push_later',String(Date.now()+9e9));}catch(e){}
          document.addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');
          s.textContent='.guide-overlay,.a2hs,.push-ask,ins.adsbygoogle{display:none!important}';document.head.appendChild(s);});
        """)
        page = await ctx.new_page()
        async def go(path):
            await page.goto(BASE + path, wait_until="networkidle", timeout=60000)
            await page.add_style_tag(content="[class*=cookie],[id*=cookie]{display:none!important}")
        await go("/"); await shots(page, "01-accueil")
        # recherche tapée
        d = f"{OUT}/02-recherche"; os.makedirs(d, exist_ok=True)
        inp = page.locator("input[type=search], input[name=q], input[placeholder*='Métier']").first
        await inp.click(force=True); n = 0
        for k, ch in enumerate("comptable"):
            await inp.type(ch); await page.screenshot(path=f"{d}/{n:04d}.jpg", type="jpeg", quality=92); n += 1
        await inp.press("Enter"); await page.wait_for_load_state("networkidle"); await page.wait_for_timeout(1500)
        await shots(page, "03-resultats-comptable")
        await go("/mali"); await shots(page, "04-mali")
        hrefs = await page.eval_on_selector_all("a[href]", "as=>as.map(a=>a.getAttribute('href'))")
        offres = [h for h in hrefs if "/offre/" in h]
        rub = sorted({h for h in hrefs if re.fullmatch(r"/(fr/)?mali/[a-z0-9-]+", h) and "/offre/" not in h})
        info["rubriques"] = rub; info["offres"] = offres[:12]
        for i, h in enumerate(offres[:3]):
            await go(h); await shots(page, f"05-offre-{i}", maxpx=1800)
        for i, h in enumerate(rub[:5]):
            await go(h); await shots(page, f"06-rubrique-{h.rsplit('/',1)[1]}", maxpx=1600)
        for path, nm in (("/senegal", "07-senegal"), ("/cote-divoire", "07-cote-divoire"), ("/competences", "08-se-former"), ("/preparer-concours", "09-concours")):
            try: await go(path); await shots(page, nm, maxpx=1600)
            except Exception as e: info[nm] = str(e)
        await b.close()
    json.dump(info, open(f"{OUT}/info.json", "w"), ensure_ascii=False, indent=1)
asyncio.run(main())
