
import glob,sys
from PIL import Image,ImageDraw,ImageFont
F="/usr/share/fonts/opentype/inter/"
def sheet(out,title,names,H=1150,per=6):
    f=ImageFont.truetype(F+"Inter-SemiBold.otf",34);g=ImageFont.truetype(F+"Inter-Regular.otf",20)
    ims=[]
    for n in names:
        im=Image.open(f"png/{n}.png").convert("RGB");h=min(H,int(im.height*.34));k=h/im.height if im.height*.34<=H else H/im.height
        ims.append((n,im.resize((int(im.width*k),int(im.height*k)),Image.LANCZOS)))
    rows=[];r=[];w=0
    for n,i in ims:
        if r and w+i.width+36>3300: rows.append(r);r=[];w=0
        r.append((n,i));w+=i.width+36
    rows.append(r)
    W=max(sum(i.width+36 for _,i in r) for r in rows)+44;T=100+sum(max(i.height for _,i in r)+70 for r in rows)
    c=Image.new("RGB",(W,T),"#dfe5ec");d=ImageDraw.Draw(c);d.text((40,32),title,font=f,fill="#0f172a");y=100
    for r in rows:
        x=40
        for n,i in r:
            d.text((x,y),n.split("-",1)[1] if i.width>300 else "-".join(n.split("-")[-2:]),font=g,fill="#334155");c.paste(i,(x,y+30));x+=i.width+36
        y+=max(i.height for _,i in r)+70
    c.save(out,optimize=True);print(out,c.size)
def states(out,title,keys):
    """A row of two states, each at 1440 and 390, light then dark, cut to the top of the page where a state shows."""
    f=ImageFont.truetype(F+"Inter-SemiBold.otf",34);g=ImageFont.truetype(F+"Inter-SemiBold.otf",22)
    k=.3;cut=2100;H=int(cut*k);w1=int(2880*k);w2=int(780*k);B=2*(w1+w2)+54
    c=Image.new("RGB",(B+80,110+len(keys)*(H+70)),"#dfe5ec");d=ImageDraw.Draw(c);d.text((40,32),title,font=f,fill="#0f172a")
    for n,key in enumerate(keys):
        y=100+n*(H+70);x=40;d.text((x,y),key.replace("-"," "),font=g,fill="#334155")
        for w,ap in [(1440,"light"),(390,"light"),(1440,"dark"),(390,"dark")]:
            im=Image.open(f"png/states-{key}-{w}-{ap}.png").convert("RGB");im=im.crop((0,0,im.width,min(cut,im.height)))
            im=im.resize((int(im.width*k),int(im.height*k)),Image.LANCZOS);c.paste(im,(x,y+34));x+=im.width+18
    c.save(out,optimize=True);print(out,c.size)
al=sorted(p[4:-4] for p in glob.glob("png/*.png"))
for k,t in [("a","A. One Page"),("b","B. Pick One"),("c","C. This Month")]:
    ns=sorted((n for n in al if n.startswith(k+"-")),key=lambda n:("dark" in n,"390" in n,n))
    if len(sys.argv)<2: sheet(f"sheets/{k}-contact-sheet.png",t,ns)
states("sheets/states-contact-sheet.png","States of A, the one recommended (the top of each page)",sorted({n[7:].rsplit("-",2)[0] for n in al if n.startswith("states-")}))
