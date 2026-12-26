import sys
from PIL import Image
d,out,cols,*n=sys.argv[1:]
cols=int(cols); ims=[Image.open(f'{d}/{k}.png').convert('RGB') for k in n]
W=1920//cols; H=round(W*ims[0].height/ims[0].width); r=-(-len(ims)//cols)
s=Image.new('RGB',(W*cols,H*r))
for i,m in enumerate(ims): s.paste(m.resize((W,H),Image.LANCZOS),((i%cols)*W,(i//cols)*H))
s.save(f'{d}/{out}.png')
