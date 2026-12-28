#!/usr/bin/env python3
"""Packs index.html, the 3D library, fonts, pictures and sounds into one file: Shardfall.html"""
import base64,re,json,pathlib
R=pathlib.Path(__file__).resolve().parent.parent;L=R/'src/lib';b=lambda p:base64.b64encode(p.read_bytes()).decode()
s=(R/'index.html').read_text(encoding='utf-8')
# index.html sends a double-click here, because Chrome blocks its separate picture files; the packed game must not redirect
s,n=re.subn(r'\n<!--dev-->.*?<!--/dev-->','',s,flags=re.S);assert n==1
# library
mods={'three':'three.js'};paths={'utils/BufferGeometryUtils':0,'postprocessing/EffectComposer':0,'postprocessing/RenderPass':0,'postprocessing/ShaderPass':0,'postprocessing/UnrealBloomPass':0,'postprocessing/Pass':0,'postprocessing/MaskPass':0,'shaders/CopyShader':0,'shaders/LuminosityHighPassShader':0}
imp={'three':'data:text/javascript;base64,'+b(L/'three.js')}
for p in paths:
    t=(L/(p.split('/')[-1]+'.js')).read_text()
    def fix(m,d=p.split('/')[0]):
        q=m[1];q='shaders/'+q[len('../shaders/'):] if q.startswith('../shaders/') else d+'/'+q[2:]
        return "from 'three/addons/"+q+"'"
    t=re.sub(r"from '(\.[^']+)'",fix,t);imp['three/addons/'+p+'.js']='data:text/javascript;base64,'+base64.b64encode(t.encode()).decode()
used=set(re.findall(r"from\s*['\"](three[^'\"]*)['\"]",s));assert used<=set(imp),used-set(imp)
s,n=re.subn(r'<script type="importmap">.*?</script>',lambda m:'<script type="importmap">'+json.dumps({'imports':imp})+'</script>',s,flags=re.S);assert n==1
# fonts
f=''.join("@font-face{font-family:%s;font-weight:%s;font-display:block;src:url(data:font/woff2;base64,%s) format('woff2')}"%(*q.stem.split('-'),b(q)) for q in sorted(L.glob('*.woff2')))
s,n=re.subn(r'<link rel="stylesheet" href="https://fonts[^>]*>',lambda m:'<style>'+f+'</style>',s);assert n==1
s=re.sub(r'<link[^>]*preconnect[^>]*>\s*','',s)
# pictures and sounds
A={}
for q in sorted([*R.glob('*.webp'),*R.glob('*.png')]):
    if "'"+q.name+"'" in s or q.name in s: A[q.name]='data:image/%s;base64,%s'%(q.suffix[1:],b(q))
for q in sorted((R/'src/audio').glob('*.m4a')):A[q.stem]=b(q)
s=s.replace('<script type="module">','<script>window.__A='+json.dumps(A)+'</script>\n<script type="module">',1)
s=s.replace('<!DOCTYPE html>','<!DOCTYPE html>\n<!-- Shardfall. Original game, story, music and sound. 3D library: three.js (MIT licence, (c) 2010-2024 three.js authors). Fonts: Barlow and Marcellus (SIL Open Font License). -->',1)
ext=[u for u in re.findall(r'https?://[^\s"\'<>)]+',re.sub(r'base64,[A-Za-z0-9+/=]+','',re.sub(r'"[a-zA-Z_0-9]+": "[A-Za-z0-9+/=]{500,}"','',s))) if 'w3.org' not in u]
out=R/'Shardfall.html';out.write_text(s,encoding='utf-8');print('Shardfall.html %.1f MB'%(out.stat().st_size/1e6),'| pictures and sounds:',len(A),'| outside links:',ext)
