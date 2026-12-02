from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen

def glifos(font, texto):
    gs=font.getGlyphSet(); cmap=font.getBestCmap(); hm=font['hmtx']
    return gs,cmap,hm

def palabra(fontpath, texto, tam, track_em, especial=None):
    f=TTFont(fontpath); gs=f.getGlyphSet(); cmap=f.getBestCmap(); upm=f['head'].unitsPerEm
    esc=tam/upm; x=0; partes=[]
    for i,ch in enumerate(texto):
        nombre=cmap[ord('V' if (especial and ch=='Λ') else ch)]
        g=gs[nombre]; pen=SVGPathPen(gs)
        if especial and ch=='Λ':
            # Λ = la V de la misma tipografía, invertida (sin barra)
            bp=BoundsPen(gs); g.draw(bp); xmin,ymin,xmax,ymax=bp.bounds
            t=TransformPen(pen,(1,0,0,-1,0,ymax+ymin)); g.draw(t)
        else:
            g.draw(pen)
        partes.append((ch,pen.getCommands(),x))
        x+=g.width*esc + (track_em*tam if i<len(texto)-1 else 0)
    return partes,x,esc,f

def tinta(fontpath, texto, tam, track_em, especial=None):
    """Extremos de tinta (x0, x1) del texto ya ubicado."""
    f=TTFont(fontpath); gs=f.getGlyphSet(); cmap=f.getBestCmap(); upm=f['head'].unitsPerEm
    esc=tam/upm; x=0; x0=1e9; x1=-1e9
    for i,ch in enumerate(texto):
        g=gs[cmap[ord('V' if (especial and ch=='Λ') else ch)]]
        bp=BoundsPen(gs); g.draw(bp)
        if bp.bounds:
            x0=min(x0,x+bp.bounds[0]*esc); x1=max(x1,x+bp.bounds[2]*esc)
        x+=g.width*esc + (track_em*tam if i<len(texto)-1 else 0)
    return x0,x1

def svg_logo(fondo, color_letras, color_l, eslogan=True, archivo="x.svg", pad=24):
    tam=100; partes,ancho,esc,f=palabra('mont500.ttf','NOVΛLIS',tam,0.10,especial=True)
    asc=0.70*tam  # alto de mayúscula aprox (Montserrat cap height 700/1000)
    g=[]
    for ch,d,x in partes:
        col=color_l if ch=='Λ' else color_letras
        g.append(f'<path fill="{col}" transform="translate({x:.2f},{pad+asc:.2f}) scale({esc:.5f},{-esc:.5f})" d="{d}"/>')
    alto=pad+asc
    if eslogan:
        texto="Diseño que destaca, seguridad real"
        # tamaño para que ocupe el 100% del ancho del nombre como máximo
        N0,N1=tinta('mont500.ttf','NOVΛLIS',tam,0.10,especial=True)
        s0,s1=tinta('mont500i.ttf',texto,20,0.0)
        t2=20*((N1-N0)*0.985)/(s1-s0)          # la tinta del eslogan = 98,5 % de la del nombre
        p2,a2,e2,_=palabra('mont500i.ttf',texto,t2,0.0)
        s0,s1=tinta('mont500i.ttf',texto,t2,0.0)
        dx=N0+((N1-N0)-(s1-s0))/2-s0              # centrado bajo el nombre
        y=alto+t2*1.55
        for ch,d,x in p2:
            if d: g.append(f'<path fill="{color_letras}" fill-opacity="0.82" transform="translate({x+dx:.2f},{y:.2f}) scale({e2:.5f},{-e2:.5f})" d="{d}"/>')
        alto=y+t2*0.35
    W=ancho+2*pad; H=alto+pad
    fondo_rect=f'<rect width="100%" height="100%" fill="{fondo}"/>' if fondo else ''
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{-pad:.0f} 0 {W:.0f} {H:.0f}" width="{W:.0f}" height="{H:.0f}" role="img" aria-label="Novalis">{fondo_rect.replace("width=\"100%\"",f"x=\"{-pad}\" width=\"{W:.0f}\"")}{"".join(g)}</svg>'
    open(archivo,'w').write(svg); return W,H,ancho

AZUL_CLARO="#1A73E8"; AZUL_OSCURO="#3B9BFF"
print(svg_logo("#ffffff","#111111",AZUL_CLARO,True,"logo-claro-eslogan.svg"))
print(svg_logo("#0b0d12","#ffffff",AZUL_OSCURO,True,"logo-oscuro-eslogan.svg"))
svg_logo(None,"#111111",AZUL_CLARO,False,"logo-claro.svg")
svg_logo(None,"#ffffff",AZUL_OSCURO,False,"logo-oscuro.svg")
svg_logo(None,"#111111",AZUL_CLARO,True,"logo-claro-eslogan-transparente.svg")
svg_logo(None,"#ffffff",AZUL_OSCURO,True,"logo-oscuro-eslogan-transparente.svg")
# ícono: solo Λ
partes,ancho,esc,f=palabra('mont600.ttf','Λ',300,0,especial=True)
ch,d,x=partes[0]; asc=0.70*300; S=400
ox=(S-ancho)/2; oy=(S+asc)/2
for nombre,fondo,col in [("icono-oscuro.svg","#0b0d12",AZUL_OSCURO),("icono-azul.svg",AZUL_CLARO,"#ffffff"),("icono-claro.svg","#ffffff",AZUL_CLARO)]:
    open(nombre,'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {S} {S}" width="{S}" height="{S}"><rect width="{S}" height="{S}" rx="88" fill="{fondo}"/><path fill="{col}" transform="translate({ox:.2f},{oy:.2f}) scale({esc:.5f},{-esc:.5f})" d="{d}"/></svg>')

# versiones para la web: margen mínimo (el espacio de respeto lo da el CSS)
svg_logo(None,"#111111",AZUL_CLARO,False,"web-logo-claro.svg",pad=2)
svg_logo(None,"#ffffff",AZUL_OSCURO,False,"web-logo-oscuro.svg",pad=2)
# ícono a sangre (sin esquinas redondeadas): favicon, apple-touch, logo cuadrado. Cada sistema recorta a su forma.
for nombre,fondo,col in [("icono-azul-cuadrado.svg",AZUL_CLARO,"#ffffff")]:
    open(nombre,'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {S} {S}" width="{S}" height="{S}"><rect width="{S}" height="{S}" fill="{fondo}"/><path fill="{col}" transform="translate({ox:.2f},{oy:.2f}) scale({esc:.5f},{-esc:.5f})" d="{d}"/></svg>')
# versiones web con eslogan (cabecera del sitio)
svg_logo(None,"#111111",AZUL_CLARO,True,"web-logo-claro-eslogan.svg",pad=2)
svg_logo(None,"#ffffff",AZUL_OSCURO,True,"web-logo-oscuro-eslogan.svg",pad=2)
