#!/usr/bin/env python3
"""Builds one page per Trading Post item from the DATA list in trading-post/index.html.

Run from anywhere after changing DATA:   python3 trading-post/tools/build_items.py
Needs Pillow.  Writes trading-post/items/ (pages, share photos, Google product feed)
and the "trading-post items" block in sitemap.xml.  Never edits the shop page itself.
Each item page also re-checks the shop when it opens, so an item marked sold in DATA
shows as SOLD even before this is run again.
"""
import html, json, os, re, sys
from urllib.parse import quote as _q
from PIL import Image, ImageOps

HERE = os.path.dirname(os.path.abspath(__file__))
TP = os.path.dirname(HERE)
ROOT = os.path.dirname(TP)
OUT = os.path.join(TP, 'items')
SITE = 'https://digitaldollarstore.org'
BASE = SITE + '/trading-post/items/'

# Never given a page or put in the feed (automatic knife: search and marketplace rules bar it).
SKIP = {'knife'}
# The photo and the wording in the shop don't agree yet. No page until DATA is corrected.
HOLD = {'card-8', 'card-73'}
FREIGHT = {'century-atlas-italy-map', 'chicago-skyline-painting', 'london-big-ben-canvas-print',
           'rand-mcnally-world-map-framed'}
SHIP5 = set('poster supergirl rison gannon reno-program beani bradshaw-bammers jake-drake relay-bears '
            'relay-bears-2 bippy curious-cow brave-daniel souvenir-spoons-set3 ring-black-cabochon '
            'ring-marcasite-green souvenir-spoon-victoria-canada star-wars-puzzle-panorama-tin'.split())
SHARED = ('packs', 'cards', 'coins', 'money')

def ship(it):                      # same rules as shipOf() in the shop
    if it['id'] in FREIGHT or it['id'] == 'pachislo': return None
    if it['cat'] in SHARED: return 5
    return 5 if it['id'] in SHIP5 else 10

e = lambda s: html.escape(str(s), quote=True)
quote = lambda s: _q(s, safe="!~*'()")   # same output as encodeURIComponent()

def load():
    t = open(os.path.join(TP, 'index.html'), encoding='utf-8').read()
    d, _ = json.JSONDecoder().raw_decode(t[t.index('const DATA = ') + 13:])
    return [i for k in ('packs', 'cards', 'coins', 'money', 'big') for i in d.get(k, [])]

def title(it):
    if it['cat'] == 'cards':
        return it['sub'] + ' ' + it['name']
    return it['name']

def slugify(s):
    s = s.replace('$', '').replace("'", '').replace('’', '')
    s = re.sub(r'\(.*?\)', ' ', s) if len(s) > 60 else s
    s = re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')
    return s[:70].rsplit('-', 1)[0] if len(s) > 70 else s

def group(it):
    if it['cat'] == 'packs': return ('Card packs', '')
    if it['cat'] == 'cards':
        y = int(it['sub'][:4])
        if 'Wonder Bread' in it['sub']: return ('Vintage football cards', it['sub'].split(' #')[0])
        return ('Vintage baseball cards', it['sub'].split(' #')[0]) if y < 1980 else ('Newer cards', it['sub'].split(' #')[0])
    if it['id'].startswith('bill-'): return ('Old paper money', '')
    if it['cat'] in ('coins', 'money'): return ('Coins', '')
    return ('Collectibles, art and vintage finds', '')

def photo(it, slug):
    """Square-ish JPEG for link previews and the product feed (at least 600 px on each side)."""
    dst = os.path.join(OUT, 'img', slug + '.jpg')
    im = Image.open(os.path.join(TP, it['imgs'][0]))
    im = ImageOps.exif_transpose(im).convert('RGB')
    im.thumbnail((1100, 1100), Image.LANCZOS)
    w, h = im.size
    s = im.resize((40, 40)); edge = [s.getpixel(p) for p in [(0, 0), (39, 0), (0, 39), (39, 39)]]
    dark = sum(sum(p) for p in edge) / 12 < 45
    W, H = (max(w, h, 600),) * 2 if dark else (max(w, 600), max(h, 600))
    if (W, H) != (w, h):
        bg = Image.new('RGB', (W, H), (0, 0, 0)); bg.paste(im, ((W - w) // 2, (H - h) // 2)); im = bg
    im.save(dst, quality=80, progressive=True)
    return im.size

CSS = """:root{--bg:#000;--sf:#101114;--sf2:#17181c;--ink:#e9ebee;--soft:#a3adb8;--line:#33404f;--blue:#8fc1f2;--price:#a3c8f5}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 Archivo,system-ui,-apple-system,"Segoe UI",sans-serif}
a{color:var(--blue)}.w{max-width:1040px;margin:0 auto;padding:0 16px}
header{border-bottom:1px solid var(--line);padding:14px 0}header .w{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
.br{font-weight:800;font-size:18px;color:var(--ink);text-decoration:none}.br span{color:var(--blue)}
.cr{font-size:14px;color:var(--soft);margin:16px 0 12px}
h1{font-size:clamp(23px,4.6vw,34px);line-height:1.18;margin:0 0 8px;text-wrap:balance}h2{font-size:21px;margin:34px 0 12px}h3{font-size:16px;margin:22px 0 10px;color:var(--soft);font-weight:600}
.g{display:grid;gap:26px}@media(min-width:800px){.g{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}}
.ph img{width:100%;max-height:640px;object-fit:contain;background:var(--sf);border-radius:14px;display:block;margin-bottom:10px}
@media(max-width:799px){.ph.many{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory}.ph.many img{flex:0 0 88%;width:88%;height:340px;scroll-snap-align:center}}
.sub{color:var(--soft);margin:0 0 16px}
.pr{background:var(--sf);border:1px solid var(--line);border-radius:14px;padding:16px 18px;margin:0 0 16px}
.pr b{font-size:32px;color:var(--price);line-height:1.1}.pr p{margin:6px 0 0;color:var(--soft)}
.b{display:block;width:100%;text-align:center;font-family:inherit;font-weight:700;font-size:17px;line-height:1.2;padding:15px 14px;border-radius:12px;border:1px solid var(--line);background:var(--sf2);color:var(--ink);text-decoration:none;margin:0 0 10px;cursor:pointer}
.b.m{background:var(--blue);color:#0b1118;border-color:var(--blue)}
.n{font-size:14px;color:var(--soft);margin:0 0 14px}
.sold{display:none;background:#3a1518;border:1px solid #a4474f;border-radius:12px;padding:14px 16px;font-weight:700;margin:0 0 16px}
.is-sold .sold{display:block}.is-sold .buy{display:none}
.t{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:14px;padding:0;margin:0;list-style:none}
.t a{display:block;height:100%;color:var(--ink);text-decoration:none;background:var(--sf);border:1px solid var(--line);border-radius:12px;overflow:hidden}
.t img{width:100%;aspect-ratio:1;object-fit:contain;background:#000;display:block}
.t span{display:block;padding:10px 11px 0;font-size:14.5px;line-height:1.3}.t em{display:block;padding:4px 11px 12px;font-style:normal;font-weight:700;color:var(--price)}
a:focus-visible,button:focus-visible{outline:3px solid var(--blue);outline-offset:2px}
footer{border-top:1px solid var(--line);margin-top:44px;padding:22px 0 40px;color:var(--soft);font-size:14.5px}
/* Shared catalog and individual-item presentation */
:root{color-scheme:light;--bg:#fff;--sf:#f6f7f9;--sf2:#fff;--ink:#1e293b;--soft:#64748b;--line:#e2e8f0;--blue:#1d6bff;--price:#1e293b}
body{font:16px/1.6 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;overflow-wrap:break-word}
.w{max-width:1160px;padding-inline:24px}header{border-bottom:1px solid var(--line);padding:18px 0}.br{font-size:1.05rem;letter-spacing:-.015em}
h1{font-size:clamp(1.7rem,4.3vw,2.6rem);font-weight:780;letter-spacing:-.035em}h2{font-size:1.4rem;letter-spacing:-.02em}
.g{gap:32px}.ph img{background:var(--sf);border:1px solid var(--line);border-radius:10px;object-fit:contain}.pr{background:var(--sf);border-radius:10px}.pr b{font-size:2rem;font-weight:800}
.b{border-radius:7px;min-height:48px;font-size:1rem;border:1px solid var(--line);background:#fff;color:var(--ink)}.b.m{background:var(--blue);color:#fff;border-color:var(--blue)}.b:hover{border-color:var(--blue)}.b.m:hover{background:#1556d3}
.sold{background:#f1f5f9;color:var(--ink);border:1px solid var(--line);border-radius:7px}
.t{grid-template-columns:repeat(2,minmax(0,1fr));gap:15px}.t a{background:#fff;border:1px solid var(--line);border-radius:10px}.t a:hover{border-color:#a8b8cd;box-shadow:0 2px 12px rgba(30,41,59,.07)}
.t img{background:var(--sf);padding:10px;object-fit:contain}.t span{font-size:.96rem;font-weight:650;line-height:1.4}.t em{font-weight:800;font-size:1.05rem}
footer{background:#1e293b;color:#e2e8f0;border-top:3px solid var(--blue);padding:24px;margin:44px -24px 0}footer a{color:#fff}
@media(min-width:760px){.t{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(min-width:1060px){.t{grid-template-columns:repeat(4,minmax(0,1fr))}}
@media(max-width:550px){.w{padding-inline:16px}footer{margin-inline:-16px;padding-inline:16px}.g{gap:20px}}@media(max-width:360px){.t{grid-template-columns:1fr}}

/* The same glass display treatment on the shareable product pages. */
.ph img,.t img{
  background:radial-gradient(ellipse at 50% 8%,#fff 0%,#f8fafc 36%,#e7edf3 100%);
  padding:14px;object-fit:contain;border:1px solid #dce4ec;
  box-shadow:inset 0 0 0 4px rgba(255,255,255,.65),inset 0 -9px 18px rgba(51,65,85,.06);
}
.ph img{border-radius:10px;padding:18px}
.t img{border-left:0;border-right:0;border-top:0;border-radius:0}
@media(max-width:650px){.ph img{padding:10px}.t img{padding:9px}}
"""

def head(t, desc, url, img, size, extra='', depth='../'):
    return f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>{e(t)}</title>
<meta name="description" content="{e(desc)}" />
<link rel="canonical" href="{url}" />
<meta property="og:type" content="{'product' if extra else 'website'}" />
<meta property="og:site_name" content="J-Dawgs Trading Post" />
<meta property="og:title" content="{e(t.split(' | ')[0])}" />
<meta property="og:description" content="{e(desc)}" />
<meta property="og:url" content="{url}" />
<meta property="og:image" content="{img}" />
<meta property="og:image:width" content="{size[0]}" />
<meta property="og:image:height" content="{size[1]}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="theme-color" content="#ffffff" />
<link rel="icon" type="image/png" href="../assets/j-icon-192.png" />
<link rel="preconnect" href="https://fonts.googleapis.com" /><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@400;600;700;800&display=swap" rel="stylesheet" />
<link rel="stylesheet" href="items.css" />
{extra}</head>
'''

TOP = '''<header><div class="w"><a class="br" href="../">J-Dawgs <span>Trading Post</span></a><a href="./">All items</a></div></header>
'''
FOOT = '''<footer><div class="w"><p>J-Dawgs Trading Post, Springfield, Missouri. Local pickup is always welcome. Everything is sold as-is, exactly as shown in the photos.</p>
<p>Questions? <a href="mailto:joshuajdawg0350@gmail.com">joshuajdawg0350@gmail.com</a> or <a href="tel:+14174393172">(417) 439-3172</a>. <a href="../policies.html">Shipping, returns and contact</a>. <a href="../">Go to the full shop</a>.</p></div></footer>
'''
LIVE = '''<script>
(function(){var P=document.body.dataset,main=document.querySelector('main');
function sold(){main.classList.add('is-sold');var s=document.getElementById('ld');if(s){try{var j=JSON.parse(s.textContent);if(j.offers){j.offers.availability='https://schema.org/OutOfStock';s.textContent=JSON.stringify(j);}}catch(e){}}}
if(P.sold==='1')sold();
fetch('../index.html',{cache:'no-cache'}).then(function(r){return r.ok?r.text():Promise.reject();}).then(function(t){
 var m=/const DATA = (\\{.*\\});/.exec(t);if(!m)return;var d=JSON.parse(m[1]),it=null;
 Object.keys(d).forEach(function(k){(d[k]||[]).forEach(function(x){if(x.id===P.id)it=x;});});
 var pk=it&&it.pack&&(d.packs||[]).filter(function(x){return x.id===it.pack;})[0];
 if(!it||it.sold||(pk&&pk.sold)){sold();return;}
 if(pk)return;
 if(String(it.value===undefined?'':it.value)!==P.value){document.querySelector('.buy').innerHTML='<p class="pr">The price on this one just changed.</p><a class="b m" href="../">See the current price in the shop</a>';}
}).catch(function(){});
var c=document.getElementById('cart');if(c)c.addEventListener('click',function(){try{var k='tp-cart-v1',a=JSON.parse(localStorage.getItem(k)||'[]');if(!Array.isArray(a))a=[];if(a.indexOf(P.id)<0)a.push(P.id);localStorage.setItem(k,JSON.stringify(a));}catch(e){}location.href='../';});
var s=document.getElementById('share');if(s)s.addEventListener('click',function(){var u=document.querySelector('link[rel=canonical]').href,t=document.querySelector('h1').textContent;
 if(navigator.share){navigator.share({title:t,url:u}).catch(function(){});}else if(navigator.clipboard){navigator.clipboard.writeText(u).then(function(){s.textContent='Link copied';});}});
})();
</script>
'''

def money(v): return f'${v:g}'

def tiles(rows, price=True):
    return '<ul class="t">' + ''.join(
        f'<li><a href="{r["slug"]}.html"><img loading="lazy" src="../{e(r["it"]["imgs"][0])}" alt="{e(r["t"])}" /><span>{e(r["t"])}</span>'
        + (f'<em>{money(r["it"]["value"]) if "value" in r["it"] else "Ask for price"}</em>' if price else '<em></em>') + '</a></li>' for r in rows) + '</ul>'

def main():
    os.makedirs(os.path.join(OUT, 'img'), exist_ok=True)
    rows, seen, items = [], {}, load()
    packs = {i['id']: i for i in items if i['cat'] == 'packs'}
    for it in items:          # a sold pack sells every card in it
        if it.get('pack') and packs[it['pack']].get('sold'): it['sold'] = True
    for it in items:
        if it['id'] in SKIP or it['id'] in HOLD: continue
        t = title(it); s = slugify(t); seen[s] = seen.get(s, 0) + 1
        if seen[s] > 1: s += f'-{seen[s]}'
        if it.get('sold') and not os.path.exists(os.path.join(OUT, s + '.html')): continue
        rows.append({'it': it, 't': t, 'slug': s, 'url': BASE + s + '.html', 'g': group(it)})
    keep = {r['slug'] for r in rows}
    for f in os.listdir(OUT):
        if f.endswith('.html') and f != 'index.html' and f[:-5] not in keep: os.remove(os.path.join(OUT, f))
    for f in os.listdir(os.path.join(OUT, 'img')):
        if f[:-4] not in keep: os.remove(os.path.join(OUT, 'img', f))
    open(os.path.join(OUT, 'items.css'), 'w').write(CSS + '\n')
    live = [r for r in rows if not r['it'].get('sold')]
    shown = [r for r in live if not r['it'].get('pack')]      # packed cards are listed under their pack
    by_id = {r['it']['id']: r for r in rows}
    feed = []
    for r in rows:
        it, t, url = r['it'], r['t'], r['url']
        size = photo(it, r['slug']); img = BASE + 'img/' + r['slug'] + '.jpg'
        v, sh = it.get('value'), ship(it)
        what = it['cond'] if it['cat'] == 'cards' else it['sub'] + '. ' + it['cond']
        if it['cat'] == 'cards':
            what = f"{it['sub']} card: {it['name']}. Condition: {it['cond']}. Ungraded; you get the card in the photo."
        if it['cat'] == 'packs': what = it['cond'] + ' Cards: ' + '; '.join(it['list']) + '.'
        price_bit = '' if it.get('pack') else f"{money(v)} plus ${sh} shipping. " if v is not None and sh else (f"{money(v)}. " if v is not None else '')
        desc = (price_bit + what)
        desc = desc if len(desc) <= 158 else desc[:155].rsplit(' ', 1)[0] + '…'
        ld = ''
        pk = by_id.get(it.get('pack'))
        if v is not None and not pk:
            offer = {'@type': 'Offer', 'url': url, 'price': f'{v:.2f}', 'priceCurrency': 'USD',
                     'availability': 'https://schema.org/' + ('OutOfStock' if it.get('sold') else 'InStock'),
                     'itemCondition': 'https://schema.org/UsedCondition',
                     'seller': {'@type': 'Organization', 'name': 'J-Dawgs Trading Post', 'url': SITE + '/trading-post/'}}
            if sh is not None:
                offer['shippingDetails'] = {'@type': 'OfferShippingDetails',
                    'shippingRate': {'@type': 'MonetaryAmount', 'value': f'{sh:.2f}', 'currency': 'USD'},
                    'shippingDestination': {'@type': 'DefinedRegion', 'addressCountry': 'US'}}
            p = {'@context': 'https://schema.org', '@type': 'Product', 'name': t, 'sku': it['id'],
                 'image': [img] + [SITE + '/trading-post/' + x for x in it['imgs']], 'description': what,
                 'category': r['g'][0], 'offers': offer}
            if ' Topps' in it['sub'] and it['cat'] == 'cards': p['brand'] = {'@type': 'Brand', 'name': 'Topps'}
            ld = '<script type="application/ld+json" id="ld">' + json.dumps(p, ensure_ascii=False).replace('</', '<\\/') + '</script>\n'
        bc = {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': 'Trading Post', 'item': SITE + '/trading-post/'},
            {'@type': 'ListItem', 'position': 2, 'name': 'All items', 'item': BASE},
            {'@type': 'ListItem', 'position': 3, 'name': t}]}
        ld += '<script type="application/ld+json">' + json.dumps(bc, ensure_ascii=False).replace('</', '<\\/') + '</script>\n'
        shots = it['imgs'][:1] if it['cat'] == 'packs' else it['imgs']
        pics = ''.join(f'<img src="../{e(x)}" alt="{e(t)}{", photo " + str(n + 1) if n else ""}"{" loading=lazy" if n else ""} />' for n, x in enumerate(shots))
        if pk:
            box = f'''<div class="pr"><b>Sold in a pack</b><p>This card comes in the {e(pk['t'])}, {pk['it']['count']} cards for {money(pk['it']['value'])} plus $5 shipping.</p></div>
<a class="b m" href="{pk['slug']}.html">See the pack</a>'''
        elif v is None:
            box = f'''<div class="pr"><b>Ask for price</b><p>No price is set on this one yet. Email Joshua and he will name one.</p></div>
<a class="b m" href="mailto:joshuajdawg0350@gmail.com?subject={quote('J-Dawgs - ' + it['name'])}&amp;body={quote('Hi Joshua, I am interested in the ' + it['name'] + '. What is your price on it?')}">Ask Joshua about this piece</a>'''
        else:
            tot = v + (sh or 0)
            obo = ' or best offer' if it.get('obo') else ''
            sl = f'Plus ${sh} flat shipping in the US: <strong>{money(tot)} total</strong>. Ships same day as ordered.' if sh is not None else 'Shipping is at actual cost, and Joshua tells you the amount before you pay. Local pickup in Springfield, MO is free.'
            if it['cat'] in SHARED: sl += ' One $5 charge covers all the packs, cards, coins and paper money in the same cart.'
            box = f'<div class="pr"><b>{money(v)}</b>{obo}<p>{sl}</p></div>\n'
            if it.get('stripe'): box += f'<a class="b m" href="{e(it["stripe"])}" rel="noopener">Buy now with any card: {money(tot)}</a>\n'
            box += '<button class="b" id="cart" type="button">Add to cart and keep shopping</button>\n'
            if sh is not None:
                note = quote(it['name'] + ' — J-Dawgs Trading Post')
                ms = quote(f"J-Dawgs order — {it['name']} (${tot:g} paid)"); mb = quote(f"Item: {it['name']}\nTotal paid: ${tot:g}\n\nShip to:\nName: \nStreet address: \nCity, State ZIP: \n")
                box += f'''<a class="b" href="https://venmo.com/Joshua-Dawson-81?txn=pay&amp;amount={tot:g}&amp;note={note}" rel="noopener">Pay {money(tot)} with Venmo</a>
<a class="b" href="https://cash.app/$jjdawg0350" rel="noopener">Pay with Cash App ($jjdawg0350)</a>
<p class="n">Paid with Venmo or Cash App? Those apps don't ask for an address, so <a href="mailto:joshuajdawg0350@gmail.com?subject={ms}&amp;body={mb}">email Joshua where to send it</a>.{' Card checkout asks for you.' if it.get('stripe') else ''}</p>'''
            else:
                box += f'<a class="b" href="mailto:joshuajdawg0350@gmail.com?subject={quote("J-Dawgs - " + it["name"])}&amp;body={quote("Hi Joshua, I would like the " + it["name"] + ". Please tell me the shipping cost to: ")}">Ask about shipping or pickup</a>'
        note = f'<h2>Good to know</h2><p>{e(it["note"])}</p>' if it.get('note') else ''
        rel = [x for x in shown if x['g'] == r['g'] and x is not r] or [x for x in shown if x['it']['cat'] == 'packs']
        k = next((n for n, x in enumerate(live) if x is r), 0) % max(1, len(rel)) if rel else 0
        rel = (rel[k:] + rel[:k])[:6]
        more = f'<h2>More like this</h2>{tiles(rel)}' if rel else ''
        if it['cat'] == 'packs':
            more = f"<h2>In this pack ({it['count']} cards)</h2><ul>" + ''.join(f'<li>{e(x)}</li>' for x in it['list']) + '</ul>' + tiles([x for x in rows if x['it'].get('pack') == it['id']], False) + more.replace('More like this', 'More packs')
        val = '' if v is None else f'{v:g}'
        page = head(f'{t} | J-Dawgs Trading Post', desc, url, img, size, ld) + f'''<body data-id="{e(it['id'])}" data-value="{val}" data-sold="{1 if it.get('sold') else 0}">
{TOP}<main class="w"><p class="cr"><a href="../">Trading Post</a> / <a href="./">All items</a></p>
<div class="g"><div class="ph{" many" if len(shots) > 1 else ""}">{pics}</div>
<div><h1>{e(t)}</h1><p class="sub">{e(r['g'][1] + ' card, ungraded' if it['cat'] == 'cards' else it['sub'])}</p>
<div class="sold">This one has sold. <a href="./">See what's still here</a>.</div>
<div class="buy">{box}</div>
<button class="b" id="share" type="button">Share this item</button>
<h2>Condition and details</h2><p>{e(it['cond'])}</p>{note}</div></div>
{more}</main>
{FOOT}{LIVE}</body>
</html>
'''
        open(os.path.join(OUT, r['slug'] + '.html'), 'w', encoding='utf-8').write(page)
        # Google product feed: priced, unsold, flat-rate items; money and coins left out (currency policy).
        if v is not None and not pk and not it.get('sold') and sh is not None and it['cat'] not in ('coins', 'money'):
            x = lambda s: html.escape(str(s), quote=False)
            add = ''.join(f'<g:additional_image_link>{x(SITE + "/trading-post/" + i)}</g:additional_image_link>' for i in it['imgs'][1:11])
            brand = '<g:brand>Topps</g:brand>' if ' Topps' in it['sub'] and it['cat'] == 'cards' else ''
            feed.append(f'<item><g:id>{x(it["id"])}</g:id><g:title>{x(t[:150])}</g:title><g:description>{x(what[:4900])}</g:description>'
                        f'<g:link>{url}</g:link><g:image_link>{img}</g:image_link>{add}<g:availability>in_stock</g:availability>'
                        f'<g:price>{v:.2f} USD</g:price><g:condition>used</g:condition>{brand}<g:identifier_exists>no</g:identifier_exists>'
                        f'<g:product_type>{x(" > ".join(filter(None, r["g"])))}</g:product_type>'
                        f'<g:shipping><g:country>US</g:country><g:price>{sh:.2f} USD</g:price></g:shipping></item>')
    # index
    body = ''
    for g in ['Card packs', 'Vintage baseball cards', 'Vintage football cards', 'Newer cards', 'Coins', 'Old paper money', 'Collectibles, art and vintage finds']:
        rs = [r for r in shown if r['g'][0] == g]
        if not rs: continue
        body += f'<h2 id="{slugify(g)}">{g} ({len(rs)})</h2>'
        subs = sorted({r['g'][1] for r in rs})
        for s in subs:
            q = [r for r in rs if r['g'][1] == s]
            body += (f'<h3>{e(s)}</h3>' if s else '') + tiles(q)
    first = next(r for r in live if r['it']['id'] == 'card-1') if any(r['it']['id'] == 'card-1' for r in live) else live[0]
    il = {'@context': 'https://schema.org', '@type': 'ItemList', 'name': 'J-Dawgs Trading Post items', 'numberOfItems': len(shown),
          'itemListElement': [{'@type': 'ListItem', 'position': n + 1, 'url': r['url']} for n, r in enumerate(shown)]}
    d = 'Vintage 1960s Topps baseball cards, coins, old paper money and collectibles for sale in Springfield, Missouri. Real photos of every item. Ships in the US or pick up locally.'
    ix = head('Vintage Cards, Coins and Collectibles for Sale | J-Dawgs Trading Post', d, BASE, BASE + 'img/' + first['slug'] + '.jpg', Image.open(os.path.join(OUT, 'img', first['slug'] + '.jpg')).size)
    ix = ix.replace('</head>', '<script type="application/ld+json">' + json.dumps(il) + '</script>\n</head>')
    ix += f'''<body>
{TOP.replace('<a href="./">All items</a>', '<a href="../">Full shop and cart</a>')}<main class="w"><p class="cr"><a href="../">Trading Post</a> / All items</p>
<h1>Vintage cards, coins and collectibles for sale</h1>
<p class="sub">Every photo is the actual item. Card packs, cards, coins and paper money ship for one flat $5, or pick up in Springfield, Missouri.</p>
{body}</main>
{FOOT}</body>
</html>
'''
    open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8').write(ix)
    open(os.path.join(OUT, 'google-products.xml'), 'w', encoding='utf-8').write(
        '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>J-Dawgs Trading Post</title>'
        f'<link>{SITE}/trading-post/</link><description>Vintage cards and collectibles from Springfield, Missouri</description>\n' + '\n'.join(feed) + '\n</channel></rss>\n')
    # sitemap block
    sm = os.path.join(ROOT, 'sitemap.xml'); t = open(sm, encoding='utf-8').read()
    t = re.sub(r'  <!-- trading-post items -->.*?<!-- /trading-post items -->\n', '', t, flags=re.S)
    blk = '  <!-- trading-post items -->\n' + ''.join(f'  <url><loc>{u}</loc></url>\n' for u in [BASE] + [r['url'] for r in live]) + '  <!-- /trading-post items -->\n'
    open(sm, 'w', encoding='utf-8').write(t.replace('</urlset>', blk + '</urlset>'))
    print(len(rows), 'pages,', len(shown), 'things for sale,', len(feed), 'in the Google feed')

if __name__ == '__main__': main()
